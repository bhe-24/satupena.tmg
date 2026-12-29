"use client";

import * as React from "react";
import { Loader2, Newspaper, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  deleteNews,
  listAllNews,
  saveNews,
  uploadAdminImage,
} from "@/lib/admin/content-service";
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_LABELS,
  type NewsCategory,
  type NewsDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminBeritaContent() {
  const { firebaseUser, profile } = useAuth();
  const [items, setItems] = React.useState<NewsDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<NewsCategory>("BERITA_ORGANISASI");
  const [excerpt, setExcerpt] = React.useState("");
  const [content, setContent] = React.useState("");
  const [authorName, setAuthorName] = React.useState("Redaksi Satupena");
  const [status, setStatus] = React.useState<NewsDoc["status"]>("PUBLISHED");
  const [thumbUrl, setThumbUrl] = React.useState<string | null>(null);
  const [thumbFile, setThumbFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    listAllNews()
      .then((res) => {
        if (active) setItems(res);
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
    setCategory("BERITA_ORGANISASI");
    setExcerpt("");
    setContent("");
    setAuthorName(profile?.displayName || "Redaksi Satupena");
    setStatus("PUBLISHED");
    setThumbUrl(null);
    setThumbFile(null);
  };

  const handleEdit = (n: NewsDoc) => {
    setEditingId(n.newsId);
    setTitle(n.title);
    setCategory(n.category);
    setExcerpt(n.excerpt ?? "");
    setContent(n.content);
    setAuthorName(n.authorName);
    setStatus(n.status);
    setThumbUrl(n.thumbnail ?? null);
    setThumbFile(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setErr("Judul dan isi berita wajib diisi.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      let finalThumb = thumbUrl;
      if (thumbFile) {
        finalThumb = await uploadAdminImage("news", thumbFile);
      }
      await saveNews(
        {
          newsId: editingId,
          title,
          category,
          excerpt,
          content,
          authorName,
          status,
          thumbnail: finalThumb,
        },
        actor
      );
      setItems(await listAllNews());
      setMsg(editingId ? "Berita diperbarui." : "Berita berhasil ditambahkan.");
      resetForm();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan berita.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus berita ini secara permanen?")) return;
    await deleteNews(id, actor);
    setItems((prev) => prev.filter((i) => i.newsId !== id));
    setMsg("Berita dihapus.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Manajemen Konten
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-navy-900">
          Berita &amp; Informasi
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-6">
          <h2 className="font-serif text-xl font-semibold text-navy-900">
            {editingId ? "Edit Berita" : "Tulis Berita Baru"}
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <Input
              label="Judul Berita"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="news-cat" className="block text-sm font-medium text-ink">
                  Kategori
                </label>
                <select
                  id="news-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NewsCategory)}
                  className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
                >
                  {NEWS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {NEWS_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="news-status" className="block text-sm font-medium text-ink">
                  Status
                </label>
                <select
                  id="news-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as NewsDoc["status"])}
                  className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="PUBLISHED">Terbit</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Arsip</option>
                </select>
              </div>
              <Input
                label="Penulis Berita"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
              />
            </div>

            <Input
              label="Ringkasan (opsional)"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />

            <div className="space-y-1.5">
              <label htmlFor="news-content" className="block text-sm font-medium text-ink">
                Isi Berita
              </label>
              <textarea
                id="news-content"
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-navy-900 hover:bg-navy-50">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {thumbFile ? thumbFile.name : thumbUrl ? "Ganti Thumbnail" : "Unggah Thumbnail"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
              <div className="flex gap-2">
                {editingId ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                    Batal Edit
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  {editingId ? "Simpan Perubahan" : "Simpan Berita"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat daftar berita..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title="Belum ada berita"
          description="Tambahkan berita atau pengumuman pertama menggunakan formulir di atas."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.newsId}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="navy">{NEWS_CATEGORY_LABELS[n.category]}</Badge>
                    <Badge variant={n.status === "PUBLISHED" ? "success" : "neutral"}>
                      {n.status}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      {formatDateID(n.publishedAt || n.updatedAt)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-semibold text-navy-900">
                    {n.title}
                  </h3>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(n)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(n.newsId)}>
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

export default function AdminBeritaPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"]}>
      <AdminBeritaContent />
    </ProtectedRoute>
  );
}
