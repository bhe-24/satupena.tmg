"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  BookMarked,
  CalendarDays,
  CreditCard,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  Newspaper,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { ADMIN_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import { getAdminOverviewStats } from "@/lib/firebase/queries";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

const ADMIN_MENUS = [
  { icon: LayoutDashboard, label: "Dashboard", stage: "Aktif", href: "/admin" },
  { icon: UserCheck, label: "Pendaftaran Anggota", stage: "Aktif", href: "/admin/pendaftaran" },
  { icon: Users, label: "Manajemen Anggota", stage: "Aktif", href: "/admin/anggota" },
  { icon: CreditCard, label: "Kartu Anggota", stage: "Aktif", href: "/admin/anggota" },
  { icon: FileCheck2, label: "Moderasi Karya", stage: "Aktif", href: "/admin/moderasi" },
  { icon: Newspaper, label: "Berita", stage: "Tahap 5", href: null },
  { icon: CalendarDays, label: "Agenda", stage: "Tahap 5", href: null },
  { icon: BookMarked, label: "Direktori Buku", stage: "Tahap 5", href: null },
  { icon: ShieldCheck, label: "Struktur Organisasi", stage: "Tahap 5", href: null },
  { icon: FolderOpen, label: "Dokumentasi", stage: "Tahap 5", href: null },
  { icon: Bell, label: "Notifikasi", stage: "Tahap 5", href: null },
  { icon: Settings, label: "Pengaturan", stage: "Tahap 5", href: null },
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
    { label: "Anggota Kedaluwarsa", value: stats.expiredMembers },
    { label: "Pendaftaran Baru", value: stats.pendingApplications },
    { label: "Karya Dipublikasikan", value: stats.publishedWorks },
    { label: "Karya Pending", value: stats.pendingWorks },
    { label: "Jumlah Berita", value: stats.newsCount },
    { label: "Kegiatan Mendatang", value: stats.upcomingEvents },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
            Dashboard Administrator (Fase 1)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-navy-900">
            Ringkasan Operasional
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Statistik aktual dari Cloud Firestore &mdash; dilindungi kontrol akses
            berbasis peran (RBAC).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="gold">
            {profile ? ROLE_LABELS[profile.role] : "Admin"}
          </Badge>
          <Link
            href="/portal"
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            Portal Akun
          </Link>
        </div>
      </div>

      <Alert variant="info" className="mt-6">
        Menu <strong>Pendaftaran Anggota</strong>, <strong>Manajemen Anggota</strong>,{" "}
        <strong>Kartu Anggota</strong>, dan <strong>Moderasi Karya</strong> sudah
        aktif (Tahap 2–4). Pengelolaan konten CRUD penuh, audit log, dan siaran
        notifikasi dijadwalkan pada Tahap 5.
      </Alert>

      <section className="mt-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {statItems.map((item) => (
            <Card key={item.label}>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-ink-muted">
                  {item.label}
                </p>
                <p className="mt-2 font-serif text-3xl font-semibold text-navy-900 tabular-nums">
                  {loadingStats ? "—" : item.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold tracking-wide text-navy-900 uppercase">
          12 Menu Operasional Fase 1
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {ADMIN_MENUS.map(({ icon: Icon, label, stage, href }) => {
            const inner = (
              <Card className={href ? "transition-colors hover:border-navy-700/50" : "opacity-80"}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate text-sm font-medium text-ink">
                      {label}
                    </span>
                  </div>
                  <Badge variant={stage === "Aktif" ? "success" : "neutral"}>
                    {stage}
                  </Badge>
                </CardContent>
              </Card>
            );
            return href ? (
              <Link key={label} href={href} className="block rounded-xl">
                {inner}
              </Link>
            ) : (
              <div key={label}>{inner}</div>
            );
          })}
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
