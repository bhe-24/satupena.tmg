"use client";

import * as React from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { getEvents } from "@/lib/firebase/queries";
import { EVENT_STATUS_LABELS, type EventDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function KegiatanPage() {
  const [events, setEvents] = React.useState<EventDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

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

      {loading ? (
        <LoadingState label="Memuat agenda kegiatan..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada agenda terjadwal"
          description="Kegiatan terbaru beserta informasi kuota dan pendaftaran akan tampil otomatis setelah dipublikasikan oleh pengurus."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <Card key={event.eventId}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="gold">
                    {EVENT_STATUS_LABELS[event.registrationStatus]}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatDateID(event.date)}
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900">
                  {event.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted line-clamp-3">
                  {event.description}
                </p>
                <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-xs text-ink-muted">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {event.location}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
