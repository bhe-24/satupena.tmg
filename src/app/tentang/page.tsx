"use client";

import * as React from "react";
import { Landmark, Users } from "lucide-react";
import { getOrganizationOverview } from "@/lib/firebase/queries";
import type {
  OrganizationStructureDoc,
  OrganizationTimelineDoc,
} from "@/types/database";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function TentangPage() {
  const [structure, setStructure] = React.useState<OrganizationStructureDoc[]>(
    []
  );
  const [timeline, setTimeline] = React.useState<OrganizationTimelineDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getOrganizationOverview()
      .then((res) => {
        if (!active) return;
        setStructure(res.structure);
        setTimeline(res.timeline);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
      <section className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Profil Organisasi
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Tentang Satupena Temanggung
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          Perkumpulan Penulis Indonesia (Satupena), kepengurusan Kabupaten
          Temanggung. Wadah berkumpulnya penulis, sastrawan, dan pegiat literasi
          untuk memperkuat ekosistem tulis-menulis, publikasi karya, serta
          dokumentasi kebudayaan lokal.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "Pusat Informasi",
            desc: "Menyajikan berita resmi, agenda literasi, dan dokumentasi perjalanan organisasi secara terstruktur.",
          },
          {
            title: "Ruang Berkarya",
            desc: "Mendukung publikasi karya sastra dan gagasan dengan alur moderasi yang menjaga etika tanpa membatasi ekspresi artistik.",
          },
          {
            title: "Jejaring Penulis",
            desc: "Menghubungkan anggota melalui direktori publik, kartu anggota digital ber-QR, dan kolaborasi lintas komunitas.",
          },
        ].map((item) => (
          <Card key={item.title}>
            <CardContent className="p-5">
              <h2 className="font-serif text-lg font-semibold text-navy-900">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {item.desc}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section>
        <div className="border-b border-border pb-3">
          <h2 className="font-serif text-2xl font-semibold text-navy-900">
            Struktur Kepengurusan
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Data kepengurusan dikelola oleh administrator melalui Cloud Firestore.
          </p>
        </div>
        <div className="mt-5">
          {loading ? (
            <LoadingState label="Memuat struktur kepengurusan..." />
          ) : structure.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Data kepengurusan belum ditambahkan"
              description="Susunan pengurus Satupena Temanggung akan tampil otomatis setelah dilengkapi melalui Dashboard Administrator."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {structure.map((person) => (
                <Card key={person.structureId}>
                  <CardContent className="p-5">
                    <Badge variant="navy">{person.division}</Badge>
                    <h3 className="mt-3 text-base font-semibold text-navy-900">
                      {person.name}
                    </h3>
                    <p className="text-sm text-ink-muted">{person.position}</p>
                    <p className="mt-2 text-xs text-ink-muted">
                      Periode {person.period}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="border-b border-border pb-3">
          <h2 className="font-serif text-2xl font-semibold text-navy-900">
            Perjalanan &amp; Sejarah Organisasi
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Timeline interaktif periode dan dokumentasi penting organisasi.
          </p>
        </div>
        <div className="mt-5">
          {loading ? (
            <LoadingState label="Memuat linimasa organisasi..." />
          ) : timeline.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="Linimasa sejarah belum tersedia"
              description="Catatan perjalanan, foto dokumentasi, dan arsip organisasi dapat diperbarui pengurus pada Tahap 2 & 5."
            />
          ) : (
            <ol className="space-y-4 border-l-2 border-navy-100 pl-5">
              {timeline.map((event) => (
                <li key={event.timelineId} className="relative">
                  <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-navy-900 bg-gold-500" />
                  <Badge variant="gold">{event.year}</Badge>
                  <h3 className="mt-1.5 font-serif text-lg font-semibold text-navy-900">
                    {event.title}
                  </h3>
                  <p className="mt-1 text-sm text-ink-muted">
                    {event.description}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
