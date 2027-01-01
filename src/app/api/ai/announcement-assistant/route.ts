import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callGroqJson, hasGroqApiKey } from "@/lib/ai/groq";
import { ANNOUNCEMENT_CATEGORIES } from "@/types/database";

const TARGET_TYPES = [
  "ALL_MEMBERS",
  "ACTIVE_MEMBERS",
  "BOARD",
  "DIVISION",
  "EVENT_PARTICIPANTS",
] as const;

const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(8000),
      })
    )
    .min(1)
    .max(20),
  currentDraft: z
    .object({
      title: z.string().optional(),
      body: z.string().optional(),
      category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
      targetType: z.enum(TARGET_TYPES).optional(),
      isPinned: z.boolean().optional(),
      relatedPath: z.string().optional(),
    })
    .nullable()
    .optional(),
});

const scheduleSchema = z
  .object({
    hasSchedule: z.boolean().default(false),
    eventTitle: z.string().default(""),
    date: z.string().default(""),
    timeLabel: z.string().default(""),
    location: z.string().default(""),
    organizer: z.string().default("Satupena Temanggung"),
    speaker: z.string().default(""),
    officer: z.string().default(""),
    notes: z.string().default(""),
  })
  .nullable()
  .optional();

const assistantOutputSchema = z.object({
  assistantReply: z.string().min(1),
  followUpQuestions: z.array(z.string()).max(4).default([]),
  readyToPublish: z.boolean().default(false),
  draft: z.object({
    title: z.string().default(""),
    body: z.string().default(""),
    category: z.enum(ANNOUNCEMENT_CATEGORIES).default("GENERAL"),
    targetType: z.enum(TARGET_TYPES).default("ALL_MEMBERS"),
    isPinned: z.boolean().default(false),
    relatedPath: z.string().default("/portal/notifikasi"),
  }),
  schedule: scheduleSchema,
});

// Pembatasan laju sederhana per IP (30 permintaan / 10 menit)
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 30;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getTodayIndonesiaContext(): { isoDate: string; readable: string } {
  const now = new Date();
  const isoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const readable = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return { isoDate, readable };
}

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local-client";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu beberapa menit.",
      },
      { status: 429 }
    );
  }

  if (!hasGroqApiKey()) {
    return NextResponse.json(
      {
        error:
          "GROQ_API_KEY belum terpasang di server. Silakan tambahkan pada environment variable Vercel terlebih dahulu.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data tidak valid." },
      { status: 400 }
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Isian pesan asisten tidak valid." },
      { status: 400 }
    );
  }

  const { isoDate, readable } = getTodayIndonesiaContext();
  const draftContext = parsed.data.currentDraft
    ? `\n\nDRAF SAAT INI (perbarui berdasarkan jawaban terbaru pengguna, jangan hapus bagian yang masih relevan):\n${JSON.stringify(parsed.data.currentDraft, null, 2)}`
    : "";

  const systemPrompt = `Anda adalah Asisten Redaksi & Komunikasi Resmi untuk Perkumpulan Penulis Indonesia (Satupena) Kabupaten Temanggung.
Tanggal hari ini (WIB): ${readable} (${isoDate}).

TUGAS ANDA:
1. Baca pesan mentah (misalnya salinan chat WhatsApp dari Ketua Satupena atau catatan singkat pengurus).
2. Susun ulang menjadi Draf Pengumuman Resmi yang rapi, sopan, hangat, jelas, dan siap dikirim ke anggota Satupena Temanggung. Gunakan baris baru (\n) agar mudah dibaca.
3. Jika ada informasi kegiatan/rapat/acara, ekstrak jadwal lengkapnya ke objek \`schedule\`:
   - \`hasSchedule\`: true jika ada acara/rapat/jadwal; false jika hanya pengumuman umum tanpa jadwal.
   - \`date\`: format YYYY-MM-DD (hitung tanggal relatif seperti "besok", "Sabtu depan", "tgl 15" berdasarkan ${isoDate}; kosongkan "" jika benar-benar tidak diketahui).
   - \`timeLabel\`: contoh "09.00 - 11.30 WIB" (kosongkan "" jika belum disebutkan).
   - \`location\`: tempat/Zoom/tautan (kosongkan "" jika belum disebutkan).
   - \`speaker\`: nama pemateri/narasumber jika ada.
   - \`officer\`: nama petugas/moderator/MC/penanggung jawab jika ada.
4. Bersikap INTERAKTIF: bila ada informasi penting yang belum lengkap (seperti siapa pematerinya?, siapa yang bertugas sebagai moderator/MC?, pukul berapa?, di mana lokasinya?, atau target penerimanya?), ajukan 1 sampai 4 pertanyaan singkat di \`followUpQuestions\`.
   - Jika semua informasi penting sudah lengkap dan pengumuman siap diterbitkan, set \`readyToPublish: true\` dan \`followUpQuestions: []\`.
5. Pilih \`category\` dari: ${ANNOUNCEMENT_CATEGORIES.join(", ")}.
6. Pilih \`targetType\` dari: ${TARGET_TYPES.join(", ")} (default "ALL_MEMBERS", atau "BOARD" bila rapat internal pengurus).
7. Kembalikan \`relatedPath\` default "/portal/notifikasi" (atau "/kegiatan" bila relevan).${draftContext}

WAJIB kembalikan HANYA JSON valid sesuai struktur:
{
  "assistantReply": "balasan singkat dan ramah kepada pengurus",
  "followUpQuestions": ["pertanyaan 1?", "pertanyaan 2?"],
  "readyToPublish": false,
  "draft": {
    "title": "Judul pengumuman resmi",
    "body": "Isi pengumuman lengkap dan rapi dengan \\n",
    "category": "GENERAL",
    "targetType": "ALL_MEMBERS",
    "isPinned": false,
    "relatedPath": "/portal/notifikasi"
  },
  "schedule": {
    "hasSchedule": false,
    "eventTitle": "",
    "date": "",
    "timeLabel": "",
    "location": "",
    "organizer": "Satupena Temanggung",
    "speaker": "",
    "officer": "",
    "notes": ""
  }
}`;

  try {
    const { data, model } = await callGroqJson({
      system: systemPrompt,
      messages: parsed.data.messages,
      schema: assistantOutputSchema,
      temperature: 0.3,
      maxTokens: 1400,
    });

    return NextResponse.json(
      {
        ok: true,
        model,
        ...data,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menyusun pengumuman otomatis: ${err.message}`
            : "Gagal menghubungi layanan asisten penyusunan pengumuman.",
      },
      { status: 502 }
    );
  }
}
