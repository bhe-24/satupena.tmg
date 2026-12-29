"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function Footer() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  return (
    <footer
      className={cn(
        "border-t border-border bg-white/95 text-ink-muted",
        isAdmin ? "pb-3 lg:pb-0" : "pb-20 lg:pb-0"
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1.5 px-3.5 py-3 text-center text-[11px] sm:flex-row sm:px-6 sm:text-left">
        <p className="font-medium">
          &copy; 2026 Satupena Temanggung. Hak cipta dilindungi.
        </p>
        <nav
          aria-label="Tautan ringkas"
          className="flex items-center gap-2 text-[11px] font-semibold text-[#087fc3]"
        >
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
