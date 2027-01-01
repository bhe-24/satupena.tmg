"use client";

import * as React from "react";
import {
  CalendarDays,
  CheckCircle2,
  CopyCheck,
  Loader2,
  Megaphone,
  MessageSquare,
  Pin,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import { listAllEvents, saveEvent } from "@/lib/admin/content-service";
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

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

interface AssistantDraft {
  title: string;
  body: string;
  category: AnnouncementCategory;
  targetType: AnnouncementTarget;
  isPinned: boolean;
  relatedPath: string;
}

interface AssistantSchedule {
  hasSchedule: boolean;
  eventTitle: string;
  date: string;
  timeLabel: string;
  location: string;
  organizer: string;
  speaker: string;
  officer: string;
  notes: string;
}

function isIsoDate(value?: string): boolean {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value.trim()));
}

function AdminNotifikasiContent() {
  const { firebaseUser, profile } = useAuth();
  const [announcements, setAnnouncements] = React.useState<AnnouncementDoc[]>([]);
  const [events, setEvents] = React.useState<EventDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Form manual pengumuman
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

  // Asisten AI pengumuman & jadwal interaktif
  const [rawPaste, setRawPaste] = React.useState("");
  const [chatHistory, setChatHistory] = React.useState<ChatMsg[]>([]);
  const [followUpInput, setFollowUpInput] = React.useState("");
  const [followUpQuestions, setFollowUpQuestions] = React.useState<string[]>([]);
  const [aiReply, setAiReply] = React.useState<string | null>(null);
  const [aiReady, setAiReady] = React.useState(false);
  const [aiDraft, setAiDraft] = React.useState<AssistantDraft | null>(null);
  const [aiSchedule, setAiSchedule] = React.useState<AssistantSchedule | null>(null);
  const [alsoCreateAgenda, setAlsoCreateAgenda] = React.useState(true);
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiPublishing, setAiPublishing] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);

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

  const callAssistant = async (nextMessages: ChatMsg[], currentDraft: AssistantDraft | null) => {
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/announcement-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          currentDraft,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        assistantReply?: string;
        followUpQuestions?: string[];
        readyToPublish?: boolean;
        draft?: AssistantDraft;
        schedule?: AssistantSchedule | null;
      };
      if (!res.ok || !json.ok || !json.draft) {
        throw new Error(json.error || "Gagal menyusun draf pengumuman.");
      }
      setChatHistory([
        ...nextMessages,
        { role: "assistant", content: json.assistantReply || "Draf diperbarui." },
      ]);
      setAiReply(json.assistantReply || "Draf pengumuman berhasil disusun.");
      setFollowUpQuestions(Array.isArray(json.followUpQuestions) ? json.followUpQuestions : []);
      setAiReady(Boolean(json.readyToPublish));
      setAiDraft(json.draft);
      setAiSchedule(json.schedule ?? null);
      if (json.schedule?.hasSchedule && isIsoDate(json.schedule.date)) {
        setAlsoCreateAgenda(true);
      }
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "Gagal menghubungi asisten penyusunan pengumuman."
      );
    } finally {
      setAiBusy(false);
    }
  };

  const handleGenerateFromPaste = async () => {
    const text = rawPaste.trim();
    if (!text) {
      setAiError("Tempelkan isi pesan atau catatan mentah terlebih dahulu.");
      return;
    }
    const nextMessages: ChatMsg[] = [{ role: "user", content: text }];
    await callAssistant(nextMessages, null);
  };

  const handleSendFollowUp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const reply = followUpInput.trim();
    if (!reply) return;
    const nextMessages: ChatMsg[] = [...chatHistory, { role: "user", content: reply }];
    setFollowUpInput("");
    await callAssistant(nextMessages, aiDraft);
  };

  const handleResetAssistant = () => {
    setRawPaste("");
    setChatHistory([]);
    setFollowUpInput("");
    setFollowUpQuestions([]);
    setAiReply(null);
    setAiReady(false);
    setAiDraft(null);
    setAiSchedule(null);
    setAiError(null);
  };

  const handleCopyDraftToForm = () => {
    if (!aiDraft) return;
    setTitle(aiDraft.title);
    setBody(aiDraft.body);
    setCategory(aiDraft.category);
    setTargetType(aiDraft.targetType);
    setIsPinned(aiDraft.isPinned);
    setRelatedPath(aiDraft.relatedPath || "/portal/notifikasi");
    setStatus("PUBLISHED");
    setSendPush(true);
    setMsg("Draf dari asisten disalin ke formulir di bawah. Silakan periksa lalu simpan.");
    setErr(null);
  };

  const handlePublishAiDraft = async () => {
    if (!firebaseUser || !aiDraft) return;
    if (!aiDraft.title.trim() || !aiDraft.body.trim()) {
      setAiError("Judul dan isi draf pengumuman belum lengkap.");
      return;
    }
    setAiPublishing(true);
    setAiError(null);
    setMsg(null);
    setErr(null);
    try {
      let targetPath = aiDraft.relatedPath || "/portal/notifikasi";
      let createdAgendaTitle: string | null = null;

      if (alsoCreateAgenda && aiSchedule?.hasSchedule && isIsoDate(aiSchedule.date)) {
        const extraLines = [
          aiSchedule.speaker ? `Pemateri / Narasumber: ${aiSchedule.speaker}` : "",
          aiSchedule.officer ? `Petugas / Moderator: ${aiSchedule.officer}` : "",
          aiSchedule.notes ? aiSchedule.notes : "",
        ].filter(Boolean);

        const eventDescription = [
          aiDraft.body.trim(),
          extraLines.length > 0 ? `\nDetail Petugas:\n${extraLines.join("\n")}` : "",
        ]
          .filter(Boolean)
          .join("\n");

        const createdEvent = await saveEvent(
          {
            title: aiSchedule.eventTitle.trim() || aiDraft.title.trim(),
            description: eventDescription,
            date: aiSchedule.date.trim(),
            timeLabel: aiSchedule.timeLabel.trim() || undefined,
            location: aiSchedule.location.trim() || "Akan diinformasikan",
            organizer: aiSchedule.organizer.trim() || "Satupena Temanggung",
            registrationStatus: "OPEN",
          },
          { uid: firebaseUser.uid, role: profile?.role }
        );
        targetPath = `/kegiatan/${createdEvent.eventId}`;
        createdAgendaTitle = createdEvent.title;
        setEvents(await listAllEvents().catch(() => events));
      }

      const result = await saveAndNotifyAnnouncement(
        {
          title: aiDraft.title,
          body: aiDraft.body,
          category: aiDraft.category,
          targetType: aiDraft.targetType,
          isPinned: aiDraft.isPinned,
          status: "PUBLISHED",
          relatedPath: targetPath,
          sendPushNotifications: true,
        },
        { uid: firebaseUser.uid, role: profile?.role }
      );
      setAnnouncements(await listAllAnnouncements());
      setMsg(
        createdAgendaTitle
          ? `Pengumuman diterbitkan (${result.notifiedCount} notifikasi dikirim) dan agenda "${createdAgendaTitle}" otomatis ditambahkan!`
          : `Pengumuman diterbitkan (${result.notifiedCount} notifikasi dikirim tanpa duplikasi).`
      );
      handleResetAssistant();
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "Gagal menerbitkan pengumuman dari draf."
      );
    } finally {
      setAiPublishing(false);
    }
  };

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

      {/* Asisten AI Pengumuman & Jadwal Interaktif */}
      <Card className="overflow-hidden border-[#a8cbe9] bg-gradient-to-br from-[#f4f9ff] via-white to-[#fffaf0]">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#087fc3] to-[#0756a8] text-white shadow-sm">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[16px] font-extrabold text-[#082c62]">
                  Asisten AI Pengumuman &amp; Jadwal
                </h2>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  Tempel salinan pesan dari Ketua Satupena atau catatan rapat — asisten akan menyusun pengumuman &amp; jadwal otomatis, lalu menanyakan detail yang masih kurang.
                </p>
              </div>
            </div>
            {aiDraft || chatHistory.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetAssistant}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Mulai Ulang
              </Button>
            ) : null}
          </div>

          {aiError ? <Alert variant="error">{aiError}</Alert> : null}

          {!aiDraft ? (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder="Contoh: Assalamualaikum, Sabtu depan kita ada diskusi buku di Pendopo Temanggung jam 09.00. Tolong umumkan ke semua anggota ya."
                className="w-full rounded-xl border border-[#b7d3ec] bg-white p-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-[#0756a8]"
              />
              <Button
                type="button"
                disabled={aiBusy || !rawPaste.trim()}
                onClick={() => void handleGenerateFromPaste()}
                className="min-h-[44px]"
              >
                {aiBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {aiBusy ? "Menyusun Pengumuman..." : "Susun Otomatis"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Balasan Interaktif & Pertanyaan Lanjutan */}
              <div className="rounded-xl border border-[#cbdceb] bg-white p-3.5 space-y-2.5">
                <div className="flex items-start gap-2">
                  <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#0756a8]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-[13px] font-medium leading-relaxed text-ink">
                      {aiReply}
                    </p>
                    {aiReady ? (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                        Siap Diterbitkan
                      </Badge>
                    ) : null}
                  </div>
                </div>

                {followUpQuestions.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {followUpQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setFollowUpInput((prev) => (prev ? `${prev}\n${q} ` : `${q} `))}
                        className="rounded-full border border-[#b7d3ec] bg-[#eef5fc] px-3 py-1 text-left text-[11.5px] font-semibold text-[#0756a8] transition-colors hover:bg-[#dcebfa] cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                ) : null}

                <form onSubmit={(e) => void handleSendFollowUp(e)} className="flex flex-col gap-2 pt-1 sm:flex-row">
                  <input
                    type="text"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    placeholder="Jawab pertanyaan atau minta revisi (misal: Pemateri Ibu Ani, moderator Pak Budi)..."
                    className="flex min-h-[42px] flex-1 rounded-xl border border-border-strong bg-paper px-3 text-[13px] text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-[#0756a8]"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={aiBusy || !followUpInput.trim()}
                    className="min-h-[42px] shrink-0"
                  >
                    {aiBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    Perbarui Draf
                  </Button>
                </form>
              </div>

              {/* Pratinjau Pengumuman & Jadwal */}
              <div className="rounded-xl border border-[#b7d3ec] bg-white p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold tracking-wider text-[#0756a8] uppercase">
                    Pratinjau Pengumuman
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="navy">
                      {ANNOUNCEMENT_CATEGORY_LABELS[aiDraft.category]}
                    </Badge>
                    <Badge variant="neutral">
                      {TARGET_LABELS[aiDraft.targetType]}
                    </Badge>
                    {aiDraft.isPinned ? (
                      <Badge variant="gold">
                        <Pin className="mr-1 h-3 w-3" aria-hidden="true" />
                        Disematkan
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div>
                  <h3 className="text-[16px] font-extrabold text-ink">
                    {aiDraft.title}
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-ink">
                    {aiDraft.body}
                  </p>
                </div>

                {aiSchedule?.hasSchedule ? (
                  <div className="rounded-xl border border-[#efdcb5] bg-[#fffaf0] p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#745a24]">
                      <CalendarDays className="h-4 w-4" aria-hidden="true" />
                      Ringkasan Jadwal Kegiatan
                    </div>
                    <dl className="grid gap-1.5 text-[12px] sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold text-ink-muted">Kegiatan</dt>
                        <dd className="font-bold text-ink">{aiSchedule.eventTitle || aiDraft.title}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-ink-muted">Tanggal</dt>
                        <dd className="font-bold text-ink">
                          {isIsoDate(aiSchedule.date)
                            ? formatDateID(aiSchedule.date)
                            : aiSchedule.date || "Belum ditentukan"}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-ink-muted">Waktu</dt>
                        <dd className="font-bold text-ink">{aiSchedule.timeLabel || "Belum ditentukan"}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-ink-muted">Lokasi</dt>
                        <dd className="font-bold text-ink">{aiSchedule.location || "Belum ditentukan"}</dd>
                      </div>
                      {aiSchedule.speaker ? (
                        <div>
                          <dt className="font-semibold text-ink-muted">Pemateri</dt>
                          <dd className="font-bold text-ink">{aiSchedule.speaker}</dd>
                        </div>
                      ) : null}
                      {aiSchedule.officer ? (
                        <div>
                          <dt className="font-semibold text-ink-muted">Petugas / Moderator</dt>
                          <dd className="font-bold text-ink">{aiSchedule.officer}</dd>
                        </div>
                      ) : null}
                    </dl>
                    {isIsoDate(aiSchedule.date) ? (
                      <label className="inline-flex items-center gap-2 pt-1 text-[12px] font-semibold text-ink cursor-pointer">
                        <input
                          type="checkbox"
                          checked={alsoCreateAgenda}
                          onChange={(e) => setAlsoCreateAgenda(e.target.checked)}
                          className="h-4 w-4 accent-[#0756a8]"
                        />
                        Sekaligus simpan ke daftar Agenda Kegiatan
                      </label>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    disabled={aiPublishing || aiBusy}
                    onClick={() => void handlePublishAiDraft()}
                    className="min-h-[42px]"
                  >
                    {aiPublishing ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    Simpan &amp; Umumkan Sekarang
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={aiPublishing || aiBusy}
                    onClick={handleCopyDraftToForm}
                    className="min-h-[42px]"
                  >
                    <CopyCheck className="h-4 w-4" aria-hidden="true" />
                    Salin ke Formulir
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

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
