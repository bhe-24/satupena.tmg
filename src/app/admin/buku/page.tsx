"use client";

import * as React from "react";
import {
  BookMarked,
  FileText,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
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
  deleteArchive,
  listAllArchivesAdmin,
  saveArchive,
  uploadArchiveFile,
} from "@/lib/phase2/service";
import {
  ARCHIVE_CATEGORIES,
  ARCHIVE_CATEGORY_LABELS,
  BOOK_ACCESS_TYPES,
  BOOK_CATEGORIES,
  BOOK_CATEGORY_LABELS,
  type ArchiveCategory,
  type BookAccessType,
  type BookCategory,
  type BookDoc,
  type OrganizationArchiveDoc,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminBukuContent() {
  const { firebaseUser, profile } = useAuth();
  const [tab, setTab] = React.useState<"BOOKS" | "ARCHIVES">("BOOKS");
  const [books, setBooks] = React.useState<BookDoc[]>([]);
  const [archives, setArchives] = React.useState<OrganizationArchiveDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Buku state
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<BookCategory>("ANTOLOGI_PUISI");
  const [authorsText, setAuthorsText] = React.useState("");
  const [publisher, setPublisher] = React.useState("Satupena Temanggung");
  const currentYear = String(new Date().getFullYear());
  const [year, setYear] = React.useState(currentYear);
  const [isbn, setIsbn] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [accessType, setAccessType] = React.useState<BookAccessType>("CATALOG_ONLY");
  const [distributionAllowed, setDistributionAllowed] = React.useState(false);
  const [coverUrl, setCoverUrl] = React.useState<string | null>(null);
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [fileUrl, setFileUrl] = React.useState<string | null>(null);
  const [pdfFile, setPdfFile] = React.useState<File | null>(null);

  // Arsip state
  const [arcTitle, setArcTitle] = React.useState("");
  const [arcCat, setArcCat] = React.useState<ArchiveCategory>("WORKSHOP_MATERIAL");
  const [arcVisibility, setArcVisibility] = React.useState<"PUBLIC" | "INTERNAL">("PUBLIC");
  const [arcDistAllowed, setArcDistAllowed] = React.useState(false);
  const [arcYear, setArcYear] = React.useState(currentYear);
  const [arcDesc, setArcDesc] = React.useState("");
  const [arcFile, setArcFile] = React.useState<File | null>(null);

  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    Promise.all([
      listAllSatupenaBooks().catch(() => []),
      listAllArchivesAdmin().catch(() => []),
    ])
      .then(([bList, aList]) => {
        if (!active) return;
        setBooks(bList);
        setArchives(aList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resetBookForm = () => {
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

  const handleEditBook = (b: BookDoc) => {
    setTab("BOOKS");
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

  const handleSaveBook = async (e: React.FormEvent) => {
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
      if (coverFile) finalCover = await uploadAdminImage("satupena_books", coverFile, scopeId);
      if (pdfFile) finalPdf = await uploadBookPdf(scopeId, pdfFile);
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
      setMsg(editingId ? "Buku diperbarui." : "Buku terbitan berhasil ditambahkan.");
      resetBookForm();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan buku.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arcTitle.trim()) {
      setErr("Judul arsip wajib diisi.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      let uploadedUrl: string | null = null;
      let fileName: string | null = null;
      let fileSize: number | null = null;
      if (arcFile) {
        uploadedUrl = await uploadArchiveFile(arcVisibility, arcFile);
        fileName = arcFile.name;
        fileSize = arcFile.size;
      }
      await saveArchive(
        {
          title: arcTitle,
          category: arcCat,
          visibility: arcVisibility,
          distributionAllowed: arcVisibility === "INTERNAL" ? false : arcDistAllowed,
          year: Number(arcYear) || 2026,
          description: arcDesc,
          fileUrl: uploadedUrl,
          fileName,
          fileSize,
        },
        actor
      );
      setArchives(await listAllArchivesAdmin());
      setArcTitle("");
      setArcDesc("");
      setArcFile(null);
      setArcDistAllowed(false);
      setMsg("Dokumen arsip disimpan.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan arsip.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!window.confirm("Hapus buku ini dari katalog Satupena?")) return;
    await deleteBook(id, actor);
    setBooks((prev) => prev.filter((b) => b.bookId !== id));
    setMsg("Buku dihapus.");
  };

  const handleDeleteArchive = async (id: string) => {
    if (!window.confirm("Hapus dokumen arsip ini?")) return;
    await deleteArchive(id, actor);
    setArchives((prev) => prev.filter((a) => a.archiveId !== id));
    setMsg("Arsip dihapus.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Perpustakaan &amp; Arsip Digital
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Buku &amp; Arsip Organisasi
        </h1>
      </div>

      <AdminNav />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("BOOKS")}
          className={cn(
            "min-h-[42px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "BOOKS" ? "bg-[#092f68] text-white" : "border border-border bg-white text-ink-muted"
          )}
        >
          Buku Terbitan ({books.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("ARCHIVES")}
          className={cn(
            "min-h-[42px] rounded-xl px-4 text-[13px] font-bold cursor-pointer",
            tab === "ARCHIVES" ? "bg-[#092f68] text-white" : "border border-border bg-white text-ink-muted"
          )}
        >
          Arsip Publik &amp; Internal ({archives.length})
        </button>
      </div>

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      {tab === "BOOKS" ? (
        <>
          <Card>
            <CardContent className="p-5">
              <h2 className="text-lg font-extrabold text-ink">
                {editingId ? "Edit Buku" : "Tambah Buku Baru"}
              </h2>
              <form onSubmit={handleSaveBook} className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Judul Buku" value={title} onChange={(e) => setTitle(e.target.value)} required />
                  <Input label="Penulis (pisahkan dengan koma)" value={authorsText} onChange={(e) => setAuthorsText(e.target.value)} required />
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <label htmlFor="bk-cat" className="block text-sm font-medium text-ink">Kategori</label>
                    <select id="bk-cat" value={category} onChange={(e) => setCategory(e.target.value as BookCategory)} className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm">
                      {BOOK_CATEGORIES.map((c) => <option key={c} value={c}>{BOOK_CATEGORY_LABELS[c]}</option>)}
                    </select>
                  </div>
                  <Input label="Penerbit" value={publisher} onChange={(e) => setPublisher(e.target.value)} />
                  <Input label="Tahun Terbit" type="number" value={year} onChange={(e) => setYear(e.target.value)} />
                  <Input label="ISBN (opsional)" value={isbn} onChange={(e) => setIsbn(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="bk-desc" className="block text-sm font-medium text-ink">Deskripsi Singkat</label>
                  <textarea id="bk-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-border-strong bg-surface p-3 text-sm" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="bk-access" className="block text-sm font-medium text-ink">Status Akses</label>
                    <select id="bk-access" value={accessType} onChange={(e) => setAccessType(e.target.value as BookAccessType)} className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm">
                      {BOOK_ACCESS_TYPES.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <label className="flex items-center gap-2.5 pt-6 text-sm text-ink cursor-pointer">
                    <input type="checkbox" checked={distributionAllowed} onChange={(e) => setDistributionAllowed(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                    <span>Hak distribusi digital diizinkan</span>
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-navy-900">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {coverFile ? coverFile.name : "Unggah Sampul"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)} className="sr-only" />
                    </label>
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-navy-900">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {pdfFile ? pdfFile.name : "Unggah PDF (maks 5 MB)"}
                      <input type="file" accept="application/pdf" onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)} className="sr-only" />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    {editingId ? <Button type="button" variant="outline" onClick={resetBookForm}>Batal</Button> : null}
                    <Button type="submit" disabled={saving}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                      {editingId ? "Simpan Perubahan" : "Simpan Buku"}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>

          {loading ? (
            <LoadingState label="Memuat buku..." />
          ) : books.length === 0 ? (
            <EmptyState icon={BookMarked} title="Belum ada buku terbitan" description="Tambahkan buku resmi Satupena Temanggung melalui formulir di atas." />
          ) : (
            <div className="space-y-2.5">
              {books.map((b) => (
                <Card key={b.bookId}>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{BOOK_CATEGORY_LABELS[b.category]}</Badge>
                        <Badge variant="neutral">{b.accessType}</Badge>
                        <span className="font-mono text-xs text-ink-muted">{b.publicationYear}</span>
                      </div>
                      <h3 className="mt-1 text-[15px] font-bold text-ink">{b.title}</h3>
                      <p className="text-xs text-ink-muted">{b.authors.join(", ")}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleEditBook(b)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void handleDeleteBook(b.bookId)}>
                        <Trash2 className="h-4 w-4 text-rose-700" aria-hidden="true" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <Card>
            <CardContent className="p-5">
              <h2 className="text-lg font-extrabold text-ink">Unggah Arsip Digital Organisasi</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Pisahkan secara ketat antara arsip <strong>PUBLIC</strong> dan{" "}
                <strong>INTERNAL</strong> (hanya pengurus).
              </p>
              <form onSubmit={handleSaveArchive} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Input label="Judul Dokumen / Arsip" value={arcTitle} onChange={(e) => setArcTitle(e.target.value)} required />
                  </div>
                  <Input label="Tahun" type="number" value={arcYear} onChange={(e) => setArcYear(e.target.value)} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="arc-cat" className="block text-sm font-medium text-ink">Kategori Arsip</label>
                    <select id="arc-cat" value={arcCat} onChange={(e) => setArcCat(e.target.value as ArchiveCategory)} className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm">
                      {ARCHIVE_CATEGORIES.map((c) => <option key={c} value={c}>{ARCHIVE_CATEGORY_LABELS[c]}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="arc-vis" className="block text-sm font-medium text-ink">Visibilitas Akses</label>
                    <select id="arc-vis" value={arcVisibility} onChange={(e) => setArcVisibility(e.target.value as "PUBLIC" | "INTERNAL")} className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm">
                      <option value="PUBLIC">PUBLIK (Boleh tampil di /perpustakaan)</option>
                      <option value="INTERNAL">INTERNAL (Khusus Pengurus/Admin)</option>
                    </select>
                  </div>
                </div>
                <Input label="Keterangan Singkat (opsional)" value={arcDesc} onChange={(e) => setArcDesc(e.target.value)} />
                {arcVisibility === "PUBLIC" ? (
                  <label className="inline-flex items-center gap-2 text-[13px] text-ink cursor-pointer">
                    <input type="checkbox" checked={arcDistAllowed} onChange={(e) => setArcDistAllowed(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                    Izinkan unduhan publik (sudah memiliki izin hak cipta/distribusi)
                  </label>
                ) : (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    Dokumen internal otomatis dikunci dari unduhan publik.
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-navy-900">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {arcFile ? arcFile.name : "Pilih Berkas (PDF / Gambar maks 5 MB)"}
                    <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setArcFile(e.target.files?.[0] ?? null)} className="sr-only" />
                  </label>
                  <Button type="submit" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                    Simpan Arsip
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {loading ? (
            <LoadingState label="Memuat arsip..." />
          ) : archives.length === 0 ? (
            <EmptyState icon={FileText} title="Belum ada dokumen arsip" description="Unggah materi workshop, laporan kegiatan, atau dokumen internal di atas." />
          ) : (
            <div className="space-y-2.5">
              {archives.map((arc) => (
                <Card key={arc.archiveId}>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{ARCHIVE_CATEGORY_LABELS[arc.category]}</Badge>
                        <Badge variant={arc.visibility === "INTERNAL" ? "danger" : "success"}>
                          {arc.visibility === "INTERNAL" ? "INTERNAL" : "PUBLIK"}
                        </Badge>
                        <span className="font-mono text-xs text-ink-muted">{arc.year}</span>
                      </div>
                      <h3 className="mt-1 text-[15px] font-bold text-ink">{arc.title}</h3>
                      {arc.fileName ? <p className="text-xs text-ink-muted">{arc.fileName}</p> : null}
                    </div>
                    <div className="flex gap-2">
                      {arc.fileUrl ? (
                        <button
                          type="button"
                          onClick={() => {
                            void import("@/lib/media/inlineMedia").then(({ openStoredDocument }) =>
                              openStoredDocument(
                                arc.fileUrl!,
                                arc.fileName || `${arc.title}.pdf`,
                                "open"
                              )
                            );
                          }}
                          className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg border border-border px-3 text-xs font-bold text-[#092f68]"
                        >
                          Buka Berkas
                        </button>
                      ) : null}
                      <Button size="sm" variant="ghost" onClick={() => void handleDeleteArchive(arc.archiveId)}>
                        <Trash2 className="h-4 w-4 text-rose-700" aria-hidden="true" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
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
