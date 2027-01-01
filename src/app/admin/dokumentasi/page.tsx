"use client";

import * as React from "react";
import { FolderOpen, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  deleteTimelineItem,
  listAllTimeline,
  saveTimelineItem,
  uploadAdminImage,
} from "@/lib/admin/content-service";
import type { OrganizationTimelineDoc } from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminDokumentasiContent() {
  const { firebaseUser, profile } = useAuth();
  const [items, setItems] = React.useState<OrganizationTimelineDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const currentYear = String(new Date().getFullYear());
  const [year, setYear] = React.useState(currentYear);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [archiveUrl, setArchiveUrl] = React.useState("");
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(null);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    listAllTimeline()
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
    setYear("2026");
    setTitle("");
    setDescription("");
    setArchiveUrl("");
    setPhotoUrl(null);
    setPhotoFile(null);
  };

  const handleEdit = (t: OrganizationTimelineDoc) => {
    setEditingId(t.timelineId);
    setYear(String(t.year));
    setTitle(t.title);
    setDescription(t.description);
    setArchiveUrl(t.archiveUrl ?? "");
    setPhotoUrl(t.photoUrl ?? null);
    setPhotoFile(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setErr("Judul peristiwa dan deskripsi wajib diisi.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      let finalPhoto = photoUrl;
      if (photoFile) {
        finalPhoto = await uploadAdminImage("covers", photoFile, "timeline");
      }
      await saveTimelineItem(
        {
          timelineId: editingId,
          year: Number(year) || 2026,
          title,
          description,
          archiveUrl,
          photoUrl: finalPhoto,
        },
        actor
      );
      setItems(await listAllTimeline());
      setMsg(editingId ? "Dokumentasi diperbarui." : "Dokumentasi ditambahkan.");
      resetForm();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan dokumentasi.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus catatan linimasa ini?")) return;
    await deleteTimelineItem(id, actor);
    setItems((prev) => prev.filter((i) => i.timelineId !== id));
    setMsg("Catatan dihapus.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Arsip &amp; Perjalanan
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Dokumentasi &amp; Linimasa
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              <Input label="Tahun" type="number" value={year} onChange={(e) => setYear(e.target.value)} required />
              <div className="sm:col-span-3">
                <Input label="Judul Peristiwa" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tl-desc" className="block text-sm font-medium text-ink">
                Deskripsi Singkat
              </label>
              <textarea
                id="tl-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                required
              />
            </div>
            <Input
              label="Tautan Arsip Terkait (opsional)"
              placeholder="https://..."
              value={archiveUrl}
              onChange={(e) => setArchiveUrl(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-navy-900 hover:bg-navy-50">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {photoFile ? photoFile.name : "Unggah Foto Dokumentasi"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
              <div className="flex gap-2">
                {editingId ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                    Batal
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                  {editingId ? "Simpan Perubahan" : "Tambah Peristiwa"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat dokumentasi..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="Belum ada dokumentasi linimasa"
          description="Peristiwa yang ditambahkan akan tampil di timeline interaktif halaman /tentang dan galeri Beranda."
        />
      ) : (
        <div className="space-y-3">
          {items.map((t) => (
            <Card key={t.timelineId}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Badge variant="gold">{t.year}</Badge>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">
                    {t.title}
                  </h3>
                  <p className="text-xs text-ink-muted">{t.description}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(t)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(t.timelineId)}>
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

export default function AdminDokumentasiPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"]}>
      <AdminDokumentasiContent />
    </ProtectedRoute>
  );
}
