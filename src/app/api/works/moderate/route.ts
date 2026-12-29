import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { moderateWorkContent } from "@/lib/ai/moderation";
import { WORK_CATEGORIES } from "@/types/database";

const moderateSchema = z.object({
  workId: z.string().optional(),
  title: z.string().trim().min(3).max(200),
  category: z.enum(WORK_CATEGORIES),
  content: z.string().trim().min(10).max(50000),
});

// Pembatasan laju sederhana per IP (15 permintaan / 10 menit)
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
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

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local-client";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak permintaan moderasi. Silakan tunggu beberapa menit.",
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format payload tidak valid." },
      { status: 400 }
    );
  }

  const parsed = moderateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Data karya tidak memenuhi syarat validasi.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const outcome = await moderateWorkContent({
    title: parsed.data.title,
    category: parsed.data.category,
    content: parsed.data.content,
  });

  return NextResponse.json(
    {
      workId: parsed.data.workId ?? null,
      aiAvailable: outcome.aiAvailable,
      decision: outcome.decision,
      aiModerationResult: outcome.result,
    },
    { status: 200 }
  );
}
