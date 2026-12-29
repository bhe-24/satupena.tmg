import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { COLLECTIONS } from "@/lib/firebase/collections";

const SESSION_COOKIE_NAME = "satupena_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 hari

const sessionBodySchema = z.object({
  idToken: z.string().min(20),
});

function hasAdminCredentials(): boolean {
  return Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );
}

export async function POST(request: NextRequest) {
  // Periksa env vars sebelum dynamic import firebase-admin agar runtime Node tidak memicu ERR_REQUIRE_ESM saat env belum diatur
  if (!hasAdminCredentials()) {
    return NextResponse.json(
      {
        status: "admin_not_configured",
        message:
          "Kredensial Firebase Admin (server) belum diatur di environment variables.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { status: "error", message: "Format payload tidak valid." },
      { status: 400 }
    );
  }

  const parsed = sessionBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { status: "error", message: "ID token tidak valid." },
      { status: 400 }
    );
  }

  try {
    const { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } =
      await import("@/lib/firebase/admin");

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        {
          status: "admin_not_configured",
          message: "Kredensial Firebase Admin belum lengkap.",
        },
        { status: 503 }
      );
    }

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();
    if (!adminAuth || !adminDb) {
      return NextResponse.json(
        { status: "error", message: "Firebase Admin belum tersedia." },
        { status: 503 }
      );
    }

    const decoded = await adminAuth.verifyIdToken(parsed.data.idToken);
    const sessionCookie = await adminAuth.createSessionCookie(
      parsed.data.idToken,
      { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 }
    );

    const userSnap = await adminDb
      .collection(COLLECTIONS.users)
      .doc(decoded.uid)
      .get();
    const role = userSnap.exists
      ? ((userSnap.data()?.role as string) ?? "APPLICANT")
      : "APPLICANT";

    const response = NextResponse.json({
      status: "authenticated",
      uid: decoded.uid,
      role,
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch {
    return NextResponse.json(
      { status: "error", message: "Verifikasi sesi gagal atau token kedaluwarsa." },
      { status: 401 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ status: "signed_out" });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
