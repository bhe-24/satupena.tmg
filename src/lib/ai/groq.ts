import "server-only";

import type { z } from "zod";

export const DEFAULT_GROQ_MODEL =
  process.env.GROQ_MODEL?.trim() || "meta-llama/llama-4-scout-17b-16e-instruct";

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_CHAT_URL = `${GROQ_BASE_URL}/chat/completions`;
const GROQ_MODELS_URL = `${GROQ_BASE_URL}/models`;

const STATIC_FALLBACK_MODELS = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "qwen/qwen3-32b",
  "openai/gpt-oss-20b",
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

const NON_CHAT_MODEL_RE =
  /whisper|tts|playai|guard|safeguard|embed|rerank|audio|speech|orpheus|s2t|transcrib|moderation/i;

const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedModels: { ids: string[]; expiresAt: number } | null = null;

export interface GroqMessage {
  role: "user" | "assistant";
  content: string;
}

export function hasGroqApiKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function scoreModelId(id: string): number {
  const lower = id.toLowerCase();
  let score = 0;

  if (lower.includes("llama-4")) score += 90;
  else if (lower.includes("llama-3.3")) score += 85;
  else if (lower.includes("qwen")) score += 80;
  else if (lower.includes("gpt-oss")) score += 78;
  else if (lower.includes("kimi")) score += 74;
  else if (lower.includes("gemma")) score += 70;
  else if (lower.includes("llama-3")) score += 65;
  else if (lower.includes("mistral")) score += 60;
  else if (lower.includes("deepseek")) score += 55;
  else score += 20;

  if (lower.includes("instruct")) score += 16;
  if (lower.includes("versatile")) score += 15;
  if (lower.includes("instant")) score += 12;
  if (lower.includes("scout")) score += 14;
  if (lower.includes("maverick")) score += 13;
  if (lower.includes("70b")) score += 10;
  if (lower.includes("32b")) score += 9;
  if (lower.includes("20b")) score += 7;
  if (lower.includes("17b")) score += 7;

  if (lower.includes("compound")) score -= 25;
  if (lower.includes("preview")) score -= 6;
  if (lower.includes("vision")) score -= 8;

  return score;
}

export async function discoverGroqChatModels(apiKey?: string): Promise<string[]> {
  const key = apiKey?.trim() || process.env.GROQ_API_KEY?.trim();
  if (!key) {
    return STATIC_FALLBACK_MODELS;
  }

  const now = Date.now();
  if (cachedModels && cachedModels.expiresAt > now && cachedModels.ids.length > 0) {
    return cachedModels.ids;
  }

  try {
    const res = await fetch(GROQ_MODELS_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${key}`,
      },
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 401 || res.status === 403) {
      return [];
    }

    if (!res.ok) {
      return STATIC_FALLBACK_MODELS;
    }

    const payload = (await res.json()) as {
      data?: Array<{ id?: string; active?: boolean }>;
    };
    const filtered = (payload.data ?? [])
      .filter(
        (m): m is { id: string; active?: boolean } =>
          Boolean(m && typeof m.id === "string" && m.id.trim() && m.active !== false)
      )
      .map((m) => m.id.trim())
      .filter((id) => !NON_CHAT_MODEL_RE.test(id));

    const unique = Array.from(new Set(filtered)).sort(
      (a, b) => scoreModelId(b) - scoreModelId(a)
    );

    if (unique.length > 0) {
      cachedModels = {
        ids: unique,
        expiresAt: now + MODEL_CACHE_TTL_MS,
      };
      return unique;
    }
    return STATIC_FALLBACK_MODELS;
  } catch {
    return STATIC_FALLBACK_MODELS;
  }
}

function extractJsonText(raw: string): string {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    cleaned = fenced[1].trim();
  } else {
    const inlineFence = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (inlineFence) {
      cleaned = inlineFence[1].trim();
    }
  }
  if (!cleaned.startsWith("{")) {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first !== -1 && last > first) {
      cleaned = cleaned.slice(first, last + 1);
    }
  }
  return cleaned;
}

async function requestGroqOnce<T>(params: {
  apiKey: string;
  model: string;
  system: string;
  messages: GroqMessage[];
  schema: z.ZodType<T>;
  temperature: number;
  maxTokens: number;
  useJsonFormat: boolean;
}): Promise<{ data: T; model: string }> {
  const bodyPayload: Record<string, unknown> = {
    model: params.model,
    messages: [{ role: "system", content: params.system }, ...params.messages],
    temperature: params.temperature,
    max_tokens: params.maxTokens,
  };
  if (params.useJsonFormat) {
    bodyPayload.response_format = { type: "json_object" };
  }

  const response = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify(bodyPayload),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    const err = new Error(
      `Groq HTTP ${response.status}: ${errText.slice(0, 240) || response.statusText}`
    ) as Error & { status?: number; rawBody?: string };
    err.status = response.status;
    err.rawBody = errText;
    throw err;
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
    model?: string;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("Respons Groq kosong.");
  }

  const extracted = extractJsonText(content);
  const parsedJson: unknown = JSON.parse(extracted);
  const data = params.schema.parse(parsedJson);
  return {
    data,
    model: json.model || params.model,
  };
}

export async function callGroqJson<T>(options: {
  system: string;
  messages: GroqMessage[];
  schema: z.ZodType<T>;
  temperature?: number;
  maxTokens?: number;
  model?: string;
}): Promise<{ data: T; model: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY belum dikonfigurasi di server.");
  }

  const temperature = options.temperature ?? 0.2;
  const maxTokens = options.maxTokens ?? 1024;
  const discovered = await discoverGroqChatModels(apiKey);

  const envModel = process.env.GROQ_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(options.model?.trim() ? [options.model.trim()] : []),
      ...(envModel ? [envModel] : []),
      ...discovered,
    ])
  ).slice(0, 4);

  if (candidates.length === 0) {
    throw new Error("Kunci GROQ_API_KEY tidak valid atau tidak memiliki izin akses.");
  }

  let lastError: unknown = new Error("Tidak ada model Groq yang berhasil merespons.");

  for (const candidateModel of candidates) {
    try {
      return await requestGroqOnce({
        apiKey,
        model: candidateModel,
        system: options.system,
        messages: options.messages,
        schema: options.schema,
        temperature,
        maxTokens,
        useJsonFormat: true,
      });
    } catch (err) {
      const typedErr = err as Error & { status?: number; rawBody?: string };
      if (typedErr.status === 401 || typedErr.status === 403) {
        throw new Error(
          "Kunci GROQ_API_KEY tidak valid atau tidak memiliki izin akses."
        );
      }

      if (
        typedErr.status === 400 &&
        /response_format|json_object/i.test(typedErr.rawBody || typedErr.message)
      ) {
        try {
          return await requestGroqOnce({
            apiKey,
            model: candidateModel,
            system: options.system,
            messages: options.messages,
            schema: options.schema,
            temperature,
            maxTokens,
            useJsonFormat: false,
          });
        } catch (retryErr) {
          lastError = retryErr;
          continue;
        }
      }

      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gagal mendapatkan respons valid dari Groq.");
}
