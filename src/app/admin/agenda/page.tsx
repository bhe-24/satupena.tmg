"use client";

import * as React from "react";
import {
  CalendarDays,
  Loader2,
  Pencil,
  Plus,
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
  saveEvent,
  updateRegistrationAttendance,
  uploadAdminImage,
} from "@/lib/admin/content-service";
import {
  EVENT_REGISTRATION_STATUSES,
  EVENT_STATUS_LABELS,
  type EventDoc,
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
  const [description, setDescription] = React.useState("");
  const [registrationInfo, setRegistrationInfo] = React.useState("");
  const [posterUrl, setPosterUrl] = React.useState<string | null>(null);
  const [posterFile, setPosterFile] = React.useState<File | null>(null);
  const [existingCount, setExistingCount] = React.useState(0);

  const [expandedEventId, setExpandedEventId] = React.useState<string | null>(null);
  const [registrations, setRegistrations] = React.useState<EventRegistrationDoc[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const actor = React.useMemo(
    () => ({ uid: firebaseUser?.uid ?? "", role: profile?.role }),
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
      await saveEvent(
        {
          eventId: editingId,
          title,
          date: new Date(date).toISOString(),
          timeLabel,
          location,
          organizer,
          quota: quota ? Number(quota) : null,
          registrationStatus: status,
          description,
          registrationInfo,
          poster: finalPoster,
          registeredCount: existingCount,
        },
        actor
      );
      setEvents(await listAllEvents());
      setMsg(editingId ? "Agenda diperbarui." : "Agenda berhasil ditambahkan.");
      resetForm();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan agenda.");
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
    setRegistrations(await listEventRegistrations(eventId));
  };

  const handleAttendance = async (
    regId: string,
    attendance: EventRegistrationDoc["attendance"]
  ) => {
    await updateRegistrationAttendance(regId, attendance, actor);
    setRegistrations((prev) =>
      prev.map((r) => (r.registrationId === regId ? { ...r, attendance } : r))
    );
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus agenda ini?")) return;
    await deleteEvent(id, actor);
    setEvents((prev) => prev.filter((ev) => ev.eventId !== id));
    setMsg("Agenda dihapus.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Manajemen Konten
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-navy-900">
          Agenda &amp; Peserta Kegiatan
        </h1>
      </div>

      <AdminNav />

      {msg ? <Alert variant="success">{msg}</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}

      <Card>
        <CardContent className="p-6">
          <h2 className="font-serif text-xl font-semibold text-navy-900">
            {editingId ? "Edit Agenda" : "Tambah Agenda Baru"}
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nama Kegiatan"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Input
                label="Penyelenggara"
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <Input
                label="Tanggal"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
              <Input
                label="Waktu (opsional)"
                placeholder="09.00 - 12.00 WIB"
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.target.value)}
              />
              <Input
                label="Kuota (opsional)"
                type="number"
                min={1}
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
              />
              <div className="space-y-1.5">
                <label htmlFor="ev-status" className="block text-sm font-medium text-ink">
                  Status
                </label>
                <select
                  id="ev-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as EventRegistrationStatus)
                  }
                  className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
                >
                  {EVENT_REGISTRATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {EVENT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label="Lokasi"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              required
            />

            <div className="space-y-1.5">
              <label htmlFor="ev-desc" className="block text-sm font-medium text-ink">
                Deskripsi Kegiatan
              </label>
              <textarea
                id="ev-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm"
                required
              />
            </div>

            <Input
              label="Informasi Pendaftaran (opsional)"
              value={registrationInfo}
              onChange={(e) => setRegistrationInfo(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-navy-900 hover:bg-navy-50">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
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
                  {editingId ? "Simpan Perubahan" : "Simpan Agenda"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Memuat agenda..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada agenda"
          description="Tambahkan kegiatan literasi pertama menggunakan formulir di atas."
        />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <Card key={ev.eventId}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="gold">
                        {EVENT_STATUS_LABELS[ev.registrationStatus]}
                      </Badge>
                      <span className="text-xs text-ink-muted">
                        {formatDateID(ev.date)} &bull; {ev.location}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-lg font-semibold text-navy-900">
                      {ev.title}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleRegistrations(ev.eventId)}
                    >
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Peserta ({ev.registeredCount ?? 0})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleEdit(ev)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(ev.eventId)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {expandedEventId === ev.eventId ? (
                  <div className="border-t border-border pt-3">
                    {registrations.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        Belum ada peserta yang mendaftar pada agenda ini.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {registrations.map((reg) => (
                          <div
                            key={reg.registrationId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-paper px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-navy-900">
                                {reg.attendeeName}
                              </span>{" "}
                              <span className="text-ink-muted">
                                ({reg.attendeeEmail})
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant={
                                  reg.attendance === "PRESENT"
                                    ? "success"
                                    : reg.attendance === "ABSENT"
                                      ? "danger"
                                      : "neutral"
                                }
                              >
                                {reg.attendance}
                              </Badge>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleAttendance(reg.registrationId, "PRESENT")}
                              >
                                Hadir
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleAttendance(reg.registrationId, "ABSENT")}
                              >
                                Absen
                              </Button>
                            </div>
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
