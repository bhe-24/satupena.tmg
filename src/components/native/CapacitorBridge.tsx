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
    const bgColor = mode === "admin" ? "#092F68" : "#0756A8";
    const rootPath = mode === "admin" ? "/admin" : "/";

    (async () => {
      try {
        const [{ StatusBar, Style }, { App }] = await Promise.all([
          import("@capacitor/status-bar"),
          import("@capacitor/app"),
        ]);

        // StatusBar biru menyatu dengan area kamera depan (SystemBars mengelola safe-area insets)
        await StatusBar.setBackgroundColor({ color: bgColor }).catch(() => {});
        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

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
