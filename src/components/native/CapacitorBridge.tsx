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
        const [{ StatusBar, Style }, { SplashScreen }, { App }] =
          await Promise.all([
            import("@capacitor/status-bar"),
            import("@capacitor/splash-screen"),
            import("@capacitor/app"),
          ]);

        await StatusBar.setBackgroundColor({ color: "#0F2440" }).catch(() => {});
        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
        await SplashScreen.hide().catch(() => {});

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

      // Hook FCM Push Notification (aktif setelah google-services.json dipasang)
      try {
        const { PushNotifications } = await import(
          "@capacitor/push-notifications"
        );
        const perm = await PushNotifications.checkPermissions();
        if (perm.receive === "granted") {
          await PushNotifications.register();
        }
      } catch {
        // FCM opsional sampai konfigurasi Firebase Android ditambahkan
      }
    })();

    return () => {
      cleanupBack?.();
    };
  }, [router]);

  return null;
}
