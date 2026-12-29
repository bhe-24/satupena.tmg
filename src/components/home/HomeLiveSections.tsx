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
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

const INITIAL_OVERVIEW: HomeOverviewData = {
  stats: { members: 0, publishedWorks: 0, events: 0, books: 0 },
  recentWorks: [],
  featuredMembers: [],
  upcomingEvents: [],
  recentNews: [],
  documentationItems: [],
  error: null,
};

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
    { label: "Anggota Terdaftar", value: data.stats.members, icon: Users },
    {
      label: "Karya Dipublikasikan",
      value: data.stats.publishedWorks,
      icon: BookOpenText,
    },
    { label: "Agenda Kegiatan", value: data.stats.events, icon: CalendarDays },
    { label: "Koleksi Buku", value: data.stats.books, icon: Library },
  ];

  return (
    <div className="space-y-16 py-12 sm:py-16">
      {/* Statistik Organisasi Aktual */}
      <section aria-labelledby="stats-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
              Data Langsung
            </p>
            <h2
              id="stats-heading"
              className="mt-1 font-serif text-2xl font-semibold text-navy-900"
            >
              Statistik Organisasi
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Terhubung ke basis data resmi Satupena Temanggung
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-ink-muted">{label}</p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-navy-900 tabular-nums">
                    {loading ? "—" : value}
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Karya Terbaru */}
      <section aria-labelledby="works-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
              Ruang Karya
            </p>
            <h2
              id="works-heading"
              className="mt-1 font-serif text-2xl font-semibold text-navy-900"
            >
              Karya Terbaru
            </h2>
          </div>
          <Link
            href="/karya"
            className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 hover:text-navy-950 hover:underline underline-offset-4"
          >
            Semua karya
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6">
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
                  className={buttonClasses({ variant: "primary", size: "sm" })}
                >
                  Bergabung sebagai Penulis
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {data.recentWorks.map((work) => (
                <Link
                  key={work.workId}
                  href={`/karya/${work.workId}`}
                  className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 rounded-xl"
                >
                  <Card className="flex h-full flex-col transition-colors group-hover:border-navy-700/50">
                    <CardContent className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="navy">
                          {WORK_CATEGORY_LABELS[work.category] ?? work.category}
                        </Badge>
                        <span className="text-xs text-ink-muted">
                          {formatDateID(work.publishedAt)}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif text-xl font-semibold text-navy-900 line-clamp-2 group-hover:text-navy-700">
                        {work.title}
                      </h3>
                      {work.excerpt ? (
                        <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted line-clamp-3">
                          {work.excerpt}
                        </p>
                      ) : null}
                      <p className="mt-4 border-t border-border pt-3 text-xs font-medium text-ink">
                        {work.authorPenName || work.authorName}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Penulis Pilihan */}
      <section aria-labelledby="authors-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
              Direktori Anggota
            </p>
            <h2
              id="authors-heading"
              className="mt-1 font-serif text-2xl font-semibold text-navy-900"
            >
              Penulis Pilihan
            </h2>
          </div>
          <Link
            href="/anggota"
            className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
          >
            Semua anggota
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6">
          {loading ? (
            <LoadingState label="Memuat direktori penulis..." />
          ) : data.featuredMembers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Profil penulis belum tersedia"
              description="Profil anggota resmi yang menyetujui visibilitas direktori akan ditampilkan di bagian ini."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                    className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
                  >
                    <Card className="h-full transition-colors group-hover:border-navy-700/50">
                      <CardContent className="p-5">
                        <div className="flex items-center gap-3">
                          {member.profilePhoto ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.profilePhoto}
                              alt={member.fullName}
                              className="h-11 w-11 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-gold-200">
                              {initials || "ST"}
                            </span>
                          )}
                          <div className="min-w-0">
                            <h3 className="truncate font-serif text-base font-semibold text-navy-900 group-hover:text-navy-700">
                              {member.fullName}
                            </h3>
                            <p className="truncate font-mono text-[11px] text-ink-muted">
                              {member.memberNumber}
                            </p>
                          </div>
                        </div>
                        {member.writingFields.length > 0 ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {member.writingFields.slice(0, 2).map((field) => (
                              <Badge key={field} variant="neutral">
                                {field}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Agenda Terdekat & Berita Terbaru */}
      <section className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
        <div>
          <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
                Kalender Literasi
              </p>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-navy-900">
                Agenda Terdekat
              </h2>
            </div>
            <Link
              href="/kegiatan"
              className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
            >
              Lihat agenda
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-5">
            {loading ? (
              <LoadingState label="Memuat agenda..." />
            ) : data.upcomingEvents.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Belum ada agenda aktif"
                description="Jadwal kegiatan, diskusi sastra, dan pelatihan menulis akan ditampilkan setelah dijadwalkan pengurus."
              />
            ) : (
              <div className="space-y-3">
                {data.upcomingEvents.map((event) => (
                  <Link
                    key={event.eventId}
                    href={`/kegiatan/${event.eventId}`}
                    className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-navy-700"
                  >
                    <Card className="transition-colors group-hover:border-navy-700/50">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="gold">
                            {EVENT_STATUS_LABELS[event.registrationStatus]}
                          </Badge>
                          <span className="text-xs text-ink-muted">
                            {formatDateID(event.date)}
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-semibold text-navy-900 group-hover:text-navy-700">
                          {event.title}
                        </h3>
                        <p className="mt-1 text-xs text-ink-muted">
                          {event.location}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
                Kabar Organisasi
              </p>
              <h2 className="mt-1 font-serif text-2xl font-semibold text-navy-900">
                Berita Terbaru
              </h2>
            </div>
            <Link
              href="/berita"
              className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
            >
              Semua berita
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-5">
            {loading ? (
              <LoadingState label="Memuat berita..." />
            ) : data.recentNews.length === 0 ? (
              <EmptyState
                icon={Newspaper}
                title="Belum ada berita terbit"
                description="Pengumuman resmi, liputan kegiatan, dan informasi kolaborasi literasi akan muncul di halaman ini."
              />
            ) : (
              <div className="space-y-3">
                {data.recentNews.map((item) => (
                  <Link
                    key={item.newsId}
                    href={`/berita/${item.newsId}`}
                    className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-navy-700"
                  >
                    <Card className="transition-colors group-hover:border-navy-700/50">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="navy">
                            {NEWS_CATEGORY_LABELS[item.category]}
                          </Badge>
                          <span className="text-xs text-ink-muted">
                            {formatDateID(item.publishedAt)}
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-semibold text-navy-900 group-hover:text-navy-700">
                          {item.title}
                        </h3>
                        {item.excerpt ? (
                          <p className="mt-1 text-xs text-ink-muted line-clamp-2">
                            {item.excerpt}
                          </p>
                        ) : null}
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dokumentasi Kegiatan */}
      <section aria-labelledby="docs-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
              Arsip Visual
            </p>
            <h2
              id="docs-heading"
              className="mt-1 font-serif text-2xl font-semibold text-navy-900"
            >
              Dokumentasi Kegiatan
            </h2>
          </div>
          <Link
            href="/tentang#linimasa"
            className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
          >
            Linimasa organisasi
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6">
          {loading ? (
            <LoadingState label="Memuat dokumentasi..." />
          ) : data.documentationItems.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="Belum ada dokumentasi visual"
              description="Foto kegiatan dan arsip perjalanan organisasi yang diunggah pengurus akan tampil otomatis di sini."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.documentationItems.map((doc) => (
                <Link
                  key={doc.id}
                  href={doc.href}
                  className="group overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-navy-700/50"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={doc.photoUrl}
                      alt={doc.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-ink-muted">
                      {/^\d{4}$/.test(doc.dateLabel)
                        ? doc.dateLabel
                        : formatDateID(doc.dateLabel)}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-navy-900 line-clamp-2">
                      {doc.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Ajakan Bergabung */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-navy-800/15 bg-navy-900 px-6 py-10 text-white sm:px-10 sm:py-12">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-wider text-gold-200 uppercase">
                Pendaftaran Keanggotaan &bull; Gratis Fase Awal
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">
                Daftarkan diri sebagai penulis &amp; pegiat literasi Temanggung
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-100/80">
                Dapatkan nomor anggota resmi format{" "}
                <span className="font-mono text-gold-200">STP-TMG-YYYY-NNNN</span>,
                kartu anggota digital ber-QR berlaku 5 tahun, dan akses publikasi
                karya di ekosistem Satupena.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href="/pendaftaran"
                className={buttonClasses({ variant: "secondary", size: "lg" })}
              >
                Ajukan Keanggotaan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
