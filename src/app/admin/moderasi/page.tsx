"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import {
  editorReviewWork,
  listPendingModerationQueue,
  type PendingQueueItem,
} from "@/lib/works/service";
import { WORK_CATEGORY_LABELS } from "@/types/database";
import { formatDateID } from "@/lib/utils";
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
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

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
          Dashboard Editor &amp; Moderasi AI
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Antrean Moderasi Karya
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Tinjau naskah yang ditandai AI atau membutuhkan pemeriksaan manual
          dari <code>pendingWorkVault</code>.
        </p>
      </div>

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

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

                  <div className="max-h-80 overflow-y-auto rounded-lg border border-border bg-paper p-4 reading-prose text-base whitespace-pre-line">
                    {vault?.content || work.content || "(Isi naskah tidak dapat diakses)"}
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
