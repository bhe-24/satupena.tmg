"use client";

import { WifiOff } from "lucide-react";
import { SatupenaLogo } from "@/components/brand/SatupenaLogo";
import { Button } from "@/components/ui/Button";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-3.5 py-10 text-center sm:px-6">
      <div className="w-full rounded-2xl border border-border bg-white p-8 shadow-[0_6px_22px_rgba(9,42,82,0.06)]">
        <div className="mb-5 flex justify-center">
          <SatupenaLogo size={54} showWordmark={false} />
        </div>
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f2fb] text-[#0756a8]">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-extrabold text-ink">
          Tidak Ada Koneksi Internet
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Perangkat Anda sedang luring. Periksa sambungan internet lalu coba muat
          ulang halaman Satupena Temanggung.
        </p>
        <Button className="mt-6 w-full" onClick={() => window.location.reload()}>
          Coba Lagi
        </Button>
      </div>
    </div>
  );
}
