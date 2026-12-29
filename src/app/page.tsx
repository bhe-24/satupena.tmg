import Link from "next/link";
import { ArrowRight, BookOpenText, Users } from "lucide-react";
import { HomeLiveSections } from "@/components/home/HomeLiveSections";
import { buttonClasses } from "@/components/ui/Button";

export default function HomePage() {
  return (
    <>
      {/* Hero Editorial Section */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-gold-600 uppercase">
              Perkumpulan Penulis Indonesia &bull; Kabupaten Temanggung
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl lg:text-6xl">
              SATUPENA TEMANGGUNG
            </h1>
            <p className="mt-4 font-serif text-xl italic text-navy-800 sm:text-2xl">
              &ldquo;Ruang Bertemu, Berkarya, dan Bertumbuh.&rdquo;
            </p>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted">
              Ruang bagi penulis dan pegiat literasi untuk mengembangkan gagasan,
              membagikan karya, serta berkontribusi terhadap perkembangan literasi
              dan kebudayaan.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/bergabung"
                className={buttonClasses({ variant: "primary", size: "lg" })}
              >
                Bergabung
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/karya"
                className={buttonClasses({ variant: "outline", size: "lg" })}
              >
                <BookOpenText className="h-4 w-4" aria-hidden="true" />
                Jelajahi Karya
              </Link>
              <Link
                href="/tentang"
                className={buttonClasses({ variant: "ghost", size: "lg" })}
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                Kenali Satupena
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bagian Data Langsung dari Firestore */}
      <HomeLiveSections />
    </>
  );
}
