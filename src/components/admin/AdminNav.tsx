"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  BookMarked,
  CalendarDays,
  FileCheck2,
  FolderOpen,
  History,
  LayoutDashboard,
  Newspaper,
  Settings,
  Shield,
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#092f68] px-4 py-3 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
            <Shield className="h-4 w-4 text-[#f0dfb9]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-extrabold tracking-wide uppercase leading-tight">
              Panel Administrasi
            </p>
            <p className="text-[11px] text-[#c8d9ef]">
              Satupena Temanggung
            </p>
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-white/12 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/22"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Beranda
        </Link>
      </div>

      <nav
        aria-label="Navigasi administrator"
        className="flex gap-1.5 overflow-x-auto border-b border-border pb-3 no-scrollbar"
      >
        {ADMIN_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-[11px] px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors",
                active
                  ? "bg-[#0756a8] text-white shadow-xs"
                  : "border border-border bg-white text-ink-muted hover:border-[#cbdceb] hover:bg-[#e8f2fb] hover:text-[#0756a8]"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
