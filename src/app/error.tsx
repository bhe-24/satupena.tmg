"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="font-serif text-2xl font-semibold text-navy-900">
        Terjadi Kendala
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Halaman ini gagal dimuat. Periksa koneksi Anda lalu coba kembali.
      </p>
      <Button onClick={reset} className="mt-6">
        Coba Muat Ulang
      </Button>
    </div>
  );
}
