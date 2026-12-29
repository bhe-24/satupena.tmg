"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpenText, Search } from "lucide-react";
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
      const matchSearch =
        !q ||
        w.title.toLowerCase().includes(q) ||
        w.authorName.toLowerCase().includes(q) ||
        (w.authorPenName?.toLowerCase().includes(q) ?? false);
      return matchCat && matchSearch;
    });
  }, [works, category, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Publikasi Sastra &amp; Gagasan
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Ruang Karya
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Menampilkan karya anggota yang telah berstatus terbit. Naskah yang
          sedang dalam pemeriksaan moderasi AI tersimpan secara privat.
        </p>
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
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter kategori karya">
        <button
          type="button"
          role="tab"
          aria-selected={category === "ALL"}
          onClick={() => setCategory("ALL")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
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
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              category === cat
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-border bg-surface text-ink-muted hover:text-navy-900"
            )}
          >
            {WORK_CATEGORY_LABELS[cat]}
          </button>
        ))}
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
              ? "Anggota resmi dapat menulis dan mengirim karya untuk ditinjau serta diterbitkan otomatis pada Tahap 4."
              : "Coba ubah kata kunci pencarian atau pilih kategori lain."
          }
          action={
            works.length === 0 ? (
              <Link
                href="/bergabung"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Daftar sebagai Anggota
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((work) => (
            <Card key={work.workId} className="flex flex-col">
              <CardContent className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="navy">
                    {WORK_CATEGORY_LABELS[work.category]}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatDateID(work.publishedAt)}
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900">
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
          ))}
        </div>
      )}
    </div>
  );
}
