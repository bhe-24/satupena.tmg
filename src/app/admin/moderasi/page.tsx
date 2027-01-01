"use client";

import * as React from "react";
import {
  CheckCircle2,
  FileCheck2,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  approveAllSafePendingWorks,
  editorReviewWork,
  listPendingModerationQueue,
  type PendingQueueItem,
} from "@/lib/works/service";
import { WORK_CATEGORY_LABELS } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { RichWorkContent } from "@/components/works/RichWorkContent";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminModerasiContent() {
  const { firebaseUser, profile } = useAuth();
  const [queue, setQueue] = React.useState<PendingQueueItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const safePendingItems = React.useMemo(
    () =>
      queue.filter(
        (i) => i.work.aiModerationResult && !i.work.aiModerationResult.flagged
      ),
    [queue]
  );

  const load = React.useCallback(async () => {
    try {
      setQueue(await listPendingModerationQueue());
    } catch {
      setErr("Gagal memuat antrean moderasi.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    listPendingModerationQueue()
      .then((items) => {
        if (active) setQueue(items);
      })
      .catch(() => {
        if (active) setErr("Gagal memuat antrean moderasi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePublishAllSafe = async () => {
    if (!firebaseUser || safePendingItems.length === 0) return;
    setBulkBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const count = await approveAllSafePendingWorks(safePendingItems, {
        uid: firebaseUser.uid,
        role: profile?.role,
      });
      setMsg(
        `${count} naskah aman berhasil diterbitkan sekaligus ke Ruang Karya.`
      );
      await load();
    } catch (e) {
      setErr(
        e instanceof Error ? e.message : "Gagal menerbitkan naskah aman."
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDecision = async (
    item: PendingQueueItem,
    decision: "APPROVED" | "NEEDS_REVISION" | "REJECTED"
  ) => {
    if (!firebaseUser) return;
    const reason = (notes[item.work.workId] ?? "").trim();
    if (decision !== "APPROVED" && reason.length < 5) {
      setErr("Sertakan alasan yang jelas untuk revisi atau penolakan.");
      return;
    }

    setBusyId(item.work.workId);
    setMsg(null);
    setErr(null);
    try {
      await editorReviewWork({
        work: item.work,
        vault: item.vault,
        decision,
        notes: reason,
        editorUid: firebaseUser.uid,
        editorRole: profile?.role,
      });
      setMsg(`Keputusan ${decision} diterapkan untuk "${item.work.title}".`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan keputusan.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Pemeriksaan Redaksi &amp; Moderasi
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Antrean Moderasi Karya
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Tinjau naskah yang menunggu pemeriksaan editor sebelum diterbitkan.
        </p>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      {!loading && safePendingItems.length > 0 ? (
        <Alert
          variant="warning"
          title="Ada Naskah Aman yang Tertahan oleh Aturan Firestore"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed sm:text-[13px]">
              <strong>{safePendingItems.length}</strong> naskah sebenarnya sudah
              lolos pemeriksaan (aman), namun tertahan di antrean karena
              Firestore Rules di Firebase Console belum mengizinkan publikasi
              otomatis (&apos;PUBLISHED&apos;). Perbarui Rules di Firebase Console
              agar ke depan naskah aman langsung terbit tanpa perlu persetujuan
              admin.
            </p>
            <Button
              size="sm"
              disabled={bulkBusy}
              onClick={() => void handlePublishAllSafe()}
              className="shrink-0"
            >
              {bulkBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Terbitkan Semua yang Aman ({safePendingItems.length})
            </Button>
          </div>
        </Alert>
      ) : null}

      {loading ? (
        <LoadingState label="Memuat antrean moderasi..." />
      ) : queue.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="Antrean moderasi kosong"
          description="Tidak ada naskah PENDING yang menunggu pemeriksaan editor saat ini."
        />
      ) : (
        <div className="space-y-5">
          {queue.map((item) => {
            const { work, vault } = item;
            const ai = work.aiModerationResult;
            return (
              <Card key={work.workId}>
                <CardContent className="space-y-4 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">
                          {WORK_CATEGORY_LABELS[work.category]}
                        </Badge>
                        <Badge variant="warning">PENDING</Badge>
                        <span className="text-xs text-ink-muted">
                          {formatDateID(work.submittedAt)}
                        </span>
                      </div>
                      <h2 className="mt-2 text-2xl font-extrabold text-ink">
                        {work.title}
                      </h2>
                      <p className="text-xs text-ink-muted">
                        Penulis: {work.authorPenName || work.authorName}
                      </p>
                    </div>
                  </div>

                  {ai ? (
                    <Alert
                      variant={ai.flagged ? "warning" : "info"}
                      title={`Analisis AI (${ai.model}) — Keyakinan ${Math.round(ai.confidence * 100)}%`}
                    >
                      <p>{ai.summary}</p>
                      {ai.categories.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ai.categories.map((c) => (
                            <Badge key={c} variant="danger">
                              {c}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </Alert>
                  ) : null}

                  {work.appealNote ? (
                    <Alert variant="info" title="Catatan Banding Penulis">
                      {work.appealNote}
                    </Alert>
                  ) : null}

                  <div className="max-h-80 overflow-y-auto rounded-lg border border-border bg-paper p-4">
                    <RichWorkContent
                      content={
                        vault?.content ||
                        work.content ||
                        "(Isi naskah tidak dapat diakses)"
                      }
                      className="text-base"
                    />
                  </div>

                  <div className="space-y-3 border-t border-border pt-4">
                    <input
                      type="text"
                      placeholder="Catatan editor / alasan revisi atau penolakan..."
                      value={notes[work.workId] ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [work.workId]: e.target.value,
                        }))
                      }
                      className="flex h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-navy-700"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === work.workId}
                        onClick={() => handleDecision(item, "APPROVED")}
                      >
                        {busyId === work.workId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Setujui &amp; Publikasikan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === work.workId}
                        onClick={() => handleDecision(item, "NEEDS_REVISION")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Kembalikan untuk Revisi
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === work.workId}
                        onClick={() => handleDecision(item, "REJECTED")}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Tolak Publikasi
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminModerasiPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "EDITOR"]}>
      <AdminModerasiContent />
    </ProtectedRoute>
  );
}
