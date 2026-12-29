"use client";

import * as React from "react";
import { BookMarked, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  deleteBook,
  listAllSatupenaBooks,
  saveBook,
  uploadAdminImage,
  uploadBookPdf,
} from "@/lib/admin/content-service";
import {
  BOOK_ACCESS_TYPES,
  BOOK_CATEGORIES,
  BOOK_CATEGORY_LABELS,
  type BookAccessType,
  type BookCategory,
  type BookDoc,
} from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminBukuContent() {
  const { firebaseUser, profile } = useAuth();
  const [books, setBooks] = React.useState<BookDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<BookCategory>("ANTOLOGI_PUISI");
  const [authorsText, setAuthorsText] = React.useState("");
  const [publisher, setPublisher] = React.useState("Satupena Temanggung");
  const [year, setYear] = React.useState("2026");
  const [isbn, setIsbn] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [accessType, setAccessType] = React.useState<BookAccessType>("CATALOG_ONLY");
  const [distributionAllowed, setDistributionAllowed] = React.useState(false);
  const [coverUrl, setCoverUrl] = React.useState<string | null>(null);
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [fileUrl, setFileUrl] = React.useState<string | null>(null);
  const [pdfFile, setPdfFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    listAllSatupenaBooks()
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

  const resetForm = () => {
    setEditingId(undefined);
    setTitle("");
    setCategory("ANTOLOGI_PUISI");
    setAuthorsText("");
    setPublisher("Satupena Temanggung");
    setYear("2026");
    setIsbn("");
    setDescription("");
    setAccessType("CATALOG_ONLY");
    setDistributionAllowed(false);
    setCoverUrl(null);
    setCoverFile(null);
    setFileUrl(null);
    setPdfFile(null);
  };

  const handleEdit = (b: BookDoc) => {
    setEditingId(b.bookId);
    setTitle(b.title);
    setCategory(b.category);
    setAuthorsText(b.authors.join(", "));
    setPublisher(b.publisher ?? "");
    setYear(String(b.publicationYear || 2026));
    setIsbn(b.isbn ?? "");
    setDescription(b.description ?? "");
    setAccessType(b.accessType);
    setDistributionAllowed(b.distributionAllowed);
    setCoverUrl(b.cover ?? null);
    setCoverFile(null);
    setFileUrl(b.fileUrl ?? null);
    setPdfFile(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !authorsText.trim()) {
      setErr("Judul buku dan penulis wajib diisi.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const scopeId = editingId || `book-${Date.now()}`;
      let finalCover = coverUrl;
      let finalPdf = fileUrl;
      if (coverFile) {
        finalCover = await uploadAdminImage("satupena_books", coverFile, scopeId);
      }
      if (pdfFile) {
        finalPdf = await uploadBookPdf(scopeId, pdfFile);
      }
      await saveBook(
        {
          bookId: editingId,
          title,
          category,
          authors: authorsText.split(","),
          publisher,
          publicationYear: Number(year) || 2026,
          isbn,
          description,
          cover: finalCover,
          fileUrl: finalPdf,
          accessType,
          distributionAllowed,
        },
        actor
      );
      setBooks(await listAllSatupenaBooks());
      setMsg(editingId ? "Buku diperbarui." : "Buku ditambahkan ke satupena_books.");
      resetForm();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan buku.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus buku ini dari katalog Satupena?")) return;
    await deleteBook(id, actor);
    setBooks((prev) => prev.filter((b) => b.bookId !== id));
    setMsg("Buku dihapus.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Perpustakaan Digital (satupena_books)
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-navy-900">
          Direktori Buku Satupena
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-6">
          <h2 className="font-serif text-xl font-semibold text-navy-900">
            {editingId ? "Edit Buku" : "Tambah Buku Baru"}
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Judul Buku" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input
                label="Penulis (pisahkan dengan koma)"
                value={authorsText}
                onChange={(e) => setAuthorsText(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <label htmlFor="bk-cat" className="block text-sm font-medium text-ink">
                  Kategori
                </label>
                <select
                  id="bk-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BookCategory)}
                  className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
                >
                  {BOOK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {BOOK_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <Input label="Penerbit" value={publisher} onChange={(e) => setPublisher(e.target.value)} />
              <Input label="Tahun Terbit" type="number" value={year} onChange={(e) => setYear(e.target.value)} />
              <Input label="ISBN (opsional)" value={isbn} onChange={(e) => setIsbn(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bk-desc" className="block text-sm font-medium text-ink">
                Deskripsi Singkat
              </label>
              <textarea
                id="bk-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="bk-access" className="block text-sm font-medium text-ink">
                  Status Akses
                </label>
                <select
                  id="bk-access"
                  value={accessType}
                  onChange={(e) => setAccessType(e.target.value as BookAccessType)}
                  className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
                >
                  {BOOK_ACCESS_TYPES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2.5 pt-6 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={distributionAllowed}
                  onChange={(e) => setDistributionAllowed(e.target.checked)}
                  className="h-4 w-4 accent-navy-900"
                />
                <span>Hak distribusi digital diizinkan (baca / unduh)</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-navy-900 hover:bg-navy-50">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {coverFile ? coverFile.name : "Unggah Sampul"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-navy-900 hover:bg-navy-50">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {pdfFile ? pdfFile.name : "Unggah PDF (maks 25 MB)"}
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                {editingId ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                    Batal
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  {editingId ? "Simpan Perubahan" : "Simpan Buku"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat katalog buku..." />
      ) : books.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="Belum ada buku di satupena_books"
          description="Tambahkan antologi, buku nonfiksi, atau dokumentasi resmi Satupena Temanggung."
        />
      ) : (
        <div className="space-y-3">
          {books.map((b) => (
            <Card key={b.bookId}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="navy">{BOOK_CATEGORY_LABELS[b.category]}</Badge>
                    <Badge variant="neutral">{b.accessType}</Badge>
                    <span className="font-mono text-xs text-ink-muted">
                      {b.publicationYear}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-semibold text-navy-900">
                    {b.title}
                  </h3>
                  <p className="text-xs text-ink-muted">{b.authors.join(", ")}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(b)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(b.bookId)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminBukuPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"]}>
      <AdminBukuContent />
    </ProtectedRoute>
  );
}
