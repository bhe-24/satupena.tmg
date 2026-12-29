"use client";

import * as React from "react";
import { Award, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { listAllMembers } from "@/lib/membership/service";
import {
  deleteContribution,
  listAllContributions,
  saveContribution,
} from "@/lib/phase2/service";
import {
  CONTRIBUTION_TYPES,
  CONTRIBUTION_TYPE_LABELS,
  type ContributionType,
  type MemberContributionDoc,
  type MemberDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminKontribusiContent() {
  const { firebaseUser, profile } = useAuth();
  const [members, setMembers] = React.useState<MemberDoc[]>([]);
  const [items, setItems] = React.useState<MemberContributionDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedMemberId, setSelectedMemberId] = React.useState("");
  const [type, setType] = React.useState<ContributionType>("SPEAKER");
  const [title, setTitle] = React.useState("");
  const [date, setDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [verified, setVerified] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    Promise.all([
      listAllMembers().catch(() => []),
      listAllContributions().catch(() => []),
    ])
      .then(([mList, cList]) => {
        if (!active) return;
        setMembers(mList);
        setItems(cList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.memberId === selectedMemberId);
    if (!member || !title.trim() || !date) {
      setErr("Pilih anggota, isi judul kontribusi, dan tanggal.");
      return;
    }
    setErr(null);
    setMsg(null);
    try {
      await saveContribution(
        {
          uid: member.uid,
          memberId: member.memberId,
          memberName: member.fullName,
          type,
          title,
          date: new Date(date).toISOString(),
          verified,
          notes,
        },
        actor
      );
      setItems(await listAllContributions());
      setTitle("");
      setNotes("");
      setMsg("Kontribusi anggota dicatat.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan kontribusi.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus catatan kontribusi ini?")) return;
    await deleteContribution(id, actor);
    setItems((prev) => prev.filter((c) => c.contributionId !== id));
    setMsg("Catatan dihapus.");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Operasional Phase 2
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Kelola Kontribusi Anggota
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <h2 className="text-lg font-extrabold text-ink">Catat Kontribusi Baru</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Mencatat peran narasumber, panitia, pengurus, dan program literasi tanpa
            membuat peringkat atau kompetisi penulis.
          </p>
          <form onSubmit={handleSave} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="c-member" className="block text-sm font-medium text-ink">Anggota</label>
                <select
                  id="c-member"
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                  required
                >
                  <option value="">-- Pilih Anggota --</option>
                  {members.map((m) => (
                    <option key={m.memberId} value={m.memberId}>
                      {m.fullName} ({m.memberNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="c-type" className="block text-sm font-medium text-ink">Jenis Kontribusi</label>
                <select
                  id="c-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as ContributionType)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  {CONTRIBUTION_TYPES.map((t) => (
                    <option key={t} value={t}>{CONTRIBUTION_TYPE_LABELS[t]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input label="Judul / Peran Kegiatan" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <Input label="Tanggal" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <Input label="Catatan Tambahan (opsional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <label className="inline-flex items-center gap-2 text-[13px] text-ink cursor-pointer">
              <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
              Tandai sebagai terverifikasi pengurus
            </label>
            <div>
              <Button type="submit" className="min-h-[44px]">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Simpan Kontribusi
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat daftar kontribusi..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Belum ada kontribusi manual tercatat"
          description="Kontribusi otomatis dari karya terbit dan kehadiran kegiatan tetap tampil di akun masing-masing anggota."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <Card key={item.contributionId}>
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="navy">{CONTRIBUTION_TYPE_LABELS[item.type]}</Badge>
                    {item.verified ? (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                        Terverifikasi
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[14px] font-bold text-ink">{item.memberName} — {item.title}</p>
                  <p className="text-xs text-ink-muted">{formatDateID(item.date)}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => void handleDelete(item.contributionId)}>
                  <Trash2 className="h-4 w-4 text-rose-700" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminKontribusiPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminKontribusiContent />
    </ProtectedRoute>
  );
}
