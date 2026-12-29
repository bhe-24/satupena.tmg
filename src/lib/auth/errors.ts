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
};

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    return (
      AUTH_ERROR_MESSAGES[error.code] ??
      "Terjadi kendala saat proses autentikasi. Silakan coba kembali."
    );
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Terjadi kesalahan tidak terduga. Silakan coba kembali.";
}
