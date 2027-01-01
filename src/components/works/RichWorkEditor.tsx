"use client";

import * as React from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
} from "lucide-react";
import { sanitizeWorkHtml, stripHtmlToPlainText } from "@/lib/works/richText";
import { cn } from "@/lib/utils";

interface RichWorkEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

interface FormatState {
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right" | "justify";
}

const DEFAULT_FORMAT: FormatState = {
  bold: false,
  italic: false,
  align: "left",
};

export function RichWorkEditor({
  id,
  value,
  onChange,
  placeholder = "Mulai menuliskan karya Anda di sini...",
  disabled = false,
}: RichWorkEditorProps) {
  const editorRef = React.useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = React.useRef<string>("");
  const [format, setFormat] = React.useState<FormatState>(DEFAULT_FORMAT);

  const isEmpty = stripHtmlToPlainText(value).length === 0;

  const refreshFormatState = React.useCallback(() => {
    if (typeof document === "undefined") return;
    const editorEl = editorRef.current;
    if (!editorEl) return;

    const sel = document.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (!editorEl.contains(sel.anchorNode)) return;

    try {
      const bold = document.queryCommandState("bold");
      const italic = document.queryCommandState("italic");
      let align: FormatState["align"] = "left";
      if (document.queryCommandState("justifyCenter")) align = "center";
      else if (document.queryCommandState("justifyRight")) align = "right";
      else if (document.queryCommandState("justifyFull")) align = "justify";
      setFormat({ bold, italic, align });
    } catch {
      // Abaikan bila WebView tidak mendukung queryCommandState tertentu
    }
  }, []);

  // Sinkronkan nilai awal / perubahan dari luar (misalnya saat memuat draft edit) tanpa melompatkan kursor
  React.useEffect(() => {
    const editorEl = editorRef.current;
    if (!editorEl) return;
    if (value === lastEmittedRef.current) return;

    const sanitized = sanitizeWorkHtml(value);
    if (editorEl.innerHTML !== sanitized) {
      editorEl.innerHTML = sanitized;
    }
    lastEmittedRef.current = value;
  }, [value]);

  React.useEffect(() => {
    document.addEventListener("selectionchange", refreshFormatState);
    return () => {
      document.removeEventListener("selectionchange", refreshFormatState);
    };
  }, [refreshFormatState]);

  const emitChange = React.useCallback(() => {
    const editorEl = editorRef.current;
    if (!editorEl) return;
    const rawHtml = editorEl.innerHTML;
    const plain = stripHtmlToPlainText(rawHtml);
    const nextHtml = plain.length === 0 ? "" : sanitizeWorkHtml(rawHtml);
    lastEmittedRef.current = nextHtml;
    onChange(nextHtml);
  }, [onChange]);

  const execFormat = React.useCallback(
    (command: string) => {
      if (disabled) return;
      const editorEl = editorRef.current;
      if (!editorEl) return;
      editorEl.focus();
      try {
        document.execCommand(command, false);
      } catch {
        // Fallback diam bila browser menolak execCommand
      }
      refreshFormatState();
      emitChange();
    },
    [disabled, emitChange, refreshFormatState]
  );

  const handlePaste = React.useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      const plain = e.clipboardData.getData("text/plain");
      if (!plain) return;
      try {
        document.execCommand("insertText", false, plain);
      } catch {
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) return;
        const range = selection.getRangeAt(0);
        range.deleteContents();
        range.insertNode(document.createTextNode(plain));
        range.collapse(false);
      }
      emitChange();
    },
    [disabled, emitChange]
  );

  const buttonClass = (active: boolean) =>
    cn(
      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-sm transition-colors cursor-pointer disabled:opacity-50",
      active
        ? "border-[#0756a8] bg-[#0756a8] text-white shadow-xs"
        : "border-transparent bg-transparent text-ink hover:border-[#cbdceb] hover:bg-[#e8f2fb]"
    );

  return (
    <div className="overflow-hidden rounded-xl border border-border-strong bg-paper focus-within:outline-2 focus-within:outline-navy-700">
      {/* Toolbar ringkas: Bold, Italic, Rata Kiri, Tengah, Kanan, Kanan-Kiri */}
      <div
        role="toolbar"
        aria-label="Format teks karya"
        className="flex flex-wrap items-center gap-1 border-b border-border bg-white px-2 py-1.5"
      >
        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("bold")}
          aria-label="Tebal"
          aria-pressed={format.bold}
          title="Tebal (Bold)"
          className={buttonClass(format.bold)}
        >
          <Bold className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("italic")}
          aria-label="Miring"
          aria-pressed={format.italic}
          title="Miring (Italic)"
          className={buttonClass(format.italic)}
        >
          <Italic className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          aria-hidden="true"
          className="mx-1 h-5 w-px bg-border"
        />

        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("justifyLeft")}
          aria-label="Rata Kiri"
          aria-pressed={format.align === "left"}
          title="Rata Kiri"
          className={buttonClass(format.align === "left")}
        >
          <AlignLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("justifyCenter")}
          aria-label="Rata Tengah"
          aria-pressed={format.align === "center"}
          title="Rata Tengah"
          className={buttonClass(format.align === "center")}
        >
          <AlignCenter className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("justifyRight")}
          aria-label="Rata Kanan"
          aria-pressed={format.align === "right"}
          title="Rata Kanan"
          className={buttonClass(format.align === "right")}
        >
          <AlignRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => execFormat("justifyFull")}
          aria-label="Rata Kanan-Kiri"
          aria-pressed={format.align === "justify"}
          title="Rata Kanan-Kiri"
          className={buttonClass(format.align === "justify")}
        >
          <AlignJustify className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Area tulis */}
      <div className="relative">
        {isEmpty ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-4 font-serif text-[16px] leading-relaxed text-ink-muted/60 sm:text-lg"
          >
            {placeholder}
          </div>
        ) : null}
        <div
          id={id}
          ref={editorRef}
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Isi Karya"
          onInput={emitChange}
          onPaste={handlePaste}
          onKeyUp={refreshFormatState}
          onMouseUp={refreshFormatState}
          onFocus={refreshFormatState}
          className="min-h-[260px] w-full break-words p-4 font-serif text-[16px] leading-relaxed text-ink outline-none sm:text-lg [&_b]:font-bold [&_div]:mb-2 [&_em]:italic [&_i]:italic [&_p]:mb-3 [&_strong]:font-bold"
        />
      </div>
    </div>
  );
}
