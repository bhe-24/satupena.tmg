import Link from "next/link";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Shield,
  Smartphone,
  Users,
} from "lucide-react";
import {
  ADMIN_APK_URL,
  APP_VERSION,
  MEMBER_APK_URL,
  RELEASES_PAGE_URL,
} from "@/lib/platform";

export const metadata = {
  title: "Unduh Aplikasi Android (.APK)",
  description:
    "Unduh APK resmi Satupena Temanggung untuk Umum/Anggota dan Pengurus/Developer langsung dari GitHub Releases.",
};

const INSTALL_STEPS = [
  "Tekan tombol Unduh APK sesuai kebutuhan Anda di bawah ini.",
  "Tunggu berkas .apk selesai terunduh di bagian notifikasi HP Android.",
  "Ketuk berkas tersebut. Bila muncul peringatan izin, aktifkan \"Izinkan dari sumber ini\" lalu tekan Instal.",
  "Setelah selesai terpasang, buka aplikasi Satupena dan izinkan notifikasi serta penyimpanan agar pengumuman dan unduhan berkas berjalan otomatis.",
];

export default function UnduhPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-3.5 py-5 pb-12 sm:px-6 sm:py-8">
      <section className="rounded-2xl bg-gradient-to-br from-[#087fc3] via-[#0756a8] to-[#082c62] p-5 text-white shadow-sm sm:p-7">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white bg-white p-1.5 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-satupena-hd.png"
              alt="Logo Resmi Satupena Temanggung"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-[11px] font-extrabold tracking-wider text-[#bfeaff] uppercase">
              Rilis Resmi GitHub · {APP_VERSION}
            </p>
            <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">
              Unduh Aplikasi Android Satupena
            </h1>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-[#dbeeff] sm:text-sm">
          Tersedia dua berkas aplikasi Android (.APK) asli yang terpisah dan
          sudah ditandatangani resmi. Pilih aplikasi sesuai peran Anda.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Aplikasi 1: Umum & Anggota */}
        <div className="flex flex-col rounded-2xl border border-[#b7d3ec] bg-white p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f2fb] text-[#0756a8]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-[#e8f2fb] px-3 py-1 text-[11px] font-extrabold text-[#0756a8]">
              Edisi Umum
            </span>
          </div>
          <h2 className="mt-3 text-lg font-extrabold text-ink">
            Satupena Temanggung
          </h2>
          <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
            id.satupena.temanggung
          </p>
          <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-ink-muted">
            Untuk masyarakat umum, pembaca, dan anggota. Baca karya sastra,
            daftar kegiatan &amp; tiket QR, terima pengumuman, unduh sertifikat
            digital, dan lihat kartu anggota 5 tahun.
          </p>
          <a
            href={MEMBER_APK_URL}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#087fc3] to-[#0756a8] px-4 text-[14px] font-extrabold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            <Download className="h-4.5 w-4.5" aria-hidden="true" />
            Unduh APK Umum &amp; Anggota
          </a>
        </div>

        {/* Aplikasi 2: Pengurus / Admin / Developer */}
        <div className="flex flex-col rounded-2xl border border-[#b7c7df] bg-white p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e5ecf6] text-[#092f68]">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-[#092f68] px-3 py-1 text-[11px] font-extrabold text-white">
              Khusus Pengurus
            </span>
          </div>
          <h2 className="mt-3 text-lg font-extrabold text-ink">
            Satupena Pengurus
          </h2>
          <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
            id.satupena.temanggung.admin
          </p>
          <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-ink-muted">
            Untuk pengurus, editor, administrator, dan developer. Kelola
            pendaftaran, perpanjangan anggota, kegiatan &amp; presensi QR,
            sertifikat digital, pengumuman, laporan operasional, dan audit log.
          </p>
          <a
            href={ADMIN_APK_URL}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#092f68] px-4 text-[14px] font-extrabold text-white shadow-xs transition-colors hover:bg-[#072452]"
          >
            <Download className="h-4.5 w-4.5" aria-hidden="true" />
            Unduh APK Pengurus &amp; Developer
          </a>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-[#0756a8]" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-ink">
            Cara Memasang di HP Android
          </h2>
        </div>
        <ol className="mt-3 space-y-2.5">
          {INSTALL_STEPS.map((step, i) => (
            <li key={i} className="flex items-start gap-3 text-[13.5px] leading-relaxed text-ink">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e8f2fb] text-[12px] font-extrabold text-[#0756a8]">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Berkas ditandatangani resmi &amp; bebas malware
          </div>
          <a
            href={RELEASES_PAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border px-3 text-[12px] font-bold text-[#0756a8] hover:bg-[#e8f2fb]"
          >
            Lihat Catatan Rilis di GitHub
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      <div className="text-center">
        <Link href="/informasi" className="text-[13px] font-semibold text-[#0756a8] hover:underline">
          Butuh bantuan? Lihat Informasi Organisasi
        </Link>
      </div>
    </div>
  );
}
