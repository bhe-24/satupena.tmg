"use client";

import * as React from "react";
import { Loader2, Megaphone, Pin, Send } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { listAllEvents } from "@/lib/admin/content-service";
import {
  listAllAnnouncements,
  saveAndNotifyAnnouncement,
} from "@/lib/phase2/service";
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_LABELS,
  type AnnouncementCategory,
  type AnnouncementDoc,
  type AnnouncementTarget,
  type EventDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

const TARGET_LABELS: Record<AnnouncementTarget, string> = {
  ALL_MEMBERS: "Semua Anggota",
  ACTIVE_MEMBERS: "Anggota Aktif Saja",
  BOARD: "Pengurus & Admin",
  DIVISION: "Bidang Tertentu",
  EVENT_PARTICIPANTS: "Peserta Kegiatan Tertentu",
};

function AdminNotifikasiContent() {
  const { firebaseUser, profile } = useAuth();
  const [announcements, setAnnouncements] = React.useState<AnnouncementDoc[]>([]);
  const [events, setEvents] = React.useState<EventDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [category, setCategory] = React.useState<AnnouncementCategory>("GENERAL");
  const [targetType, setTargetType] = React.useState<AnnouncementTarget>("ALL_MEMBERS");
  const [targetRef, setTargetRef] = React.useState("");
  const [status, setStatus] = React.useState<AnnouncementDoc["status"]>("PUBLISHED");
  const [isPinned, setIsPinned] = React.useState(false);
  const [relatedPath, setRelatedPath] = React.useState("/portal/notifikasi");
  const [sendPush, setSendPush] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      listAllAnnouncements().catch(() => []),
      listAllEvents().catch(() => []),
    ])
      .then(([anns, evs]) => {
        if (!active) return;
        setAnnouncements(anns);
        setEvents(evs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!title.trim() || !body.trim()) {
      setErr("Judul dan isi pengumuman wajib diisi.");
      return;
    }
    setSending(true);
    setMsg(null);
    setErr(null);
    try {
      const result = await saveAndNotifyAnnouncement(
        {
          title,
          body,
          category,
          targetType,
          targetRef,
          isPinned,
          status,
          relatedPath,
          sendPushNotifications: sendPush,
        },
        { uid: firebaseUser.uid, role: profile?.role }
      );
      setAnnouncements(await listAllAnnouncements());
      setMsg(
        status === "PUBLISHED"
          ? `Pengumuman diterbitkan (${result.notifiedCount} notifikasi dikirim tanpa duplikasi).`
          : "Pengumuman disimpan sebagai draf/arsip."
      );
      setTitle("");
      setBody("");
      setIsPinned(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan pengumuman.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Pusat Pengumuman &amp; Komunikasi
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Kelola Pengumuman Organisasi
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSend} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="ann-cat" className="block text-sm font-medium text-ink">Kategori</label>
                <select
                  id="ann-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  {ANNOUNCEMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{ANNOUNCEMENT_CATEGORY_LABELS[c]}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ann-target" className="block text-sm font-medium text-ink">Target Penerima</label>
                <select
                  id="ann-target"
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as AnnouncementTarget)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  {(Object.keys(TARGET_LABELS) as AnnouncementTarget[]).map((t) => (
                    <option key={t} value={t}>{TARGET_LABELS[t]}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ann-status" className="block text-sm font-medium text-ink">Status Publikasi</label>
                <select
                  id="ann-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AnnouncementDoc["status"])}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="PUBLISHED">Terbitkan Sekarang</option>
                  <option value="DRAFT">Simpan Draf</option>
                  <option value="ARCHIVED">Arsipkan</option>
                </select>
              </div>
            </div>

            {targetType === "EVENT_PARTICIPANTS" ? (
              <div className="space-y-1.5">
                <label htmlFor="ann-ev" className="block text-sm font-medium text-ink">Pilih Kegiatan Target</label>
                <select
                  id="ann-ev"
                  value={targetRef}
                  onChange={(e) => setTargetRef(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="">-- Pilih Kegiatan --</option>
                  {events.map((ev) => (
                    <option key={ev.eventId} value={ev.eventId}>{ev.title}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <Input label="Judul Pengumuman" value={title} onChange={(e) => setTitle(e.target.value)} required />

            <div className="space-y-1.5">
              <label htmlFor="ann-body" className="block text-sm font-medium text-ink">Isi Pengumuman</label>
              <textarea
                id="ann-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-border-strong bg-surface p-3 text-sm"
                required
              />
            </div>

            <Input label="Tautan Terkait (opsional)" value={relatedPath} onChange={(e) => setRelatedPath(e.target.value)} />

            <div className="flex flex-wrap gap-4 text-[13px] text-ink">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                Sematkan di Beranda
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={sendPush} onChange={(e) => setSendPush(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                Kirim notifikasi popup ke penerima target
              </label>
            </div>

            <Button type="submit" disabled={sending} className="min-h-[44px]">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
              Simpan &amp; Publikasikan
            </Button>
          </form>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-ink">
          Riwayat Pengumuman ({announcements.length})
        </h2>
        {loading ? (
          <LoadingState label="Memuat pengumuman..." />
        ) : announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Belum ada pengumuman"
            description="Buat pengumuman resmi untuk anggota atau peserta kegiatan tertentu."
          />
        ) : (
          <div className="space-y-2.5">
            {announcements.map((a) => (
              <Card key={a.announcementId}>
                <CardContent className="space-y-1.5 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.isPinned ? (
                      <Badge variant="gold">
                        <Pin className="mr-1 h-3 w-3" aria-hidden="true" />
                        Disematkan
                      </Badge>
                    ) : null}
                    <Badge variant="navy">{ANNOUNCEMENT_CATEGORY_LABELS[a.category]}</Badge>
                    <Badge variant={a.status === "PUBLISHED" ? "success" : "neutral"}>
                      {a.status}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      Target: {TARGET_LABELS[a.targetType]} · {a.notifiedCount ?? 0} notifikasi
                    </span>
                  </div>
                  <h3 className="text-[15px] font-bold text-ink">{a.title}</h3>
                  <p className="text-xs text-ink-muted line-clamp-2">{a.body}</p>
                  <p className="text-[11px] text-ink-muted">
                    {formatDateID(a.publishedAt ?? a.updatedAt)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminNotifikasiPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN"]}>
      <AdminNotifikasiContent />
    </ProtectedRoute>
  );
}
