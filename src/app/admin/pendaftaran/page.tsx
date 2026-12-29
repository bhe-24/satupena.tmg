"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ClipboardCheck, Loader2, XCircle } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import {
  approveMembershipApplication,
  listAllApplications,
  updateApplicationStatus,
} from "@/lib/membership/service";
import type { MembershipApplicationDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminPendaftaranContent() {
  const { firebaseUser, profile } = useAuth();
  const [apps, setApps] = React.useState<MembershipApplicationDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const list = await listAllApplications();
      setApps(list);
    } catch {
      setError("Gagal memuat daftar pengajuan.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    listAllApplications()
      .then((list) => {
        if (active) setApps(list);
      })
      .catch(() => {
        if (active) setError("Gagal memuat daftar pengajuan.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleApprove = async (app: MembershipApplicationDoc) => {
    if (!firebaseUser) return;
    setBusyId(app.applicationId);
    setMessage(null);
    setError(null);
    try {
      const created = await approveMembershipApplication({
        application: app,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
        reviewNotes: notes[app.applicationId],
      });
      setMessage(`Pengajuan disetujui! Nomor anggota: ${created.memberNumber}`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyetujui pengajuan.");
    } finally {
      setBusyId(null);
    }
  };

  const handleStatus = async (
    app: MembershipApplicationDoc,
    status: "UNDER_REVIEW" | "NEEDS_CORRECTION" | "REJECTED"
  ) => {
    if (!firebaseUser) return;
    setBusyId(app.applicationId);
    setMessage(null);
    setError(null);
    try {
      await updateApplicationStatus({
        application: app,
        status,
        adminUid: firebaseUser.uid,
        adminRole: profile?.role,
        reviewNotes: notes[app.applicationId] ?? "",
      });
      setMessage(`Status pengajuan ${app.registrationNumber} diperbarui ke ${status}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Dashboard Admin
      </Link>

      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Verifikasi Keanggotaan
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Antrean Pendaftaran Anggota
        </h1>
      </div>

      {message ? <Alert variant="success">{message}</Alert> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}

      {loading ? (
        <LoadingState label="Memuat data pengajuan..." />
      ) : apps.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Belum ada pengajuan pendaftaran"
          description="Pengajuan calon anggota baru akan muncul di antrean ini."
        />
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <Card key={app.applicationId}>
              <CardContent className="space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-ink-muted">
                      {app.registrationNumber}
                    </span>
                    <h2 className="text-xl font-bold text-ink">
                      {app.personalData.fullName}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {app.personalData.email} &bull;{" "}
                      {app.personalData.whatsappNumber} &bull; Diajukan{" "}
                      {formatDateID(app.submissionDate)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      app.status === "APPROVED"
                        ? "success"
                        : app.status === "REJECTED"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {app.status}
                  </Badge>
                </div>

                <div className="grid gap-3 rounded-lg border border-border bg-paper p-4 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-ink-muted">TTL:</span>{" "}
                    {app.personalData.birthPlace}, {app.personalData.birthDate}
                  </div>
                  <div>
                    <span className="text-ink-muted">Domisili:</span>{" "}
                    {app.personalData.address}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-ink-muted">Bidang:</span>{" "}
                    {app.personalData.writingFields.join(", ")}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-ink-muted">Pengalaman:</span>{" "}
                    {app.personalData.writingExperience}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-ink-muted">Alasan:</span>{" "}
                    {app.personalData.reasonToJoin}
                  </div>
                </div>

                {app.status !== "APPROVED" ? (
                  <div className="space-y-3 border-t border-border pt-4">
                    <input
                      type="text"
                      placeholder="Catatan pemeriksa / alasan perbaikan atau penolakan..."
                      value={notes[app.applicationId] ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [app.applicationId]: e.target.value,
                        }))
                      }
                      className="flex h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-navy-700"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === app.applicationId}
                        onClick={() => handleApprove(app)}
                      >
                        {busyId === app.applicationId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Setujui &amp; Terbitkan Kartu
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === app.applicationId}
                        onClick={() => handleStatus(app, "UNDER_REVIEW")}
                      >
                        Tandai Ditinjau
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === app.applicationId}
                        onClick={() => handleStatus(app, "NEEDS_CORRECTION")}
                      >
                        Minta Perbaikan
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === app.applicationId}
                        onClick={() => handleStatus(app, "REJECTED")}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Tolak
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminPendaftaranPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminPendaftaranContent />
    </ProtectedRoute>
  );
}
