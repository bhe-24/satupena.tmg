"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpenText,
  ExternalLink,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  getPublicMemberById,
  getPublishedWorksByAuthor,
} from "@/lib/firebase/queries";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import {
  WORK_CATEGORY_LABELS,
  type PublicMemberProfile,
  type WorkDoc,
} from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

function AnggotaDetailInner() {
  const params = useParams<{ memberId: string }>();
  const memberId = decodeURIComponent(params.memberId ?? "");

  const [member, setMember] = React.useState<
    (PublicMemberProfile & { uid?: string }) | null
  >(null);
  const [works, setWorks] = React.useState<WorkDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    async function load() {
      const m = await getPublicMemberById(memberId);
      if (!active) return;
      setMember(m);
      if (m?.uid) {
        const w = await getPublishedWorksByAuthor(m.uid);
        if (active) setWorks(w);
      }
      if (active) setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [memberId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LoadingState label="Memuat profil penulis..." />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={UserRound}
          title="Profil anggota tidak ditemukan"
          description="Nomor atau tautan anggota tidak tersedia atau profil tidak ditampilkan ke publik."
          action={
            <Link
              href="/anggota"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Kembali ke Direktori
            </Link>
          }
        />
      </div>
    );
  }

  const initials = member.fullName
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

  const socialEntries = member.socialLinks
    ? Object.entries(member.socialLinks).filter(([, v]) => Boolean(v))
    : [];

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/anggota"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Direktori Anggota
      </Link>

      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            {member.profilePhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={member.profilePhoto}
                alt={member.fullName}
                className="h-24 w-24 shrink-0 rounded-2xl border border-border object-cover"
              />
            ) : (
              <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-navy-900 font-serif text-2xl font-semibold text-gold-200">
                {initials || "ST"}
              </span>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-ink-muted">
                  {member.memberNumber}
                </span>
                <Badge
                  variant={
                    member.membershipStatus === "ACTIVE"
                      ? "success"
                      : member.membershipStatus === "EXPIRED"
                        ? "danger"
                        : "warning"
                  }
                >
                  {MEMBERSHIP_STATUS_LABELS[member.membershipStatus]}
                </Badge>
              </div>
              <h1 className="font-serif text-3xl font-semibold text-navy-900">
                {member.fullName}
              </h1>
              {member.penName ? (
                <p className="text-sm text-ink-muted">
                  Nama pena:{" "}
                  <span className="font-medium text-ink">{member.penName}</span>
                </p>
              ) : null}
              <p className="text-xs text-ink-muted">
                Bergabung {formatDateID(member.joinedAt)}
              </p>

              {member.writingFields.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {member.writingFields.map((f) => (
                    <Badge key={f} variant="navy">
                      {f}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>

            <Link
              href={`/verifikasi/${encodeURIComponent(member.memberNumber)}`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Verifikasi Kartu
            </Link>
          </div>

          {member.publicBiography ? (
            <div className="mt-6 border-t border-border pt-5">
              <h2 className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Biografi
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink">
                {member.publicBiography}
              </p>
            </div>
          ) : null}

          {member.publishedBooks && member.publishedBooks.length > 0 ? (
            <div className="mt-6 border-t border-border pt-5">
              <h2 className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Buku yang Diterbitkan
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
                {member.publishedBooks.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {socialEntries.length > 0 ? (
            <div className="mt-6 border-t border-border pt-5">
              <h2 className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Tautan Publik
              </h2>
              <div className="mt-2 flex flex-wrap gap-3">
                {socialEntries.map(([label, url]) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium capitalize text-navy-800 hover:underline underline-offset-4"
                  >
                    {label}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <section>
        <h2 className="font-serif text-2xl font-semibold text-navy-900">
          Karya yang Dipublikasikan
        </h2>
        <div className="mt-4">
          {works.length === 0 ? (
            <EmptyState
              icon={BookOpenText}
              title="Belum ada karya publik"
              description="Karya penulis ini yang telah lolos moderasi akan muncul otomatis di sini."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {works.map((work) => (
                <Link
                  key={work.workId}
                  href={`/karya/${work.workId}`}
                  className="group block rounded-xl"
                >
                  <Card className="h-full transition-colors group-hover:border-navy-700/50">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="navy">
                          {WORK_CATEGORY_LABELS[work.category]}
                        </Badge>
                        <span className="text-xs text-ink-muted">
                          {formatDateID(work.publishedAt)}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif text-lg font-semibold text-navy-900 group-hover:text-navy-700">
                        {work.title}
                      </h3>
                      {work.excerpt ? (
                        <p className="mt-1.5 text-sm text-ink-muted line-clamp-2">
                          {work.excerpt}
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}


export default function AnggotaDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <LoadingState label="Memuat halaman..." />
        </div>
      }
    >
      <AnggotaDetailInner />
    </React.Suspense>
  );
}
