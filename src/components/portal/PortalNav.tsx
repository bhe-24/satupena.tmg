"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpenText,
  CalendarDays,
  CreditCard,
  LayoutGrid,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/portal", label: "Ringkasan", icon: LayoutGrid },
  { href: "/portal/kartu", label: "Kartu Anggota", icon: CreditCard },
  { href: "/portal/karya", label: "Karya Saya", icon: BookOpenText },
  { href: "/portal/kegiatan", label: "Kegiatan", icon: CalendarDays },
  { href: "/portal/notifikasi", label: "Notifikasi", icon: Bell },
  { href: "/portal/profil", label: "Profil", icon: Settings },
];

export function PortalNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi portal anggota"
      className="flex gap-1.5 overflow-x-auto border-b border-border pb-3 print:hidden"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/portal" ? pathname === "/portal" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-navy-900 text-white"
                : "bg-surface text-ink-muted hover:bg-surface-muted hover:text-navy-900 border border-border"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
