"use client";

import * as React from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, Users } from "lucide-react";
import { useHeaderSearch } from "@/context/HeaderSearchContext";
import { getPublicMembers } from "@/lib/firebase/queries";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import type { MembershipStatus, PublicMemberProfile } from "@/types/database";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import { FilterModal } from "@/components/ui/FilterModal";
import { buttonClasses } from "@/components/ui/Button";

function getInitials(fullName: string): string {
  return (
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "ST"
  );
}

export default function AnggotaPage() {
  const [members, setMembers] = React.useState<PublicMemberProfile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = useHeaderSearch({
    placeholder: "Cari nama, nama pena, nomor...",
    ariaLabel: "Cari anggota",
  });
  const [fieldFilter, setFieldFilter] = React.useState("ALL");
  const [yearFilter, setYearFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState<
    MembershipStatus | "ALL"
  >("ALL");
  const [filterOpen, setFilterOpen] = React.useState(false);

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

  const activeFilterCount =
    (fieldFilter !== "ALL" ? 1 : 0) +
    (yearFilter !== "ALL" ? 1 : 0) +
    (statusFilter !== "ALL" ? 1 : 0);

  return (
    <div className="mx-auto max-w-6xl space-y-3 px-3.5 py-3 pb-10 sm:space-y-4 sm:px-6 sm:py-7">
      {/* Judul tunggal hanya tampil di desktop; di mobile sudah di header atas */}
      <header className="hidden lg:block">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">
          Anggota
        </h1>
      </header>

      {/* Strip informasi sangat kecil & ringkas */}
      <p className="rounded-lg border border-border bg-[#f4f8fd] px-2.5 py-1.5 text-[11px] leading-snug text-ink-muted">
        Menampilkan profil publik anggota terverifikasi. Data kontak pribadi tetap
        terlindungi.
      </p>

      {/* Toolbar ringkas: desktop ada kotak cari, mobile cari lewat ikon header + 1 tombol Filter */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="relative hidden w-full max-w-sm lg:block">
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
            className="flex h-10 w-full rounded-xl border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-2 focus-visible:outline-navy-700"
          />
        </div>

        <p className="text-[12px] font-semibold text-ink-muted">
          {filtered.length} anggota
          {activeFilterCount > 0 ? ` · ${activeFilterCount} filter aktif` : ""}
        </p>

        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#cbdceb] bg-white px-3 text-[13px] font-bold text-[#0756a8] shadow-xs transition-colors hover:bg-[#e8f2fb] cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Filter
          {activeFilterCount > 0 ? (
            <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#0756a8] px-1 text-[10px] font-extrabold text-white">
              {activeFilterCount}
            </span>
          ) : null}
        </button>
      </div>

      {/* Pop-up kustom 3 section (Bidang, Tahun Bergabung, Status) */}
      <FilterModal
        open={filterOpen}
        title="Filter Anggota"
        applyLabel="Filter"
        onClose={() => setFilterOpen(false)}
        sections={[
          {
            id: "field",
            title: "Bidang Kepenulisan",
            value: fieldFilter,
            options: [
              { value: "ALL", label: "Semua Bidang" },
              ...availableFields.map((f) => ({ value: f, label: f })),
            ],
          },
          {
            id: "year",
            title: "Tahun Bergabung",
            value: yearFilter,
            options: [
              { value: "ALL", label: "Semua Tahun" },
              ...availableYears.map((y) => ({ value: y, label: y })),
            ],
          },
          {
            id: "status",
            title: "Status Anggota",
            value: statusFilter,
            options: [
              { value: "ALL", label: "Semua Status" },
              ...(Object.keys(MEMBERSHIP_STATUS_LABELS) as MembershipStatus[]).map(
                (st) => ({
                  value: st,
                  label: MEMBERSHIP_STATUS_LABELS[st],
                })
              ),
            ],
          },
        ]}
        onApply={(values) => {
          setFieldFilter(values.field ?? "ALL");
          setYearFilter(values.year ?? "ALL");
          setStatusFilter((values.status as MembershipStatus | "ALL") ?? "ALL");
        }}
      />

      {loading ? (
        <LoadingState label="Memuat daftar anggota..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            members.length === 0
              ? "Daftar anggota masih kosong"
              : "Anggota tidak ditemukan"
          }
          description={
            members.length === 0
              ? "Profil anggota yang telah diverifikasi dan disetujui pengurus akan tampil otomatis di sini."
              : "Coba ubah kata kunci pencarian atau filter anggota."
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
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3.5">
          {filtered.map((m) => (
            <Link
              key={m.memberId}
              href={`/anggota/${encodeURIComponent(m.memberId)}`}
              className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
            >
              <Card className="h-full transition-colors group-hover:border-navy-700/50">
                <CardContent className="flex items-center gap-3 p-3">
                  {/* Foto profil wajib tampil (atau inisial rapi bila belum diunggah) */}
                  {m.profilePhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.profilePhoto}
                      alt={m.fullName}
                      className="h-12 w-12 shrink-0 rounded-xl border border-[#cbdceb] object-cover"
                    />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#cbdceb] bg-[#e8f2fb] text-[14px] font-extrabold text-[#0756a8]">
                      {getInitials(m.fullName)}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate text-[14px] font-bold text-ink group-hover:text-navy-700">
                        {m.fullName}
                      </h2>
                      <Badge
                        variant={
                          m.membershipStatus === "ACTIVE"
                            ? "success"
                            : m.membershipStatus === "EXPIRED"
                              ? "danger"
                              : "warning"
                        }
                        className="shrink-0 px-1.5 py-0.5 text-[9.5px]"
                      >
                        {MEMBERSHIP_STATUS_LABELS[m.membershipStatus]}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                      <span className="font-mono">{m.memberNumber}</span>
                      {m.penName ? ` · ${m.penName}` : ""}
                    </p>
                    {m.writingFields.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {m.writingFields.slice(0, 2).map((field) => (
                          <span
                            key={field}
                            className="rounded-md bg-[#eef5fc] px-1.5 py-0.5 text-[10px] font-semibold text-[#0756a8]"
                          >
                            {field}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
