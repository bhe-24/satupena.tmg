import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <p className="font-mono text-sm font-semibold text-gold-600">404</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-navy-900">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Alamat yang Anda buka tidak tersedia atau telah dipindahkan.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonClasses({ variant: "primary" })}>
          Kembali ke Beranda
        </Link>
        <Link href="/karya" className={buttonClasses({ variant: "outline" })}>
          Jelajahi Karya
        </Link>
      </div>
    </div>
  );
}
