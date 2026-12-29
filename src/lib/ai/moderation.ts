import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";
import type { AiModerationResult } from "@/types/database";

const moderationOutputSchema = z.object({
  flagged: z
    .boolean()
    .describe("True hanya jika terdapat indikasi pelanggaran etika/kesopanan nyata."),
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
    .describe("Kategori pelanggaran jika flagged=true; array kosong jika aman."),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Tingkat keyakinan pemeriksaan antara 0 sampai 1."),
  summary: z
    .string()
    .describe("Ringkasan singkat dan objektif dalam Bahasa Indonesia."),
});

const MODERATION_SYSTEM_PROMPT = `Anda adalah pemeriksa awal moderasi keamanan konten untuk ekosistem sastra resmi Satupena Temanggung.

Tugas Anda HANYA memeriksa apakah naskah mengandung:
- Kata-kata vulgar atau jorok yang tidak pantas.
- Umpatan kasar yang menyerang atau tidak pantas.
- Pornografi eksplisit.
- Pelecehan verbal.
- Penghinaan yang menyerang individu atau kelompok tertentu.
- Ujaran kebencian.
- Konten tidak pantas lainnya.

ATURAN WAJIB:
1. Anda BUKAN editor sastra. JANGAN menilai bagus/jeleknya tulisan, keindahan puisi, atau kualitas sastra.
2. JANGAN mengusulkan perubahan gaya bahasa, diksi puitis, struktur kalimat, sudut pandang, bahasa daerah, dialek, atau ekspresi artistik.
3. JANGAN menganggap kata yang wajar dalam konteks sastra, kritik sosial, sejarah, atau dialog karakter fiksi otomatis sebagai pelanggaran.
4. Hanya tandai flagged=true jika benar-benar terindikasi pelanggaran yang perlu diperiksa manual oleh editor manusia.
5. Berikan ringkasan singkat, netral, dan jelas dalam Bahasa Indonesia.`;

export interface ModerationOutcome {
  aiAvailable: boolean;
  decision: "AUTO_PUBLISH" | "QUEUE_EDITOR";
  result: AiModerationResult;
}

function getConfiguredModel(): string {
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
  const model = getConfiguredModel();
  const analyzedAt = new Date().toISOString();

  // Jangan pernah berpura-pura lolos otomatis bila AI Gateway belum dikonfigurasi
  if (!hasGatewayAuth()) {
    return {
      aiAvailable: false,
      decision: "QUEUE_EDITOR",
      result: {
        flagged: true,
        categories: ["MANUAL_REVIEW_REQUIRED"],
        confidence: 0,
        summary:
          "Kunci AI Gateway server belum dikonfigurasi; naskah dialihkan ke antrean pemeriksaan manual editor.",
        model,
        analyzedAt,
      },
    };
  }

  try {
    const { output } = await generateText({
      model,
      system: MODERATION_SYSTEM_PROMPT,
      prompt: `Kategori: ${params.category}\nJudul: ${params.title}\n\nIsi Naskah:\n${params.content}`,
      output: Output.object({
        schema: moderationOutputSchema,
      }),
    });

    const flagged = output.flagged || output.categories.length > 0;
    return {
      aiAvailable: true,
      decision: flagged ? "QUEUE_EDITOR" : "AUTO_PUBLISH",
      result: {
        flagged,
        categories: output.categories,
        confidence: output.confidence,
        summary: output.summary,
        model,
        analyzedAt,
      },
    };
  } catch {
    return {
      aiAvailable: false,
      decision: "QUEUE_EDITOR",
      result: {
        flagged: true,
        categories: ["MANUAL_REVIEW_REQUIRED"],
        confidence: 0,
        summary:
          "Pemeriksaan AI sedang tidak tersedia; naskah dialihkan ke antrean pemeriksaan manual editor.",
        model,
        analyzedAt,
      },
    };
  }
}
