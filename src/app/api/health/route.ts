import { NextRequest, NextResponse } from "next/server";
import { discoverGroqChatModels, hasGroqApiKey } from "@/lib/ai/groq";
import { isFirebaseConfigured } from "@/lib/firebase/config";

export async function GET(request: NextRequest) {
  const firebaseAdminConfigured = Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );
  const groqConfigured = hasGroqApiKey();
  const checkGroq = request.nextUrl.searchParams.get("checkGroq") === "1";

  let groqDiscoveredModels: string[] | undefined;
  if (checkGroq && groqConfigured) {
    const models = await discoverGroqChatModels();
    groqDiscoveredModels = models.slice(0, 5);
  }

  return NextResponse.json(
    {
      status: "ok",
      app: "satupena-temanggung",
      phase: "phase-2-active",
      firebaseClientConfigured: isFirebaseConfigured(),
      firebaseAdminConfigured,
      groqConfigured,
      ...(groqDiscoveredModels !== undefined ? { groqDiscoveredModels } : {}),
      aiModerationConfigured:
        groqConfigured ||
        Boolean(
          process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
        ),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
