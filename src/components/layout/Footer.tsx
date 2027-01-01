"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppMode } from "@/context/AppModeContext";
import { useLanguage } from "@/context/LanguageContext";

export function Footer() {
  const pathname = usePathname();
  const { isWeb, isMemberApp, isAdminApp } = useAppMode();
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  // Layar masuk/daftar khusus Pengurus & Admin tampil penuh tanpa footer
  if (
    pathname.startsWith("/admin/masuk") ||
    pathname.startsWith("/admin/daftar")
  ) {
    return null;
  }

  // Area Pengurus: hanya spacer tipis tepat setinggi bottom nav agar konten tidak tertutup
  if (isAdminApp || pathname.startsWith("/admin")) {
    return <div className="h-[60px] lg:hidden" aria-hidden="true" />;
  }

  // Aplikasi Umum Android: footer ringkas 1 baris dengan tahun berjalan otomatis
  if (isMemberApp) {
    return (
      <footer className="border-t border-border bg-white/95 pb-[64px] text-ink-muted">
        <div className="mx-auto max-w-6xl px-3.5 py-2.5 text-center text-[11px] font-medium">
          &copy; <span suppressHydrationWarning>{currentYear}</span> Satupena Temanggung
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-border bg-white/95 pb-[64px] text-ink-muted lg:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1.5 px-3.5 py-3 text-center text-[11px] sm:flex-row sm:px-6 sm:text-left">
        <p className="font-medium">
          &copy; <span suppressHydrationWarning>{currentYear}</span> Satupena Temanggung.{" "}
          {t.footer.rights}
        </p>
        <nav
          aria-label="Tautan ringkas"
          className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[#087fc3]"
        >
          {isWeb ? (
            <>
              <Link href="/unduh" className="hover:text-[#0756a8] hover:underline underline-offset-4">
                {t.nav.downloadApk}
              </Link>
              <span aria-hidden="true" className="text-border-strong">
                &middot;
              </span>
            </>
          ) : null}
          <Link href="/informasi" className="hover:text-[#0756a8] hover:underline underline-offset-4">
            {t.nav.info}
          </Link>
          <span aria-hidden="true" className="text-border-strong">
            &middot;
          </span>
          <Link href="/tentang" className="hover:text-[#0756a8] hover:underline underline-offset-4">
            {t.footer.about}
          </Link>
          <span aria-hidden="true" className="text-border-strong">
            &middot;
          </span>
          <Link href="/kebijakan-privasi" className="hover:text-[#0756a8] hover:underline underline-offset-4">
            {t.footer.privacy}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
