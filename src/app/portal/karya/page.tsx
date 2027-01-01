"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpenText,
  Lock,
  PenLine,
  Pencil,
  Trash2,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import {
  createRevisionDraftFromPublished,
  deleteDraftWork,
  listMyWorks,
} from "@/lib/works/service";
import {
  WORK_CATEGORY_LABELS,
  type WorkDoc,
  type WorkStatus,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

const STATUS_LABELS: Record<WorkStatus, string> = {
  DRAFT: "Draft",
  PENDING: "Sedang Diperiksa (Terkunci)",
  PUBLISHED: "Terbit",
  NEEDS_REVISION: "Perlu Revisi",
  REJECTED: "Ditolak",
};

function PortalKaryaContent() {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const [works, setWorks] = React.useState<WorkDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    listMyWorks(firebaseUser.uid)
      .then((list) => {
        if (active) setWorks(list);
      })
      .catch(() => {
        if (active) setError("Gagal memuat daftar karya Anda.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const handleDelete = async (workId: string) => {
    try {
      await deleteDraftWork(workId);
      setWorks((prev) => prev.filter((w) => w.workId !== workId));
    } catch {
      setError("Gagal menghapus draft karya.");
    }
  };

  const handleCreateRevision = async (work: WorkDoc) => {
    try {
      const draft = await createRevisionDraftFromPublished(work);
      router.push(`/portal/karya/tulis?edit=${encodeURIComponent(draft.workId)}`);
    } catch {
      setError("Gagal membuat draft revisi.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-end gap-3 lg:items-end lg:justify-between">
        <div className="hidden lg:block">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Ruang Penulis
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-ink">
            Karya Saya
          </h1>
        </div>
        <Link
          href="/portal/karya/tulis"
          className={buttonClasses({ variant: "primary", size: "sm" })}
        >
          <PenLine className="h-4 w-4" aria-hidden="true" />
          Tulis Karya Baru
        </Link>
      </div>

      <PortalNav />

      {error ? <Alert variant="error">{error}</Alert> : null}

      {loading ? (
        <LoadingState label="Memuat karya Anda..." />
      ) : works.length === 0 ? (
        <EmptyState
          icon={BookOpenText}
          title="Belum ada karya"
          description="Mulai menulis draft puisi, cerpen, esai, atau artikel lalu kirimkan untuk diterbitkan di Ruang Karya Satupena."
          action={
            <Link
              href="/portal/karya/tulis"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Mulai Menulis
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {works.map((work) => {
            const isPending = work.status === "PENDING";
            const reason =
              work.editorReview?.notes || work.aiModerationResult?.summary;

            return (
              <Card key={work.workId}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy">
                        {WORK_CATEGORY_LABELS[work.category]}
                      </Badge>
                      <Badge
                        variant={
                          work.status === "PUBLISHED"
                            ? "success"
                            : work.status === "PENDING"
                              ? "warning"
                              : work.status === "REJECTED"
                                ? "danger"
                                : "neutral"
                        }
                      >
                        {STATUS_LABELS[work.status]}
                      </Badge>
                    </div>
                    <span className="text-xs text-ink-muted">
                      {formatDateID(work.publishedAt || work.submittedAt || work.updatedAt)}
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-ink">
                    {work.title}
                  </h2>

                  {/* KETENTUAN WAJIB: Selama PENDING, tidak boleh lihat isi, edit, atau hapus */}
                  {isPending ? (
                    <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Naskah sedang diperiksa dan terkunci sementara. Isi
                        naskah tidak dapat dibuka, diedit, atau dihapus hingga
                        pemeriksaan selesai.
                      </span>
                    </div>
                  ) : null}

                  {(work.status === "NEEDS_REVISION" || work.status === "REJECTED") &&
                  reason ? (
                    <Alert
                      variant={work.status === "REJECTED" ? "error" : "warning"}
                      title="Catatan Redaksi"
                    >
                      {reason}
                    </Alert>
                  ) : null}

                  {!isPending ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {work.status === "DRAFT" ? (
                        <>
                          <Link
                            href={`/portal/karya/tulis?edit=${encodeURIComponent(work.workId)}`}
                            className={buttonClasses({ variant: "outline", size: "sm" })}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit Draft
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(work.workId)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Hapus
                          </Button>
                        </>
                      ) : null}

                      {work.status === "PUBLISHED" ? (
                        <>
                          <Link
                            href={`/karya/${work.workId}`}
                            className={buttonClasses({ variant: "outline", size: "sm" })}
                          >
                            Baca Karya
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCreateRevision(work)}
                          >
                            Ajukan Revisi
                          </Button>
                        </>
                      ) : null}

                      {work.status === "NEEDS_REVISION" ||
                      work.status === "REJECTED" ? (
                        <Link
                          href={`/portal/karya/tulis?edit=${encodeURIComponent(work.workId)}`}
                          className={buttonClasses({ variant: "primary", size: "sm" })}
                        >
                          Perbaiki &amp; Kirim Ulang / Banding
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PortalKaryaPage() {
  return (
    <ProtectedRoute>
      <PortalKaryaContent />
    </ProtectedRoute>
  );
}
