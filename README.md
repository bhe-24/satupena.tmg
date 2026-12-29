# Satupena Temanggung Digital Ecosystem (Fase 1)

Platform digital resmi **Perkumpulan Penulis Indonesia (Satupena) Kabupaten Temanggung** — *"Ruang Bertemu, Berkarya, dan Bertumbuh."*

> **Status Branch:** `feat/phase-1` (Tahap 1 selesai: fondasi proyek, desain editorial, konfigurasi Firebase & Security Rules, autentikasi, skema database, dan shell UI utama). Versi HTML statis lama tetap tersimpan aman di branch `main`.

## Arsitektur

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **Backend & Database:** Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Admin SDK
- **AI Moderation (Tahap 4):** Vercel AI SDK (`google/gemini-2.5-flash` via AI Gateway, server-only)
- **Web Hosting:** Vercel
- **Android App (Tahap 6):** Capacitor (menggunakan web app & backend yang sama)

## Instalasi Lokal

```bash
npm install
cp .env.example .env.local
# Lengkapi nilai NEXT_PUBLIC_FIREBASE_* di .env.local
npm run dev
```

Perintah utama:
- `npm run dev` — Menjalankan server pengembangan lokal
- `npm run lint` — Menjalankan ESLint
- `npm run build` — Membangun bundle produksi Next.js
- `npm run start` — Menjalankan server produksi hasil build

## Environment Variables

Lihat [`.env.example`](.env.example).

| Variabel | Scope | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public | Firebase Web API Key (`mading-cf676`) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public | Firebase Project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Public | Firebase Storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Public | Sender ID (FCM) |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Public | Firebase Web App ID |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Public | Google Analytics ID (opsional) |
| `NEXT_PUBLIC_APP_URL` | Public | URL dasar aplikasi |
| `FIREBASE_ADMIN_PROJECT_ID` | Server | Project ID untuk Firebase Admin SDK |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Server | Service account email (rahasia) |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Server | Private key service account (rahasia) |
| `AI_GATEWAY_API_KEY` | Server | Kunci API Vercel AI Gateway (Tahap 4) |
| `AI_MODERATION_MODEL` | Server | Default `google/gemini-2.5-flash` |

> Jangan pernah commit `.env.local` atau menyimpan secret/service account di kode frontend.

## Konfigurasi Firebase (`mading-cf676`)

