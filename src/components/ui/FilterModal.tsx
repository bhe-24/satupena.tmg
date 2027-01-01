"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export interface FilterModalOption {
  value: string;
  label: string;
}

export interface FilterModalSection {
  id: string;
  title: string;
  value: string;
  options: FilterModalOption[];
}

export interface FilterModalToggle {
  id: string;
  title?: string;
  label: string;
  checked: boolean;
}

interface FilterModalProps {
  open: boolean;
  title: string;
  sections: FilterModalSection[];
  toggles?: FilterModalToggle[];
  applyLabel?: string;
  resetLabel?: string;
  onClose: () => void;
  onApply: (values: Record<string, string>, toggleValues: Record<string, boolean>) => void;
}

function FilterModalSheet({
  title,
  sections,
  toggles = [],
  applyLabel = "Filter",
  resetLabel = "Reset",
  onClose,
  onApply,
}: Omit<FilterModalProps, "open">) {
  const [draft, setDraft] = React.useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const sec of sections) init[sec.id] = sec.value;
    return init;
  });

  const [draftToggles, setDraftToggles] = React.useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const tg of toggles) init[tg.id] = tg.checked;
    return init;
  });

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleReset = () => {
    const cleared: Record<string, string> = {};
    for (const sec of sections) {
      cleared[sec.id] = sec.options[0]?.value ?? "ALL";
    }
    const clearedToggles: Record<string, boolean> = {};
    for (const tg of toggles) {
      clearedToggles[tg.id] = false;
    }
    setDraft(cleared);
    setDraftToggles(clearedToggles);
  };

  const handleSubmit = () => {
    onApply(draft, draftToggles);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup filter"
        onClick={onClose}
        className="fixed inset-0 bg-[#082c62]/45 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Panel kartu pop-up kustom */}
      <div className="relative z-10 flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-white text-ink shadow-2xl sm:max-w-md sm:rounded-2xl">
        {/* Handle tarik kecil di mobile */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[#cbdceb]" />
        </div>

        {/* Header modal */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-[15px] font-extrabold text-[#082c62]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Isi opsi scrollable */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {sections.map((sec) => (
            <div key={sec.id} className="space-y-2">
              <p className="text-[12px] font-extrabold tracking-wide text-ink-muted uppercase">
                {sec.title}
              </p>
              <div className="flex flex-wrap gap-2">
                {sec.options.map((opt) => {
                  const selected = (draft[sec.id] ?? sec.value) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, [sec.id]: opt.value }))
                      }
                      aria-pressed={selected}
                      className={cn(
                        "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer",
                        selected
                          ? "border-[#0756a8] bg-[#0756a8] text-white shadow-xs"
                          : "border-[#dce5ee] bg-[#f8fbff] text-ink hover:border-[#0756a8]/50 hover:text-[#0756a8]"
                      )}
                    >
                      {selected ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : null}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {toggles.map((tg) => {
            const checked = Boolean(draftToggles[tg.id]);
            return (
              <div key={tg.id} className="space-y-2 border-t border-border pt-3">
                {tg.title ? (
                  <p className="text-[12px] font-extrabold tracking-wide text-ink-muted uppercase">
                    {tg.title}
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    setDraftToggles((prev) => ({ ...prev, [tg.id]: !checked }))
                  }
                  aria-pressed={checked}
                  className={cn(
                    "flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left text-[13px] font-semibold transition-colors cursor-pointer",
                    checked
                      ? "border-[#0756a8] bg-[#e8f2fb] text-[#0756a8]"
                      : "border-[#dce5ee] bg-white text-ink"
                  )}
                >
                  <span>{tg.label}</span>
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-md border",
                      checked
                        ? "border-[#0756a8] bg-[#0756a8] text-white"
                        : "border-[#b7c7df] bg-white"
                    )}
                  >
                    {checked ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer aksi sticky */}
        <div className="flex gap-2.5 border-t border-border bg-white px-4 pt-3 pb-[calc(0.875rem+var(--safe-bottom))]">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="min-h-[42px] flex-1"
          >
            {resetLabel}
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSubmit}
            className="min-h-[42px] flex-[1.6] bg-[#0756a8] hover:bg-[#064587]"
          >
            {applyLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function FilterModal(props: FilterModalProps) {
  if (!props.open) return null;
  return (
    <FilterModalSheet
      title={props.title}
      sections={props.sections}
      toggles={props.toggles}
      applyLabel={props.applyLabel}
      resetLabel={props.resetLabel}
      onClose={props.onClose}
      onApply={props.onApply}
    />
  );
}
