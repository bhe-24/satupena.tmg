"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookMarked,
  CalendarDays,
  FileCheck2,
  FolderOpen,
  History,
  LayoutDashboard,
  Newspaper,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/pendaftaran", label: "Pendaftaran", icon: UserCheck },
  { href: "/admin/anggota", label: "Anggota", icon: Users },
  { href: "/admin/moderasi", label: "Moderasi", icon: FileCheck2 },
  { href: "/admin/berita", label: "Berita", icon: Newspaper },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/admin/buku", label: "Buku", icon: BookMarked },
  { href: "/admin/struktur", label: "Struktur", icon: ShieldCheck },
  { href: "/admin/dokumentasi", label: "Dokumentasi", icon: FolderOpen },
  { href: "/admin/notifikasi", label: "Notifikasi", icon: Bell },
  { href: "/admin/audit", label: "Audit Log", icon: History },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi administrator"
      className="flex gap-1.5 overflow-x-auto border-b border-border pb-3"
    >
      {ADMIN_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-navy-900 text-white"
                : "border border-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-navy-900"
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
