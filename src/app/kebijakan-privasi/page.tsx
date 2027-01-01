import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
};

export default function KebijakanPrivasiPage() {
  return (
    <div className="mx-auto max-w-3xl px-3.5 py-3.5 pb-10 sm:px-6 sm:py-8">
      <div className="mb-6 hidden items-center gap-3 lg:flex">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
            Perlindungan Data Pribadi
          </p>
          <h1 className="text-3xl font-extrabold text-ink">
            Kebijakan Privasi
          </h1>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4 text-[13.5px] leading-relaxed text-ink-muted sm:space-y-5 sm:p-8 sm:text-sm">
          <section>
            <h2 className="text-base font-semibold text-navy-900">
              1. Prinsip Pengelolaan Data
            </h2>
            <p className="mt-1.5">
              Satupena Temanggung mengelola data anggota sesuai ketentuan
              perlindungan data pribadi yang berlaku di Indonesia. Data pribadi
              digunakan hanya untuk keperluan administrasi keanggotaan,
              penerbitan kartu anggota, publikasi karya, dan komunikasi resmi
              organisasi.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-navy-900">
              2. Data Publik vs Data Privat
            </h2>
            <p className="mt-1.5">
              Direktori publik dan halaman verifikasi QR hanya menampilkan
              informasi yang relevan (nama, nama pena, nomor anggota, bidang
              kepenulisan, tahun bergabung, masa berlaku, dan status
              keanggotaan). Alamat domisili, nomor WhatsApp, email pribadi, dan
              dokumen identitas tidak pernah ditampilkan ke publik tanpa
              persetujuan eksplisit.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-navy-900">
              3. Keamanan Naskah &amp; Moderasi
            </h2>
            <p className="mt-1.5">
              Naskah yang sedang berstatus pemeriksaan (<code>PENDING</code>)
              disimpan pada penyimpanan privat dan terkunci dari akses publik
              maupun pengeditan hingga pemeriksaan selesai.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-navy-900">
              4. Hak Pemilik Data
            </h2>
            <p className="mt-1.5">
              Setiap anggota berhak memperbarui biodata publik, mengatur
              visibilitas profil dan tautan media sosial, serta mengajukan
              penghapusan atau koreksi data pribadi melalui pengurus organisasi.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
