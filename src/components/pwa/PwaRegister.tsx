"use client";

import * as React from "react";

export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    if (process.env.NODE_ENV !== "production") {
      return;
    }
    // Registrasikan SW hanya di browser web standar
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Abaikan jika browser/WebView membatasi Service Worker
    });
  }, []);

  return null;
}
