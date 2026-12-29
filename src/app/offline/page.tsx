"use client";

import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-900">
        <WifiOff className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="font-serif text-3xl font-semibold text-navy-900">
        Tidak Ada Koneksi Internet
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Perangkat Anda sedang luring. Periksa sambungan internet lalu coba muat
        ulang halaman Satupena Temanggung.
      </p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        Coba Lagi
      </Button>
    </div>
  );
}
