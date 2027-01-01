"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookOpenText,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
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
import { cn, formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

type WorkTabKey = "all" | "published" | "submitted" | "draft";

const STATUS_LABELS: Record<WorkStatus, string> = {
  DRAFT: "Draft",
  PENDING: "Sedang Ditinjau Redaksi",
  PUBLISHED: "Terbit",
  NEEDS_REVISION: "Perlu Revisi",
  REJECTED: "Belum Dapat Diterbitkan",
};

const SUBMITTED_STATUS_ORDER: Record<WorkStatus, number> = {
  PENDING: 0,
  NEEDS_REVISION: 1,
  REJECTED: 2,
  DRAFT: 3,
  PUBLISHED: 4,
};

function WorkItemCard({
  work,
  onDelete,
  onCreateRevision,
}: {
  work: WorkDoc;
  onDelete: (workId: string) => void;
  onCreateRevision: (work: WorkDoc) => void;
}) {
  const isPending = work.status === "PENDING";
  const reason = work.editorReview?.notes || work.aiModerationResult?.summary;

  return (
    <Card className="overflow-hidden border-border transition-colors hover:border-[#b7d3ec]">
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="navy">{WORK_CATEGORY_LABELS[work.category]}</Badge>
            <Badge
              variant={
                work.status === "PUBLISHED"
                  ? "success"
                  : work.status === "PENDING"
                    ? "warning"
                    : work.status === "REJECTED"
                      ? "danger"
                      : work.status === "NEEDS_REVISION"
                        ? "warning"
                        : "neutral"
              }
            >
              {STATUS_LABELS[work.status]}
            </Badge>
          </div>
          <div className="flex items-center gap-2.5 text-[11.5px] text-ink-muted">
            {work.status === "PUBLISHED" ? (
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {work.readCount ?? 0}
              </span>
            ) : null}
            <span>
              {formatDateID(work.publishedAt || work.submittedAt || work.updatedAt)}
            </span>
          </div>
        </div>

        <h3 className="text-[17px] font-extrabold leading-snug text-ink sm:text-xl">
          {work.title}
        </h3>

        {work.status === "PUBLISHED" && work.excerpt ? (
          <p className="text-[13px] leading-relaxed text-ink-muted line-clamp-2">
            {work.excerpt}
          </p>
        ) : null}

        {isPending ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Naskah sedang dalam tinjauan singkat redaksi dan terkunci
              sementara. Isi naskah tidak dapat dibuka, diedit, atau dihapus
              hingga proses selesai.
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
          <div className="flex flex-wrap gap-2 pt-0.5">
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
                  onClick={() => onDelete(work.workId)}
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
                  className={buttonClasses({ variant: "primary", size: "sm" })}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Baca Karya
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onCreateRevision(work)}
                >
                  Ajukan Revisi
                </Button>
              </>
            ) : null}

            {work.status === "NEEDS_REVISION" || work.status === "REJECTED" ? (
              <Link
                href={`/portal/karya/tulis?edit=${encodeURIComponent(work.workId)}`}
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Perbaiki &amp; Kirim Ulang
              </Link>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  count,
  tone,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  count: number;
  tone: "emerald" | "amber" | "slate";
}) {
  const toneClass =
    tone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : tone === "amber"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="inline-flex items-center gap-2 text-[15px] font-extrabold text-ink sm:text-[17px]">
        <Icon
          className={cn(
            "h-4.5 w-4.5",
            tone === "emerald"
              ? "text-emerald-600"
              : tone === "amber"
                ? "text-amber-600"
                : "text-slate-500"
          )}
          aria-hidden={true}
        />
        <span>{title}</span>
      </h2>
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums",
          toneClass
        )}
      >
        {count}
      </span>
    </div>
  );
}

function PortalKaryaInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { firebaseUser } = useAuth();
  const [works, setWorks] = React.useState<WorkDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const initialTab = React.useMemo<WorkTabKey>(() => {
    const t = searchParams.get("tab");
    if (t === "submitted" || t === "published" || t === "draft") return t;
    return "all";
  }, [searchParams]);

  const [activeTab, setActiveTab] = React.useState<WorkTabKey>(initialTab);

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

  const { publishedWorks, submittedWorks, draftWorks } = React.useMemo(() => {
    const published = works
      .filter((w) => w.status === "PUBLISHED")
      .sort((a, b) =>
        (b.publishedAt || b.updatedAt || "").localeCompare(
          a.publishedAt || a.updatedAt || ""
        )
      );

    const submitted = works
      .filter(
        (w) =>
          w.status === "PENDING" ||
          w.status === "NEEDS_REVISION" ||
          w.status === "REJECTED"
      )
      .sort((a, b) => {
        const orderDiff =
          SUBMITTED_STATUS_ORDER[a.status] - SUBMITTED_STATUS_ORDER[b.status];
        if (orderDiff !== 0) return orderDiff;
        return (b.submittedAt || b.updatedAt || "").localeCompare(
          a.submittedAt || a.updatedAt || ""
        );
      });

    const drafts = works
      .filter((w) => w.status === "DRAFT")
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    return {
      publishedWorks: published,
      submittedWorks: submitted,
      draftWorks: drafts,
    };
  }, [works]);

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

  const tabs: Array<{ key: WorkTabKey; label: string; count: number }> = [
    { key: "all", label: "Semua", count: works.length },
    { key: "published", label: "Terbit", count: publishedWorks.length },
    { key: "submitted", label: "Sedang Diajukan", count: submittedWorks.length },
    ...(draftWorks.length > 0 || activeTab === "draft"
      ? [{ key: "draft" as const, label: "Draft", count: draftWorks.length }]
      : []),
  ];

  const renderSubmittedSection = (showEmptyCard: boolean) => (
    <section className="space-y-3" aria-label="Karya sedang diajukan">
      <SectionHeading
        icon={Clock}
        title="Sedang Diajukan"
        count={submittedWorks.length}
        tone="amber"
      />
      {submittedWorks.length === 0 ? (
        showEmptyCard ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/70 px-4 py-4 text-[13px] text-ink-muted">
            Tidak ada karya yang sedang diajukan atau menunggu tinjauan redaksi.
          </div>
        ) : (
          <EmptyState
            icon={Clock}
            title="Tidak ada karya yang sedang diajukan"
            description="Karya yang aman langsung terbit otomatis tanpa perlu menunggu antrean."
          />
        )
      ) : (
        <div className="space-y-3">
          {submittedWorks.map((work) => (
            <WorkItemCard
              key={work.workId}
              work={work}
              onDelete={handleDelete}
              onCreateRevision={handleCreateRevision}
            />
          ))}
        </div>
      )}
    </section>
  );

  const renderPublishedSection = (showEmptyCard: boolean) => (
    <section className="space-y-3" aria-label="Karya sudah terbit">
      <SectionHeading
        icon={CheckCircle2}
        title="Terbit"
        count={publishedWorks.length}
        tone="emerald"
      />
      {publishedWorks.length === 0 ? (
        showEmptyCard ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/70 px-4 py-4 text-[13px] text-ink-muted">
            Belum ada karya yang terbit. Tulis karya baru untuk mulai
            berpublikasi.
          </div>
        ) : (
          <EmptyState
            icon={BookOpenText}
            title="Belum ada karya yang terbit"
            description="Karya yang lolos pemeriksaan akan langsung diterbitkan otomatis di Ruang Karya."
            action={
              <Link
                href="/portal/karya/tulis"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Tulis Karya Baru
              </Link>
            }
          />
        )
      ) : (
        <div className="space-y-3">
          {publishedWorks.map((work) => (
            <WorkItemCard
              key={work.workId}
              work={work}
              onDelete={handleDelete}
              onCreateRevision={handleCreateRevision}
            />
          ))}
        </div>
      )}
    </section>
  );

  const renderDraftSection = () => (
    <section className="space-y-3" aria-label="Draft tersimpan">
      <SectionHeading
        icon={FileEdit}
        title="Draft Tersimpan"
        count={draftWorks.length}
        tone="slate"
      />
      {draftWorks.length === 0 ? (
        <EmptyState
          icon={FileEdit}
          title="Belum ada draft tersimpan"
          description="Simpan naskah sebagai draft kapan saja sebelum dikirim untuk diterbitkan."
        />
      ) : (
        <div className="space-y-3">
          {draftWorks.map((work) => (
            <WorkItemCard
              key={work.workId}
              work={work}
              onDelete={handleDelete}
              onCreateRevision={handleCreateRevision}
            />
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-end gap-3 lg:items-end lg:justify-between">
        <div className="hidden lg:block">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Ruang Penulis
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-ink">Karya Saya</h1>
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
        <>
          {/* Filter tab ringkas dengan jumlah langsung */}
          <div
            role="tablist"
            aria-label="Filter status karya"
            className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                    isActive
                      ? "border-[#0756a8] bg-[#0756a8] text-white shadow-xs"
                      : "border-border bg-white text-ink-muted hover:border-[#b7d3ec] hover:text-ink"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none",
                      isActive
                        ? "bg-white/22 text-white"
                        : "bg-surface-muted text-ink-muted"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-6">
            {activeTab === "all" ? (
              <>
                {submittedWorks.length > 0 ? (
                  <>
                    {renderSubmittedSection(true)}
                    {renderPublishedSection(true)}
                  </>
                ) : (
                  <>
                    {renderPublishedSection(true)}
                    {renderSubmittedSection(true)}
                  </>
                )}
                {draftWorks.length > 0 ? renderDraftSection() : null}
              </>
            ) : activeTab === "published" ? (
              renderPublishedSection(false)
            ) : activeTab === "submitted" ? (
              renderSubmittedSection(false)
            ) : (
              renderDraftSection()
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function PortalKaryaPage() {
  return (
    <ProtectedRoute>
      <React.Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
            <LoadingState label="Memuat karya Anda..." />
          </div>
        }
      >
        <PortalKaryaInner />
      </React.Suspense>
    </ProtectedRoute>
  );
}
