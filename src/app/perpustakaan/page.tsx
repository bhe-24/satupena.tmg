"use client";

import * as React from "react";
import Link from "next/link";
import { Library, Search } from "lucide-react";
import { getBooks } from "@/lib/firebase/queries";
import {
  BOOK_CATEGORIES,
  BOOK_CATEGORY_LABELS,
  type BookCategory,
  type BookDoc,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function PerpustakaanPage() {
  const [books, setBooks] = React.useState<BookDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [category, setCategory] = React.useState<BookCategory | "ALL">("ALL");
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    let active = true;
    getBooks()
      .then((res) => {
        if (active) setBooks(res);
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

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Katalog Publikasi Satupena
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Perpustakaan Digital
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Koleksi resmi antologi puisi, cerpen, cerita rakyat, buku nonfiksi,
          dan dokumentasi Satupena Temanggung (koleksi terpisah:{" "}
          <span className="font-mono text-xs">satupena_books</span>).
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
          placeholder="Cari judul, penulis, atau ISBN..."
          aria-label="Cari buku"
          className="flex h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
        />
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter kategori buku">
        <button
          type="button"
          role="tab"
          aria-selected={category === "ALL"}
          onClick={() => setCategory("ALL")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer",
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
              "rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer",
              category === cat
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-border bg-surface text-ink-muted hover:text-navy-900"
            )}
          >
            {BOOK_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Memuat katalog buku Satupena..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Library}
          title={
            books.length === 0
              ? "Katalog buku Satupena masih kosong"
              : "Buku tidak ditemukan"
          }
          description={
            books.length === 0
              ? "Koleksi Satupena kini terpisah dari Cendekia Aksara. Buku resmi beserta ISBN dan status akses akan tampil setelah ditambahkan pengurus."
              : "Coba ubah kategori atau kata kunci pencarian."
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((book) => (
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
                <CardContent className="p-5">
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
                  <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900 group-hover:text-navy-700">
                    {book.title}
                  </h2>
                  {Array.isArray(book.authors) && book.authors.length > 0 ? (
                    <p className="mt-1 text-xs font-medium text-ink">
                      {book.authors.join(", ")}
                    </p>
                  ) : null}
                  {book.description ? (
                    <p className="mt-2 text-sm text-ink-muted line-clamp-3">
                      {book.description}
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
