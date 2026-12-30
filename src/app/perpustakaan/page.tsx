"use client";

import * as React from "react";
import Link from "next/link";
import { Download, FileText, Library, Lock, Search } from "lucide-react";
import { getBooks } from "@/lib/firebase/queries";
import { listPublicArchives } from "@/lib/phase2/service";
import {
  ARCHIVE_CATEGORY_LABELS,
  BOOK_CATEGORIES,
  BOOK_CATEGORY_LABELS,
  type BookCategory,
  type BookDoc,
  type OrganizationArchiveDoc,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function PerpustakaanPage() {
  const [books, setBooks] = React.useState<BookDoc[]>([]);
  const [archives, setArchives] = React.useState<OrganizationArchiveDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState<"BOOKS" | "ARCHIVES">("BOOKS");
  const [category, setCategory] = React.useState<BookCategory | "ALL">("ALL");
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    let active = true;
    Promise.all([getBooks(), listPublicArchives().catch(() => [])])
      .then(([bookList, archiveList]) => {
        if (!active) return;
        setBooks(bookList);
        setArchives(archiveList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredBooks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((book) => {
      const matchCat = category === "ALL" || book.category === category;
      const matchSearch =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.authors.some((a) => a.toLowerCase().includes(q)) ||
        (book.isbn?.toLowerCase().includes(q) ?? false);
      return matchCat && matchSearch;
    });
  }, [books, category, search]);

  const filteredArchives = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return archives.filter((a) => {
      return (
        !q ||
        a.title.toLowerCase().includes(q) ||
        (a.description?.toLowerCase().includes(q) ?? false) ||
        ARCHIVE_CATEGORY_LABELS[a.category].toLowerCase().includes(q)
      );
    });
  }, [archives, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="max-w-2xl">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Katalog Publikasi &amp; Arsip Satupena
        </p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Perpustakaan Digital
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
          Koleksi resmi buku terbitan (terpisah pada koleksi{" "}
          <span className="font-mono text-xs">satupena_books</span>) serta arsip
          dan materi publik Satupena Temanggung.
        </p>
      </header>

      <div className="flex gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setTab("BOOKS")}
          className={cn(
            "min-h-[42px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "BOOKS"
              ? "bg-[#0756a8] text-white"
              : "border border-border bg-white text-ink-muted"
          )}
        >
          Buku Terbitan ({books.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("ARCHIVES")}
          className={cn(
            "min-h-[42px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "ARCHIVES"
              ? "bg-[#0756a8] text-white"
              : "border border-border bg-white text-ink-muted"
          )}
        >
          Arsip &amp; Materi Publik ({archives.length})
        </button>
      </div>

      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            tab === "BOOKS" ? "Cari judul, penulis, ISBN..." : "Cari judul atau kategori arsip..."
          }
          aria-label="Cari koleksi"
          className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface pl-9 pr-3 text-[14px] text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
        />
      </div>

      {tab === "BOOKS" ? (
        <>
          <div className="space-y-2.5">
            <div className="sm:hidden">
              <label htmlFor="book-cat-select" className="mb-1 block text-xs font-bold text-ink-muted">
                Pilih kategori buku
              </label>
              <select
                id="book-cat-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as BookCategory | "ALL")}
                className="min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3.5 text-[14px] font-medium text-ink"
              >
                <option value="ALL">Semua Kategori</option>
                {BOOK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {BOOK_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist">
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
              {BOOK_CATEGORIES.map((cat) => (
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
                  {BOOK_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <LoadingState label="Memuat katalog buku Satupena..." />
          ) : filteredBooks.length === 0 ? (
            <EmptyState
              icon={Library}
              title={
                books.length === 0
                  ? "Katalog buku Satupena masih kosong"
                  : "Buku tidak ditemukan"
              }
              description={
                books.length === 0
                  ? "Koleksi Satupena terpisah dari Cendekia Aksara. Buku resmi akan tampil setelah ditambahkan pengurus."
                  : "Coba ubah kategori atau kata kunci pencarian."
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBooks.map((book) => (
                <Link
                  key={book.bookId}
                  href={`/perpustakaan/${book.bookId}`}
                  className="group block rounded-xl"
                >
                  <Card className="h-full overflow-hidden transition-colors group-hover:border-navy-700/50">
                    {book.cover ? (
                      <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={book.cover}
                          alt={book.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="navy">
                          {BOOK_CATEGORY_LABELS[book.category] ?? "Terbitan Lainnya"}
                        </Badge>
                        {book.publicationYear > 0 ? (
                          <span className="font-mono text-xs text-ink-muted">
                            {book.publicationYear}
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-2.5 text-lg font-bold text-ink group-hover:text-navy-700">
                        {book.title}
                      </h2>
                      {Array.isArray(book.authors) && book.authors.length > 0 ? (
                        <p className="mt-1 text-xs font-medium text-ink">
                          {book.authors.join(", ")}
                        </p>
                      ) : null}
                      {book.description ? (
                        <p className="mt-2 text-[13px] text-ink-muted line-clamp-3">
                          {book.description}
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </>
      ) : loading ? (
        <LoadingState label="Memuat arsip publik..." />
      ) : filteredArchives.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum ada arsip publik"
          description="Dokumen publik seperti materi workshop, publikasi organisasi, atau laporan kegiatan yang boleh dibagikan akan tampil di sini."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredArchives.map((arc) => (
            <Card key={arc.archiveId}>
              <CardContent className="flex flex-col gap-2.5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="navy">{ARCHIVE_CATEGORY_LABELS[arc.category]}</Badge>
                  <span className="font-mono text-xs text-ink-muted">{arc.year}</span>
                </div>
                <h2 className="text-[15px] font-bold text-ink">{arc.title}</h2>
                {arc.description ? (
                  <p className="text-[13px] leading-relaxed text-ink-muted">
                    {arc.description}
                  </p>
                ) : null}
                <div className="mt-auto border-t border-border pt-3">
                  {arc.distributionAllowed && arc.fileUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        void import("@/lib/media/inlineMedia").then(({ openStoredDocument }) =>
                          openStoredDocument(
                            arc.fileUrl!,
                            arc.fileName || `${arc.title}.pdf`,
                            "download"
                          )
                        );
                      }}
                      className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#0756a8] px-4 text-[13px] font-bold text-white hover:opacity-95"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Unduh Dokumen
                    </button>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Hanya untuk referensi katalog (izin unduh publik dibatasi)
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
