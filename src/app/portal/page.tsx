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
import { useAppMode } from "@/context/AppModeContext";
import {
  MEMBERSHIP_STATUS_LABELS,
  ROLE_LABELS,
  isAdminRole,
} from "@/lib/auth/permissions";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { getUserApplication } from "@/lib/membership/service";
import { submitRenewalRequest } from "@/lib/phase2/service";
import type { MembershipApplicationDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";

function PortalContent() {
  const router = useRouter();
  const { firebaseUser, profile, member, signOut, refreshProfile } = useAuth();
  const { isMemberApp } = useAppMode();
  const [application, setApplication] =
    React.useState<MembershipApplicationDoc | null>(null);
  const [renewing, setRenewing] = React.useState(false);
  const [renewalMsg, setRenewalMsg] = React.useState<string | null>(null);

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
    setRenewalMsg(null);
    try {
      await submitRenewalRequest({ member });
      await refreshProfile();
      setRenewalMsg(
        "Pengajuan perpanjangan 5 tahun (gratis) telah dikirim ke pengurus."
      );
    } catch (err) {
      setRenewalMsg(
        err instanceof Error ? err.message : "Gagal mengajukan perpanjangan."
      );
    } finally {
      setRenewing(false);
    }
  };

  const isAdmin = isAdminRole(profile?.role);
  const validity = member ? getMembershipValidityInfo(member) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Akun &amp; Kartu Digital
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
            Halo, {profile?.displayName ?? firebaseUser?.displayName ?? "Pengguna"}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-ink-muted">
            {profile?.email ?? firebaseUser?.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isAdmin ? "gold" : "navy"}>
            {profile ? ROLE_LABELS[profile.role] : "Calon Anggota"}
          </Badge>
          {isAdmin && !isMemberApp ? (
            <Link
              href="/admin"
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Panel Pengurus
            </Link>
          ) : null}
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Keluar
          </Button>
        </div>
      </div>

      <PortalNav />

      {renewalMsg ? <Alert variant="success">{renewalMsg}</Alert> : null}

      {validity?.reminderMessage ? (
        <Alert
          variant={validity.reminderWindow === "EXPIRED" ? "error" : "warning"}
          title="Pengingat Masa Berlaku Keanggotaan (90 / 30 / 7 Hari)"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{validity.reminderMessage}</span>
            {validity.canRequestRenewal && member ? (
              <Button
                size="sm"
                variant="outline"
                disabled={renewing}
                onClick={handleRequestRenewal}
                className="min-h-[42px]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Ajukan Perpanjangan (Gratis)
              </Button>
            ) : null}
          </div>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="h-4.5 w-4.5 text-navy-800" aria-hidden="true" />
            Status &amp; Kartu Keanggotaan
          </CardTitle>
          <CardDescription>
            Nomor anggota resmi, masa berlaku 5 tahun (gratis), dan akses kartu QR.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {member && validity ? (
            <>
              <dl className="grid gap-3 rounded-xl border border-border bg-paper p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-xs text-ink-muted">Nomor Anggota</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-navy-900">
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
                  <dt className="text-xs text-ink-muted">Mulai Bergabung</dt>
                  <dd className="mt-0.5 text-[14px] font-semibold text-ink">
                    {formatDateID(member.joinedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Berlaku Hingga</dt>
                  <dd className="mt-0.5 text-[14px] font-semibold text-ink">
                    {formatDateID(member.expiresAt)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/portal/kartu"
                  className={buttonClasses({
                    variant: "primary",
                    className: "min-h-[44px]",
                  })}
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Buka Kartu QR &amp; Unduh PDF
                </Link>
                {member.membershipStatus !== "PENDING_RENEWAL" &&
                validity.canRequestRenewal ? (
                  <Button
                    variant="outline"
                    disabled={renewing}
                    onClick={handleRequestRenewal}
                    className="min-h-[44px]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Ajukan Perpanjangan 5 Tahun
                  </Button>
                ) : null}
              </div>

              {member.renewalHistory && member.renewalHistory.length > 0 ? (
                <div className="border-t border-border pt-3">
                  <p className="text-xs font-bold text-ink-muted uppercase tracking-wide">
                    Riwayat Perpanjangan
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[13px] text-ink">
                    {member.renewalHistory.map((h) => (
                      <li key={h.renewalId} className="rounded-lg bg-surface-muted px-3 py-2">
                        Diperpanjang pada <strong>{formatDateID(h.renewedAt)}</strong> —
                        berlaku hingga <strong>{formatDateID(h.newExpiresAt)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : application ? (
            <div className="space-y-3">
              <Alert variant="info" title={`Pengajuan ${application.registrationNumber}`}>
                Status saat ini: <strong>{application.status}</strong>. Diajukan
                pada {formatDateID(application.submissionDate)}.
              </Alert>
              <Link
                href="/pendaftaran"
                className={buttonClasses({ variant: "outline", className: "min-h-[44px]" })}
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Lihat Detail Pendaftaran
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <Alert variant="info" title="Lengkapi pendaftaran keanggotaan">
                Akun Anda sudah aktif. Ajukan pendaftaran resmi (gratis) untuk
                mendapatkan nomor anggota <code>STP-TMG-YYYY-NNNN</code> dan kartu
                digital ber-QR berlaku 5 tahun.
              </Alert>
              <Link
                href="/pendaftaran"
                className={buttonClasses({ variant: "primary", className: "min-h-[44px]" })}
              >
                Isi Formulir Pendaftaran
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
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
