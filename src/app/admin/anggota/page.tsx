"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldOff,
  Users,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  listAllMembers,
  reissueMemberCard,
  renewMemberFiveYears,
  toggleMemberAdministrativeStatus,
} from "@/lib/membership/service";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { listRenewalRequests, resolveRenewalRequest } from "@/lib/phase2/service";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import type {
  MemberDoc,
  MembershipRenewalRequestDoc,
  MembershipStatus,
} from "@/types/database";
import { cn, formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminAnggotaContent() {
  const { firebaseUser, profile } = useAuth();
  const [tab, setTab] = React.useState<"ALL" | "FOLLOW_UP" | "RENEWALS">("ALL");
  const [members, setMembers] = React.useState<MemberDoc[]>([]);
  const [renewals, setRenewals] = React.useState<MembershipRenewalRequestDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<MembershipStatus | "ALL">("ALL");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  const load = React.useCallback(async () => {
    const [mList, rList] = await Promise.all([
      listAllMembers().catch(() => []),
      listRenewalRequests().catch(() => []),
    ]);
    setMembers(mList);
    setRenewals(rList);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      listAllMembers().catch(() => []),
      listRenewalRequests().catch(() => []),
    ])
      .then(([mList, rList]) => {
        if (!active) return;
        setMembers(mList);
        setRenewals(rList);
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
      setMsg(`Keanggotaan ${m.memberNumber} diperpanjang 5 tahun s.d. ${formatDateID(next)}.`);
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

  const handleResolveRenewal = async (
    req: MembershipRenewalRequestDoc,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(req.renewalRequestId);
    setMsg(null);
    try {
      await resolveRenewalRequest({ request: req, decision, actor });
      setMsg(
        decision === "APPROVED"
          ? `Perpanjangan ${req.memberNumber} disetujui (+5 tahun, gratis).`
          : `Permintaan perpanjangan ${req.memberNumber} ditolak.`
      );
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const followUpMembers = members.filter((m) => {
    const info = getMembershipValidityInfo(m);
    return info.reminderWindow !== null || info.effectiveStatus === "EXPIRED";
  });

  const pendingRenewals = renewals.filter((r) => r.status === "PENDING");
  const visibleMembers =
    tab === "FOLLOW_UP"
      ? followUpMembers
      : filter === "ALL"
        ? members
        : members.filter((m) => m.membershipStatus === filter);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Keanggotaan 5 Tahun &amp; Perpanjangan
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Manajemen Anggota
        </h1>
      </div>

      <AdminNav />

      <Alert variant="info" title="Kebijakan Biaya Keanggotaan">
        Keanggotaan dan perpanjangan 5 tahun saat ini tetap <strong>GRATIS</strong>.
        Data anggota yang kedaluwarsa tidak dihapus otomatis dan seluruh perubahan
        status tercatat di Audit Log.
      </Alert>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("ALL")}
          className={cn(
            "min-h-[40px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "ALL" ? "bg-[#092f68] text-white" : "border border-border bg-white text-ink-muted"
          )}
        >
          Semua Anggota ({members.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("FOLLOW_UP")}
          className={cn(
            "min-h-[40px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "FOLLOW_UP" ? "bg-[#092f68] text-white" : "border border-border bg-white text-ink-muted"
          )}
        >
          Perlu Tindak Lanjut ({followUpMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("RENEWALS")}
          className={cn(
            "min-h-[40px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "RENEWALS" ? "bg-[#092f68] text-white" : "border border-border bg-white text-ink-muted"
          )}
        >
          Permintaan Perpanjangan ({pendingRenewals.length})
        </button>
      </div>

      {msg ? <Alert variant="success">{msg}</Alert> : null}

      {loading ? (
        <LoadingState label="Memuat data anggota..." />
      ) : tab === "RENEWALS" ? (
        renewals.length === 0 ? (
          <EmptyState
            icon={RefreshCw}
            title="Belum ada permintaan perpanjangan"
            description="Pengajuan perpanjangan dari portal anggota akan tampil di sini."
          />
        ) : (
          <div className="space-y-3">
            {renewals.map((req) => (
              <Card key={req.renewalRequestId}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#092f68]">{req.memberNumber}</span>
                      <Badge variant={req.status === "PENDING" ? "warning" : req.status === "APPROVED" ? "success" : "danger"}>
                        {req.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[15px] font-bold text-ink">{req.memberName}</p>
                    <p className="text-xs text-ink-muted">
                      Berlaku s.d. {formatDateID(req.currentExpiresAt)} · Diajukan {formatDateID(req.requestedAt)}
                    </p>
                  </div>
                  {req.status === "PENDING" ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busyId === req.renewalRequestId} onClick={() => void handleResolveRenewal(req, "APPROVED")}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Setujui (+5 Thn)
                      </Button>
                      <Button size="sm" variant="outline" disabled={busyId === req.renewalRequestId} onClick={() => void handleResolveRenewal(req, "REJECTED")}>
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Tolak
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : (
        <>
          {tab === "ALL" ? (
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as MembershipStatus | "ALL")}
              aria-label="Filter status anggota"
              className="min-h-[42px] rounded-xl border border-border-strong bg-surface px-3 text-sm"
            >
              <option value="ALL">Semua Status</option>
              {(Object.keys(MEMBERSHIP_STATUS_LABELS) as MembershipStatus[]).map((st) => (
                <option key={st} value={st}>{MEMBERSHIP_STATUS_LABELS[st]}</option>
              ))}
            </select>
          ) : null}

          {visibleMembers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Tidak ada data anggota pada tab ini"
              description="Semua anggota aktif masih memiliki masa berlaku aman."
            />
          ) : (
            <div className="space-y-3">
              {visibleMembers.map((m) => (
                <Card key={m.memberId}>
                  <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-navy-900">{m.memberNumber}</span>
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
                        <Badge variant="neutral">Admin: {m.administrativeStatus}</Badge>
                      </div>
                      <h2 className="text-base font-bold text-ink">{m.fullName}</h2>
                      <p className="text-xs text-ink-muted">
                        Bergabung {formatDateID(m.joinedAt)} &bull; Berlaku s.d. {formatDateID(m.expiresAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" disabled={busyId === m.memberId} onClick={() => void handleRenew(m)}>
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Perpanjang 5 Thn
                      </Button>
                      <Button size="sm" variant="outline" disabled={busyId === m.memberId} onClick={() => void handleReissue(m)}>
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        Terbitkan Ulang
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busyId === m.memberId} onClick={() => void handleToggleAdmin(m)}>
                        <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                        {m.administrativeStatus === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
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
        </>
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
