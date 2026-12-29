"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldOff,
  Users,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import {
  listAllMembers,
  reissueMemberCard,
  renewMemberFiveYears,
  toggleMemberAdministrativeStatus,
} from "@/lib/membership/service";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import type { MemberDoc, MembershipStatus } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminAnggotaContent() {
  const { firebaseUser, profile } = useAuth();
  const [members, setMembers] = React.useState<MemberDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<MembershipStatus | "ALL">("ALL");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setMembers(await listAllMembers());
    setLoading(false);
  }, []);

  React.useEffect(() => {
    let active = true;
    listAllMembers()
      .then((list) => {
        if (active) setMembers(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRenew = async (m: MemberDoc) => {
    if (!firebaseUser) return;
    setBusyId(m.memberId);
    setMsg(null);
    try {
      const next = await renewMemberFiveYears({
        member: m,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
      });
      setMsg(`Keanggotaan ${m.memberNumber} diperpanjang hingga ${formatDateID(next)}.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAdmin = async (m: MemberDoc) => {
    if (!firebaseUser) return;
    setBusyId(m.memberId);
    setMsg(null);
    try {
      const next = await toggleMemberAdministrativeStatus({
        member: m,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
      });
      setMsg(`Status administratif ${m.memberNumber} diubah ke ${next}.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleReissue = async (m: MemberDoc) => {
    if (!firebaseUser) return;
    setBusyId(m.memberId);
    setMsg(null);
    try {
      await reissueMemberCard({
        member: m,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
      });
      setMsg(`Kartu anggota ${m.memberNumber} telah diterbitkan ulang.`);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const filtered =
    filter === "ALL"
      ? members
      : members.filter((m) => m.membershipStatus === filter);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Dashboard Admin
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Keanggotaan &amp; Kartu Digital
          </p>
          <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
            Manajemen Anggota
          </h1>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as MembershipStatus | "ALL")}
          aria-label="Filter status anggota"
          className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm"
        >
          <option value="ALL">Semua Status</option>
          {(Object.keys(MEMBERSHIP_STATUS_LABELS) as MembershipStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {MEMBERSHIP_STATUS_LABELS[st]}
              </option>
            )
          )}
        </select>
      </div>

      {msg ? <Alert variant="success">{msg}</Alert> : null}

      {loading ? (
        <LoadingState label="Memuat daftar anggota..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada anggota pada kategori ini"
          description="Setujui pengajuan dari menu Pendaftaran Anggota untuk menerbitkan nomor STP-TMG."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <Card key={m.memberId}>
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-navy-900">
                      {m.memberNumber}
                    </span>
                    <Badge
                      variant={
                        m.membershipStatus === "ACTIVE"
                          ? "success"
                          : m.membershipStatus === "EXPIRED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {MEMBERSHIP_STATUS_LABELS[m.membershipStatus]}
                    </Badge>
                    <Badge variant="neutral">
                      Admin: {m.administrativeStatus}
                    </Badge>
                  </div>
                  <h2 className="text-lg font-bold text-ink">
                    {m.fullName}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Bergabung {formatDateID(m.joinedAt)} &bull; Berlaku s.d.{" "}
                    {formatDateID(m.expiresAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === m.memberId}
                    onClick={() => handleRenew(m)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Perpanjang 5 Thn
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === m.memberId}
                    onClick={() => handleReissue(m)}
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    Terbitkan Ulang Kartu
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busyId === m.memberId}
                    onClick={() => handleToggleAdmin(m)}
                  >
                    <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                    {m.administrativeStatus === "ACTIVE"
                      ? "Nonaktifkan"
                      : "Aktifkan"}
                  </Button>
                  <Link
                    href={`/verifikasi/${encodeURIComponent(m.memberNumber)}`}
                    target="_blank"
                    className={buttonClasses({ variant: "ghost", size: "sm" })}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    QR
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminAnggotaPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminAnggotaContent />
    </ProtectedRoute>
  );
}
