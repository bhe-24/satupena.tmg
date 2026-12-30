"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldX,
} from "lucide-react";
import { getPublicMemberById } from "@/lib/firebase/queries";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import type { PublicMemberProfile } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

function VerifikasiKartuInner() {
  const params = useParams<{ memberNumber: string }>();
  const memberNumber = decodeURIComponent(params.memberNumber ?? "");
  const [member, setMember] = React.useState<PublicMemberProfile | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getPublicMemberById(memberNumber)
      .then((res) => {
        if (active) setMember(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [memberNumber]);

  const validity = member ? getMembershipValidityInfo(member) : null;
  const isActive = validity?.effectiveStatus === "ACTIVE";
  const joinYear = member ? new Date(member.joinedAt).getFullYear() : null;

  return (
    <div className="mx-auto max-w-lg px-3.5 py-5 sm:px-6 sm:py-10">
      <div className="mb-6 flex justify-center">
        <SatupenaLogo size={44} subtitle="Verifikasi Resmi Keanggotaan" />
      </div>

      {loading ? (
        <LoadingState label="Memverifikasi nomor anggota..." />
      ) : !member || !validity ? (
        <Card>
          <CardContent className="flex flex-col items-center p-8 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-700">
              <ShieldX className="h-7 w-7" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-extrabold text-ink">
              Nomor Anggota Tidak Ditemukan
            </h1>
            <p className="mt-2 font-mono text-sm text-ink-muted">
              {memberNumber}
            </p>
            <p className="mt-3 text-sm text-ink-muted">
              Nomor kartu ini tidak tercatat pada basis data resmi Satupena
              Temanggung. Pastikan QR Code dipindai dari kartu resmi.
            </p>
            <Link
              href="/"
              className={buttonClasses({
                variant: "outline",
                size: "sm",
                className: "mt-6",
              })}
            >
              Kembali ke Beranda
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-col items-center text-center">
              {member.profilePhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.profilePhoto}
                  alt={member.fullName}
                  className="mb-3 h-24 w-20 rounded-xl border-2 border-[#0756a8] object-cover shadow-xs"
                />
              ) : (
                <span
                  className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
                    isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {isActive ? (
                    <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-7 w-7" aria-hidden="true" />
                  )}
                </span>
              )}

              <Badge variant={isActive ? "success" : "warning"}>
                {isActive ? (
                  <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                )}
                {MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus]}
              </Badge>

              <h1 className="mt-3 text-2xl font-extrabold text-ink">
                {isActive
                  ? "Kartu Anggota Sah & Aktif"
                  : validity.effectiveStatus === "EXPIRED"
                    ? "Masa Berlaku Kedaluwarsa"
                    : "Keanggotaan Tidak Aktif"}
              </h1>
              <p className="mt-1 font-mono text-sm font-semibold text-gold-700">
                {member.memberNumber}
              </p>
            </div>

            <dl className="mt-6 space-y-3 rounded-xl border border-border bg-paper p-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Nama Lengkap</dt>
                <dd className="text-right font-semibold text-navy-900">
                  {member.fullName}
                </dd>
              </div>
              {member.penName ? (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">Nama Pena</dt>
                  <dd className="text-right text-ink">{member.penName}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Nomor Anggota</dt>
                <dd className="text-right font-mono font-semibold text-ink">
                  {member.memberNumber}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-ink-muted">Bidang</dt>
                <dd className="text-right text-ink">
                  {member.writingFields.length > 0
                    ? member.writingFields.join(", ")
                    : "Penulis"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Tahun Bergabung</dt>
                <dd className="font-mono text-ink">
                  {joinYear && Number.isFinite(joinYear) ? joinYear : "-"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Berlaku Hingga</dt>
                <dd className="text-right font-medium text-ink">
                  {formatDateID(member.expiresAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">Status</dt>
                <dd className="text-right font-bold text-ink">
                  {MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus]}
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-center text-xs text-ink-muted">
              Halaman verifikasi ini hanya menampilkan informasi publik yang
              diperlukan untuk memastikan keaslian kartu tanpa data pribadi.
            </p>

            <div className="mt-5 flex justify-center">
              <Link
                href={`/anggota/${encodeURIComponent(member.memberId)}`}
                className={buttonClasses({ variant: "outline", size: "sm" })}
              >
                Lihat Profil Publik
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}


export default function VerifikasiKartuPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <LoadingState label="Memuat halaman..." />
        </div>
      }
    >
      <VerifikasiKartuInner />
    </React.Suspense>
  );
}
