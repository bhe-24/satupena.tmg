"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpenText,
  Check,
  Eye,
  Share2,
} from "lucide-react";
import {
  getPublishedWorkById,
  getPublishedWorksByAuthor,
  incrementWorkReadCount,
} from "@/lib/firebase/queries";
import { WORK_CATEGORY_LABELS, type WorkDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function KaryaDetailInner() {
  const params = useParams<{ workId: string }>();
  const [work, setWork] = React.useState<WorkDoc | null>(null);
  const [otherWorks, setOtherWorks] = React.useState<WorkDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    async function load() {
      const w = await getPublishedWorkById(params.workId);
      if (!active) return;
      setWork(w);
      if (w) {
        void incrementWorkReadCount(w.workId);
        const others = await getPublishedWorksByAuthor(w.authorId, 5);
        if (active) {
          setOtherWorks(others.filter((item) => item.workId !== w.workId).slice(0, 3));
        }
      }
      if (active) setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [params.workId]);

  const handleShare = async () => {
    if (!work) return;
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: work.title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <LoadingState label="Membuka naskah..." />
      </div>
    );
  }

  if (!work) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={BookOpenText}
          title="Karya tidak tersedia"
          description="Karya ini mungkin belum dipublikasikan atau masih dalam pemeriksaan moderasi."
          action={
            <Link
              href="/karya"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Kembali ke Ruang Karya
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/karya"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Ruang Karya
      </Link>

      <header className="mt-6 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="navy">{WORK_CATEGORY_LABELS[work.category]}</Badge>
          <span className="text-xs text-ink-muted">
            {formatDateID(work.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {work.readCount ?? 0} dibaca
          </span>
        </div>

        <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-navy-900 sm:text-4xl">
          {work.title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            {work.authorMemberNumber ? (
              <Link
                href={`/anggota/${encodeURIComponent(work.authorMemberNumber)}`}
                className="text-sm font-semibold text-navy-900 hover:underline underline-offset-4"
              >
                {work.authorPenName || work.authorName}
              </Link>
            ) : (
              <p className="text-sm font-semibold text-navy-900">
                {work.authorPenName || work.authorName}
              </p>
            )}
            {work.authorPenName && work.authorName ? (
              <p className="text-xs text-ink-muted">{work.authorName}</p>
            ) : null}
          </div>

          <Button variant="outline" size="sm" onClick={handleShare}>
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Tautan Disalin" : "Bagikan"}
          </Button>
        </div>
      </header>

      {work.coverImageUrl ? (
        <div className="mt-6 overflow-hidden rounded-xl border border-border bg-surface-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={work.coverImageUrl}
            alt={work.title}
            className="w-full max-h-96 object-cover"
          />
        </div>
      ) : null}

      <div className="reading-prose mt-8 whitespace-pre-line">{work.content}</div>

      {work.copyrightNote ? (
        <div className="mt-10 rounded-lg border border-border bg-surface px-4 py-3 text-xs text-ink-muted">
          <strong>Hak Cipta:</strong> {work.copyrightNote}
        </div>
      ) : null}

      {otherWorks.length > 0 ? (
        <section className="mt-12 border-t border-border pt-8">
          <h2 className="font-serif text-xl font-semibold text-navy-900">
            Karya Lainnya dari {work.authorPenName || work.authorName}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {otherWorks.map((item) => (
              <Link key={item.workId} href={`/karya/${item.workId}`}>
                <Card className="h-full hover:border-navy-700/50">
                  <CardContent className="p-4">
                    <Badge variant="navy">
                      {WORK_CATEGORY_LABELS[item.category]}
                    </Badge>
                    <h3 className="mt-2 font-serif text-base font-semibold text-navy-900 line-clamp-2">
                      {item.title}
                    </h3>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}


export default function KaryaDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <LoadingState label="Memuat halaman..." />
        </div>
      }
    >
      <KaryaDetailInner />
    </React.Suspense>
  );
}
