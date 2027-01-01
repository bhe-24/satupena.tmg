"use client";

import * as React from "react";
import Link from "next/link";
import { doc, updateDoc } from "firebase/firestore";
import {
  Camera,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  ShieldOff,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { MemberCard } from "@/components/membership/MemberCard";
import { useAuth } from "@/context/AuthContext";
import { getFirebaseDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { encodeImageInline } from "@/lib/media/inlineMedia";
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

const RENEWAL_STATUS_LABELS: Record<string, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

function getInitials(fullName: string): string {
  return (
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "ST"
  );
}

function AdminAnggotaContent() {
  const { firebaseUser, profile } = useAuth();
  const isSuperAdmin = profile?.role === "SUPER_ADMIN";
  const [tab, setTab] = React.useState<"ALL" | "FOLLOW_UP" | "RENEWALS">("ALL");
  const [members, setMembers] = React.useState<MemberDoc[]>([]);
  const [renewals, setRenewals] = React.useState<MembershipRenewalRequestDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<MembershipStatus | "ALL">("ALL");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  // Modal Kartu Anggota HD
  const [selectedMember, setSelectedMember] = React.useState<MemberDoc | null>(null);
  const [photoBusy, setPhotoBusy] = React.useState(false);
  const [photoMsg, setPhotoMsg] = React.useState<string | null>(null);
  const photoInputRef = React.useRef<HTMLInputElement | null>(null);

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
    setSelectedMember((prev) =>
      prev ? mList.find((m) => m.memberId === prev.memberId) ?? prev : null
    );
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
    setErr(null);
    try {
      const next = await renewMemberFiveYears({
        member: m,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
      });
      setMsg(
        `Keanggotaan ${m.memberNumber} diperpanjang 5 tahun s.d. ${formatDateID(next)}.`
      );
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memperpanjang keanggotaan.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAdmin = async (m: MemberDoc) => {
    if (!firebaseUser) return;
    setBusyId(m.memberId);
    setMsg(null);
    setErr(null);
    try {
      const next = await toggleMemberAdministrativeStatus({
        member: m,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
      });
      setMsg(
        `Status administratif ${m.memberNumber} diubah ke ${
          next === "ACTIVE" ? "Aktif" : "Nonaktif"
        }.`
      );
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengubah status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReissue = async (m: MemberDoc) => {
    if (!firebaseUser) return;
    setBusyId(m.memberId);
    setMsg(null);
    setErr(null);
    try {
      await reissueMemberCard({
        member: m,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
      });
      setMsg(`Kartu anggota ${m.memberNumber} telah diterbitkan ulang.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menerbitkan ulang kartu.");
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
    setErr(null);
    try {
      await resolveRenewalRequest({ request: req, decision, actor });
      setMsg(
        decision === "APPROVED"
          ? `Perpanjangan ${req.memberNumber} disetujui (+5 tahun, gratis).`
          : `Permintaan perpanjangan ${req.memberNumber} ditolak.`
      );
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memproses perpanjangan.");
    } finally {
      setBusyId(null);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedMember || !isSuperAdmin) return;
    const db = getFirebaseDb();
    if (!db) {
      setPhotoMsg("Koneksi database belum tersedia.");
      return;
    }

    setPhotoBusy(true);
    setPhotoMsg(null);
    try {
      const dataUrl = await encodeImageInline(file, "avatar");
      await updateDoc(doc(db, COLLECTIONS.members, selectedMember.memberId), {
        profilePhoto: dataUrl,
        updatedAt: new Date().toISOString(),
      });
      const updated = { ...selectedMember, profilePhoto: dataUrl };
      setSelectedMember(updated);
      setMembers((prev) =>
        prev.map((m) => (m.memberId === updated.memberId ? updated : m))
      );
      setPhotoMsg("Foto kartu anggota berhasil diperbarui.");
    } catch (uploadErr) {
      setPhotoMsg(
        uploadErr instanceof Error
          ? uploadErr.message
          : "Gagal memperbarui foto kartu."
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const followUpMembers = members.filter((m) => {
    const info = getMembershipValidityInfo(m);
    return info.reminderWindow !== null || info.effectiveStatus === "EXPIRED";
  });

  const pendingRenewals = renewals.filter((r) => r.status === "PENDING");
  const visibleMembers = React.useMemo(() => {
    const base =
      tab === "FOLLOW_UP"
        ? followUpMembers
        : filter === "ALL"
          ? members
          : members.filter((m) => m.membershipStatus === filter);
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.memberNumber.toLowerCase().includes(q) ||
        (m.penName?.toLowerCase().includes(q) ?? false)
    );
  }, [tab, followUpMembers, filter, members, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Keanggotaan 5 Tahun &amp; Kartu Anggota
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Manajemen Anggota &amp; Kartu
        </h1>
      </div>

      <AdminNav />

      <Alert variant="info" title="Kebijakan Keanggotaan & Cetak Kartu">
        Keanggotaan dan perpanjangan 5 tahun saat ini tetap <strong>gratis</strong>.
        {isSuperAdmin
          ? " Sebagai Super Admin, tekan tombol Kartu Anggota pada anggota untuk mengganti foto dan mengunduh file cetak bolak-balik ukuran 85,6 × 53,98 mm (600 DPI)."
          : " Admin dapat melihat pratinjau kartu bolak-balik. Unduhan file cetak kartu anggota (600 DPI) khusus Super Admin."}
      </Alert>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("ALL")}
          className={cn(
            "min-h-[38px] rounded-xl px-3.5 text-[12.5px] font-bold cursor-pointer",
            tab === "ALL"
              ? "bg-[#092f68] text-white"
              : "border border-border bg-white text-ink-muted"
          )}
        >
          Semua Anggota ({members.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("FOLLOW_UP")}
          className={cn(
            "min-h-[38px] rounded-xl px-3.5 text-[12.5px] font-bold cursor-pointer",
            tab === "FOLLOW_UP"
              ? "bg-[#092f68] text-white"
              : "border border-border bg-white text-ink-muted"
          )}
        >
          Perlu Tindak Lanjut ({followUpMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("RENEWALS")}
          className={cn(
            "min-h-[38px] rounded-xl px-3.5 text-[12.5px] font-bold cursor-pointer",
            tab === "RENEWALS"
              ? "bg-[#092f68] text-white"
              : "border border-border bg-white text-ink-muted"
          )}
        >
          Perpanjangan ({pendingRenewals.length})
        </button>
      </div>

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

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
                      <span className="font-mono text-xs font-bold text-[#092f68]">
                        {req.memberNumber}
                      </span>
                      <Badge
                        variant={
                          req.status === "PENDING"
                            ? "warning"
                            : req.status === "APPROVED"
                              ? "success"
                              : "danger"
                        }
                      >
                        {RENEWAL_STATUS_LABELS[req.status] ?? req.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[15px] font-bold text-ink">
                      {req.memberName}
                    </p>
                    <p className="text-xs text-ink-muted">
                      Berlaku s.d. {formatDateID(req.currentExpiresAt)} · Diajukan{" "}
                      {formatDateID(req.requestedAt)}
                    </p>
                  </div>
                  {req.status === "PENDING" ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === req.renewalRequestId}
                        onClick={() => void handleResolveRenewal(req, "APPROVED")}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Setujui (+5 Thn)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === req.renewalRequestId}
                        onClick={() => void handleResolveRenewal(req, "REJECTED")}
                      >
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
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, nama pena, nomor anggota..."
                aria-label="Cari anggota"
                className="flex min-h-[40px] w-full rounded-xl border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-[#092f68]"
              />
            </div>

            {tab === "ALL" ? (
              <select
                value={filter}
                onChange={(e) =>
                  setFilter(e.target.value as MembershipStatus | "ALL")
                }
                aria-label="Filter status anggota"
                className="min-h-[40px] rounded-xl border border-border-strong bg-surface px-3 text-sm"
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
            ) : null}
          </div>

          {visibleMembers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Tidak ada data anggota yang sesuai"
              description="Coba ubah kata kunci pencarian atau filter status."
            />
          ) : (
            <div className="space-y-2.5">
              {visibleMembers.map((m) => (
                <Card key={m.memberId}>
                  <CardContent className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between lg:p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      {m.profilePhoto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.profilePhoto}
                          alt={m.fullName}
                          className="h-12 w-12 shrink-0 rounded-xl border border-[#cbdceb] object-cover"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#cbdceb] bg-[#e8f2fb] text-sm font-extrabold text-[#0756a8]">
                          {getInitials(m.fullName)}
                        </span>
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                            Status Admin:{" "}
                            {m.administrativeStatus === "ACTIVE"
                              ? "Aktif"
                              : "Nonaktif"}
                          </Badge>
                        </div>
                        <h2 className="truncate text-[15px] font-bold text-ink">
                          {m.fullName}
                        </h2>
                        <p className="text-[11.5px] text-ink-muted">
                          Bergabung {formatDateID(m.joinedAt)} &bull; Berlaku s.d.{" "}
                          {formatDateID(m.expiresAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setPhotoMsg(null);
                          setSelectedMember(m);
                        }}
                        className="bg-[#092f68] hover:bg-[#072452]"
                      >
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        Kartu Anggota
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === m.memberId}
                        onClick={() => void handleRenew(m)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        +5 Thn
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === m.memberId}
                        onClick={() => void handleReissue(m)}
                      >
                        Terbitkan Ulang
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === m.memberId}
                        onClick={() => void handleToggleAdmin(m)}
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
        </>
      )}

      {/* Modal Kartu Anggota HD (Super Admin bisa ganti foto & unduh PDF/PNG bolak-balik) */}
      {selectedMember ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Kartu anggota ${selectedMember.fullName}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
        >
          <button
            type="button"
            aria-label="Tutup pratinjau kartu"
            onClick={() => setSelectedMember(null)}
            className="fixed inset-0 bg-[#082c62]/55 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-white p-4 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-extrabold text-[#092f68]">
                  Kartu Anggota — {selectedMember.fullName}
                </h2>
                <p className="font-mono text-xs text-ink-muted">
                  {selectedMember.memberNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            {isSuperAdmin ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cbdceb] bg-[#f4f8fd] px-3 py-2.5">
                <p className="text-[12px] text-ink-muted">
                  Perbarui foto potret anggota agar hasil cetak kartu anggota rapi.
                </p>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoUpload(e)}
                  className="hidden"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={photoBusy}
                  onClick={() => photoInputRef.current?.click()}
                >
                  {photoBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Ganti Foto Kartu
                </Button>
              </div>
            ) : null}

            {photoMsg ? (
              <div className="mb-3">
                <Alert variant={photoMsg.includes("berhasil") ? "success" : "error"}>
                  {photoMsg}
                </Alert>
              </div>
            ) : null}

            <MemberCard
              member={selectedMember}
              mode={isSuperAdmin ? "super-admin-print" : "admin-preview"}
            />
          </div>
        </div>
      ) : null}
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