1. Aktifkan **Email/Password Sign-In** di *Firebase Console → Authentication → Sign-in method*.
2. Deploy Security Rules dan composite indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage:rules --project mading-cf676
   ```
3. Untuk menjadikan akun pertama sebagai `SUPER_ADMIN`, ubah field `role` pada dokumen `users/{uid}` di Firestore Console menjadi `"SUPER_ADMIN"`.

## Struktur Koleksi Firestore

| Koleksi | Fungsi |
| --- | --- |
| `users` | Akun pengguna, `role`, dan `accountStatus` |
| `membershipApplications` | Pengajuan anggota baru + field opsional `dues` untuk iuran masa depan |
| `members` | Data anggota resmi (`STP-TMG-YYYY-NNNN`), masa berlaku 5 tahun, `administrativeStatus`, `renewalHistory`, `privacyConsent` |
| `works` | Karya sastra & artikel (`DRAFT`, `PENDING`, `PUBLISHED`, `REJECTED`, `NEEDS_REVISION`) |
| `pendingWorkVault` | Penyimpanan privat khusus editor/admin selama naskah berstatus `PENDING` |
| `events` | Kegiatan dan agenda organisasi |
| `eventRegistrations` | Pendaftaran peserta kegiatan dan kehadiran |
| `satupena_books` | Katalog perpustakaan digital resmi Satupena (terpisah dari Cendekia Aksara) |
| `news` | Berita dan pengumuman organisasi |
| `organizationStructure` | Struktur kepengurusan |
| `organizationTimeline` | Linimasa sejarah perjalanan organisasi |
| `siteConfig` | Konfigurasi umum situs & identitas |
| `notifications` | Pusat notifikasi berbasis peristiwa nyata |
| `auditLogs` | Catatan audit perubahan penting administrator |
| `counters` | Penomoran urut atomik (`STP-TMG-YYYY-NNNN`) |

## Matriks Peran (RBAC)

- `SUPER_ADMIN` — Akses penuh seluruh sistem dan pengaturan
- `ADMIN` — Manajemen anggota, pendaftaran, konten, dan operasional
- `EDITOR` — Moderasi karya dan peninjauan naskah `pendingWorkVault`
- `CONTENT_MANAGER` — Pengelolaan berita, agenda, buku, struktur, dan dokumentasi
- `MEMBER` — Portal anggota, kartu digital, pengiriman karya, dan riwayat kegiatan
- `APPLICANT` — Akun awal sebelum pendaftaran anggota disetujui

## Tahapan Pengembangan

- [x] **Tahap 1:** Setup proyek, desain editorial, Firebase SDK & Security Rules, autentikasi, skema database, layout shell, Beranda & rute publik
- [x] **Tahap 2:** Beranda lengkap (Penulis Pilihan & Dokumentasi), Profil Organisasi + timeline interaktif, Direktori Anggota (4 filter) + profil detail, Berita + detail, Agenda + formulir pendaftaran, dan Perpustakaan Digital (`satupena_books`) + detail
- [x] **Tahap 3:** Formulir pendaftaran anggota lengkap (`REG-TMG`), verifikasi admin (`STP-TMG` transaksional), masa berlaku 5 tahun + pengingat perpanjangan, kartu digital + unduh PDF CR80 + cetak + QR verifikasi publik, dan portal anggota lengkap
- [x] **Tahap 4:** Ruang karya + halaman baca, editor penulis (draft, sampul, banding), AI moderation server-side via Vercel AI SDK v7 (`generateText` + `Output.object`), penguncian naskah `PENDING` di `pendingWorkVault`, dan dashboard editor `/admin/moderasi`
- [x] **Tahap 5:** Dashboard administrator operasional penuh (CRUD Berita, Agenda + Absensi Peserta, Buku `satupena_books`, Struktur Organisasi, Dokumentasi/Linimasa, Siaran Notifikasi, Pengaturan Situs + Manajemen Peran Super Admin, Log Audit)
- [x] **Tahap 6:** PWA (`manifest.ts`, Service Worker, `/offline`, ikon PNG), aplikasi Android Capacitor (`id.satupena.temanggung`), Debug APK & kesiapan build AAB Play Store, deployment live Vercel

## Deployment Web (Vercel)

- **URL Produksi:** https://satupenatmg.vercel.app
- **Branch Produksi:** `main` (auto-deploy aktif dari GitHub `bhe-24/satupena.tmg`)
- **Runtime:** Node.js `24.x` (diperlukan oleh `@firebase/*` terbaru & native ESM)

## Aplikasi Android (Capacitor)

Proyek Android berada di folder [`android/`](android/) dengan Application ID **`id.satupena.temanggung`** dan terhubung ke URL produksi `https://satupenatmg.vercel.app` sehingga data Web dan Android selalu tersinkronisasi dari satu backend Firebase.

```bash
# Sinkronisasi perubahan konfigurasi/plugin
npm run cap:sync

# Build Debug APK (pengujian langsung di HP Android)
npm run android:apk
# Output: android/app/build/outputs/apk/debug/app-debug.apk
# Atau unduh otomatis dari GitHub Actions -> workflow "Build Android Debug APK" -> artifact "satupena-temanggung-debug-apk"

# Build Release AAB (distribusi Google Play Store)
npm run android:aab
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

### Mengaktifkan Push Notification Android (FCM)
1. Daftarkan aplikasi Android `id.satupena.temanggung` di Firebase Console (`mading-cf676`).
2. Unduh `google-services.json` dan letakkan di `android/app/google-services.json` (file ini sudah di-ignore oleh Git).
3. Jalankan `npm run cap:sync` lalu bangun ulang APK/AAB.

### Checklist Operasional Firebase Console
- [x] Aktifkan *Email/Password Sign-In* di Firebase Authentication
- [ ] Deploy rules & indexes: `firebase deploy --only firestore:rules,firestore:indexes,storage:rules --project mading-cf676`
- [ ] Ubah field `role` akun utama di `users/{uid}` menjadi `"SUPER_ADMIN"`
- [ ] (Opsional) Tambahkan `FIREBASE_ADMIN_*` & `AI_GATEWAY_API_KEY` di Vercel Environment Variables untuk sesi cookie server dan moderasi AI otomatis live

