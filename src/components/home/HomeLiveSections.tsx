"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Image as ImageIcon,
  Library,
  Newspaper,
  Users,
} from "lucide-react";
import { getHomeOverview, type HomeOverviewData } from "@/lib/firebase/queries";
import {
  EVENT_STATUS_LABELS,
  NEWS_CATEGORY_LABELS,
  WORK_CATEGORY_LABELS,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

const INITIAL_OVERVIEW: HomeOverviewData = {
  stats: { members: 0, publishedWorks: 0, events: 0, books: 0 },
  recentWorks: [],
  featuredMembers: [],
  upcomingEvents: [],
  recentNews: [],
  documentationItems: [],
  error: null,
};

function SectionHeader({
  title,
  href,
  linkLabel = "Lihat Semua",
  id,
}: {
  title: string;
  href: string;
  linkLabel?: string;
  id?: string;
}) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3 sm:mb-3.5">
      <h2 id={id} className="text-[15px] font-extrabold tracking-tight text-ink sm:text-lg">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-[0.06em] text-[#087fc3] uppercase hover:text-[#0756a8] hover:underline underline-offset-4 sm:text-[11px]"
      >
        {linkLabel}
        <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function HomeLiveSections() {
  const [data, setData] = React.useState<HomeOverviewData>(INITIAL_OVERVIEW);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getHomeOverview()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const metrics = [
    { label: "Anggota Aktif", value: data.stats.members, icon: Users },
    { label: "Karya Terbit", value: data.stats.publishedWorks, icon: BookOpenText },
    { label: "Agenda", value: data.stats.events, icon: CalendarDays },
    { label: "Koleksi Buku", value: data.stats.books, icon: Library },
  ];

  return (
    <div className="space-y-5 py-4 pb-8 sm:space-y-9 sm:py-7 sm:pb-12">
      {/* Statistik Ringkas Langsung */}
      <section aria-label="Statistik organisasi">
        <div className="grid grid-cols-2 gap-2 sm:gap-3.5 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-white p-3 shadow-[0_2px_6px_rgba(9,42,82,0.03)] sm:rounded-2xl sm:p-4"
            >
              <div className="min-w-0">
                <p className="text-xl font-extrabold leading-none text-[#0756a8] tabular-nums sm:text-3xl">
                  {loading ? "—" : value}
                </p>
                <p className="mt-1 truncate text-[10px] font-semibold text-ink-muted sm:mt-1.5 sm:text-[11px]">
                  {label}
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8] sm:h-10 sm:w-10">
                <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Agenda Terdekat */}
      <section aria-labelledby="agenda-heading">
        <SectionHeader
          id="agenda-heading"
          title="Agenda Terdekat"
          href="/kegiatan"
        />
        {loading ? (
          <LoadingState label="Memuat agenda..." />
        ) : data.upcomingEvents.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Belum ada agenda aktif"
            description="Jadwal kegiatan, diskusi sastra, dan lokakarya menulis akan ditampilkan setelah dijadwalkan pengurus."
          />
        ) : (
          <div className="grid gap-2.5 sm:gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data.upcomingEvents.map((event) => (
              <Link
                key={event.eventId}
                href={`/kegiatan/${event.eventId}`}
                className="group flex items-start gap-3 rounded-xl border border-border bg-white p-3 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] sm:rounded-2xl sm:p-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#d6eafa] to-[#a9d5ed] text-[#0756a8] sm:h-11 sm:w-11">
                  <CalendarDays className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <Badge variant="gold">
                      {EVENT_STATUS_LABELS[event.registrationStatus]}
                    </Badge>
                    <span className="text-[11px] font-medium text-ink-muted">
                      {formatDateID(event.date)}
                    </span>
                  </div>
                  <h3 className="mt-1 text-[13px] font-bold text-ink line-clamp-2 group-hover:text-[#0756a8] sm:mt-1.5 sm:text-sm">
                    {event.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[11px] text-ink-muted sm:text-xs">
                    {event.location}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Karya Pilihan */}
      <section aria-labelledby="works-heading">
        <SectionHeader
          id="works-heading"
          title="Karya Terbaru"
          href="/karya"
        />
        {loading ? (
          <LoadingState label="Memuat karya terbaru..." />
        ) : data.recentWorks.length === 0 ? (
          <EmptyState
            icon={BookOpenText}
            title="Belum ada karya yang dipublikasikan"
            description="Karya anggota yang telah lolos moderasi akan tampil otomatis di sini. Jadilah penulis pertama yang menerbitkan karya."
            action={
              <Link
                href="/bergabung"
                className="inline-flex h-9 items-center rounded-[10px] bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-4 text-xs font-bold text-white"
              >
                Bergabung sebagai Penulis
              </Link>
            }
          />
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3">
            {data.recentWorks.map((work) => (
              <Link
                key={work.workId}
                href={`/karya/${work.workId}`}
                className="group flex h-full flex-col rounded-xl border border-border bg-white p-3 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] sm:rounded-2xl sm:p-4"
              >
                <div className="flex h-16 items-center justify-center rounded-xl bg-gradient-to-br from-[#d6eafa] to-[#a9d5ed] text-[#0756a8] sm:h-20">
                  <BookOpenText className="h-6 w-6 opacity-85 sm:h-7 sm:w-7" aria-hidden="true" />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 sm:mt-3">
                  <Badge variant="navy">
                    {WORK_CATEGORY_LABELS[work.category] ?? work.category}
                  </Badge>
                  <span className="text-[11px] text-ink-muted">
                    {formatDateID(work.publishedAt)}
                  </span>
                </div>
                <h3 className="mt-1.5 text-[13px] font-extrabold text-ink line-clamp-2 group-hover:text-[#0756a8] sm:mt-2 sm:text-sm">
                  {work.title}
                </h3>
                {work.excerpt ? (
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-ink-muted line-clamp-2">
                    {work.excerpt}
                  </p>
                ) : null}
                <p className="mt-2.5 border-t border-border pt-2 text-[11px] font-bold text-ink sm:mt-3 sm:pt-2.5 sm:text-xs">
                  {work.authorPenName || work.authorName}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Penulis Pilihan */}
      <section aria-labelledby="authors-heading">
        <SectionHeader
          id="authors-heading"
          title="Penulis Pilihan"
          href="/anggota"
        />
        {loading ? (
          <LoadingState label="Memuat direktori penulis..." />
        ) : data.featuredMembers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Profil penulis belum tersedia"
            description="Profil anggota resmi yang menyetujui visibilitas direktori akan ditampilkan di bagian ini."
          />
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {data.featuredMembers.map((member) => {
              const initials = member.fullName
                .split(" ")
                .slice(0, 2)
                .map((p) => p[0] ?? "")
                .join("")
                .toUpperCase();
              return (
                <Link
                  key={member.memberId}
                  href={`/anggota/${encodeURIComponent(member.memberId)}`}
                  className="group flex items-center gap-3 rounded-xl border border-border bg-white p-3 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] sm:rounded-2xl sm:p-3.5"
                >
                  {member.profilePhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.profilePhoto}
                      alt={member.fullName}
                      className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover sm:h-11 sm:w-11"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#d9eefa] to-[#a6c9e8] text-xs font-extrabold text-[#0756a8] sm:h-11 sm:w-11">
                      {initials || "ST"}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[13px] font-bold text-ink group-hover:text-[#0756a8] sm:text-sm">
                      {member.fullName}
                    </h3>
                    <p className="truncate font-mono text-[10px] text-ink-muted sm:text-[11px]">
                      {member.memberNumber}
                    </p>
                    {member.writingFields.length > 0 ? (
                      <p className="mt-0.5 truncate text-[10px] font-semibold text-[#087fc3]">
                        {member.writingFields.slice(0, 2).join(" · ")}
                      </p>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Berita Terbaru & Dokumentasi */}
      <div className="grid gap-5 sm:gap-7 lg:grid-cols-2">
        <section aria-labelledby="news-heading">
          <SectionHeader
            id="news-heading"
            title="Berita Terbaru"
            href="/berita"
          />
          {loading ? (
            <LoadingState label="Memuat berita..." />
          ) : data.recentNews.length === 0 ? (
            <EmptyState
              icon={Newspaper}
              title="Belum ada berita terbit"
              description="Pengumuman resmi, liputan kegiatan, dan informasi kolaborasi literasi akan muncul di sini."
            />
          ) : (
            <div className="space-y-2 sm:space-y-2.5">
              {data.recentNews.map((item) => (
                <Link
                  key={item.newsId}
                  href={`/berita/${item.newsId}`}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-white p-3 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] sm:rounded-2xl sm:p-3.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8] sm:h-10 sm:w-10">
                    <Newspaper className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Badge variant="navy">
                        {NEWS_CATEGORY_LABELS[item.category]}
                      </Badge>
                      <span className="text-[11px] text-ink-muted">
                        {formatDateID(item.publishedAt)}
                      </span>
                    </div>
                    <h3 className="mt-1 text-[13px] font-bold text-ink line-clamp-2 group-hover:text-[#0756a8] sm:mt-1.5 sm:text-sm">
                      {item.title}
                    </h3>
                    {item.excerpt ? (
                      <p className="mt-0.5 text-xs text-ink-muted line-clamp-1">
                        {item.excerpt}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="docs-heading">
          <SectionHeader
            id="docs-heading"
            title="Cerita & Dokumentasi"
            href="/tentang#linimasa"
            linkLabel="Linimasa"
          />
          {loading ? (
            <LoadingState label="Memuat dokumentasi..." />
          ) : data.documentationItems.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="Belum ada dokumentasi visual"
              description="Foto kegiatan dan arsip perjalanan organisasi yang diunggah pengurus akan tampil otomatis di sini."
            />
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {data.documentationItems.slice(0, 4).map((doc) => (
                <Link
                  key={doc.id}
                  href={doc.href}
                  className="group overflow-hidden rounded-xl border border-border bg-white shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] sm:rounded-2xl"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={doc.photoUrl}
                      alt={doc.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-2.5 sm:p-3">
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {/^\d{4}$/.test(doc.dateLabel)
                        ? doc.dateLabel
                        : formatDateID(doc.dateLabel)}
                    </p>
                    <h3 className="mt-0.5 text-xs font-bold text-ink line-clamp-2 group-hover:text-[#0756a8]">
                      {doc.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Kartu Ajakan Keanggotaan */}
      <section aria-label="Pendaftaran keanggotaan">
        <div className="rounded-[18px] bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] p-4 text-white shadow-[0_10px_28px_rgba(7,86,168,0.14)] sm:rounded-[22px] sm:p-8">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-5">
            <div className="max-w-xl">
              <span className="inline-flex items-center rounded-full border border-[#f0dfb9]/70 bg-[#fff8e9] px-2.5 py-0.5 text-[10px] font-extrabold text-[#745a24]">
                Keanggotaan Gratis · Fase Awal
              </span>
              <h2 className="mt-2.5 text-lg font-extrabold tracking-tight sm:text-2xl">
                Daftarkan diri sebagai penulis &amp; pegiat literasi Temanggung
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#dbeeff] sm:text-sm">
                Dapatkan nomor anggota resmi{" "}
                <span className="font-mono font-semibold text-white">
                  STP-TMG-YYYY-NNNN
                </span>
                , kartu anggota digital ber-QR berlaku 5 tahun, dan ruang
                publikasi karya di ekosistem Satupena.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                href="/pendaftaran"
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-white px-4 text-xs font-extrabold text-[#0756a8] shadow-xs transition-colors hover:bg-[#e8f2fb] sm:h-11 sm:rounded-[11px] sm:px-5 sm:text-sm"
              >
                Ajukan Keanggotaan
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
