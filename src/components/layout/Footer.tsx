import Link from "next/link";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";

const ORG_LINKS = [
  { href: "/tentang", label: "Tentang Satupena" },
  { href: "/anggota", label: "Direktori Anggota" },
  { href: "/kegiatan", label: "Kegiatan & Agenda" },
  { href: "/berita", label: "Berita & Informasi" },
];

const LITERACY_LINKS = [
  { href: "/karya", label: "Ruang Karya" },
  { href: "/perpustakaan", label: "Perpustakaan Digital" },
  { href: "/bergabung", label: "Daftar Anggota" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-navy-950 text-white pb-20 lg:pb-0">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div className="space-y-3">
          <SatupenaLogo size={38} inverted />
          <p className="max-w-xs text-sm leading-relaxed text-navy-100/80">
            Perkumpulan Penulis Indonesia (Satupena), kepengurusan Kabupaten
            Temanggung. Ruang bertemu, berkarya, dan bertumbuh.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-semibold tracking-wider text-gold-200 uppercase">
            Organisasi
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-navy-100/85">
            {ORG_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold tracking-wider text-gold-200 uppercase">
            Literasi & Keanggotaan
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-navy-100/85">
            {LITERACY_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-navy-100/65 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>&copy; 2026 Satupena Temanggung. Hak cipta dilindungi.</p>
          <p>Ekosistem Digital Resmi — Web &amp; Android</p>
        </div>
      </div>
    </footer>
  );
}
