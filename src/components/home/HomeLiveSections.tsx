"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Download,
  Image as ImageIcon,
  Library,
  Newspaper,
  Pin,
  Users,
} from "lucide-react";
import { getHomeOverview, type HomeOverviewData } from "@/lib/firebase/queries";
import { listPublishedAnnouncements } from "@/lib/phase2/service";
import { useAppMode } from "@/context/AppModeContext";
import {
  EVENT_STATUS_LABELS,
  NEWS_CATEGORY_LABELS,
  WORK_CATEGORY_LABELS,
  type AnnouncementDoc,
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
      <h2 id={id} className="text-[16px] font-extrabold tracking-tight text-ink sm:text-lg">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-[34px] items-center gap-1 text-[11px] font-extrabold tracking-[0.04em] text-[#087fc3] uppercase hover:text-[#0756a8] hover:underline underline-offset-4"
      >
        {linkLabel}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function HomeLiveSections() {
  const { isWeb } = useAppMode();
  const [data, setData] = React.useState<HomeOverviewData>(INITIAL_OVERVIEW);
  const [pinnedAnnouncement, setPinnedAnnouncement] =
    React.useState<AnnouncementDoc | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getHomeOverview(),
      listPublishedAnnouncements().catch(() => [] as AnnouncementDoc[]),
    ])
      .then(([res, anns]) => {
        if (!active) return;
        setData(res);
        const pinned = anns.find((a) => a.isPinned) ?? anns[0] ?? null;
        setPinnedAnnouncement(pinned);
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
    <div className="space-y-5 py-4 pb-8 sm:space-y-8 sm:py-6 sm:pb-12">
      {/* Banner Pengumuman Resmi Tersemat (jika ada dari Firestore) */}
      {pinnedAnnouncement ? (
        <section aria-label="Pengumuman resmi">
          <Link
            href={pinnedAnnouncement.relatedPath || "/portal/notifikasi"}
            className="relative flex items-start gap-3 overflow-hidden rounded-2xl border border-[#b7d3ec] bg-gradient-to-r from-[#e8f3ff] via-[#f5faff] to-[#fff9ec] p-3.5 text-ink shadow-[0_4px_14px_rgba(7,86,168,0.06)] transition-all hover:border-[#8fc0e6]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-[#d4a13e]/12"
            />
            <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#087fc3] to-[#0756a8] text-white shadow-[0_4px_10px_rgba(7,86,168,0.2)]">
              <Pin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="relative z-10 min-w-0 flex-1">
              <p className="text-[11px] font-extrabold tracking-wide text-[#0756a8] uppercase">
                Pengumuman Penting
              </p>
              <p className="mt-0.5 text-[14px] font-bold leading-snug text-ink line-clamp-1">
                {pinnedAnnouncement.title}
              </p>
              <p className="mt-0.5 text-[13px] text-ink-muted line-clamp-2">
                {pinnedAnnouncement.body}
              </p>
            </div>
            <ArrowRight className="relative z-10 mt-2 h-4 w-4 shrink-0 text-[#0756a8]" aria-hidden="true" />
          </Link>
        </section>
      ) : null}

      {/* Agenda Terdekat — Geser Horizontal yang Nyaman untuk Pengguna Dewasa hingga Lansia */}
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
            description="Jadwal kegiatan, diskusi sastra, dan lokakarya akan muncul setelah diterbitkan pengurus."
          />
        ) : (
          <div className="-mx-3.5 flex gap-3 overflow-x-auto px-3.5 pb-1.5 snap-x snap-mandatory no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {data.upcomingEvents.map((event) => (
              <Link
                key={event.eventId}
                href={`/kegiatan/${event.eventId}`}
                className="group flex w-[82vw] max-w-[320px] shrink-0 snap-start items-start gap-3 rounded-2xl border border-border bg-white p-3.5 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] sm:w-auto sm:max-w-none"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#d6eafa] to-[#a9d5ed] text-[#0756a8]">
                  <CalendarDays className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={event.registrationStatus === "OPEN" ? "gold" : "navy"}>
                      {EVENT_STATUS_LABELS[event.registrationStatus]}
                    </Badge>
                    <span className="text-[12px] font-medium text-ink-muted">
                      {formatDateID(event.date)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-[14px] font-bold leading-snug text-ink line-clamp-2 group-hover:text-[#0756a8]">
                    {event.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                    {event.location}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Karya Terbaru */}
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
            description="Karya anggota yang telah lolos moderasi akan tampil otomatis di sini."
            action={
              <Link
                href="/bergabung"
                className="inline-flex min-h-[42px] items-center rounded-[10px] bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-4 text-[13px] font-bold text-white"
              >
                Bergabung sebagai Penulis
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.recentWorks.map((work) => (
              <Link
                key={work.workId}
                href={`/karya/${work.workId}`}
                className="group flex h-full flex-col rounded-2xl border border-border bg-white p-3.5 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec]"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="navy">
                    {WORK_CATEGORY_LABELS[work.category] ?? work.category}
                  </Badge>
                  <span className="text-[12px] text-ink-muted">
                    {formatDateID(work.publishedAt)}
                  </span>
                </div>
                <h3 className="mt-2 text-[15px] font-extrabold leading-snug text-ink line-clamp-2 group-hover:text-[#0756a8]">
                  {work.title}
                </h3>
                {work.excerpt ? (
                  <p className="mt-1 flex-1 text-[13px] leading-relaxed text-ink-muted line-clamp-2">
                    {work.excerpt}
                  </p>
                ) : null}
                <p className="mt-2.5 border-t border-border pt-2 text-[12px] font-bold text-ink">
                  {work.authorPenName || work.authorName}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Statistik Ringkas (di Website lebih menonjol, di App ringkas 4 kolom/2x2) */}
      <section aria-label="Statistik organisasi">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-white p-3.5 shadow-[0_2px_6px_rgba(9,42,82,0.03)]"
            >
              <div className="min-w-0">
                <p className="text-2xl font-extrabold leading-none text-[#0756a8] tabular-nums">
                  {loading ? "—" : value}
                </p>
                <p className="mt-1 truncate text-[12px] font-semibold text-ink-muted">
                  {label}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Berita Terbaru & Dokumentasi */}
      <div className="grid gap-5 lg:grid-cols-2">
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
              description="Liputan kegiatan dan informasi kolaborasi literasi akan tampil di sini."
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentNews.map((item) => (
                <Link
                  key={item.newsId}
                  href={`/berita/${item.newsId}`}
                  className="group flex items-start gap-3 rounded-2xl border border-border bg-white p-3.5 shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
                    <Newspaper className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy">
                        {NEWS_CATEGORY_LABELS[item.category]}
                      </Badge>
                      <span className="text-[12px] text-ink-muted">
                        {formatDateID(item.publishedAt)}
                      </span>
                    </div>
                    <h3 className="mt-1 text-[14px] font-bold leading-snug text-ink line-clamp-2 group-hover:text-[#0756a8]">
                      {item.title}
                    </h3>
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
              description="Foto kegiatan yang diunggah pengurus akan tampil otomatis di sini."
            />
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {data.documentationItems.slice(0, 4).map((doc) => (
                <Link
                  key={doc.id}
                  href={doc.href}
                  className="group overflow-hidden rounded-2xl border border-border bg-white shadow-[0_2px_6px_rgba(9,42,82,0.03)]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={doc.photoUrl}
                      alt={doc.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="text-[11px] font-semibold text-ink-muted">
                      {/^\d{4}$/.test(doc.dateLabel)
                        ? doc.dateLabel
                        : formatDateID(doc.dateLabel)}
                    </p>
                    <h3 className="mt-0.5 text-[12.5px] font-bold leading-snug text-ink line-clamp-2 group-hover:text-[#0756a8]">
                      {doc.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Khusus Website: Banner Unduh Aplikasi Android Resmi (.APK) */}
      {isWeb ? (
        <section aria-label="Unduh aplikasi Android">
          <div className="flex flex-col gap-4 rounded-2xl border border-[#b7d3ec] bg-white p-5 shadow-xs md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-extrabold tracking-wider text-[#0756a8] uppercase">
                Aplikasi Android Asli (.APK)
              </p>
              <h2 className="mt-1 text-lg font-extrabold text-ink sm:text-xl">
                Pasang Satupena Temanggung di HP Android Anda
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                Tersedia dua aplikasi terpisah dari rilis resmi GitHub: aplikasi
                <strong> Umum &amp; Anggota</strong> dan aplikasi khusus{" "}
                <strong>Pengurus &amp; Developer</strong>. Bukan pintasan web.
              </p>
            </div>
            <Link
              href="/unduh"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-5 text-[13px] font-extrabold text-white shadow-xs hover:opacity-95"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Buka Halaman Unduhan APK
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
