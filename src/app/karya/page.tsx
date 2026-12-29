"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpenText, PenLine, Search } from "lucide-react";
import { getPublishedWorks } from "@/lib/firebase/queries";
import {
  WORK_CATEGORIES,
  WORK_CATEGORY_LABELS,
  type WorkCategory,
  type WorkDoc,
} from "@/types/database";
import { cn, formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

export default function KaryaPage() {
  const [works, setWorks] = React.useState<WorkDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [category, setCategory] = React.useState<WorkCategory | "ALL">("ALL");
  const [search, setSearch] = React.useState("");
  const [onlyFeatured, setOnlyFeatured] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    getPublishedWorks()
      .then((res) => {
        if (active) setWorks(res);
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
    return works.filter((w) => {
      const matchCat = category === "ALL" || w.category === category;
      const matchFeatured = !onlyFeatured || Boolean(w.isFeatured);
      const matchSearch =
        !q ||
        w.title.toLowerCase().includes(q) ||
        w.authorName.toLowerCase().includes(q) ||
        (w.authorPenName?.toLowerCase().includes(q) ?? false);
      return matchCat && matchFeatured && matchSearch;
    });
  }, [works, category, onlyFeatured, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Publikasi Sastra &amp; Gagasan
          </p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink sm:mt-1.5 sm:text-3xl">
            Ruang Karya
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Menampilkan karya anggota yang telah berstatus terbit. Naskah yang
            sedang dalam pemeriksaan moderasi AI tersimpan secara privat.
          </p>
        </div>
        <Link
          href="/portal/karya/tulis"
          className={buttonClasses({ variant: "primary", size: "sm" })}
        >
          <PenLine className="h-4 w-4" aria-hidden="true" />
          Tulis Karya
        </Link>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul atau penulis..."
            aria-label="Cari karya"
            className="flex h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted cursor-pointer">
          <input
            type="checkbox"
            checked={onlyFeatured}
            onChange={(e) => setOnlyFeatured(e.target.checked)}
            className="h-4 w-4 accent-navy-900"
          />
          Tampilkan karya pilihan saja
        </label>
      </div>

      <div className="space-y-2.5">
        <div className="sm:hidden">
          <label htmlFor="karya-cat-select" className="mb-1 block text-xs font-bold text-ink-muted">
            Pilih kategori karya
          </label>
          <select
            id="karya-cat-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as WorkCategory | "ALL")}
            className="min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3.5 text-[14px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
          >
            <option value="ALL">Semua Kategori</option>
            {WORK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {WORK_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div
          className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Filter kategori karya"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === "ALL"}
            onClick={() => setCategory("ALL")}
            className={cn(
              "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer",
              category === "ALL"
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-border bg-surface text-ink-muted hover:text-navy-900"
            )}
          >
            Semua
          </button>
          {WORK_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer",
                category === cat
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-border bg-surface text-ink-muted hover:text-navy-900"
              )}
            >
              {WORK_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Memuat katalog karya..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpenText}
          title={
            works.length === 0
              ? "Belum ada karya yang dipublikasikan"
              : "Tidak ada karya yang sesuai filter"
          }
          description={
            works.length === 0
              ? "Karya anggota yang lolos pemeriksaan moderasi akan tampil otomatis di sini."
              : "Coba ubah kata kunci pencarian atau pilih kategori lain."
          }
          action={
            works.length === 0 ? (
              <Link
                href="/portal/karya/tulis"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Kirim Karya Pertama
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((work) => (
            <Link
              key={work.workId}
              href={`/karya/${work.workId}`}
              className="group block rounded-xl"
            >
              <Card className="flex h-full flex-col overflow-hidden transition-colors group-hover:border-navy-700/50">
                {work.coverImageUrl ? (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={work.coverImageUrl}
                      alt={work.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                <CardContent className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="navy">
                        {WORK_CATEGORY_LABELS[work.category]}
                      </Badge>
                      {work.isFeatured ? <Badge variant="gold">Pilihan</Badge> : null}
                    </div>
                    <span className="text-xs text-ink-muted">
                      {formatDateID(work.publishedAt)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl font-bold text-ink group-hover:text-navy-700">
                    {work.title}
                  </h2>
                  {work.excerpt ? (
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted line-clamp-3">
                      {work.excerpt}
                    </p>
                  ) : null}
                  <p className="mt-4 border-t border-border pt-3 text-xs font-medium text-ink">
                    {work.authorPenName || work.authorName}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
