import { NextResponse } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";

export async function GET() {
  const firebaseAdminConfigured = Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );

  return NextResponse.json(
    {
      status: "ok",
      app: "satupena-temanggung",
      phase: "phase-1-complete",
      firebaseClientConfigured: isFirebaseConfigured(),
      firebaseAdminConfigured,
      aiModerationConfigured: Boolean(
        process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
      ),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
