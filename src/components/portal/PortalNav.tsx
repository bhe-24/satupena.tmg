"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Bell,
  BookOpenText,
  CalendarCheck,
  LayoutGrid,
  Settings,
} from "lucide-react";
import { useNotifications } from "@/context/NotificationContext";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/portal", label: "Ringkasan & Kartu", icon: LayoutGrid },
  { href: "/portal/karya", label: "Karya Saya", icon: BookOpenText },
  { href: "/portal/kegiatan", label: "Kegiatan & Sertifikat", icon: CalendarCheck },
  { href: "/portal/notifikasi", label: "Pengumuman", icon: Bell, showBadge: true },
  { href: "/portal/kontribusi", label: "Kontribusi", icon: Award },
  { href: "/portal/profil", label: "Profil", icon: Settings },
];

export function PortalNav() {
  const pathname = usePathname();
  const { unreadCount } = useNotifications();

  return (
    <nav
      aria-label="Navigasi portal anggota"
      className="hidden gap-2 overflow-x-auto border-b border-border pb-3 no-scrollbar print:hidden lg:flex"
    >
      {ITEMS.map(({ href, label, icon: Icon, showBadge }) => {
        const active =
          href === "/portal"
            ? pathname === "/portal" || pathname.startsWith("/portal/kartu")
            : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-[11px] px-3.5 py-2 text-[13px] font-bold whitespace-nowrap transition-colors",
              active
                ? "bg-[#0756a8] text-white shadow-xs"
                : "border border-border bg-white text-ink-muted hover:border-[#cbdceb] hover:bg-[#e8f2fb] hover:text-[#0756a8]"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
            {showBadge && unreadCount > 0 ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
                  active ? "bg-white text-[#0756a8]" : "bg-[#e11d48] text-white"
                )}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
