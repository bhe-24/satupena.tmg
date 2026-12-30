"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BookOpen, Download, Library, Lock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getBookById } from "@/lib/firebase/queries";
import { openStoredDocument } from "@/lib/media/inlineMedia";
import { BOOK_CATEGORY_LABELS, type BookDoc } from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

const ACCESS_LABELS: Record<BookDoc["accessType"], string> = {
  CATALOG_ONLY: "Hanya Katalog",
  READ_ONLINE: "Baca Daring",
  DOWNLOADABLE: "Dapat Diunduh",
  MEMBERS_ONLY: "Khusus Anggota",
};

function BukuDetailInner() {
  const params = useParams<{ bookId: string }>();
  const { firebaseUser } = useAuth();
  const [book, setBook] = React.useState<BookDoc | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [docBusy, setDocBusy] = React.useState(false);
  const [docErr, setDocErr] = React.useState<string | null>(null);

  const handleOpenDoc = async (mode: "open" | "download") => {
    if (!book?.fileUrl) return;
    setDocBusy(true);
    setDocErr(null);
    try {
      await openStoredDocument(book.fileUrl, `${book.title}.pdf`, mode);
    } catch (e) {
      setDocErr(e instanceof Error ? e.message : "Gagal membuka dokumen.");
    } finally {
      setDocBusy(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    getBookById(params.bookId)
      .then((res) => {
        if (active) setBook(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.bookId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Memuat detail buku..." />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-2xl px-3.5 py-8 sm:px-6 sm:py-12">
        <EmptyState
          icon={Library}
          title="Buku tidak ditemukan"
          description="Entri buku ini tidak tersedia dalam katalog resmi Satupena Temanggung."
          action={
            <Link
              href="/perpustakaan"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Kembali ke Perpustakaan
            </Link>
          }
        />
      </div>
    );
  }

  const fileAllowed = Boolean(book.fileUrl && book.distributionAllowed);
  const needsAuth = book.accessType === "MEMBERS_ONLY" && !firebaseUser;

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <Link
        href="/perpustakaan"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Perpustakaan
      </Link>

      <Card>
        <CardContent className="grid gap-8 p-6 sm:p-8 md:grid-cols-12">
          <div className="md:col-span-4">
            {book.cover ? (
              <div className="overflow-hidden rounded-xl border border-border bg-surface-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={book.cover}
                  alt={book.title}
                  className="aspect-[3/4] w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-2xl border border-[#0756a8]/20 bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] p-6 text-center text-white">
                <Library className="h-9 w-9 text-[#bfeaff]" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold leading-snug">{book.title}</p>
              </div>
            )}
          </div>

          <div className="space-y-4 md:col-span-8">
            <div className="flex flex-wrap gap-2">
              <Badge variant="navy">
                {BOOK_CATEGORY_LABELS[book.category] ?? "Terbitan Lainnya"}
              </Badge>
              <Badge variant="gold">{ACCESS_LABELS[book.accessType]}</Badge>
            </div>

            <h1 className="text-3xl font-extrabold text-ink">
              {book.title}
            </h1>

            <dl className="grid gap-3 rounded-lg border border-border bg-paper p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">Penulis</dt>
                <dd className="font-medium text-ink">
                  {book.authors.length > 0 ? book.authors.join(", ") : "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Tahun Terbit</dt>
                <dd className="font-mono font-medium text-ink">
                  {book.publicationYear > 0 ? book.publicationYear : "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Penerbit</dt>
                <dd className="font-medium text-ink">{book.publisher || "-"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">ISBN</dt>
                <dd className="font-mono font-medium text-ink">
                  {book.isbn || "-"}
                </dd>
              </div>
            </dl>

            {book.description ? (
              <p className="text-sm leading-relaxed text-ink-muted">
                {book.description}
              </p>
            ) : null}

            <div className="space-y-2 pt-2">
              {docErr ? <Alert variant="error">{docErr}</Alert> : null}
              {!fileAllowed ? (
                <Alert variant="info">
                  Buku ini tersedia sebagai arsip katalog. Berkas digital tidak
                  didistribusikan secara bebas sesuai hak distribusi penerbit.
                </Alert>
              ) : needsAuth ? (
                <Link
                  href={`/masuk?next=${encodeURIComponent(`/perpustakaan/${book.bookId}`)}`}
                  className={buttonClasses({ variant: "primary" })}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Masuk untuk Mengakses Buku
                </Link>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    disabled={docBusy}
                    onClick={() => void handleOpenDoc("open")}
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    {docBusy ? "Menyiapkan..." : "Baca Dokumen"}
                  </Button>
                  {book.accessType === "DOWNLOADABLE" ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={docBusy}
                      onClick={() => void handleOpenDoc("download")}
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Unduh PDF
                    </Button>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


export default function BukuDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <LoadingState label="Memuat halaman..." />
        </div>
      }
    >
      <BukuDetailInner />
    </React.Suspense>
  );
}
