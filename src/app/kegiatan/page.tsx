"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Search, Users } from "lucide-react";
import { useHeaderSearch } from "@/context/HeaderSearchContext";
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
  const [search, setSearch] = useHeaderSearch({
    placeholder: "Cari kegiatan atau lokasi...",
    ariaLabel: "Cari kegiatan",
  });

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
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      const matchStatus =
        statusFilter === "ALL" || e.registrationStatus === statusFilter;
      const matchSearch =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [events, statusFilter, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-3.5 px-3.5 py-3 pb-10 sm:space-y-5 sm:px-6 sm:py-7">
      <header className="hidden lg:block">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">
          Kegiatan &amp; Agenda
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Jadwal diskusi buku, lokakarya kepenulisan, peluncuran antologi, dan
          pertemuan rutin Satupena Temanggung.
        </p>
      </header>

      <div className="relative hidden w-full max-w-sm lg:block">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kegiatan atau lokasi..."
          aria-label="Cari kegiatan"
          className="flex h-10 w-full rounded-xl border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
        />
      </div>

      {/* Satu pemilih status horizontal yang bersih tanpa dropdown browser duplikat */}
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
            "min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer",
            statusFilter === "ALL"
              ? "border-navy-900 bg-navy-900 text-white"
              : "border-border bg-surface text-ink-muted hover:text-navy-900"
          )}
        >
          Semua ({events.length})
        </button>
        {EVENT_REGISTRATION_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            role="tab"
            aria-selected={statusFilter === st}
            onClick={() => setStatusFilter(st)}
            className={cn(
              "min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer",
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
              : "Tidak ada kegiatan pada filter ini"
          }
          description={
            events.length === 0
              ? "Kegiatan terbaru beserta informasi kuota dan pendaftaran akan tampil otomatis setelah dipublikasikan oleh pengurus."
              : "Pilih status lain atau ubah kata kunci pencarian."
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:gap-4">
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
                <CardContent className="p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        event.registrationStatus === "OPEN" ? "success" : "gold"
                      }
                    >
                      {EVENT_STATUS_LABELS[event.registrationStatus]}
                    </Badge>
                    <span className="text-[11px] text-ink-muted">
                      {formatDateID(event.date)}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-[15px] font-bold text-ink group-hover:text-navy-700 sm:text-lg">
                    {event.title}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted line-clamp-2 sm:text-sm sm:line-clamp-3">
                    {event.description}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-ink-muted">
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
