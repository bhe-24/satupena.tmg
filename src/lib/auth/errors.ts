import { FirebaseError } from "firebase/app";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email atau kata sandi tidak sesuai.",
  "auth/user-not-found": "Akun dengan email tersebut belum terdaftar.",
  "auth/wrong-password": "Kata sandi tidak sesuai.",
  "auth/email-already-in-use":
    "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.",
  "auth/weak-password": "Kata sandi terlalu lemah. Gunakan minimal 8 karakter.",
  "auth/invalid-email": "Format alamat email tidak valid.",
  "auth/too-many-requests":
    "Terlalu banyak percobaan. Silakan tunggu beberapa menit lalu coba lagi.",
  "auth/network-request-failed":
    "Koneksi terputus. Periksa jaringan internet Anda.",
  "auth/user-disabled":
    "Akun ini sedang dinonaktifkan oleh administrator organisasi.",
  "auth/operation-not-allowed":
    "Metode masuk Email/Kata Sandi belum diaktifkan di proyek Firebase.",
  "auth/requires-recent-login":
    "Demi keamanan, silakan masuk ulang untuk melakukan perubahan ini.",
  "permission-denied":
    "Izin database Firestore ditolak (permission-denied). Pastikan aturan Firestore satupena_* sudah dipublikasikan di Firebase Console.",
  "unavailable":
    "Layanan database sedang tidak terjangkau. Periksa koneksi internet lalu coba kembali.",
  "resource-exhausted":
    "Kuota penyimpanan atau permintaan database sementara penuh. Coba beberapa saat lagi.",
  "failed-precondition":
    "Prasyarat database belum terpenuhi (indeks/konfigurasi Firestore perlu diperbarui).",
  "deadline-exceeded":
    "Waktu koneksi ke server habis. Periksa jaringan Anda lalu coba lagi.",
  "invalid-argument":
    "Data yang dikirim tidak valid atau melebihi batas ukuran dokumen.",
  "storage/unauthorized":
    "Akses penyimpanan berkas ditolak oleh aturan keamanan proyek.",
  "storage/retry-limit-exceeded":
    "Gagal mengunggah berkas karena koneksi terputus. Silakan coba lagi.",
};

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    return (
      AUTH_ERROR_MESSAGES[error.code] ??
      `Terjadi kendala saat proses autentikasi/database (${error.code}). Silakan coba kembali.`
    );
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Terjadi kesalahan tidak terduga. Silakan coba kembali.";
}
