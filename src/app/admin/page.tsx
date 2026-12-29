"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  Bell,
  BookMarked,
  CalendarDays,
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
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { ADMIN_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import { getAdminOverviewStats } from "@/lib/firebase/queries";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

const ADMIN_MENUS = [
  { icon: UserCheck, label: "Pendaftaran Anggota", href: "/admin/pendaftaran" },
  { icon: Users, label: "Anggota & Perpanjangan", href: "/admin/anggota" },
  { icon: FileCheck2, label: "Moderasi Karya", href: "/admin/moderasi" },
  { icon: CalendarDays, label: "Kegiatan & Presensi QR", href: "/admin/agenda" },
  { icon: ScrollText, label: "Sertifikat Digital", href: "/admin/sertifikat" },
  { icon: Bell, label: "Pusat Pengumuman", href: "/admin/notifikasi" },
  { icon: Award, label: "Kontribusi Anggota", href: "/admin/kontribusi" },
  { icon: BookMarked, label: "Buku & Arsip Digital", href: "/admin/buku" },
  { icon: Newspaper, label: "Kelola Berita", href: "/admin/berita" },
  { icon: BarChart3, label: "Laporan Operasional", href: "/admin/laporan" },
  { icon: ShieldCheck, label: "Struktur Pengurus", href: "/admin/struktur" },
  { icon: FolderOpen, label: "Dokumentasi", href: "/admin/dokumentasi" },
  { icon: History, label: "Audit Log", href: "/admin/audit" },
  { icon: Settings, label: "Pengaturan Sistem", href: "/admin/pengaturan" },
  { icon: Terminal, label: "Konsol Developer", href: "/admin/developer" },
];

type StatsState = Awaited<ReturnType<typeof getAdminOverviewStats>>;

function AdminContent() {
  const { profile } = useAuth();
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

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Satupena Pengurus · Phase 2
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
            Ringkasan Operasional
          </h1>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Statistik aktual dari Cloud Firestore &mdash; khusus pengurus, admin, dan developer.
          </p>
        </div>
        <Badge variant="gold">
          {profile ? ROLE_LABELS[profile.role] : "Pengurus"}
        </Badge>
      </div>

      <AdminNav />

      <section>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {statItems.map((item) => (
            <Card key={item.label}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-ink-muted">{item.label}</p>
                <p className="mt-1.5 text-2xl font-extrabold text-[#092f68] tabular-nums sm:text-3xl">
                  {loadingStats ? "—" : item.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-extrabold tracking-wide text-[#092f68] uppercase">
          Seluruh Modul Operasional &amp; Developer
        </h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {ADMIN_MENUS.map(({ icon: Icon, label, href }) => (
            <Link key={label} href={href} className="block rounded-xl">
              <Card className="transition-colors hover:border-[#092f68]/40">
                <CardContent className="flex items-center gap-3 p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8eff8] text-[#092f68]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate text-[13px] font-bold text-ink">
                    {label}
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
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
