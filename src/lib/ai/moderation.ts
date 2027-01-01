import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";
import { DEFAULT_GROQ_MODEL, callGroqJson, hasGroqApiKey } from "@/lib/ai/groq";
import type { AiModerationResult } from "@/types/database";

const moderationOutputSchema = z.object({
  flagged: z
    .boolean()
    .describe(
      "True HANYA jika ada pelanggaran berat yang jelas (kata sangat kasar/vulgar, pornografi eksplisit, ujaran kebencian/SARA berat, ancaman kekerasan nyata, atau spam)."
    ),
  categories: z
    .array(
      z.enum([
        "VULGAR_LANGUAGE",
        "PROFANITY",
        "EXPLICIT_PORNOGRAPHY",
        "VERBAL_HARASSMENT",
        "INSULT_OR_DEFAMATION",
        "HATE_SPEECH",
        "OTHER_INAPPROPRIATE",
      ])
    )
    .default([])
    .describe("Kategori pelanggaran jika flagged=true; array kosong [] jika aman."),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .default(0.85)
    .describe("Tingkat keyakinan pemeriksaan antara 0 sampai 1."),
  summary: z
    .string()
    .describe(
      "Ringkasan singkat, sopan, netral dalam Bahasa Indonesia tanpa menyebut kata AI, model, atau sistem otomatis."
    ),
});

const MODERATION_SYSTEM_PROMPT = `Anda adalah peninjau awal keselamatan konten untuk ekosistem sastra resmi Satupena Kabupaten Temanggung.

PRINSIP UTAMA — LONGGAR & RAMAH DUNIA SASTRA:
Komunitas ini adalah ruang ekspresi sastra (puisi, cerpen, esai, opini, artikel, kritik sosial).
Ekspresi sastra berikut SEPENUHNYA AMAN dan WAJIB ditandai flagged=false:
- Tema drama, kesedihan, duka, amarah karakter, konflik batin, atau kisah kelam.
- Metafora, kiasan tajam, ironi, satire, kritik sosial/politik/sejarah.
- Dialog fiksi yang emosional atau memakai bahasa daerah (Jawa/Temanggung).
- Tema cinta, kerinduan, patah hati, atau romantisme yang wajar dan tidak eksplisit.
- Ejaan atau tata bahasa yang belum sempurna.

HANYA tandai flagged=true jika naskah BENAR-BENAR mengandung pelanggaran berat dan nyata:
1. Umpatan / makian / kata-kata sangat kasar atau vulgar yang ekstrem (PROFANITY / VULGAR_LANGUAGE).
2. Pornografi eksplisit atau konten seksual vulgar (EXPLICIT_PORNOGRAPHY).
3. Ujaran kebencian berat / hasutan SARA yang menyerang kelompok nyata (HATE_SPEECH).
4. Pelecehan verbal, pencemaran nama baik brutal, atau perundungan terhadap orang nyata (VERBAL_HARASSMENT / INSULT_OR_DEFAMATION).
5. Ancaman kekerasan nyata atau spam/penipuan terang-terangan (OTHER_INAPPROPRIATE).

ATURAN WAJIB:
- Bila ragu dalam konteks sastra, pilih flagged=false dengan categories=[].
- JANGAN menilai kualitas sastra atau mengusulkan revisi gaya bahasa.
- JANGAN pernah menyebut kata "AI", "model", atau "sistem otomatis" di dalam summary.
- Jika aman, isi summary singkat seperti: "Naskah aman dan siap diterbitkan."
- Kembalikan HANYA objek JSON valid dengan format persis:
{"flagged": boolean, "categories": string[], "confidence": number, "summary": string}`;

export interface ModerationOutcome {
  aiAvailable: boolean;
  decision: "AUTO_PUBLISH" | "QUEUE_EDITOR";
  result: AiModerationResult;
}

function getConfiguredGatewayModel(): string {
  return process.env.AI_MODERATION_MODEL || "google/gemini-2.5-flash";
}

function hasGatewayAuth(): boolean {
  return Boolean(
    process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
  );
}

export async function moderateWorkContent(params: {
  title: string;
  category: string;
  content: string;
}): Promise<ModerationOutcome> {
  const analyzedAt = new Date().toISOString();
  const promptText = `Kategori: ${params.category}\nJudul: ${params.title}\n\nIsi Naskah:\n${params.content}`;

  // 1. Prioritas utama: Groq (cepat & ramah sastra)
  if (hasGroqApiKey()) {
    try {
      const { data: output, model } = await callGroqJson({
        system: MODERATION_SYSTEM_PROMPT,
        messages: [{ role: "user", content: promptText }],
        schema: moderationOutputSchema,
        temperature: 0.1,
        maxTokens: 350,
        model: DEFAULT_GROQ_MODEL,
      });

      const flagged = output.flagged || output.categories.length > 0;
      const safeSummary = output.summary
        .replace(/\b(AI|model|LLM|kecerdasan buatan)\b/gi, "redaksi")
        .trim();

      return {
        aiAvailable: true,
        decision: flagged ? "QUEUE_EDITOR" : "AUTO_PUBLISH",
        result: {
          flagged,
          categories: flagged ? output.categories : [],
          confidence: output.confidence,
          summary:
            safeSummary ||
            (flagged
              ? "Naskah memerlukan peninjauan singkat dari redaksi."
              : "Naskah aman dan siap diterbitkan."),
          model: `groq:${model}`,
          analyzedAt,
        },
      };
    } catch {
      // Lanjutkan ke fallback Vercel AI Gateway bila tersedia
    }
  }

  // 2. Fallback: Vercel AI Gateway (jika dikonfigurasi)
  const gatewayModel = getConfiguredGatewayModel();
  if (hasGatewayAuth()) {
    try {
      const { output } = await generateText({
        model: gatewayModel,
        system: MODERATION_SYSTEM_PROMPT,
        prompt: promptText,
        output: Output.object({
          schema: moderationOutputSchema,
        }),
      });

      const flagged = output.flagged || output.categories.length > 0;
      const safeSummary = output.summary
        .replace(/\b(AI|model|LLM|kecerdasan buatan)\b/gi, "redaksi")
        .trim();

      return {
        aiAvailable: true,
        decision: flagged ? "QUEUE_EDITOR" : "AUTO_PUBLISH",
        result: {
          flagged,
          categories: flagged ? output.categories : [],
          confidence: output.confidence,
          summary:
            safeSummary ||
            (flagged
              ? "Naskah memerlukan peninjauan singkat dari redaksi."
              : "Naskah aman dan siap diterbitkan."),
          model: gatewayModel,
          analyzedAt,
        },
      };
    } catch {
      // Jatuh ke antrean redaksi manual
    }
  }

  // 3. Fallback aman tanpa menyebut istilah teknis apa pun
  return {
    aiAvailable: false,
    decision: "QUEUE_EDITOR",
    result: {
      flagged: true,
      categories: ["MANUAL_REVIEW_REQUIRED"],
      confidence: 0,
      summary:
        "Naskah diterima dan sedang menunggu peninjauan singkat dari redaksi.",
      model: hasGroqApiKey() ? `groq:${DEFAULT_GROQ_MODEL}` : gatewayModel,
      analyzedAt,
    },
  };
}
