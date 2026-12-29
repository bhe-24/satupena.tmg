import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Info,
  Library,
  Newspaper,
  Users,
} from "lucide-react";
import { HomeLiveSections } from "@/components/home/HomeLiveSections";

const QUICK_MENU = [
  { href: "/karya", label: "Ruang Karya", desc: "Puisi, cerpen & esai", icon: BookOpenText },
  { href: "/perpustakaan", label: "Perpustakaan", desc: "Koleksi buku digital", icon: Library },
  { href: "/kegiatan", label: "Agenda", desc: "Jadwal literasi", icon: CalendarDays },
  { href: "/anggota", label: "Anggota", desc: "Direktori penulis", icon: Users },
  { href: "/berita", label: "Berita", desc: "Kabar organisasi", icon: Newspaper },
  { href: "/informasi", label: "Informasi", desc: "Profil & layanan", icon: Info },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-3.5 pt-3.5 sm:px-6 sm:pt-6">
      {/* Hero Banner — Blue Edition (Ringkas di Mobile, Lega di Desktop) */}
      <section className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] p-4 text-white shadow-[0_10px_28px_rgba(7,86,168,0.16)] sm:rounded-[22px] sm:p-8 lg:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#19a9d6]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-36 w-36 rounded-full bg-white/6"
        />

        <div className="relative grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#bfeaff] uppercase sm:text-[11px]">
              Satupena Temanggung
            </p>
            <h1 className="mt-1.5 text-xl font-extrabold leading-[1.18] tracking-tight sm:mt-2.5 sm:text-4xl lg:text-[42px]">
              Aksara Menghubungkan Kita
            </h1>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#dbeeff] sm:mt-3 sm:text-base">
              Temukan karya, agenda kegiatan, perpustakaan digital, dan kabar
              terbaru dari komunitas penulis Kabupaten Temanggung.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 sm:mt-6 sm:gap-2.5">
              <Link
                href="/bergabung"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-white px-3.5 text-xs font-extrabold text-[#0756a8] shadow-xs transition-colors hover:bg-[#e8f2fb] sm:h-11 sm:gap-2 sm:rounded-[11px] sm:px-5 sm:text-sm"
              >
                Bergabung Anggota
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/karya"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/25 bg-white/12 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:h-11 sm:rounded-[11px] sm:px-4 sm:text-sm"
              >
                Jelajahi Karya
              </Link>
              <Link
                href="/kegiatan"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/25 bg-white/12 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:h-11 sm:rounded-[11px] sm:px-4 sm:text-sm"
              >
                Lihat Agenda
              </Link>
            </div>
          </div>

          {/* Kartu Identitas Resmi dengan Logo Asli (Desktop) */}
          <div className="hidden lg:col-span-4 lg:flex lg:justify-end">
            <div className="w-full max-w-[270px] rounded-2xl border border-white/20 bg-white/10 p-5 text-center backdrop-blur-xs">
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[18px] border-2 border-white bg-white p-2 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/logo-satupena.jpg"
                  alt="Logo Resmi Satupena Temanggung"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-4 text-xs font-extrabold tracking-wide text-white uppercase">
                Perkumpulan Penulis Indonesia
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[#d8e7f7]">
                Kepengurusan Kab. Temanggung
              </p>
              <div className="mt-4 inline-flex items-center rounded-full border border-[#f0dfb9]/70 bg-[#fff8e9] px-3 py-1 text-[10px] font-extrabold text-[#745a24]">
                Keanggotaan Gratis · Kartu QR 5 Tahun
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pintasan Menu Aplikasi */}
      <section aria-label="Menu utama" className="mt-3.5 sm:mt-5">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
          {QUICK_MENU.map(({ href, label, desc, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex flex-col items-center rounded-xl border border-border bg-white p-2.5 text-center shadow-[0_2px_6px_rgba(9,42,82,0.03)] transition-all hover:border-[#b7d3ec] hover:shadow-[0_6px_16px_rgba(7,86,168,0.08)] sm:rounded-2xl sm:p-3.5"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#e8f2fb] to-[#d6eafa] text-[#0756a8] transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
                <Icon className="h-[17px] w-[17px] sm:h-[19px] sm:w-[19px]" aria-hidden="true" />
              </span>
              <span className="mt-1.5 text-[11px] font-extrabold text-ink leading-tight sm:mt-2 sm:text-xs">
                {label}
              </span>
              <span className="mt-0.5 hidden text-[10px] text-ink-muted sm:block leading-tight">
                {desc}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Bagian Data Langsung dari Firestore */}
      <HomeLiveSections />
    </div>
  );
}
