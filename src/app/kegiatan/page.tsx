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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Kalender Literasi
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Kegiatan &amp; Agenda
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Jadwal diskusi buku, lokakarya kepenulisan, peluncuran antologi, dan
          pertemuan rutin Satupena Temanggung.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter status kegiatan">
        <button
          type="button"
          role="tab"
          aria-selected={statusFilter === "ALL"}
          onClick={() => setStatusFilter("ALL")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer",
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
              "rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer",
              statusFilter === st
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-border bg-surface text-ink-muted hover:text-navy-900"
            )}
          >
            {EVENT_STATUS_LABELS[st]}
          </button>
        ))}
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
                  <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900 group-hover:text-navy-700">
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
