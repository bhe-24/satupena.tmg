"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { getEvents } from "@/lib/firebase/queries";
import {
  EVENT_REGISTRATION_STATUSES,
  EVENT_STATUS_LABELS,
  type EventDoc,
  type EventRegistrationStatus,
} from "@/types/database";
import { cn, formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function KegiatanPage() {
  const [events, setEvents] = React.useState<EventDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<
    EventRegistrationStatus | "ALL"
  >("ALL");

  React.useEffect(() => {
    let active = true;
    getEvents()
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

  const filtered = React.useMemo(() => {
    if (statusFilter === "ALL") return events;
    return events.filter((e) => e.registrationStatus === statusFilter);
  }, [events, statusFilter]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="max-w-2xl">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Kalender Literasi
        </p>
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink sm:mt-1.5 sm:text-3xl">
          Kegiatan &amp; Agenda
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Jadwal diskusi buku, lokakarya kepenulisan, peluncuran antologi, dan
          pertemuan rutin Satupena Temanggung.
        </p>
      </header>

      <div className="space-y-2.5">
        <div className="sm:hidden">
          <label htmlFor="kegiatan-status-select" className="mb-1 block text-xs font-bold text-ink-muted">
            Pilih status kegiatan
          </label>
          <select
            id="kegiatan-status-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EventRegistrationStatus | "ALL")}
            className="min-h-[44px] w-full rounded-xl border border-border-strong bg-surface px-3.5 text-[14px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
          >
            <option value="ALL">Semua Status ({events.length})</option>
            {EVENT_REGISTRATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {EVENT_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
        <div
          className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Filter status kegiatan"
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === "ALL"}
            onClick={() => setStatusFilter("ALL")}
            className={cn(
              "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-semibold cursor-pointer",
              statusFilter === "ALL"
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-border bg-surface text-ink-muted hover:text-navy-900"
            )}
          >
            Semua
          </button>
          {EVENT_REGISTRATION_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={statusFilter === st}
              onClick={() => setStatusFilter(st)}
              className={cn(
                "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-semibold cursor-pointer",
                statusFilter === st
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-border bg-surface text-ink-muted hover:text-navy-900"
              )}
            >
              {EVENT_STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Memuat agenda kegiatan..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={
            events.length === 0
              ? "Belum ada agenda terjadwal"
              : "Tidak ada kegiatan pada status ini"
          }
          description={
            events.length === 0
              ? "Kegiatan terbaru beserta informasi kuota dan pendaftaran akan tampil otomatis setelah dipublikasikan oleh pengurus."
              : "Pilih status lain untuk melihat agenda lainnya."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((event) => (
            <Link
              key={event.eventId}
              href={`/kegiatan/${event.eventId}`}
              className="group block rounded-xl"
            >
              <Card className="h-full overflow-hidden transition-colors group-hover:border-navy-700/50">
                {event.poster ? (
                  <div className="aspect-[16/8] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={event.poster}
                      alt={event.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        event.registrationStatus === "OPEN" ? "success" : "gold"
                      }
                    >
                      {EVENT_STATUS_LABELS[event.registrationStatus]}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      {formatDateID(event.date)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl font-bold text-ink group-hover:text-navy-700">
                    {event.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted line-clamp-3">
                    {event.description}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-ink-muted">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {event.location}
                    </span>
                    {event.quota ? (
                      <span className="flex items-center gap-1 font-mono">
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {event.registeredCount ?? 0}/{event.quota}
                      </span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
