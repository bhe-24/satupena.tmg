"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Save, UserRound } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import { updateMemberPublicProfile } from "@/lib/membership/service";
import type { MemberDoc } from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";

function ProfilForm({
  member,
  refreshProfile,
}: {
  member: MemberDoc;
  refreshProfile: () => Promise<void>;
}) {
  const [penName, setPenName] = React.useState(member.penName ?? "");
  const [bio, setBio] = React.useState(member.publicBiography ?? "");
  const [fieldsText, setFieldsText] = React.useState(
    member.writingFields.join(", ")
  );
  const [booksText, setBooksText] = React.useState(
    (member.publishedBooks ?? []).join("\n")
  );
  const [instagram, setInstagram] = React.useState(
    member.socialLinks?.instagram ?? ""
  );
  const [website, setWebsite] = React.useState(
    member.socialLinks?.website ?? ""
  );
  const [directoryVisible, setDirectoryVisible] = React.useState(
    member.privacyConsent?.directoryVisible ?? true
  );
  const [showSocial, setShowSocial] = React.useState(
    Boolean(member.showSocialLinksPublicly)
  );
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await updateMemberPublicProfile({
        memberId: member.memberId,
        penName,
        publicBiography: bio,
        writingFields: fieldsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        publishedBooks: booksText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        socialLinks: {
          instagram: instagram.trim() || undefined,
          website: website.trim() || undefined,
        },
        directoryVisible,
        showSocialLinksPublicly: showSocial,
      });
      await refreshProfile();
      setMsg("Profil publik berhasil diperbarui.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={handleSave} className="space-y-5">
          {msg ? <Alert variant="success">{msg}</Alert> : null}
          {err ? <Alert variant="error">{err}</Alert> : null}

          <Input
            label="Nama Pena"
            value={penName}
            onChange={(e) => setPenName(e.target.value)}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="bio-field"
              className="block text-sm font-medium text-ink"
            >
              Biografi Publik
            </label>
            <textarea
              id="bio-field"
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
            />
          </div>

          <Input
            label="Bidang Kepenulisan (pisahkan dengan koma)"
            placeholder="Puisi, Cerpen, Esai"
            value={fieldsText}
            onChange={(e) => setFieldsText(e.target.value)}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="books-field"
              className="block text-sm font-medium text-ink"
            >
              Buku yang Diterbitkan (satu judul per baris)
            </label>
            <textarea
              id="books-field"
              rows={3}
              value={booksText}
              onChange={(e) => setBooksText(e.target.value)}
              className="w-full rounded-lg border border-border-strong bg-surface p-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-navy-700"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Tautan Instagram (opsional)"
              placeholder="https://instagram.com/..."
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
            />
            <Input
              label="Website / Blog (opsional)"
              placeholder="https://..."
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="space-y-2.5 border-t border-border pt-4">
            <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={directoryVisible}
                onChange={(e) => setDirectoryVisible(e.target.checked)}
                className="mt-1 h-4 w-4 accent-navy-900"
              />
              <span>Tampilkan profil saya di Direktori Anggota publik.</span>
            </label>
            <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={showSocial}
                onChange={(e) => setShowSocial(e.target.checked)}
                className="mt-1 h-4 w-4 accent-navy-900"
              />
              <span>Izinkan tautan media sosial tampil di profil publik.</span>
            </label>
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Simpan Profil Publik
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ProfilContent() {
  const { member, refreshProfile } = useAuth();

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-8">
      <div>
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Pengaturan Akun
        </p>
        <h1 className="mt-1 text-xl font-extrabold text-ink sm:text-3xl">
          Profil Publik Penulis
        </h1>
      </div>

      <PortalNav />

      {!member ? (
        <EmptyState
          icon={UserRound}
          title="Profil penulis aktif setelah keanggotaan disetujui"
          description="Selesaikan pendaftaran anggota terlebih dahulu untuk mengatur halaman profil publik di direktori."
          action={
            <Link
              href="/pendaftaran"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              Buka Pendaftaran
            </Link>
          }
        />
      ) : (
        <ProfilForm
          key={member.memberId}
          member={member}
          refreshProfile={refreshProfile}
        />
      )}
    </div>
  );
}

export default function PortalProfilPage() {
  return (
    <ProtectedRoute>
      <ProfilContent />
    </ProtectedRoute>
  );
}
