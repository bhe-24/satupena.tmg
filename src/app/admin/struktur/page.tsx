"use client";

import * as React from "react";
import { Loader2, Pencil, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  deleteStructureMember,
  listAllStructure,
  saveStructureMember,
  uploadAdminImage,
} from "@/lib/admin/content-service";
import type { OrganizationStructureDoc } from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminStrukturContent() {
  const { firebaseUser, profile } = useAuth();
  const [items, setItems] = React.useState<OrganizationStructureDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [name, setName] = React.useState("");
  const [position, setPosition] = React.useState("");
  const [division, setDivision] = React.useState("Pengurus Harian");
  const [period, setPeriod] = React.useState("2026-2031");
  const [order, setOrder] = React.useState("1");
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
    listAllStructure()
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
    setName("");
    setPosition("");
    setDivision("Pengurus Harian");
    setPeriod("2026-2031");
    setOrder("1");
    setPhotoUrl(null);
    setPhotoFile(null);
  };

  const handleEdit = (p: OrganizationStructureDoc) => {
    setEditingId(p.structureId);
    setName(p.name);
    setPosition(p.position);
    setDivision(p.division);
    setPeriod(p.period);
    setOrder(String(p.order ?? 1));
    setPhotoUrl(p.profilePhoto ?? null);
    setPhotoFile(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !position.trim()) {
      setErr("Nama dan jabatan wajib diisi.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      let finalPhoto = photoUrl;
      if (photoFile) {
        finalPhoto = await uploadAdminImage("covers", photoFile, "structure");
      }
      await saveStructureMember(
        {
          structureId: editingId,
          name,
          position,
          division,
          period,
          order: Number(order) || 99,
          profilePhoto: finalPhoto,
        },
        actor
      );
      setItems(await listAllStructure());
      setMsg(editingId ? "Data pengurus diperbarui." : "Pengurus ditambahkan.");
      resetForm();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan pengurus.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus pengurus ini?")) return;
    await deleteStructureMember(id, actor);
    setItems((prev) => prev.filter((i) => i.structureId !== id));
    setMsg("Pengurus dihapus.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Profil Organisasi
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Struktur Kepengurusan
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Nama Lengkap" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="Jabatan" placeholder="Ketua / Sekretaris / Koordinator" value={position} onChange={(e) => setPosition(e.target.value)} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Bidang / Divisi" value={division} onChange={(e) => setDivision(e.target.value)} required />
              <Input label="Periode" value={period} onChange={(e) => setPeriod(e.target.value)} required />
              <Input label="Urutan Tampil" type="number" value={order} onChange={(e) => setOrder(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-navy-900 hover:bg-navy-50">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {photoFile ? photoFile.name : "Unggah Foto"}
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
                  {editingId ? "Simpan Perubahan" : "Tambah Pengurus"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat struktur kepengurusan..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Belum ada data kepengurusan"
          description="Data yang ditambahkan di sini akan tampil otomatis di halaman /tentang."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <Card key={p.structureId}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div>
                  <Badge variant="navy">{p.division}</Badge>
                  <h3 className="mt-2 text-lg font-bold text-ink">
                    {p.name}
                  </h3>
                  <p className="text-xs text-ink-muted">{p.position}</p>
                  <p className="mt-1 text-[11px] text-ink-muted">Periode {p.period}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => handleEdit(p)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(p.structureId)}>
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

export default function AdminStrukturPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"]}>
      <AdminStrukturContent />
    </ProtectedRoute>
  );
}
