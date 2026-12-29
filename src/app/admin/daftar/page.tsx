"use client";

import * as React from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Fingerprint,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import {
  openAppSettings,
  promptBiometricAuth,
} from "@/lib/native/satupenaNative";
import { submitStaffApplication } from "@/lib/phase2/staff-auth";
import type { StaffTargetRole, StaffTrack } from "@/types/database";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminDaftarPage() {
  const { signOut } = useAuth();
  const [track, setTrack] = React.useState<StaffTrack>("PENGURUS");
  const [fullName, setFullName] = React.useState("");
  const [positionTitle, setPositionTitle] = React.useState("");
  const [targetRole, setTargetRole] = React.useState<StaffTargetRole>("CONTENT_MANAGER");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  // Verifikasi wajah (Admin)
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [faceBlob, setFaceBlob] = React.useState<Blob | null>(null);
  const [facePreviewUrl, setFacePreviewUrl] = React.useState<string | null>(null);

  // Verifikasi sidik jari / biometrik (Admin)
  const [biometricVerified, setBiometricVerified] = React.useState(false);
  const [bioError, setBioError] = React.useState<string | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [doneInfo, setDoneInfo] = React.useState<{
    track: StaffTrack;
    emailSent: boolean;
    email: string;
  } | null>(null);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Kamera depan tidak didukung di perangkat/browser ini.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setCameraError(
        "Izin kamera depan ditolak atau tidak tersedia. Izinkan akses kamera di Pengaturan HP."
      );
    }
  };

  const captureFace = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sx = ((video.videoWidth || size) - size) / 2;
    const sy = ((video.videoHeight || size) - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setFaceBlob(blob);
        setFacePreviewUrl(URL.createObjectURL(blob));
        stopCamera();
      },
      "image/jpeg",
      0.85
    );
  };

  const handleBiometricVerify = async () => {
    setBioError(null);
    const res = await promptBiometricAuth({
      title: "Verifikasi Biometrik Admin",
      subtitle: "Tempelkan sidik jari atau pindai wajah perangkat Anda",
    });
    if (res.verified) {
      setBiometricVerified(true);
    } else {
      setBioError(res.error || "Verifikasi sidik jari dibatalkan atau gagal.");
    }
  };

  const handleTrackSwitch = (next: StaffTrack) => {
    setTrack(next);
    setError(null);
    if (next === "PENGURUS") {
      stopCamera();
      setTargetRole("CONTENT_MANAGER");
    } else {
      setTargetRole("ADMIN");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 3 || positionTitle.trim().length < 2) {
      setError("Nama lengkap dan jabatan/bidang wajib diisi.");
      return;
    }
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (track === "ADMIN" && !faceBlob) {
      setError("Pendaftaran Admin wajib mengambil foto verifikasi wajah terlebih dahulu.");
      return;
    }
    if (track === "ADMIN" && !biometricVerified) {
      setError(
        "Pendaftaran Admin wajib menyelesaikan verifikasi sidik jari / biometrik perangkat."
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitStaffApplication({
        fullName,
        positionTitle,
        email,
        password,
        requestedTrack: track,
        targetRole: track === "ADMIN" ? "ADMIN" : targetRole,
        facePhotoBlob: track === "ADMIN" ? faceBlob : null,
        biometricVerified: track === "ADMIN" ? biometricVerified : false,
        biometricMethod: track === "ADMIN" ? "ANDROID_BIOMETRIC" : null,
      });

      // Keluarkan sesi sementara agar tidak langsung masuk sebelum disetujui Super Admin
      await signOut();

      setDoneInfo({
        track,
        emailSent: result.emailSent,
        email: email.trim().toLowerCase(),
      });
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (doneInfo) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#092f68] px-4 py-10 text-white pt-safe pb-safe">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center text-ink shadow-2xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-extrabold text-ink">
            Pendaftaran Berhasil Dikirim
          </h1>
          {doneInfo.track === "PENGURUS" ? (
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
              {doneInfo.emailSent
                ? `Kami telah mengirim tautan verifikasi ke ${doneInfo.email}.`
                : `Akun ${doneInfo.email} sudah tercatat.`}{" "}
              Silakan <strong>verifikasi email Anda</strong>, lalu tunggu
              persetujuan <strong>Super Admin</strong> sebelum masuk ke panel
              Pengurus.
            </p>
          ) : (
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
              Verifikasi <strong>wajah</strong> dan <strong>sidik jari</strong>{" "}
              untuk <strong>{doneInfo.email}</strong> telah direkam. Tunggu
              persetujuan <strong>Super Admin</strong> di database sebelum akun
              aktif.
            </p>
          )}
          <Link
            href="/admin/masuk"
            className={buttonClasses({
              className:
                "mt-5 min-h-[46px] w-full bg-[#092f68] text-white hover:bg-[#072452]",
            })}
          >
            Kembali ke Login Pengurus
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#092f68] via-[#092f68] to-[#061e44] px-4 py-6 text-white pt-safe pb-safe">
      <div className="mx-auto max-w-md space-y-4">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-1.5 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-satupena.jpg"
              alt="Logo Resmi Satupena Temanggung"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="mt-3 text-xl font-extrabold tracking-tight">
            Pendaftaran Pengurus / Admin
          </h1>
          <p className="mt-1 text-[12.5px] text-[#c8d9ef]">
            Pilih jalur sesuai peran. Semua pengajuan wajib disetujui Super Admin.
          </p>
        </div>

        {/* Pilihan Jalur: Pengurus (Email) vs Admin (Wajah + Sidik Jari) */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/10 p-1.5">
          <button
            type="button"
            onClick={() => handleTrackSwitch("PENGURUS")}
            className={cn(
              "flex min-h-[46px] flex-col items-center justify-center rounded-xl px-2 py-2 text-center transition-colors cursor-pointer",
              track === "PENGURUS"
                ? "bg-white text-[#092f68] shadow-sm"
                : "text-[#dbeeff] hover:bg-white/10"
            )}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-extrabold">
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              Pengurus
            </span>
            <span className="text-[10.5px] opacity-80">Verifikasi Email</span>
          </button>
          <button
            type="button"
            onClick={() => handleTrackSwitch("ADMIN")}
            className={cn(
              "flex min-h-[46px] flex-col items-center justify-center rounded-xl px-2 py-2 text-center transition-colors cursor-pointer",
              track === "ADMIN"
                ? "bg-white text-[#092f68] shadow-sm"
                : "text-[#dbeeff] hover:bg-white/10"
            )}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-extrabold">
              <Fingerprint className="h-4 w-4" aria-hidden="true" />
              Admin
            </span>
            <span className="text-[10.5px] opacity-80">Wajah &amp; Sidik Jari</span>
          </button>
        </div>

        <div className="rounded-3xl bg-white p-5 text-ink shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error ? <Alert variant="error">{error}</Alert> : null}

            <Input
              label="Nama Lengkap"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input
              label="Jabatan / Bidang"
              placeholder={track === "ADMIN" ? "Administrator / Developer" : "Sekretaris / Editor Karya"}
              value={positionTitle}
              onChange={(e) => setPositionTitle(e.target.value)}
              required
            />

            {track === "PENGURUS" ? (
              <div className="space-y-1.5">
                <label htmlFor="staff-role" className="block text-sm font-semibold text-ink">
                  Peran yang Diajukan
                </label>
                <select
                  id="staff-role"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as StaffTargetRole)}
                  className="flex min-h-[44px] w-full rounded-[11px] border border-[#dce5ee] bg-white px-3 text-sm"
                >
                  <option value="CONTENT_MANAGER">Pengelola Konten &amp; Kegiatan</option>
                  <option value="EDITOR">Editor &amp; Moderasi Karya</option>
                </select>
              </div>
            ) : null}

            <Input
              label="Email Aktif"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Kata Sandi (min. 8 karakter)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {track === "PENGURUS" ? (
              <Alert variant="info">
                Setelah mengirim formulir, kami akan mengirim{" "}
                <strong>tautan verifikasi ke email Anda</strong>.
              </Alert>
            ) : (
              <div className="space-y-3 border-t border-border pt-3">
                {/* Langkah Verifikasi Wajah */}
                <div className="rounded-2xl border border-[#cbdceb] bg-[#f5f8fc] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#092f68]">
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      1. Verifikasi Wajah (Kamera Depan)
                    </p>
                    {faceBlob ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                        Siap
                      </span>
                    ) : null}
                  </div>

                  {cameraError ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-xs text-rose-700">{cameraError}</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void openAppSettings()}
                      >
                        Buka Pengaturan Izin Kamera
                      </Button>
                    </div>
                  ) : null}

                  {facePreviewUrl ? (
                    <div className="mt-3 text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={facePreviewUrl}
                        alt="Hasil foto verifikasi wajah"
                        className="mx-auto h-40 w-40 rounded-full border-4 border-emerald-500 object-cover"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFaceBlob(null);
                          setFacePreviewUrl(null);
                          void startCamera();
                        }}
                        className="mt-2.5"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Foto Ulang
                      </Button>
                    </div>
                  ) : cameraActive ? (
                    <div className="mt-3 space-y-2.5 text-center">
                      <div className="relative mx-auto h-48 w-48 overflow-hidden rounded-full border-4 border-[#092f68] bg-black">
                        <video
                          ref={videoRef}
                          playsInline
                          muted
                          className="h-full w-full scale-x-[-1] object-cover"
                        />
                      </div>
                      <Button
                        type="button"
                        onClick={captureFace}
                        className="min-h-[42px] w-full bg-[#092f68] text-white"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        Ambil Foto Wajah
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void startCamera()}
                      className="mt-2.5 min-h-[42px] w-full"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      Aktifkan Kamera Depan
                    </Button>
                  )}
                </div>

                {/* Langkah Verifikasi Sidik Jari / Biometrik */}
                <div className="rounded-2xl border border-[#cbdceb] bg-[#f5f8fc] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#092f68]">
                      <Fingerprint className="h-4 w-4" aria-hidden="true" />
                      2. Verifikasi Sidik Jari Perangkat
                    </p>
                    {biometricVerified ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                        Terverifikasi
                      </span>
                    ) : null}
                  </div>
                  {bioError ? (
                    <p className="mt-2 text-xs text-rose-700">{bioError}</p>
                  ) : null}
                  <Button
                    type="button"
                    variant={biometricVerified ? "outline" : "primary"}
                    onClick={() => void handleBiometricVerify()}
                    className={cn(
                      "mt-2.5 min-h-[42px] w-full",
                      !biometricVerified && "bg-[#092f68] hover:bg-[#072452]"
                    )}
                  >
                    <Fingerprint className="h-4 w-4" aria-hidden="true" />
                    {biometricVerified
                      ? "Sidik Jari Terverifikasi — Uji Lagi"
                      : "Pindai Sidik Jari / Wajah Perangkat"}
                  </Button>
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full bg-[#092f68] text-[14px] hover:bg-[#072452]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : track === "ADMIN" ? (
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <UserCheck className="h-4.5 w-4.5" aria-hidden="true" />
              )}
              {track === "ADMIN"
                ? "Kirim Pendaftaran Admin"
                : "Kirim Pendaftaran Pengurus"}
            </Button>
          </form>

          <div className="mt-4 border-t border-border pt-3.5 text-center text-[13px] text-ink-muted">
            Sudah punya akun pengurus?{" "}
            <Link
              href="/admin/masuk"
              className="font-bold text-[#092f68] hover:underline underline-offset-4"
            >
              Masuk di sini
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
