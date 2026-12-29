"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { getPublicMembers } from "@/lib/firebase/queries";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import type { PublicMemberProfile } from "@/types/database";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

export default function AnggotaPage() {
  const [members, setMembers] = React.useState<PublicMemberProfile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    let active = true;
    getPublicMembers()
      .then((res) => {
        if (active) setMembers(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.penName?.toLowerCase().includes(q) ?? false) ||
        m.memberNumber.toLowerCase().includes(q) ||
        m.writingFields.some((f) => f.toLowerCase().includes(q))
    );
  }, [members, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Direktori Penulis
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Direktori Anggota
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Hanya menampilkan profil publik anggota yang telah menyetujui
          visibilitas direktori. Data kontak pribadi dan dokumen identitas
          disimpan secara tertutup.
        </p>
      </header>

      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, nama pena, atau nomor..."
          aria-label="Cari anggota"
          className="flex h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
        />
      </div>

      {loading ? (
        <LoadingState label="Memuat direktori anggota..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            members.length === 0
              ? "Direktori anggota masih kosong"
              : "Anggota tidak ditemukan"
          }
          description={
            members.length === 0
              ? "Profil anggota yang telah diverifikasi dan disetujui pengurus akan tampil otomatis di sini."
              : "Coba gunakan kata kunci nama atau nomor anggota lain."
          }
          action={
            members.length === 0 ? (
              <Link
                href="/bergabung"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                Ajukan Keanggotaan
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => (
            <Card key={m.memberId}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-ink-muted">
                    {m.memberNumber}
                  </span>
                  <Badge
                    variant={
                      m.membershipStatus === "ACTIVE" ? "success" : "warning"
                    }
                  >
                    {MEMBERSHIP_STATUS_LABELS[m.membershipStatus]}
                  </Badge>
                </div>
                <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900">
                  {m.fullName}
                </h2>
                {m.penName ? (
                  <p className="text-xs text-ink-muted">Nama pena: {m.penName}</p>
                ) : null}
                {m.writingFields.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {m.writingFields.slice(0, 3).map((field) => (
                      <Badge key={field} variant="navy">
                        {field}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
