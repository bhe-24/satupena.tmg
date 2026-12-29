"use client";

import * as React from "react";
import {
  Compass,
  ExternalLink,
  Handshake,
  Landmark,
  Target,
  Users,
} from "lucide-react";
import { getOrganizationOverview } from "@/lib/firebase/queries";
import type {
  OrganizationStructureDoc,
  OrganizationTimelineDoc,
  SiteConfigDoc,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function TentangPage() {
  const [config, setConfig] = React.useState<SiteConfigDoc | null>(null);
  const [structure, setStructure] = React.useState<OrganizationStructureDoc[]>(
    []
  );
  const [timeline, setTimeline] = React.useState<OrganizationTimelineDoc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedDivision, setSelectedDivision] = React.useState<string>("ALL");
  const [selectedYearId, setSelectedYearId] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    let active = true;
    getOrganizationOverview()
      .then((res) => {
        if (!active) return;
        setConfig(res.config);
        setStructure(res.structure);
        setTimeline(res.timeline);
        if (res.timeline.length > 0) {
          setSelectedYearId(res.timeline[0].timelineId);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const divisions = React.useMemo(() => {
    const set = new Set<string>();
    for (const s of structure) {
      if (s.division) set.add(s.division);
    }
    return Array.from(set);
  }, [structure]);

  const filteredStructure = React.useMemo(() => {
    if (selectedDivision === "ALL") return structure;
    return structure.filter((s) => s.division === selectedDivision);
  }, [structure, selectedDivision]);

  const activeTimelineItem =
    timeline.find((t) => t.timelineId === selectedYearId) ?? timeline[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6 sm:py-14">
      <section className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Profil Organisasi
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Tentang {config?.organizationName || "Satupena Temanggung"}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          {config?.description ||
            "Perkumpulan Penulis Indonesia (Satupena), kepengurusan Kabupaten Temanggung. Wadah penulis, sastrawan, dan pegiat literasi untuk mengembangkan gagasan, menerbitkan karya, serta memperkuat budaya literasi dan dokumentasi lokal."}
        </p>
      </section>

      {/* Visi, Misi & Tujuan */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-serif text-lg font-semibold text-navy-900">
              Visi
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {config?.vision ||
                "Menjadi rumah digital dan komunitas literasi yang inklusif, bermartabat, serta berdampak nyata bagi kemajuan kepenulisan di Kabupaten Temanggung."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-serif text-lg font-semibold text-navy-900">
              Misi
            </h2>
            {config?.mission && config.mission.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-ink-muted">
                {config.mission.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-ink-muted">
                <li>Menghimpun dan mendampingi penulis lintas generasi.</li>
                <li>Menyediakan ruang publikasi karya yang beretika.</li>
                <li>Mendokumentasikan khazanah literasi Temanggung.</li>
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
              <Handshake className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-serif text-lg font-semibold text-navy-900">
              Tujuan &amp; Kolaborasi
            </h2>
            {config?.objectives && config.objectives.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-ink-muted">
                {config.objectives.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Memperkuat jejaring penulis, sekolah, perpustakaan, penerbit, dan
                komunitas kebudayaan untuk melahirkan karya serta kegiatan
                literasi berkelanjutan.
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Struktur Kepengurusan */}
      <section id="pengurus">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-navy-900">
              Struktur Kepengurusan &amp; Bidang
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Dikelola langsung melalui Dashboard Administrator.
            </p>
          </div>
          {divisions.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDivision("ALL")}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                  selectedDivision === "ALL"
                    ? "border-navy-900 bg-navy-900 text-white"
                    : "border-border bg-surface text-ink-muted"
                )}
              >
                Semua
              </button>
              {divisions.map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setSelectedDivision(div)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                    selectedDivision === div
                      ? "border-navy-900 bg-navy-900 text-white"
                      : "border-border bg-surface text-ink-muted"
                  )}
                >
                  {div}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-5">
          {loading ? (
            <LoadingState label="Memuat struktur kepengurusan..." />
          ) : filteredStructure.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Data kepengurusan belum ditambahkan"
              description="Susunan pengurus, bidang organisasi, dan periode bakti akan tampil otomatis setelah dilengkapi pengurus."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStructure.map((person) => (
                <Card key={person.structureId}>
                  <CardContent className="flex items-start gap-3.5 p-5">
                    {person.profilePhoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={person.profilePhoto}
                        alt={person.name}
                        className="h-12 w-12 shrink-0 rounded-full border border-border object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-50 text-sm font-semibold text-navy-900">
                        {person.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <Badge variant="navy">{person.division}</Badge>
                      <h3 className="mt-2 truncate text-base font-semibold text-navy-900">
                        {person.name}
                      </h3>
                      <p className="text-sm text-ink-muted">{person.position}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Periode {person.period}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Timeline Sejarah Interaktif */}
      <section id="linimasa">
        <div className="border-b border-border pb-4">
          <h2 className="font-serif text-2xl font-semibold text-navy-900">
            Perjalanan &amp; Sejarah Organisasi
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Pilih tahun untuk melihat detail peristiwa, dokumentasi, dan arsip
            terkait.
          </p>
        </div>

        <div className="mt-5">
          {loading ? (
            <LoadingState label="Memuat linimasa organisasi..." />
          ) : timeline.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="Linimasa sejarah belum tersedia"
              description="Catatan perjalanan, foto dokumentasi, dan tautan arsip organisasi dapat diperbarui pengurus melalui Dashboard Administrator."
            />
          ) : (
            <div className="space-y-5">
              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label="Pilih periode sejarah"
              >
                {timeline.map((item) => {
                  const active =
                    activeTimelineItem?.timelineId === item.timelineId;
                  return (
                    <button
                      key={item.timelineId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedYearId(item.timelineId)}
                      className={cn(
                        "rounded-lg border px-4 py-2 font-mono text-sm font-medium transition-colors cursor-pointer",
                        active
                          ? "border-navy-900 bg-navy-900 text-gold-200"
                          : "border-border bg-surface text-ink-muted hover:text-navy-900"
                      )}
                    >
                      {item.year}
                    </button>
                  );
                })}
              </div>

              {activeTimelineItem ? (
                <Card>
                  <CardContent className="grid gap-6 p-6 md:grid-cols-12">
                    <div className="md:col-span-7">
                      <Badge variant="gold">{activeTimelineItem.year}</Badge>
                      <h3 className="mt-3 font-serif text-2xl font-semibold text-navy-900">
                        {activeTimelineItem.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                        {activeTimelineItem.description}
                      </p>
                      {activeTimelineItem.archiveUrl ? (
                        <a
                          href={activeTimelineItem.archiveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
                        >
                          Lihat arsip terkait
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                    {activeTimelineItem.photoUrl ? (
                      <div className="overflow-hidden rounded-xl border border-border bg-surface-muted md:col-span-5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activeTimelineItem.photoUrl}
                          alt={activeTimelineItem.title}
                          className="h-full max-h-64 w-full object-cover"
                        />
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
