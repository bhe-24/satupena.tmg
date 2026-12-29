"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { detectAppMode } from "@/lib/platform";

export function CapacitorBridge() {
  const router = useRouter();

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    let cleanupBack: (() => void) | undefined;
    const mode = detectAppMode();
    const rootPath = mode === "admin" ? "/admin" : "/";

    (async () => {
      try {
        const { App } = await import("@capacitor/app");

        const handle = await App.addListener("backButton", ({ canGoBack }) => {
          if (canGoBack && window.location.pathname !== rootPath) {
            router.back();
          } else {
            void App.exitApp();
          }
        });
        cleanupBack = () => {
          void handle.remove();
        };
      } catch {
        // Abaikan bila plugin native belum tersedia pada lingkungan ini
      }
    })();

    return () => {
      cleanupBack?.();
    };
  }, [router]);

  return null;
}
