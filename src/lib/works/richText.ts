const ALLOWED_ALIGNMENTS = new Set(["left", "center", "right", "justify"]);
const HTML_TAG_RE = /<\/?(p|div|br|strong|b|em|i)\b[^>]*>/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function extractSafeAlignment(rawAttrs: string): string | null {
  const alignAttrMatch = rawAttrs.match(/\balign\s*=\s*["']?(left|center|right|justify)["']?/i);
  const styleMatch = rawAttrs.match(/text-align\s*:\s*(left|center|right|justify)/i);
  const found = (styleMatch?.[1] || alignAttrMatch?.[1] || "").toLowerCase();
  return ALLOWED_ALIGNMENTS.has(found) ? found : null;
}

/**
 * Membersihkan HTML karya sastra dengan allowlist ketat (tanpa dependensi eksternal,
 * aman dijalankan di server maupun browser). Mendukung teks polos lama maupun hasil editor.
 */
export function sanitizeWorkHtml(input: string): string {
  if (!input) return "";

  const normalized = input.replace(/\r\n?/g, "\n");
  if (!HTML_TAG_RE.test(normalized)) {
    const trimmed = normalized.trim();
    if (!trimmed) return "";
    return trimmed
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br />")}</p>`)
      .join("");
  }

  let cleaned = normalized
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

  cleaned = cleaned.replace(
    /<\/?([a-zA-Z0-9-]+)([^>]*)>/g,
    (fullMatch, rawTag: string, rawAttrs: string) => {
      const isClosing = fullMatch.startsWith("</");
      const tag = rawTag.toLowerCase();

      if (tag === "br") {
        return isClosing ? "" : "<br />";
      }

      if (tag === "strong" || tag === "b") {
        return isClosing ? "</strong>" : "<strong>";
      }

      if (tag === "em" || tag === "i") {
        return isClosing ? "</em>" : "<em>";
      }

      if (tag === "p" || tag === "div") {
        if (isClosing) return `</${tag}>`;
        const safeAlign = extractSafeAlignment(rawAttrs);
        return safeAlign
          ? `<${tag} style="text-align: ${safeAlign}">`
          : `<${tag}>`;
      }

      // Semua tag lain dibuang, teks di dalamnya tetap dipertahankan
      return "";
    }
  );

  return cleaned.trim();
}

/**
 * Mengubah HTML karya sastra menjadi teks polos bersih untuk validasi panjang,
 * hitung kata, ringkasan (excerpt), dan pemeriksaan keselamatan konten.
 */
export function stripHtmlToPlainText(input: string): string {
  if (!input) return "";
  const withBreaks = input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeBasicEntities(withBreaks)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Menghasilkan pernyataan hak cipta otomatis berbasis tahun terbit dan nama penulis.
 */
export function buildAutomaticCopyrightNote(
  authorName: string,
  publishedAt?: string | null
): string {
  const safeName = authorName.trim() || "Penulis Satupena Temanggung";
  let year = new Date().getFullYear();
  if (publishedAt) {
    const parsedYear = new Date(publishedAt).getFullYear();
    if (Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2200) {
      year = parsedYear;
    }
  }
  return `© ${year} ${safeName}. Hak cipta dilindungi Undang-Undang. Dilarang memperbanyak atau menyebarluaskan sebagian atau seluruh karya ini tanpa izin tertulis dari penulis.`;
}
