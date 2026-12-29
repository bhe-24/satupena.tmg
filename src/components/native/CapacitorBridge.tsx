"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";

export function CapacitorBridge() {
  const router = useRouter();

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    let cleanupBack: (() => void) | undefined;

    (async () => {
      try {
        const [{ StatusBar, Style }, { App }] = await Promise.all([
          import("@capacitor/status-bar"),
          import("@capacitor/app"),
        ]);

        await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        await StatusBar.setBackgroundColor({ color: "#0756A8" }).catch(() => {});
        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

        const handle = await App.addListener("backButton", ({ canGoBack }) => {
          if (canGoBack && window.location.pathname !== "/") {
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
