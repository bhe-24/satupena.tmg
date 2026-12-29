"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  BookMarked,
  CalendarDays,
  FileCheck2,
  FolderOpen,
  History,
  LayoutDashboard,
  Newspaper,
  ScrollText,
  Settings,
  Shield,
  ShieldCheck,
  Terminal,
  UserCheck,
  Users,
} from "lucide-react";
import { useAppMode } from "@/context/AppModeContext";
import { cn } from "@/lib/utils";

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/admin/pendaftaran", label: "Pendaftaran", icon: UserCheck },
  { href: "/admin/anggota", label: "Anggota", icon: Users },
  { href: "/admin/moderasi", label: "Moderasi", icon: FileCheck2 },
  { href: "/admin/agenda", label: "Kegiatan", icon: CalendarDays },
  { href: "/admin/sertifikat", label: "Sertifikat", icon: ScrollText },
  { href: "/admin/notifikasi", label: "Pengumuman", icon: Bell },
  { href: "/admin/kontribusi", label: "Kontribusi", icon: Award },
  { href: "/admin/buku", label: "Buku & Arsip", icon: BookMarked },
  { href: "/admin/berita", label: "Berita", icon: Newspaper },
  { href: "/admin/laporan", label: "Laporan", icon: BarChart3 },
  { href: "/admin/struktur", label: "Struktur", icon: ShieldCheck },
  { href: "/admin/dokumentasi", label: "Dokumentasi", icon: FolderOpen },
  { href: "/admin/audit", label: "Audit Log", icon: History },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
  { href: "/admin/developer", label: "Developer", icon: Terminal },
];

export function AdminNav() {
  const pathname = usePathname();
  const { isAdminApp } = useAppMode();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#092f68] px-4 py-3 text-white shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
            <Shield className="h-4.5 w-4.5 text-[#f0dfb9]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-extrabold tracking-wide uppercase leading-tight">
              Panel Pengurus &amp; Developer
            </p>
            <p className="text-[11px] text-[#c8d9ef]">
              Satupena Temanggung — Operasional Phase 2
            </p>
          </div>
        </div>
        {!isAdminApp ? (
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-white/12 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/22"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Lihat Aplikasi Umum
          </Link>
        ) : null}
      </div>

      <nav
        aria-label="Navigasi pengurus dan administrator"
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
                "inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[11px] px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors",
                active
                  ? "bg-[#092f68] text-white shadow-xs"
                  : "border border-border bg-white text-ink-muted hover:border-[#b7c7df] hover:bg-[#e8eff8] hover:text-[#092f68]"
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
