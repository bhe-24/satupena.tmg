import "server-only";

import type { z } from "zod";

export const DEFAULT_GROQ_MODEL =
  process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
const FALLBACK_GROQ_MODEL = "llama-3.1-8b-instant";
const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

export interface GroqMessage {
  role: "user" | "assistant";
  content: string;
}

export function hasGroqApiKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function requestGroqOnce<T>(params: {
  apiKey: string;
  model: string;
  system: string;
  messages: GroqMessage[];
  schema: z.ZodType<T>;
  temperature: number;
  maxTokens: number;
}): Promise<{ data: T; model: string }> {
  const response = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: [{ role: "system", content: params.system }, ...params.messages],
      response_format: { type: "json_object" },
      temperature: params.temperature,
      max_tokens: params.maxTokens,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Groq HTTP ${response.status}: ${errText.slice(0, 200) || response.statusText}`
    );
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
    model?: string;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("Respons Groq kosong.");
  }

  const cleaned = stripJsonCodeFence(content);
  const parsedJson: unknown = JSON.parse(cleaned);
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

  const primaryModel = options.model?.trim() || DEFAULT_GROQ_MODEL;
  const temperature = options.temperature ?? 0.2;
  const maxTokens = options.maxTokens ?? 1024;

  try {
    return await requestGroqOnce({
      apiKey,
      model: primaryModel,
      system: options.system,
      messages: options.messages,
      schema: options.schema,
      temperature,
      maxTokens,
    });
  } catch (primaryErr) {
    if (primaryModel === FALLBACK_GROQ_MODEL) {
      throw primaryErr;
    }
    return await requestGroqOnce({
      apiKey,
      model: FALLBACK_GROQ_MODEL,
      system: options.system,
      messages: options.messages,
      schema: options.schema,
      temperature,
      maxTokens,
    });
  }
}
