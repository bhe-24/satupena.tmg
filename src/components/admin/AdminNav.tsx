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
  type LucideIcon,
} from "lucide-react";
import { useAppMode } from "@/context/AppModeContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: readonly UserRole[];
}

const ADMIN_ALL: readonly UserRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "EDITOR",
  "CONTENT_MANAGER",
];
const ADMIN_ONLY: readonly UserRole[] = ["SUPER_ADMIN", "ADMIN"];
const EDITOR_UP: readonly UserRole[] = ["SUPER_ADMIN", "ADMIN", "EDITOR"];
const CONTENT_UP: readonly UserRole[] = ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"];

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, roles: ADMIN_ALL },
  { href: "/admin/pendaftaran", label: "Pendaftaran", icon: UserCheck, roles: ADMIN_ONLY },
  { href: "/admin/anggota", label: "Anggota & Kartu", icon: Users, roles: ADMIN_ONLY },
  { href: "/admin/moderasi", label: "Moderasi", icon: FileCheck2, roles: EDITOR_UP },
  { href: "/admin/agenda", label: "Kegiatan", icon: CalendarDays, roles: CONTENT_UP },
  { href: "/admin/sertifikat", label: "Sertifikat", icon: ScrollText, roles: CONTENT_UP },
  { href: "/admin/notifikasi", label: "Pengumuman", icon: Bell, roles: CONTENT_UP },
  { href: "/admin/kontribusi", label: "Kontribusi", icon: Award, roles: CONTENT_UP },
  { href: "/admin/buku", label: "Buku & Arsip", icon: BookMarked, roles: CONTENT_UP },
  { href: "/admin/berita", label: "Berita", icon: Newspaper, roles: CONTENT_UP },
  { href: "/admin/laporan", label: "Laporan", icon: BarChart3, roles: ADMIN_ONLY },
  { href: "/admin/struktur", label: "Struktur", icon: ShieldCheck, roles: CONTENT_UP },
  { href: "/admin/dokumentasi", label: "Dokumentasi", icon: FolderOpen, roles: CONTENT_UP },
  { href: "/admin/audit", label: "Audit Log", icon: History, roles: ADMIN_ONLY },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings, roles: ADMIN_ONLY },
  { href: "/admin/developer", label: "Developer", icon: Terminal, roles: ADMIN_ONLY },
];

export function AdminNav() {
  const pathname = usePathname();
  const { isAdminApp } = useAppMode();
  const { profile } = useAuth();
  const { pendingModerationCount } = useNotifications();

  const role = profile?.role;
  const visibleItems = role
    ? ADMIN_NAV_ITEMS.filter((item) => item.roles.includes(role))
    : ADMIN_NAV_ITEMS;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* Banner gelap hanya tampil di desktop agar tidak dobel dengan header navy di HP */}
      <div className="hidden flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#092f68] px-4 py-3 text-white shadow-xs lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
            <Shield className="h-4.5 w-4.5 text-[#f0dfb9]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-extrabold tracking-wide uppercase leading-tight">
              Panel Pengurus &amp; Administrator
            </p>
            <p className="text-[11px] text-[#c8d9ef]">
              Satupena Temanggung — Operasional Organisasi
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
        className="flex gap-1.5 overflow-x-auto border-b border-border pb-2.5 no-scrollbar"
      >
        {visibleItems.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          const showModBadge =
            href === "/admin/moderasi" && pendingModerationCount > 0;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors",
                active
                  ? "bg-[#092f68] text-white shadow-xs"
                  : "border border-border bg-white text-ink-muted hover:border-[#b7c7df] hover:bg-[#e8eff8] hover:text-[#092f68]"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
              {showModBadge ? (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
                  {pendingModerationCount > 99 ? "99+" : pendingModerationCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
