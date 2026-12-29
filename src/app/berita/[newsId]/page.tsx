"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, Newspaper, Share2 } from "lucide-react";
import { getPublishedNewsById } from "@/lib/firebase/queries";
import { NEWS_CATEGORY_LABELS, type NewsDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

function BeritaDetailInner() {
  const params = useParams<{ newsId: string }>();
  const [article, setArticle] = React.useState<NewsDoc | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    getPublishedNewsById(params.newsId)
      .then((res) => {
        if (active) setArticle(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.newsId]);

  const handleShare = async () => {
    if (!article) return;
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: article.title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <LoadingState label="Memuat berita..." />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="mx-auto max-w-2xl px-3.5 py-8 sm:px-6 sm:py-12">
        <EmptyState
          icon={Newspaper}
          title="Berita tidak ditemukan"
          description="Berita ini belum dipublikasikan atau sudah dipindahkan."
          action={
            <Link
              href="/berita"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Kembali ke Berita
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-3.5 py-4 sm:px-6 sm:py-8">
      <Link
        href="/berita"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Semua Berita
      </Link>

      <header className="mt-6 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="navy">{NEWS_CATEGORY_LABELS[article.category]}</Badge>
          <span className="text-xs text-ink-muted">
            {formatDateID(article.publishedAt)}
          </span>
        </div>
        <h1 className="mt-2 text-xl font-extrabold leading-tight text-ink sm:mt-3 sm:text-3xl">
          {article.title}
        </h1>
        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="text-sm text-ink-muted">
            Oleh <strong className="text-ink">{article.authorName}</strong>
          </p>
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

      {article.thumbnail ? (
        <div className="mt-6 overflow-hidden rounded-xl border border-border bg-surface-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={article.thumbnail}
            alt={article.title}
            className="w-full max-h-96 object-cover"
          />
        </div>
      ) : null}

      <div className="reading-prose mt-8 whitespace-pre-line">
        {article.content}
      </div>
    </article>
  );
}


export default function BeritaDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <LoadingState label="Memuat halaman..." />
        </div>
      }
    >
      <BeritaDetailInner />
    </React.Suspense>
  );
}
