"use client";

import * as React from "react";
import {
  CalendarDays,
  Download,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AdminNav } from "@/components/admin/AdminNav";
import { useAuth } from "@/context/AuthContext";
import {
  deleteEvent,
  listAllEvents,
  listEventRegistrations,
  uploadAdminImage,
} from "@/lib/admin/content-service";
import {
  checkInByToken,
  downloadCsv,
  saveEventExtended,
  updateAttendanceWithHistory,
} from "@/lib/phase2/service";
import {
  ATTENDANCE_STATUS_LABELS,
  EVENT_PARTICIPANT_TYPES,
  EVENT_PARTICIPANT_TYPE_LABELS,
  EVENT_REGISTRATION_STATUSES,
  EVENT_STATUS_LABELS,
  type AttendanceStatus,
  type EventDoc,
  type EventParticipantType,
  type EventRegistrationDoc,
  type EventRegistrationStatus,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";

function AdminAgendaContent() {
  const { firebaseUser, profile } = useAuth();
  const [events, setEvents] = React.useState<EventDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [title, setTitle] = React.useState("");
  const [date, setDate] = React.useState("");
  const [timeLabel, setTimeLabel] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [organizer, setOrganizer] = React.useState("Satupena Temanggung");
  const [quota, setQuota] = React.useState("");
  const [status, setStatus] = React.useState<EventRegistrationStatus>("OPEN");
  const [participantType, setParticipantType] =
    React.useState<EventParticipantType>("PUBLIC_ALLOWED");
  const [registrationDeadline, setRegistrationDeadline] = React.useState("");
  const [allowSelfCancel, setAllowSelfCancel] = React.useState(true);
  const [enableCertificate, setEnableCertificate] = React.useState(true);
  const [attendanceMode, setAttendanceMode] = React.useState<
    "QR_AND_MANUAL" | "MANUAL_ONLY"
  >("QR_AND_MANUAL");
  const [archived, setArchived] = React.useState(false);
  const [cancelledReason, setCancelledReason] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [registrationInfo, setRegistrationInfo] = React.useState("");
  const [posterUrl, setPosterUrl] = React.useState<string | null>(null);
  const [posterFile, setPosterFile] = React.useState<File | null>(null);
  const [existingCount, setExistingCount] = React.useState(0);

  const [expandedEventId, setExpandedEventId] = React.useState<string | null>(null);
  const [registrations, setRegistrations] = React.useState<EventRegistrationDoc[]>([]);
  const [qrTokenInput, setQrTokenInput] = React.useState("");
  const [qrBusy, setQrBusy] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({
      uid: firebaseUser?.uid ?? "",
      role: profile?.role,
      name: profile?.displayName ?? firebaseUser?.email ?? undefined,
    }),
    [firebaseUser, profile]
  );

  React.useEffect(() => {
    let active = true;
    listAllEvents()
      .then((res) => {
        if (active) setEvents(res);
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
    setDate("");
    setTimeLabel("");
    setLocation("");
    setOrganizer("Satupena Temanggung");
    setQuota("");
    setStatus("OPEN");
    setParticipantType("PUBLIC_ALLOWED");
    setRegistrationDeadline("");
    setAllowSelfCancel(true);
    setEnableCertificate(true);
    setAttendanceMode("QR_AND_MANUAL");
    setArchived(false);
    setCancelledReason("");
    setDescription("");
    setRegistrationInfo("");
    setPosterUrl(null);
    setPosterFile(null);
    setExistingCount(0);
  };

  const handleEdit = (ev: EventDoc) => {
    setEditingId(ev.eventId);
    setTitle(ev.title);
    setDate(ev.date.slice(0, 10));
    setTimeLabel(ev.timeLabel ?? "");
    setLocation(ev.location);
    setOrganizer(ev.organizer);
    setQuota(ev.quota ? String(ev.quota) : "");
    setStatus(ev.registrationStatus);
    setParticipantType(ev.participantType ?? "PUBLIC_ALLOWED");
    setRegistrationDeadline(ev.registrationDeadline?.slice(0, 10) ?? "");
    setAllowSelfCancel(ev.allowSelfCancel ?? true);
    setEnableCertificate(ev.enableCertificate ?? true);
    setAttendanceMode(ev.attendanceMode ?? "QR_AND_MANUAL");
    setArchived(Boolean(ev.archived));
    setCancelledReason(ev.cancelledReason ?? "");
    setDescription(ev.description);
    setRegistrationInfo(ev.registrationInfo ?? "");
    setPosterUrl(ev.poster ?? null);
    setPosterFile(null);
    setExistingCount(ev.registeredCount ?? 0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || !location.trim() || !description.trim()) {
      setErr("Nama kegiatan, tanggal, lokasi, dan deskripsi wajib diisi.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      let finalPoster = posterUrl;
      if (posterFile) {
        finalPoster = await uploadAdminImage("events", posterFile);
      }
      await saveEventExtended(
        {
          eventId: editingId,
          title,
          date: new Date(date).toISOString(),
          timeLabel,
          location,
          organizer,
          quota: quota ? Number(quota) : null,
          registrationStatus: status,
          participantType,
          registrationDeadline: registrationDeadline
            ? new Date(`${registrationDeadline}T23:59:59`).toISOString()
            : null,
          allowSelfCancel,
          enableCertificate,
          attendanceMode,
          archived,
          cancelledReason: cancelledReason || null,
          description,
          registrationInfo,
          poster: finalPoster,
          registeredCount: existingCount,
        },
        actor
      );
      setEvents(await listAllEvents());
      setMsg(editingId ? "Kegiatan diperbarui." : "Kegiatan berhasil ditambahkan.");
      resetForm();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan kegiatan.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRegistrations = async (eventId: string) => {
    if (expandedEventId === eventId) {
      setExpandedEventId(null);
      return;
    }
    setExpandedEventId(eventId);
    setQrTokenInput("");
    setRegistrations(await listEventRegistrations(eventId));
  };

  const handleAttendance = async (
    reg: EventRegistrationDoc,
    nextStatus: AttendanceStatus
  ) => {
    setErr(null);
    try {
      const history = await updateAttendanceWithHistory({
        registration: reg,
        nextStatus,
        actor,
        method: "MANUAL",
      });
      setRegistrations((prev) =>
        prev.map((r) =>
          r.registrationId === reg.registrationId
            ? {
                ...r,
                attendance: nextStatus,
                checkedInAt: nextStatus === "PRESENT" ? new Date().toISOString() : null,
                attendanceHistory: history,
              }
            : r
        )
      );
      setMsg(
        `Presensi ${reg.attendeeName} diperbarui menjadi ${ATTENDANCE_STATUS_LABELS[nextStatus]}.`
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal mengubah presensi.");
    }
  };

  const handleQrCheckIn = async (eventId: string) => {
    if (!qrTokenInput.trim()) return;
    setQrBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const updated = await checkInByToken(eventId, qrTokenInput, actor);
      setRegistrations((prev) =>
        prev.map((r) => (r.registrationId === updated.registrationId ? updated : r))
      );
      setMsg(`QR valid! ${updated.attendeeName} tercatat HADIR.`);
      setQrTokenInput("");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Verifikasi QR gagal.");
    } finally {
      setQrBusy(false);
    }
  };

  const handleExportCsv = (ev: EventDoc) => {
    downloadCsv(
      `peserta-${ev.eventId}.csv`,
      ["Nama", "Email", "WhatsApp", "Kategori", "Status", "Presensi", "Token QR", "Waktu Daftar"],
      registrations.map((r) => [
        r.attendeeName,
        r.attendeeEmail,
        r.attendeePhone ?? "",
        r.isGuest ? "Umum" : "Anggota",
        r.status,
        ATTENDANCE_STATUS_LABELS[r.attendance] ?? r.attendance,
        r.checkInToken ?? "",
        r.createdAt,
      ])
    );
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus kegiatan ini?")) return;
    await deleteEvent(id, actor);
    setEvents((prev) => prev.filter((ev) => ev.eventId !== id));
    setMsg("Kegiatan dihapus.");
  };

  const activeCount = registrations.filter((r) => r.status !== "CANCELLED").length;
  const presentCount = registrations.filter((r) => r.attendance === "PRESENT").length;
  const excusedCount = registrations.filter((r) => r.attendance === "EXCUSED").length;
  const absentCount = registrations.filter((r) => r.attendance === "ABSENT").length;
  const presentPct = activeCount > 0 ? Math.round((presentCount / activeCount) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 pb-10 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Operasional Phase 2
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Kegiatan, Peserta &amp; Presensi QR
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-5">
          <h2 className="text-lg font-extrabold text-ink">
            {editingId ? "Edit Kegiatan" : "Buat Kegiatan Baru"}
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Nama Kegiatan" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input label="Penyelenggara" value={organizer} onChange={(e) => setOrganizer(e.target.value)} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input label="Tanggal Kegiatan" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              <Input label="Waktu (opsional)" placeholder="09.00 - 12.00 WIB" value={timeLabel} onChange={(e) => setTimeLabel(e.target.value)} />
              <Input label="Batas Pendaftaran" type="date" value={registrationDeadline} onChange={(e) => setRegistrationDeadline(e.target.value)} />
              <Input label="Kuota (opsional)" type="number" min={1} value={quota} onChange={(e) => setQuota(e.target.value)} />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="ev-status" className="block text-sm font-medium text-ink">Status Kegiatan</label>
                <select
                  id="ev-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EventRegistrationStatus)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  {EVENT_REGISTRATION_STATUSES.map((st) => (
                    <option key={st} value={st}>{EVENT_STATUS_LABELS[st]}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ev-ptype" className="block text-sm font-medium text-ink">Jenis Peserta</label>
                <select
                  id="ev-ptype"
                  value={participantType}
                  onChange={(e) => setParticipantType(e.target.value as EventParticipantType)}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  {EVENT_PARTICIPANT_TYPES.map((pt) => (
                    <option key={pt} value={pt}>{EVENT_PARTICIPANT_TYPE_LABELS[pt]}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ev-attmode" className="block text-sm font-medium text-ink">Mode Presensi</label>
                <select
                  id="ev-attmode"
                  value={attendanceMode}
                  onChange={(e) => setAttendanceMode(e.target.value as "QR_AND_MANUAL" | "MANUAL_ONLY")}
                  className="flex min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="QR_AND_MANUAL">QR Token &amp; Manual</option>
                  <option value="MANUAL_ONLY">Manual Panitia</option>
                </select>
              </div>
            </div>

            <Input label="Lokasi" value={location} onChange={(e) => setLocation(e.target.value)} required />

            <div className="space-y-1.5">
              <label htmlFor="ev-desc" className="block text-sm font-medium text-ink">Deskripsi Kegiatan</label>
              <textarea
                id="ev-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-border-strong bg-surface p-3 text-sm"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Info Pendaftaran Tambahan (opsional)" value={registrationInfo} onChange={(e) => setRegistrationInfo(e.target.value)} />
              <Input label="Alasan Pembatalan (jika dibatalkan)" value={cancelledReason} onChange={(e) => setCancelledReason(e.target.value)} />
            </div>

            <div className="flex flex-wrap gap-4 text-[13px] text-ink">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allowSelfCancel} onChange={(e) => setAllowSelfCancel(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                Izinkan peserta membatalkan sendiri
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={enableCertificate} onChange={(e) => setEnableCertificate(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                Aktifkan e-sertifikat (khusus status Hadir)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="h-4 w-4 accent-[#092f68]" />
                Arsipkan kegiatan
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-surface px-3.5 text-xs font-semibold text-navy-900 hover:bg-navy-50">
                <Upload className="h-4 w-4" aria-hidden="true" />
                {posterFile ? posterFile.name : posterUrl ? "Ganti Poster" : "Unggah Poster"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPosterFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
              <div className="flex gap-2">
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Batal Edit
                  </Button>
                ) : null}
                <Button type="submit" disabled={saving} className="min-h-[44px]">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                  {editingId ? "Simpan Perubahan" : "Terbitkan Kegiatan"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat daftar kegiatan..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada kegiatan"
          description="Buat kegiatan pertama melalui formulir di atas."
        />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <Card key={ev.eventId}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={ev.archived ? "neutral" : "gold"}>
                        {ev.archived ? "Arsip" : EVENT_STATUS_LABELS[ev.registrationStatus]}
                      </Badge>
                      <Badge variant="navy">
                        {EVENT_PARTICIPANT_TYPE_LABELS[ev.participantType ?? "PUBLIC_ALLOWED"]}
                      </Badge>
                      <span className="text-xs text-ink-muted">
                        {formatDateID(ev.date)} &bull; {ev.location}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-extrabold text-ink">{ev.title}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => void handleToggleRegistrations(ev.eventId)}>
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Peserta &amp; Presensi ({ev.registeredCount ?? 0})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleEdit(ev)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void handleDelete(ev.eventId)}>
                      <Trash2 className="h-4 w-4 text-rose-700" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {expandedEventId === ev.eventId ? (
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-xl bg-paper p-2.5 text-center">
                        <p className="text-lg font-extrabold text-ink">{activeCount}</p>
                        <p className="text-[11px] text-ink-muted">Terdaftar Aktif</p>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-2.5 text-center">
                        <p className="text-lg font-extrabold text-emerald-800">{presentCount} ({presentPct}%)</p>
                        <p className="text-[11px] text-emerald-700">Hadir</p>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-2.5 text-center">
                        <p className="text-lg font-extrabold text-amber-800">{excusedCount}</p>
                        <p className="text-[11px] text-amber-700">Izin</p>
                      </div>
                      <div className="rounded-xl bg-rose-50 p-2.5 text-center">
                        <p className="text-lg font-extrabold text-rose-800">{absentCount}</p>
                        <p className="text-[11px] text-rose-700">Tidak Hadir</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="flex flex-1 gap-2">
                        <input
                          type="text"
                          value={qrTokenInput}
                          onChange={(e) => setQrTokenInput(e.target.value)}
                          placeholder="Masukkan kode token QR (mis. TKT-XXXXXX)..."
                          className="min-h-[42px] flex-1 rounded-xl border border-border-strong bg-surface px-3 font-mono text-xs"
                        />
                        <Button size="sm" disabled={qrBusy} onClick={() => void handleQrCheckIn(ev.eventId)} className="min-h-[42px]">
                          <QrCode className="h-4 w-4" aria-hidden="true" />
                          Verifikasi QR
                        </Button>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => handleExportCsv(ev)} className="min-h-[42px]">
                        <Download className="h-4 w-4" aria-hidden="true" />
                        Unduh CSV
                      </Button>
                    </div>

                    {registrations.length === 0 ? (
                      <p className="text-xs text-ink-muted">Belum ada pendaftar.</p>
                    ) : (
                      <div className="space-y-2">
                        {registrations.map((reg) => (
                          <div key={reg.registrationId} className="space-y-2 rounded-xl border border-border bg-paper p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="font-bold text-ink">
                                  {reg.attendeeName}{" "}
                                  <span className="font-normal text-ink-muted">
                                    ({reg.isGuest ? "Umum" : "Anggota"})
                                  </span>
                                </p>
                                <p className="text-ink-muted">
                                  {reg.attendeeEmail}
                                  {reg.checkInToken ? ` · ${reg.checkInToken}` : ""}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge
                                  variant={
                                    reg.attendance === "PRESENT"
                                      ? "success"
                                      : reg.attendance === "EXCUSED"
                                        ? "warning"
                                        : reg.attendance === "ABSENT"
                                          ? "danger"
                                          : "neutral"
                                  }
                                >
                                  {ATTENDANCE_STATUS_LABELS[reg.attendance] ?? reg.attendance}
                                </Badge>
                                <Button size="sm" variant="outline" onClick={() => void handleAttendance(reg, "PRESENT")}>Hadir</Button>
                                <Button size="sm" variant="outline" onClick={() => void handleAttendance(reg, "EXCUSED")}>Izin</Button>
                                <Button size="sm" variant="ghost" onClick={() => void handleAttendance(reg, "ABSENT")}>Absen</Button>
                              </div>
                            </div>
                            {reg.attendanceHistory && reg.attendanceHistory.length > 0 ? (
                              <p className="text-[11px] text-ink-muted">
                                Riwayat terakhir:{" "}
                                {reg.attendanceHistory[reg.attendanceHistory.length - 1].method ?? "MANUAL"}{" "}
                                &rarr;{" "}
                                {ATTENDANCE_STATUS_LABELS[reg.attendanceHistory[reg.attendanceHistory.length - 1].to]}{" "}
                                ({formatDateID(reg.attendanceHistory[reg.attendanceHistory.length - 1].at)})
                              </p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminAgendaPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"]}>
      <AdminAgendaContent />
    </ProtectedRoute>
  );
}
