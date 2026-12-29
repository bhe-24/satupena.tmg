"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ClipboardCheck,
  CreditCard,
  LogOut,
  RefreshCw,
  Shield,
  UserRound,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import {
  MEMBERSHIP_STATUS_LABELS,
  ROLE_LABELS,
  isAdminRole,
} from "@/lib/auth/permissions";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import {
  getUserApplication,
  requestMemberRenewal,
} from "@/lib/membership/service";
import type { MembershipApplicationDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";

function PortalContent() {
  const router = useRouter();
  const { firebaseUser, profile, member, signOut, refreshProfile } = useAuth();
  const [application, setApplication] =
    React.useState<MembershipApplicationDoc | null>(null);
  const [renewing, setRenewing] = React.useState(false);

  React.useEffect(() => {
    if (!firebaseUser || member) return;
    let active = true;
    getUserApplication(firebaseUser.uid).then((app) => {
      if (active) setApplication(app);
    });
    return () => {
      active = false;
    };
  }, [firebaseUser, member]);

  const handleLogout = async () => {
    await signOut();
    router.replace("/");
  };

  const handleRequestRenewal = async () => {
    if (!member) return;
    setRenewing(true);
    try {
      await requestMemberRenewal(member.memberId);
      await refreshProfile();
    } finally {
      setRenewing(false);
    }
  };

  const isAdmin = isAdminRole(profile?.role);
  const validity = member ? getMembershipValidityInfo(member) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Portal Pribadi
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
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

      <PortalNav />

      {validity?.reminderMessage ? (
        <Alert
          variant={validity.reminderWindow === "EXPIRED" ? "error" : "warning"}
          title="Pengingat Masa Berlaku Keanggotaan"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{validity.reminderMessage}</span>
            {validity.canRequestRenewal && member ? (
              <Button
                size="sm"
                variant="outline"
                disabled={renewing}
                onClick={handleRequestRenewal}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Ajukan Perpanjangan
              </Button>
            ) : null}
          </div>
        </Alert>
      ) : null}

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-navy-800" aria-hidden="true" />
              Status Keanggotaan
            </CardTitle>
            <CardDescription>
              Ringkasan nomor resmi dan masa berlaku 5 tahun.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {member && validity ? (
              <>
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
                          validity.effectiveStatus === "ACTIVE"
                            ? "success"
                            : validity.effectiveStatus === "EXPIRED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus]}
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
                <Link
                  href="/portal/kartu"
                  className={buttonClasses({ variant: "primary", size: "sm" })}
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Buka Kartu Anggota Digital
                </Link>
              </>
            ) : application ? (
              <div className="space-y-3">
                <Alert variant="info" title={`Pengajuan ${application.registrationNumber}`}>
                  Status saat ini:{" "}
                  <strong>{application.status}</strong>. Diajukan pada{" "}
                  {formatDateID(application.submissionDate)}.
                </Alert>
                <Link
                  href="/pendaftaran"
                  className={buttonClasses({ variant: "outline", size: "sm" })}
                >
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  Lihat Detail Pendaftaran
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <Alert variant="info" title="Lengkapi pendaftaran keanggotaan">
                  Akun Anda sudah aktif. Ajukan pendaftaran resmi (gratis fase
                  awal) untuk mendapatkan nomor anggota{" "}
                  <code>STP-TMG-YYYY-NNNN</code> dan kartu digital ber-QR.
                </Alert>
                <Link
                  href="/pendaftaran"
                  className={buttonClasses({ variant: "primary", size: "sm" })}
                >
                  Isi Formulir Pendaftaran
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Aksi Cepat</CardTitle>
            <CardDescription>Layanan utama anggota</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Link href="/portal/karya/tulis" className={buttonClasses({ variant: "primary", size: "sm", className: "justify-start" })}>
              Tulis Karya Baru
            </Link>
            <Link href="/portal/karya" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Kelola Karya Saya
            </Link>
            <Link href="/portal/kartu" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Kartu Anggota &amp; PDF
            </Link>
            <Link href="/portal/profil" className={buttonClasses({ variant: "outline", size: "sm", className: "justify-start" })}>
              Atur Profil Publik
            </Link>
          </CardContent>
        </Card>
      </div>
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
