"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppMode } from "@/context/AppModeContext";

export function Footer() {
  const pathname = usePathname();
  const { isWeb, isMemberApp, isAdminApp } = useAppMode();

  // Jangan tampilkan footer website di dalam aplikasi Android maupun layar login/daftar pengurus
  if (
    isMemberApp ||
    isAdminApp ||
    pathname.startsWith("/admin/masuk") ||
    pathname.startsWith("/admin/daftar")
  ) {
    return null;
  }

  return (
    <footer className="border-t border-border bg-white/95 pb-20 text-ink-muted lg:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1.5 px-3.5 py-3 text-center text-[11px] sm:flex-row sm:px-6 sm:text-left">
        <p className="font-medium">
          &copy; 2026 Satupena Temanggung. Hak cipta dilindungi.
        </p>
        <nav
          aria-label="Tautan ringkas"
          className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[#087fc3]"
        >
          {isWeb ? (
            <>
              <Link href="/unduh" className="hover:text-[#0756a8] hover:underline underline-offset-4">
                Unduh APK
              </Link>
              <span aria-hidden="true" className="text-border-strong">
                &middot;
              </span>
            </>
          ) : null}
          <Link href="/informasi" className="hover:text-[#0756a8] hover:underline underline-offset-4">
            Informasi
          </Link>
          <span aria-hidden="true" className="text-border-strong">
            &middot;
          </span>
          <Link href="/tentang" className="hover:text-[#0756a8] hover:underline underline-offset-4">
            Tentang
          </Link>
          <span aria-hidden="true" className="text-border-strong">
            &middot;
          </span>
          <Link href="/kebijakan-privasi" className="hover:text-[#0756a8] hover:underline underline-offset-4">
            Privasi
          </Link>
        </nav>
      </div>
    </footer>
  );
}
