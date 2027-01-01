"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  Bell,
  BookMarked,
  CalendarDays,
  CreditCard,
  FileCheck2,
  FolderOpen,
  History,
  Newspaper,
  ScrollText,
  Settings,
  ShieldCheck,
  Terminal,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { ADMIN_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import { getAdminOverviewStats } from "@/lib/firebase/queries";
import type { UserRole } from "@/types/database";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

interface AdminModuleItem {
  icon: LucideIcon;
  label: string;
  desc: string;
  href: string;
  roles: readonly UserRole[];
}

interface AdminModuleGroup {
  title: string;
  items: AdminModuleItem[];
}

const ADMIN_ONLY: readonly UserRole[] = ["SUPER_ADMIN", "ADMIN"];
const EDITOR_UP: readonly UserRole[] = ["SUPER_ADMIN", "ADMIN", "EDITOR"];
const CONTENT_UP: readonly UserRole[] = ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"];

const MODULE_GROUPS: AdminModuleGroup[] = [
  {
    title: "Keanggotaan & Kartu Anggota",
    items: [
      {
        icon: UserCheck,
        label: "Pendaftaran Anggota",
        desc: "Verifikasi & setujui calon anggota baru",
        href: "/admin/pendaftaran",
        roles: ADMIN_ONLY,
      },
      {
        icon: Users,
        label: "Anggota & Perpanjangan",
        desc: "Kelola status aktif & kartu 5 tahun",
        href: "/admin/anggota",
        roles: ADMIN_ONLY,
      },
      {
        icon: Award,
        label: "Kontribusi Anggota",
        desc: "Catat kiprah dan peran anggota",
        href: "/admin/kontribusi",
        roles: CONTENT_UP,
      },
    ],
  },
  {
    title: "Kegiatan, Karya & Publikasi",
    items: [
      {
        icon: FileCheck2,
        label: "Moderasi Karya",
        desc: "Tinjau naskah sebelum diterbitkan",
        href: "/admin/moderasi",
        roles: EDITOR_UP,
      },
      {
        icon: CalendarDays,
        label: "Kegiatan & Presensi",
        desc: "Kelola agenda, peserta, dan daftar hadir",
        href: "/admin/agenda",
        roles: CONTENT_UP,
      },
      {
        icon: ScrollText,
        label: "Sertifikat Digital",
        desc: "Terbitkan sertifikat & kode verifikasi",
        href: "/admin/sertifikat",
        roles: CONTENT_UP,
      },
      {
        icon: Bell,
        label: "Pusat Pengumuman",
        desc: "Kirim pengumuman resmi ke anggota",
        href: "/admin/notifikasi",
        roles: CONTENT_UP,
      },
      {
        icon: BookMarked,
        label: "Buku & Arsip Digital",
        desc: "Kelola buku terbitan dan arsip publik",
        href: "/admin/buku",
        roles: CONTENT_UP,
      },
      {
        icon: Newspaper,
        label: "Kelola Berita",
        desc: "Terbitkan kabar dan liputan komunitas",
        href: "/admin/berita",
        roles: CONTENT_UP,
      },
      {
        icon: ShieldCheck,
        label: "Struktur Pengurus",
        desc: "Perbarui susunan kepengurusan",
        href: "/admin/struktur",
        roles: CONTENT_UP,
      },
      {
        icon: FolderOpen,
        label: "Dokumentasi",
        desc: "Kelola galeri kegiatan & linimasa",
        href: "/admin/dokumentasi",
        roles: CONTENT_UP,
      },
    ],
  },
  {
    title: "Administrator & Sistem",
    items: [
      {
        icon: BarChart3,
        label: "Laporan Operasional",
        desc: "Ringkasan statistik & ekspor CSV/PDF",
        href: "/admin/laporan",
        roles: ADMIN_ONLY,
      },
      {
        icon: History,
        label: "Audit Log",
        desc: "Riwayat tindakan pengurus & keamanan",
        href: "/admin/audit",
        roles: ADMIN_ONLY,
      },
      {
        icon: Settings,
        label: "Pengaturan & Kode Undangan",
        desc: "Profil organisasi, izin & kode Admin",
        href: "/admin/pengaturan",
        roles: ADMIN_ONLY,
      },
      {
        icon: Terminal,
        label: "Konsol Developer",
        desc: "Status sistem dan tautan APK resmi",
        href: "/admin/developer",
        roles: ADMIN_ONLY,
      },
    ],
  },
];

type StatsState = Awaited<ReturnType<typeof getAdminOverviewStats>>;

function AdminContent() {
  const { profile } = useAuth();
  const isSuperAdmin = profile?.role === "SUPER_ADMIN";
  const [stats, setStats] = React.useState<StatsState>({
    totalMembers: 0,
    activeMembers: 0,
    expiredMembers: 0,
    pendingApplications: 0,
    publishedWorks: 0,
    pendingWorks: 0,
    newsCount: 0,
    upcomingEvents: 0,
  });
  const [loadingStats, setLoadingStats] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getAdminOverviewStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const statItems = [
    { label: "Total Anggota", value: stats.totalMembers },
    { label: "Anggota Aktif", value: stats.activeMembers },
    { label: "Kedaluwarsa", value: stats.expiredMembers },
    { label: "Pendaftaran Baru", value: stats.pendingApplications },
    { label: "Karya Terbit", value: stats.publishedWorks },
    { label: "Karya Pending", value: stats.pendingWorks },
    { label: "Jumlah Berita", value: stats.newsCount },
    { label: "Kegiatan", value: stats.upcomingEvents },
  ];

  const role = profile?.role;
  const visibleGroups = MODULE_GROUPS.map((group) => ({
    ...group,
    items: role ? group.items.filter((item) => item.roles.includes(role)) : group.items,
  })).filter((group) => group.items.length > 0);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-3.5 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      {/* Strip ringkas peran di mobile; judul penuh di desktop */}
      <div className="flex items-center justify-between gap-2 lg:items-end">
        <div className="min-w-0">
          <div className="hidden lg:block">
            <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
              Satupena Pengurus
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-ink">
              Ringkasan Operasional
            </h1>
          </div>
          <p className="truncate text-[13px] font-medium text-ink-muted lg:mt-0.5">
            Halo,{" "}
            <strong className="text-ink">
              {profile?.displayName || "Pengurus"}
            </strong>{" "}
            — data langsung dari sistem Satupena.
          </p>
        </div>
        <Badge variant="gold" className="shrink-0">
          {profile ? ROLE_LABELS[profile.role] : "Pengurus"}
        </Badge>
      </div>

      <AdminNav />

      {/* Shortcut cetak kartu anggota HD khusus Super Admin */}
      {isSuperAdmin ? (
        <Link
          href="/admin/anggota"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#092f68]/20 bg-gradient-to-r from-[#092f68] to-[#0756a8] p-4 text-white shadow-sm transition-opacity hover:opacity-95"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <CreditCard className="h-5 w-5 text-[#f0dfb9]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-extrabold leading-tight">
                Cetak Kartu Anggota HD
              </p>
              <p className="mt-0.5 truncate text-[12px] text-[#dbeeff]">
                Buka daftar anggota untuk mengunduh kartu bolak-balik ukuran 85,6 × 53,98 mm (600 DPI).
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-[#092f68]">
            Buka
          </span>
        </Link>
      ) : null}

      <section>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
          {statItems.map((item) => (
            <Card key={item.label}>
              <CardContent className="p-3.5 sm:p-4">
                <p className="text-[11.5px] font-medium text-ink-muted sm:text-xs">
                  {item.label}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#092f68] tabular-nums sm:mt-1.5 sm:text-3xl">
                  {loadingStats ? "—" : item.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="space-y-5">
        {visibleGroups.map((group) => (
          <section key={group.title} className="space-y-2.5">
            <h2 className="text-[12px] font-extrabold tracking-wide text-[#092f68] uppercase">
              {group.title}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map(({ icon: Icon, label, desc, href }) => (
                <Link key={href} href={href} className="block rounded-xl">
                  <Card className="h-full transition-colors hover:border-[#092f68]/45">
                    <CardContent className="flex items-start gap-3 p-3.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8eff8] text-[#092f68]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-ink">
                          {label}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11.5px] text-ink-muted">
                          {desc}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <ProtectedRoute allowedRoles={ADMIN_ROLES}>
      <AdminContent />
    </ProtectedRoute>
  );
}
