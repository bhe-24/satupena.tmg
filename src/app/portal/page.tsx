"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpenText,
  CalendarDays,
  CreditCard,
  LogOut,
  Settings,
  Shield,
  UserRound,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import {
  MEMBERSHIP_STATUS_LABELS,
  ROLE_LABELS,
  isAdminRole,
} from "@/lib/auth/permissions";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";

const PORTAL_MODULES = [
  {
    icon: CreditCard,
    title: "Kartu Anggota Digital",
    desc: "Nomor STP-TMG, masa berlaku 5 tahun, PDF, dan QR verifikasi.",
    stage: "Tahap 3",
  },
  {
    icon: BookOpenText,
    title: "Karya Saya",
    desc: "Tulis draft, kirim karya ke moderasi AI, dan kelola revisi.",
    stage: "Tahap 4",
  },
  {
    icon: CalendarDays,
    title: "Riwayat Kegiatan",
    desc: "Agenda yang Anda ikuti dan status kehadiran.",
    stage: "Tahap 2",
  },
  {
    icon: Bell,
    title: "Notifikasi",
    desc: "Pemberitahuan verifikasi anggota, moderasi karya, dan pengumuman.",
    stage: "Tahap 5",
  },
  {
    icon: Settings,
    title: "Pengaturan Akun",
    desc: "Perbarui biodata publik, nama pena, dan preferensi privasi.",
    stage: "Tahap 3",
  },
];

function PortalContent() {
  const router = useRouter();
  const { firebaseUser, profile, member, signOut } = useAuth();

  const handleLogout = async () => {
    await signOut();
    router.replace("/");
  };

  const isAdmin = isAdminRole(profile?.role);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
            Portal Pribadi
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-navy-900">
            Halo, {profile?.displayName ?? firebaseUser?.displayName ?? "Pengguna"}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {profile?.email ?? firebaseUser?.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isAdmin ? "gold" : "navy"}>
            {profile ? ROLE_LABELS[profile.role] : "Calon Anggota"}
          </Badge>
          {isAdmin ? (
            <Link
              href="/admin"
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Dashboard Admin
            </Link>
          ) : null}
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Keluar
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-navy-800" aria-hidden="true" />
              Status Keanggotaan
            </CardTitle>
            <CardDescription>
              Ringkasan identitas dan masa berlaku keanggotaan Anda di Firestore.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {member ? (
              <dl className="grid gap-4 rounded-lg border border-border bg-paper p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-muted">Nomor Anggota</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-navy-900">
                    {member.memberNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Status</dt>
                  <dd className="mt-0.5">
                    <Badge
                      variant={
                        member.membershipStatus === "ACTIVE"
                          ? "success"
                          : member.membershipStatus === "EXPIRED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {MEMBERSHIP_STATUS_LABELS[member.membershipStatus]}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Tanggal Bergabung</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink">
                    {formatDateID(member.joinedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Berlaku Hingga</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink">
                    {formatDateID(member.expiresAt)}
                  </dd>
                </div>
              </dl>
            ) : (
              <Alert variant="info" title="Akun aktif — belum terdaftar sebagai anggota resmi">
                Akun Anda sudah terhubung dengan Firebase Authentication dan
                koleksi <code>users</code>. Formulir verifikasi keanggotaan,
                penerbitan nomor anggota <code>STP-TMG-YYYY-NNNN</code>, dan
                kartu digital akan tersedia pada Tahap 3.
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Akses Cepat</CardTitle>
            <CardDescription>Jelajahi ekosistem publik</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Link href="/karya" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Jelajahi Ruang Karya
            </Link>
            <Link href="/anggota" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Direktori Anggota
            </Link>
            <Link href="/kegiatan" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Agenda Kegiatan
            </Link>
            <Link href="/perpustakaan" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Perpustakaan Digital
            </Link>
          </CardContent>
        </Card>
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold tracking-wide text-navy-900 uppercase">
          Modul Portal Anggota
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAL_MODULES.map(({ icon: Icon, title, desc, stage }) => (
            <Card key={title}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <Badge variant="neutral">{stage}</Badge>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-navy-900">
                  {title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function PortalPage() {
  return (
    <ProtectedRoute>
      <PortalContent />
    </ProtectedRoute>
  );
}
