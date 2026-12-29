"use client";

import * as React from "react";
import Link from "next/link";
import { Newspaper, Search } from "lucide-react";
import { getPublishedNews } from "@/lib/firebase/queries";
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_LABELS,
  type NewsCategory,
  type NewsDoc,
} from "@/types/database";
import { cn, formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function BeritaPage() {
  const [news, setNews] = React.useState<NewsDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [category, setCategory] = React.useState<NewsCategory | "ALL">("ALL");
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    let active = true;
    getPublishedNews()
      .then((res) => {
        if (active) setNews(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return news.filter((item) => {
      const matchCat = category === "ALL" || item.category === category;
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.excerpt?.toLowerCase().includes(q) ?? false);
      return matchCat && matchSearch;
    });
  }, [news, category, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="max-w-2xl">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Kabar &amp; Pengumuman
        </p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink sm:mt-1.5 sm:text-3xl">
          Berita &amp; Informasi
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Pembaruan resmi organisasi, liputan kegiatan literasi, pengumuman, dan
          kolaborasi Satupena Temanggung.
        </p>
      </header>

      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari berita atau pengumuman..."
          aria-label="Cari berita"
          className="flex h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
        />
      </div>

      <div className="space-y-2.5">
        <div className="sm:hidden">
          <label htmlFor="berita-cat-select" className="mb-1 block text-xs font-bold text-ink-muted">
            Pilih kategori berita
          </label>
          <select
            id="berita-cat-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as NewsCategory | "ALL")}
            className="min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3.5 text-[14px] font-medium text-ink"
          >
            <option value="ALL">Semua Kategori</option>
            {NEWS_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {NEWS_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div
          className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Filter kategori berita"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === "ALL"}
            onClick={() => setCategory("ALL")}
            className={cn(
              "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-semibold cursor-pointer",
              category === "ALL"
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-border bg-surface text-ink-muted hover:text-navy-900"
            )}
          >
            Semua
          </button>
          {NEWS_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-semibold cursor-pointer",
                category === cat
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-border bg-surface text-ink-muted hover:text-navy-900"
              )}
            >
              {NEWS_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Memuat berita terbaru..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={
            news.length === 0
              ? "Belum ada berita yang diterbitkan"
              : "Berita tidak ditemukan"
          }
          description={
            news.length === 0
              ? "Berita organisasi dan pengumuman resmi akan ditampilkan setelah dipublikasikan oleh pengelola konten."
              : "Coba pilih kategori lain atau ubah kata kunci pencarian."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Link
              key={item.newsId}
              href={`/berita/${item.newsId}`}
              className="group block rounded-xl"
            >
              <Card className="h-full overflow-hidden transition-colors group-hover:border-navy-700/50">
                {item.thumbnail ? (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="navy">
                      {NEWS_CATEGORY_LABELS[item.category]}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      {formatDateID(item.publishedAt)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl font-bold text-ink group-hover:text-navy-700">
                    {item.title}
                  </h2>
                  {item.excerpt ? (
                    <p className="mt-2 text-sm text-ink-muted line-clamp-3">
                      {item.excerpt}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
