"use client";

import * as React from "react";
import { Bell, Loader2, Send } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { broadcastAnnouncement } from "@/lib/admin/content-service";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

function AdminNotifikasiContent() {
  const { firebaseUser, profile } = useAuth();
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [target, setTarget] = React.useState<
    "ALL_MEMBERS" | "ALL_USERS" | "SINGLE_UID"
  >("ALL_MEMBERS");
  const [recipientUid, setRecipientUid] = React.useState("");
  const [relatedPath, setRelatedPath] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!title.trim() || !message.trim()) {
      setErr("Judul dan isi pengumuman wajib diisi.");
      return;
    }
    setSending(true);
    setMsg(null);
    setErr(null);
    try {
      const count = await broadcastAnnouncement(
        { title, message, target, recipientUid, relatedPath },
        { uid: firebaseUser.uid, role: profile?.role }
      );
      setMsg(`Pengumuman berhasil dikirim ke ${count} akun.`);
      setTitle("");
      setMessage("");
      setRelatedPath("");
      setRecipientUid("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengirim pengumuman.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Komunikasi Resmi
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Kirim Pengumuman &amp; Notifikasi
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center gap-2 text-sm text-ink-muted">
            <Bell className="h-4 w-4 text-navy-800" aria-hidden="true" />
            <span>
              Notifikasi tersimpan langsung ke koleksi <code>notifications</code>{" "}
              untuk setiap penerima nyata.
            </span>
          </div>
          <form onSubmit={handleSend} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="notif-target" className="block text-sm font-medium text-ink">
                Target Penerima
              </label>
              <select
                id="notif-target"
                value={target}
                onChange={(e) =>
                  setTarget(
                    e.target.value as "ALL_MEMBERS" | "ALL_USERS" | "SINGLE_UID"
                  )
                }
                className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
              >
                <option value="ALL_MEMBERS">Semua Anggota Resmi</option>
                <option value="ALL_USERS">Semua Akun Terdaftar</option>
                <option value="SINGLE_UID">Satu Akun (UID)</option>
              </select>
            </div>

            {target === "SINGLE_UID" ? (
              <Input
                label="UID Penerima"
                value={recipientUid}
                onChange={(e) => setRecipientUid(e.target.value)}
                required
              />
            ) : null}

            <Input
              label="Judul Pengumuman"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <div className="space-y-1.5">
              <label htmlFor="notif-msg" className="block text-sm font-medium text-ink">
                Isi Pesan
              </label>
              <textarea
                id="notif-msg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                required
              />
            </div>

            <Input
              label="Tautan Halaman Terkait (opsional, contoh: /kegiatan)"
              value={relatedPath}
              onChange={(e) => setRelatedPath(e.target.value)}
            />

            <Button type="submit" disabled={sending}>
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              Kirim Notifikasi
            </Button>
          </form>
        </CardContent>
      </Card>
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
