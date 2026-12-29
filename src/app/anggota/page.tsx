"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { getPublicMembers } from "@/lib/firebase/queries";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import type { MembershipStatus, PublicMemberProfile } from "@/types/database";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { buttonClasses } from "@/components/ui/Button";

export default function AnggotaPage() {
  const [members, setMembers] = React.useState<PublicMemberProfile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [fieldFilter, setFieldFilter] = React.useState("ALL");
  const [yearFilter, setYearFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState<
    MembershipStatus | "ALL"
  >("ALL");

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

  const availableFields = React.useMemo(() => {
    const s = new Set<string>();
    for (const m of members) {
      for (const f of m.writingFields) {
        if (f) s.add(f);
      }
    }
    return Array.from(s).sort();
  }, [members]);

  const availableYears = React.useMemo(() => {
    const s = new Set<string>();
    for (const m of members) {
      const y = m.joinedAt ? String(new Date(m.joinedAt).getFullYear()) : "";
      if (/^\d{4}$/.test(y)) s.add(y);
    }
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [members]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const matchSearch =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        (m.penName?.toLowerCase().includes(q) ?? false) ||
        m.memberNumber.toLowerCase().includes(q) ||
        m.writingFields.some((f) => f.toLowerCase().includes(q));
      const matchField =
        fieldFilter === "ALL" || m.writingFields.includes(fieldFilter);
      const joinedYear = m.joinedAt
        ? String(new Date(m.joinedAt).getFullYear())
        : "";
      const matchYear = yearFilter === "ALL" || joinedYear === yearFilter;
      const matchStatus =
        statusFilter === "ALL" || m.membershipStatus === statusFilter;
      return matchSearch && matchField && matchYear && matchStatus;
    });
  }, [members, search, fieldFilter, yearFilter, statusFilter]);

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
          Hanya menampilkan profil publik anggota yang menyetujui visibilitas
          direktori. Alamat, nomor WhatsApp, dan email pribadi tidak ditampilkan.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, nama pena, nomor..."
            aria-label="Cari anggota"
            className="flex h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
          />
        </div>

        <select
          value={fieldFilter}
          onChange={(e) => setFieldFilter(e.target.value)}
          aria-label="Filter bidang kepenulisan"
          className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
        >
          <option value="ALL">Semua Bidang</option>
          {availableFields.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="Filter tahun bergabung"
          className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
        >
          <option value="ALL">Semua Tahun Bergabung</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as MembershipStatus | "ALL")
          }
          aria-label="Filter status anggota"
          className="h-10 rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
        >
          <option value="ALL">Semua Status</option>
          {(Object.keys(MEMBERSHIP_STATUS_LABELS) as MembershipStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {MEMBERSHIP_STATUS_LABELS[st]}
              </option>
            )
          )}
        </select>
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
              : "Coba ubah filter pencarian, bidang, tahun bergabung, atau status anggota."
          }
          action={
            members.length === 0 ? (
              <Link
                href="/pendaftaran"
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
            <Link
              key={m.memberId}
              href={`/anggota/${encodeURIComponent(m.memberId)}`}
              className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
            >
              <Card className="h-full transition-colors group-hover:border-navy-700/50">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-ink-muted">
                      {m.memberNumber}
                    </span>
                    <Badge
                      variant={
                        m.membershipStatus === "ACTIVE"
                          ? "success"
                          : m.membershipStatus === "EXPIRED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {MEMBERSHIP_STATUS_LABELS[m.membershipStatus]}
                    </Badge>
                  </div>
                  <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900 group-hover:text-navy-700">
                    {m.fullName}
                  </h2>
                  {m.penName ? (
                    <p className="text-xs text-ink-muted">
                      Nama pena: {m.penName}
                    </p>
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
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
