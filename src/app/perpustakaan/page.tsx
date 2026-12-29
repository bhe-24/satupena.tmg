"use client";

import * as React from "react";
import { Library } from "lucide-react";
import { getBooks } from "@/lib/firebase/queries";
import { BOOK_CATEGORY_LABELS, type BookDoc } from "@/types/database";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function PerpustakaanPage() {
  const [books, setBooks] = React.useState<BookDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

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

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Katalog Publikasi
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Perpustakaan Digital
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Arsip antologi puisi, cerpen, cerita rakyat, buku nonfiksi, dan
          dokumentasi terbitan Satupena Temanggung.
        </p>
      </header>

      {loading ? (
        <LoadingState label="Memuat katalog buku..." />
      ) : books.length === 0 ? (
        <EmptyState
          icon={Library}
          title="Katalog perpustakaan masih kosong"
          description="Buku dan publikasi resmi beserta informasi ISBN serta status akses akan ditambahkan melalui Dashboard Administrator."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <Card key={book.bookId}>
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
                <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900">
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
          ))}
        </div>
      )}
    </div>
  );
}
