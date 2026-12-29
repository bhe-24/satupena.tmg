"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpenText,
  CalendarDays,
  ChevronRight,
  ExternalLink,
  Globe,
  Info,
  Library,
  Mail,
  Newspaper,
  ShieldCheck,
  Smartphone,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { getSiteConfig } from "@/lib/firebase/queries";
import type { SiteConfigDoc } from "@/types/database";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";

const ORG_ITEMS = [
  { href: "/tentang", label: "Tentang & Sejarah", desc: "Visi, misi, dan perjalanan organisasi", icon: Info },
  { href: "/tentang#struktur", label: "Struktur Kepengurusan", desc: "Pengurus dan bidang kerja Satupena", icon: Users },
  { href: "/anggota", label: "Direktori Anggota", desc: "Jaringan penulis Temanggung", icon: UserRound },
  { href: "/kegiatan", label: "Agenda Kegiatan", desc: "Jadwal diskusi, lokakarya, dan acara", icon: CalendarDays },
  { href: "/berita", label: "Berita & Informasi", desc: "Kabar terbaru dari komunitas", icon: Newspaper },
];

const LITERACY_ITEMS = [
  { href: "/karya", label: "Ruang Karya", desc: "Puisi, cerpen, esai, dan opini anggota", icon: BookOpenText },
  { href: "/perpustakaan", label: "Perpustakaan Digital", desc: "Koleksi buku dan antologi Satupena", icon: Library },
  { href: "/pendaftaran", label: "Informasi & Daftar Keanggotaan", desc: "Keanggotaan gratis masa berlaku 5 tahun", icon: UserPlus },
  { href: "/portal", label: "Portal Anggota", desc: "Kartu digital QR, karya, dan profil", icon: Smartphone },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi", desc: "Perlindungan data dan etika publikasi", icon: ShieldCheck },
];

function MenuRow({
  href,
  label,
  desc,
  icon: Icon,
}: {
  href: string;
  label: string;
  desc: string;
  icon: typeof Info;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#f5f8fc] active:bg-[#e8f2fb]"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
        <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold text-ink leading-tight">{label}</p>
        <p className="mt-0.5 truncate text-[11px] text-ink-muted">{desc}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#8492a3]" aria-hidden="true" />
    </Link>
  );
}

export default function InformasiPage() {
  const [config, setConfig] = React.useState<SiteConfigDoc | null>(null);

  React.useEffect(() => {
    let active = true;
    getSiteConfig().then((res) => {
      if (active) setConfig(res);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-3.5 py-4 sm:space-y-5 sm:px-6 sm:py-8">
      {/* Kartu Identitas Resmi */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] p-4 text-white shadow-[0_8px_24px_rgba(7,86,168,0.14)] sm:p-6">
        <div className="flex items-center gap-3.5">
          <SatupenaLogo size={54} inverted showWordmark={false} />
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#bfeaff] uppercase">
              Informasi Resmi
            </p>
            <h1 className="mt-0.5 text-lg font-extrabold leading-tight sm:text-xl">
              {config?.organizationName || "Satupena Temanggung"}
            </h1>
            <p className="mt-0.5 text-xs text-[#dbeeff]">
              {config?.tagline || "Ruang Bertemu, Berkarya, dan Bertumbuh."}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[#dbeeff] sm:text-sm">
          {config?.description ||
            "Perkumpulan Penulis Indonesia (Satupena), kepengurusan Kabupaten Temanggung. Ruang kolaborasi penulis dan pegiat literasi untuk berkarya dan bertumbuh bersama."}
        </p>
      </section>

      {/* Menu Organisasi */}
      <section aria-labelledby="info-org-heading" className="space-y-2">
        <h2
          id="info-org-heading"
          className="px-1 text-[11px] font-extrabold tracking-[0.1em] text-navy-800 uppercase"
        >
          Organisasi
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white shadow-[0_2px_8px_rgba(9,42,82,0.03)]">
          {ORG_ITEMS.map((item) => (
            <MenuRow key={item.href} {...item} />
          ))}
        </div>
      </section>

      {/* Menu Literasi & Keanggotaan */}
      <section aria-labelledby="info-lit-heading" className="space-y-2">
        <h2
          id="info-lit-heading"
          className="px-1 text-[11px] font-extrabold tracking-[0.1em] text-navy-800 uppercase"
        >
          Literasi &amp; Keanggotaan
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white shadow-[0_2px_8px_rgba(9,42,82,0.03)]">
          {LITERACY_ITEMS.map((item) => (
            <MenuRow key={item.href} {...item} />
          ))}
        </div>
      </section>

      {/* Kontak & Platform */}
      <section aria-labelledby="info-contact-heading" className="space-y-2">
        <h2
          id="info-contact-heading"
          className="px-1 text-[11px] font-extrabold tracking-[0.1em] text-navy-800 uppercase"
        >
          Kontak &amp; Ekosistem
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white shadow-[0_2px_8px_rgba(9,42,82,0.03)]">
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
              <Mail className="h-[17px] w-[17px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-ink-muted">Email Resmi</p>
              {config?.contactEmail ? (
                <a
                  href={`mailto:${config.contactEmail}`}
                  className="truncate text-[13px] font-bold text-[#0756a8] hover:underline"
                >
                  {config.contactEmail}
                </a>
              ) : (
                <p className="text-[13px] font-medium text-ink">
                  Belum diatur di Pengaturan Admin
                </p>
              )}
            </div>
          </div>

          {config?.instagramUrl ? (
            <a
              href={config.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#f5f8fc]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#0756a8]">
                <ExternalLink className="h-[17px] w-[17px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-ink-muted">Instagram</p>
                <p className="truncate text-[13px] font-bold text-[#0756a8]">
                  {config.instagramUrl}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8492a3]" aria-hidden="true" />
            </a>
          ) : null}

          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff8e9] text-[#745a24]">
              <Globe className="h-[17px] w-[17px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-ink-muted">Platform Resmi</p>
              <p className="text-[13px] font-bold text-ink">
                Ekosistem Digital Resmi — Web &amp; Android
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
