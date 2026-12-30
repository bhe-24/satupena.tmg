"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpenText, ChevronDown, PenLine, Search } from "lucide-react";
import { useHeaderSearch } from "@/context/HeaderSearchContext";
import { getPublishedWorks } from "@/lib/firebase/queries";
import {
  WORK_CATEGORIES,
  WORK_CATEGORY_LABELS,
  type WorkCategory,
  type WorkDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { FilterModal } from "@/components/ui/FilterModal";
import { buttonClasses } from "@/components/ui/Button";

export default function KaryaPage() {
  const [works, setWorks] = React.useState<WorkDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [category, setCategory] = React.useState<WorkCategory | "ALL">("ALL");
  const [search, setSearch] = useHeaderSearch({
    placeholder: "Cari judul atau penulis...",
    ariaLabel: "Cari karya",
    autoOpenFromUrl: true,
  });
  const [onlyFeatured, setOnlyFeatured] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);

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

  const activeCategoryLabel =
    category === "ALL" ? "Semua" : WORK_CATEGORY_LABELS[category];

  return (
    <div className="mx-auto max-w-6xl space-y-3.5 px-3.5 py-3 pb-10 sm:space-y-5 sm:px-6 sm:py-7">
      {/* Judul tunggal hanya tampil di desktop; di mobile sudah ada di header atas */}
      <header className="hidden items-end justify-between gap-4 lg:flex">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            Karya
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Karya anggota yang telah terbit dan lolos kurasi redaksi.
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

      {/* Toolbar tunggal tanpa filter dobel: dropdown kustom (bukan browser select) + Tulis Karya */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative hidden w-full max-w-xs lg:block">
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
              className="flex h-10 w-full rounded-xl border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-xl border border-[#cbdceb] bg-white px-3 text-[13px] font-bold text-[#0756a8] shadow-xs transition-colors hover:bg-[#e8f2fb] cursor-pointer"
          >
            <span className="truncate">Kategori: {activeCategoryLabel}</span>
            {onlyFeatured ? (
              <span className="shrink-0 rounded-full bg-[#fff3d1] px-1.5 py-0.5 text-[10px] font-extrabold text-[#745a24]">
                Pilihan
              </span>
            ) : null}
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <Link
          href="/portal/karya/tulis"
          className={buttonClasses({
            variant: "primary",
            size: "sm",
            className: "min-h-[38px] shrink-0 lg:hidden",
          })}
        >
          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
          Tulis
        </Link>
      </div>

      {/* Pop-up kategori kustom dari kode (bukan <select> browser) */}
      <FilterModal
        open={filterOpen}
        title="Filter Karya"
        applyLabel="Filter"
        onClose={() => setFilterOpen(false)}
        sections={[
          {
            id: "category",
            title: "Kategori Karya",
            value: category,
            options: [
              { value: "ALL", label: "Semua Kategori" },
              ...WORK_CATEGORIES.map((cat) => ({
                value: cat,
                label: WORK_CATEGORY_LABELS[cat],
              })),
            ],
          },
        ]}
        toggles={[
          {
            id: "featured",
            title: "Tampilan Khusus",
            label: "Tampilkan karya pilihan saja",
            checked: onlyFeatured,
          },
        ]}
        onApply={(values, toggleValues) => {
          setCategory((values.category as WorkCategory | "ALL") ?? "ALL");
          setOnlyFeatured(Boolean(toggleValues.featured));
        }}
      />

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
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-4">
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
                <CardContent className="flex flex-1 flex-col p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="navy">
                        {WORK_CATEGORY_LABELS[work.category]}
                      </Badge>
                      {work.isFeatured ? <Badge variant="gold">Pilihan</Badge> : null}
                    </div>
                    <span className="text-[11px] text-ink-muted">
                      {formatDateID(work.publishedAt)}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-[15px] font-bold text-ink group-hover:text-navy-700 sm:text-lg">
                    {work.title}
                  </h2>
                  {work.excerpt ? (
                    <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-ink-muted line-clamp-2 sm:text-sm sm:line-clamp-3">
                      {work.excerpt}
                    </p>
                  ) : null}
                  <p className="mt-3 border-t border-border pt-2.5 text-xs font-semibold text-ink">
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
