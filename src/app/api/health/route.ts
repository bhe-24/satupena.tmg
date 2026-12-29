import { NextResponse } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      app: "satupena-temanggung",
      phase: "phase-1-stage-1",
      firebaseClientConfigured: isFirebaseConfigured(),
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      aiModerationConfigured: Boolean(process.env.AI_GATEWAY_API_KEY),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
