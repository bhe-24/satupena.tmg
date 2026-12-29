"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppMode } from "@/context/AppModeContext";

/**
 * Mengunci aplikasi Android "Satupena Pengurus" agar tidak pernah keluar
 * atau nyasar ke halaman aplikasi publik.
 */
export function AppModeGuard() {
  const { isAdminApp } = useAppMode();
  const pathname = usePathname();
  const router = useRouter();

  React.useEffect(() => {
    if (isAdminApp && !pathname.startsWith("/admin")) {
      router.replace("/admin");
    }
  }, [isAdminApp, pathname, router]);

  return null;
}
