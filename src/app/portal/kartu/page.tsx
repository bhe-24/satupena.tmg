"use client";

import * as React from "react";
import Link from "next/link";
import { CreditCard } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { MemberCard } from "@/components/membership/MemberCard";
import { useAuth } from "@/context/AuthContext";
import { formatDateID } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/Button";

function KartuContent() {
  const { member, profile } = useAuth();
  const cardMode =
    profile?.role === "SUPER_ADMIN"
      ? "super-admin-print"
      : profile?.role === "ADMIN"
        ? "admin-preview"
        : "member-digital";

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="hidden print:hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Identitas Resmi
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Kartu Anggota Digital
        </h1>
      </div>

      <PortalNav />

      {!member ? (
        <EmptyState
          icon={CreditCard}
          title="Kartu anggota belum diterbitkan"
          description="Kartu anggota digital dengan nomor resmi STP-TMG dan QR verifikasi akan diterbitkan setelah pendaftaran Anda disetujui administrator."
          action={
            <Link
              href="/pendaftaran"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Ajukan Pendaftaran
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <MemberCard member={member} mode={cardMode} />

          <Card className="print:hidden">
            <CardHeader>
              <CardTitle>Riwayat Perpanjangan</CardTitle>
            </CardHeader>
            <CardContent>
              {!member.renewalHistory || member.renewalHistory.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  Belum ada riwayat perpanjangan. Masa berlaku keanggotaan Anda
                  pertama kali dihitung 5 tahun sejak{" "}
                  {formatDateID(member.joinedAt)}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-ink-muted">
                      <tr>
                        <th className="py-2 pr-4 font-medium">Tanggal</th>
                        <th className="py-2 pr-4 font-medium">Berlaku Sebelumnya</th>
                        <th className="py-2 font-medium">Berlaku Baru</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {member.renewalHistory.map((r) => (
                        <tr key={r.renewalId}>
                          <td className="py-2.5 pr-4">{formatDateID(r.renewedAt)}</td>
                          <td className="py-2.5 pr-4">{formatDateID(r.previousExpiresAt)}</td>
                          <td className="py-2.5 font-medium text-emerald-700">
                            {formatDateID(r.newExpiresAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function PortalKartuPage() {
  return (
    <ProtectedRoute>
      <KartuContent />
    </ProtectedRoute>
  );
}
