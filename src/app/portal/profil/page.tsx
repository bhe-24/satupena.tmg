"use client";

import * as React from "react";
import Link from "next/link";
import { Camera, Loader2, Save, UserRound } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PortalNav } from "@/components/portal/PortalNav";
import { useAuth } from "@/context/AuthContext";
import {
  updateAccountBasicProfile,
  updateMemberPublicProfile,
} from "@/lib/membership/service";
import type { MemberDoc } from "@/types/database";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "ST"
  );
}

function BasicIdentityCard() {
  const { firebaseUser, profile, member, refreshProfile } = useAuth();
  const initialName =
    member?.fullName ||
    profile?.displayName ||
    firebaseUser?.displayName ||
    "";
  const currentPhoto = member?.profilePhoto || profile?.photoURL || null;

  const [displayName, setDisplayName] = React.useState(initialName);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handlePickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setMsg(null);
    setErr(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser?.uid) return;
    if (displayName.trim().length < 2) {
      setErr("Nama lengkap minimal 2 karakter.");
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await updateAccountBasicProfile({
        uid: firebaseUser.uid,
        displayName,
        photoFile,
        currentPhotoUrl: currentPhoto,
        memberId: member?.memberId ?? null,
      });
      await refreshProfile();
      setPhotoFile(null);
      setPhotoPreview(null);
      setMsg("Foto dan nama profil berhasil disimpan.");
    } catch (error) {
      setErr(
        error instanceof Error ? error.message : "Gagal menyimpan profil akun."
      );
    } finally {
      setSaving(false);
    }
  };

  const shownPhoto = photoPreview || currentPhoto;

  return (
    <Card>
      <CardContent className="p-4 sm:p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0">
              {shownPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shownPhoto}
                  alt={displayName || "Foto profil"}
                  className="h-20 w-20 rounded-full border-2 border-[#0756a8]/30 object-cover"
                />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#cbdceb] bg-[#e8f2fb] text-xl font-extrabold text-[#0756a8]">
                  {getInitials(displayName || profile?.email || "ST")}
                </span>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Ganti foto profil"
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0756a8] text-white shadow-sm cursor-pointer"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePickPhoto}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-extrabold text-ink">
                Foto &amp; Identitas Akun
              </p>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                Ketuk ikon kamera untuk mengganti foto profil dan kartu anggota Anda.
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1.5 text-xs font-bold text-[#0756a8] hover:underline underline-offset-4 cursor-pointer"
              >
                Pilih Foto dari Galeri
              </button>
            </div>
          </div>

          {msg ? <Alert variant="success">{msg}</Alert> : null}
          {err ? <Alert variant="error">{err}</Alert> : null}

          <Input
            label="Nama Lengkap / Tampilan"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />

          <Input
            label="Email Akun"
            value={profile?.email ?? firebaseUser?.email ?? ""}
            disabled
            readOnly
          />

          <Button type="submit" disabled={saving} className="min-h-[42px]">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Simpan Foto &amp; Nama
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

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
      <CardContent className="p-4 sm:p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <p className="text-[14px] font-extrabold text-ink">
            Profil Publik Penulis
          </p>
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
              <span>Tampilkan profil saya di daftar Anggota publik.</span>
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

          <Button type="submit" disabled={saving} className="min-h-[42px]">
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
  const { firebaseUser, profile, member, refreshProfile } = useAuth();
  const identityKey = `${firebaseUser?.uid ?? "anon"}-${member?.memberId ?? (profile ? "loaded" : "init")}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-3.5 py-4 pb-10 sm:space-y-5 sm:px-6 sm:py-8">
      <div className="hidden lg:block">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-navy-800 uppercase">
          Pengaturan Akun
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-ink">
          Profil Saya
        </h1>
      </div>

      <PortalNav />

      <BasicIdentityCard key={identityKey} />

      {!member ? (
        <Card className="border-[#b7d3ec] bg-[#f4f9ff]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0756a8] text-white">
                <UserRound className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[13.5px] font-extrabold text-ink">
                  Lengkapi Profil Publik Penulis
                </p>
                <p className="text-[12px] text-ink-muted">
                  Ajukan pendaftaran anggota (gratis) untuk menerbitkan kartu anggota dan biodata penulis publik.
                </p>
              </div>
            </div>
            <Link
              href="/pendaftaran"
              className={buttonClasses({ variant: "primary", size: "sm", className: "shrink-0" })}
            >
              Buka Pendaftaran
            </Link>
          </CardContent>
        </Card>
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
