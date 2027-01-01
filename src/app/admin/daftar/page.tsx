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
import { Capacitor } from "@capacitor/core";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/auth/errors";
import {
  OUTDATED_APK_MESSAGE,
  captureNativeFrontPhoto,
  getNativeAppDiagnostics,
  openAppSettings,
  promptBiometricAuth,
  requestNativeCameraPermission,
  type NativePermissionDiagnostics,
} from "@/lib/native/satupenaNative";
import { submitStaffApplication } from "@/lib/phase2/staff-auth";
import { APP_VERSION } from "@/lib/platform";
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
  const [inviteCode, setInviteCode] = React.useState("");

  // Diagnostik APK native
  const [nativeDiag, setNativeDiag] = React.useState<NativePermissionDiagnostics | null>(null);
  const [isNativeApp, setIsNativeApp] = React.useState(false);

  // Verifikasi wajah (Admin)
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraBusy, setCameraBusy] = React.useState(false);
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
    usedFace: boolean;
    usedBiometric: boolean;
    reusedExistingAccount: boolean;
  } | null>(null);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    let active = true;
    if (Capacitor.isNativePlatform()) {
      void getNativeAppDiagnostics().then((diag) => {
        if (!active) return;
        setIsNativeApp(true);
        setNativeDiag(diag);
      });
    }
    return () => {
      active = false;
      stopCamera();
    };
  }, [stopCamera]);

  const handleNativeCameraCapture = async () => {
    setCameraError(null);
    setCameraBusy(true);
    stopCamera();
    const res = await captureNativeFrontPhoto();
    setCameraBusy(false);
    if (res.captured && res.blob && res.dataUrl) {
      setFaceBlob(res.blob);
      setFacePreviewUrl(res.dataUrl);
      setCameraError(null);
    } else {
      setCameraError(res.error || "Gagal mengambil foto melalui kamera HP.");
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (Capacitor.isNativePlatform()) {
      setCameraBusy(true);
      const perm = await requestNativeCameraPermission();
      setCameraBusy(false);
      if (perm.pluginMissing) {
        setCameraError(perm.error || OUTDATED_APK_MESSAGE);
        return;
      }
      if (!perm.granted) {
        setCameraError(
          "Izin kamera depan ditolak. Tekan 'Buka Pengaturan Izin Kamera' untuk mengizinkannya."
        );
        return;
      }
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      if (Capacitor.isNativePlatform()) {
        await handleNativeCameraCapture();
        return;
      }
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
      if (Capacitor.isNativePlatform()) {
        await handleNativeCameraCapture();
        return;
      }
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
    if (track === "ADMIN" && inviteCode.trim().length < 6) {
      setError("Pendaftaran Admin wajib memasukkan Kode Undangan dari Super Admin.");
      return;
    }
    if (track === "ADMIN" && !faceBlob && !biometricVerified) {
      setError(
        "Pendaftaran Admin wajib menyelesaikan minimal salah satu verifikasi: Foto Wajah atau Sidik Jari perangkat."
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
        inviteCode: inviteCode.trim() || null,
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
        usedFace: Boolean(track === "ADMIN" && faceBlob),
        usedBiometric: Boolean(track === "ADMIN" && biometricVerified),
        reusedExistingAccount: result.reusedExistingAccount,
      });
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (doneInfo) {
    const verificationSummary =
      doneInfo.usedFace && doneInfo.usedBiometric
        ? "wajah dan sidik jari"
        : doneInfo.usedFace
          ? "wajah"
          : "sidik jari perangkat";

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#092f68] px-4 pt-[calc(2.5rem+var(--safe-top))] pb-[calc(2.5rem+var(--safe-bottom))] text-white">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center text-ink shadow-2xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-extrabold text-ink">
            Pendaftaran Berhasil Dikirim
          </h1>
          {doneInfo.track === "PENGURUS" ? (
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
              {doneInfo.reusedExistingAccount
                ? `Pengajuan dari akun ${doneInfo.email} sudah tercatat.`
                : doneInfo.emailSent
                  ? `Kami telah mengirim tautan verifikasi ke ${doneInfo.email}.`
                  : `Akun ${doneInfo.email} sudah tercatat.`}{" "}
              Silakan <strong>verifikasi email Anda</strong> (jika belum), lalu
              tunggu persetujuan <strong>Super Admin</strong> sebelum masuk ke
              panel Pengurus.
            </p>
          ) : (
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
              Verifikasi <strong>{verificationSummary}</strong> untuk{" "}
              <strong>{doneInfo.email}</strong> telah direkam
              {doneInfo.reusedExistingAccount ? " menggunakan akun Satupena Anda" : ""}.
              Tunggu persetujuan <strong>Super Admin</strong> sebelum akun aktif.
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
    <div className="min-h-screen bg-gradient-to-b from-[#092f68] via-[#092f68] to-[#061e44] px-4 pt-[calc(1.5rem+var(--safe-top))] pb-[calc(2rem+var(--safe-bottom))] text-white">
      <div className="mx-auto max-w-md space-y-4">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-1.5 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-satupena-hd.png"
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

        {/* Pilihan Jalur: Pengurus (Email) vs Admin (Kode Undangan + Wajah / Sidik Jari) */}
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
            <span className="text-[10.5px] opacity-80">Wajah / Sidik Jari</span>
          </button>
        </div>

        <div className="rounded-3xl bg-white p-5 text-ink shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isNativeApp && nativeDiag && !nativeDiag.pluginAvailable ? (
              <Alert variant="warning">
                <p className="font-semibold">{OUTDATED_APK_MESSAGE}</p>
                <Link
                  href="/unduh"
                  className="mt-2 inline-flex min-h-[36px] items-center rounded-lg bg-[#092f68] px-3 text-xs font-bold text-white"
                >
                  Unduh &amp; Perbarui APK {APP_VERSION}
                </Link>
              </Alert>
            ) : null}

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
                {/* Kode Undangan Khusus Admin */}
                <div>
                  <Input
                    label="Kode Undangan Admin"
                    placeholder="STP-ADM-XXXXXX"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    required
                  />
                  <p className="mt-1 text-[11.5px] leading-snug text-ink-muted">
                    Minta kode undangan sekali pakai dari Super Admin melalui menu Pengaturan.
                  </p>
                </div>

                {/* Petunjuk verifikasi fleksibel (salah satu cukup) */}
                <Alert variant={faceBlob || biometricVerified ? "success" : "info"}>
                  {faceBlob || biometricVerified ? (
                    <span>
                      Syarat verifikasi identitas sudah terpenuhi. Metode kedua bersifat{" "}
                      <strong>opsional</strong>.
                    </span>
                  ) : (
                    <span>
                      Cukup selesaikan minimal <strong>1 dari 2 verifikasi</strong> di bawah
                      (Foto Wajah <strong>ATAU</strong> Sidik Jari perangkat).
                    </span>
                  )}
                </Alert>

                {/* Pilihan Verifikasi 1: Foto Wajah */}
                <div
                  className={cn(
                    "rounded-2xl border p-3.5 transition-colors",
                    faceBlob
                      ? "border-emerald-300 bg-emerald-50/50"
                      : "border-[#cbdceb] bg-[#f5f8fc]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#092f68]">
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      Foto Wajah (Kamera Depan)
                    </p>
                    {faceBlob ? (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                        Siap
                      </span>
                    ) : biometricVerified ? (
                      <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                        Opsional
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-[#dce9f6] px-2 py-0.5 text-[10.5px] font-semibold text-[#092f68]">
                        Salah satu
                      </span>
                    )}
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
                    <div className="mt-2.5 space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={cameraBusy}
                        onClick={() => void startCamera()}
                        className="min-h-[42px] w-full"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        {cameraBusy ? "Meminta Izin Kamera..." : "Aktifkan Kamera Depan"}
                      </Button>
                      {isNativeApp ? (
                        <Button
                          type="button"
                          variant="primary"
                          disabled={cameraBusy}
                          onClick={() => void handleNativeCameraCapture()}
                          className="min-h-[42px] w-full bg-[#092f68] hover:bg-[#072452]"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          Ambil Foto via Kamera HP
                        </Button>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Pilihan Verifikasi 2: Sidik Jari / Biometrik */}
                <div
                  className={cn(
                    "rounded-2xl border p-3.5 transition-colors",
                    biometricVerified
                      ? "border-emerald-300 bg-emerald-50/50"
                      : "border-[#cbdceb] bg-[#f5f8fc]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#092f68]">
                      <Fingerprint className="h-4 w-4" aria-hidden="true" />
                      Sidik Jari Perangkat
                    </p>
                    {biometricVerified ? (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                        Terverifikasi
                      </span>
                    ) : faceBlob ? (
                      <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                        Opsional
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-[#dce9f6] px-2 py-0.5 text-[10.5px] font-semibold text-[#092f68]">
                        Salah satu
                      </span>
                    )}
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
