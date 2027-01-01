import {
  createDownloadSessionId,
  reportDownloadProgress,
  saveGeneratedBlob,
  type DownloadProgressInfo,
  type SavedFileResult,
} from "@/lib/native/fileDownload";
import type { CertificateDoc } from "@/types/database";

/**
 * Palet warna resmi dari generator-sertifikat-batik (config.js & batik.js)
 * Tidak ada warna atau elemen desain yang dikurangi.
 */
export const BATIK_CERT_COLORS = {
  navy: "#14213D",
  emas: "#B8892B",
  emasMuda: "#E4C77A",
  gading: "#FBF8F0",
  teks: "#3A4256",
} as const;

export const BATIK_MOTIF_COLORS = {
  dasar: "#D9AE63",
  sogan: "#7A4318",
  wedel: "#15223A",
  cecek: "#F6E3B4",
} as const;

export const CERT_PREVIEW_W = 1123;
export const CERT_PREVIEW_H = 794;
export const CERT_EXPORT_W = 3508; // A4 lanskap 300 DPI
export const CERT_EXPORT_H = 2480;

const FONT_LINK_ID = "satupena-cert-fonts";
const FONT_STYLESHEET_URL =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,700&family=Source+Sans+3:wght@400;600&display=swap";

export interface BatikCertificateData {
  organisasi: string;
  judul: string;
  jenis: string;
  nomor: string;
  nama: string;
  peran: string;
  deskripsi: string;
  tempat: string;
  tanggal: string; // YYYY-MM-DD
  penanda1: string;
  jabatan1: string;
  penanda2: string;
  jabatan2: string;
}

export interface BatikCertificateImages {
  logo?: HTMLImageElement | null;
  ttd1?: HTMLImageElement | null;
  ttd2?: HTMLImageElement | null;
  latar?: HTMLImageElement | null;
}

export interface BatikCertificateImageSources {
  logoUrl?: string | null;
  ttd1Url?: string | null;
  ttd2Url?: string | null;
  latarUrl?: string | null;
}

let cachedBatikCanvas: HTMLCanvasElement | null = null;
const loadedFontsRef = { requested: false };

// =============================================================================
// Motif batik sogan digambar dengan kode persis seperti batik.js:
// sisik, sulur, daun, ukel, kembang, manuk, dan kawung.
// =============================================================================
function titik(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  w: string
) {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = w;
  c.fill();
}

function bentuk(
  c: CanvasRenderingContext2D,
  isi: string,
  jalur: () => void,
  tebal = 1
) {
  c.beginPath();
  jalur();
  c.fillStyle = isi;
  c.fill();
  c.lineWidth = tebal;
  c.strokeStyle = BATIK_MOTIF_COLORS.wedel;
  c.stroke();
}

function daun(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  sudut: number,
  p: number,
  l: number,
  warna: string
) {
  c.save();
  c.translate(x, y);
  c.rotate(sudut);
  bentuk(
    c,
    warna,
    () => {
      c.moveTo(0, 0);
      c.bezierCurveTo(p * 0.25, -l, p * 0.7, -l * 0.8, p, 0);
      c.bezierCurveTo(p * 0.7, l * 0.8, p * 0.25, l, 0, 0);
    },
    1.4
  );
  c.beginPath();
  c.moveTo(p * 0.08, 0);
  c.quadraticCurveTo(p * 0.5, -l * 0.12, p * 0.9, 0);
  c.strokeStyle = BATIK_MOTIF_COLORS.cecek;
  c.lineWidth = 0.8;
  c.stroke();
  for (let t = 0.2; t < 0.85; t += 0.11) {
    const s = Math.sin(t * Math.PI) * l * 0.45;
    titik(c, p * t, -s, 0.9, BATIK_MOTIF_COLORS.cecek);
    titik(c, p * t, s, 0.9, BATIK_MOTIF_COLORS.cecek);
  }
  c.restore();
}

function ukel(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  arah: number,
  awal: number
) {
  c.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = awal + ((arah * i) / 60) * Math.PI * 3;
    const j = r * (1 - i / 72);
    c.lineTo(x + j * Math.cos(a), y + j * Math.sin(a));
  }
  c.strokeStyle = BATIK_MOTIF_COLORS.wedel;
  c.lineWidth = 3;
  c.lineCap = "round";
  c.stroke();
}

function kembang(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let i = 0; i < 8; i++) {
    daun(
      c,
      x,
      y,
      (i * Math.PI) / 4,
      r,
      r * 0.34,
      i % 2 ? BATIK_MOTIF_COLORS.sogan : BATIK_MOTIF_COLORS.wedel
    );
  }
  for (let i = 0; i < 8; i++) {
    daun(
      c,
      x,
      y,
      (i * Math.PI) / 4 + Math.PI / 8,
      r * 0.66,
      r * 0.24,
      i % 2 ? BATIK_MOTIF_COLORS.wedel : BATIK_MOTIF_COLORS.sogan
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    bentuk(c, BATIK_MOTIF_COLORS.dasar, () =>
      c.arc(x + Math.cos(a) * r * 0.28, y + Math.sin(a) * r * 0.28, r * 0.09, 0, 7)
    );
  }
  bentuk(c, BATIK_MOTIF_COLORS.wedel, () => c.arc(x, y, r * 0.25, 0, 7), 2);
  (
    [
      [0.18, 14],
      [0.1, 8],
      [0, 1],
    ] as const
  ).forEach(([d, n]) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      titik(
        c,
        x + Math.cos(a) * r * d,
        y + Math.sin(a) * r * d,
        1.5,
        BATIK_MOTIF_COLORS.cecek
      );
    }
  });
}

function manuk(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  // ekor menjuntai
  (
    [
      [2.0, 58],
      [2.3, 66],
      [2.6, 56],
      [2.9, 44],
    ] as const
  ).forEach(([a, p], i) =>
    daun(
      c,
      -8,
      10,
      a,
      p,
      8,
      i % 2 ? BATIK_MOTIF_COLORS.sogan : BATIK_MOTIF_COLORS.wedel
    )
  );
  bentuk(c, BATIK_MOTIF_COLORS.wedel, () => c.ellipse(0, 0, 26, 16, -0.5, 0, 7), 1.5);
  bentuk(
    c,
    BATIK_MOTIF_COLORS.wedel,
    () => {
      c.moveTo(10, -14);
      c.quadraticCurveTo(16, -34, 30, -30);
      c.quadraticCurveTo(36, -20, 22, -4);
    },
    1.5
  );
  bentuk(c, BATIK_MOTIF_COLORS.sogan, () => {
    c.moveTo(34, -27);
    c.lineTo(47, -23);
    c.lineTo(33, -20);
    c.closePath();
  });
  titik(c, 27, -25, 2.8, BATIK_MOTIF_COLORS.cecek);
  titik(c, 27.5, -25, 1.2, BATIK_MOTIF_COLORS.wedel);
  [0, 1, 2].forEach((i) =>
    daun(c, 24, -31, -2.3 + i * 0.55, 17, 3, BATIK_MOTIF_COLORS.sogan)
  );
  // sayap mengembang
  for (let i = 0; i < 6; i++) {
    daun(
      c,
      2,
      -6,
      -2.75 + i * 0.26,
      52 - i * 3,
      7,
      i % 2 ? BATIK_MOTIF_COLORS.wedel : BATIK_MOTIF_COLORS.sogan
    );
  }
  bentuk(c, BATIK_MOTIF_COLORS.sogan, () => c.ellipse(-1, -4, 14, 9, -0.7, 0, 7));
  for (let b = -2; b <= 2; b++) {
    for (let k = -1; k <= 1; k++) {
      titik(c, b * 7 + k * 3, -b * 3 + k * 7 + 3, 1.3, BATIK_MOTIF_COLORS.cecek);
    }
  }
  c.strokeStyle = BATIK_MOTIF_COLORS.wedel;
  c.lineWidth = 2;
  [-2, 8].forEach((px) => {
    c.beginPath();
    c.moveTo(px, 12);
    c.lineTo(px + 3, 25);
    c.lineTo(px + 11, 28);
    c.moveTo(px + 3, 25);
    c.lineTo(px - 3, 30);
    c.stroke();
  });
  c.restore();
}

function panel(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = BATIK_MOTIF_COLORS.dasar;
  c.fillRect(0, 0, w, h);
  // isen sisik
  c.strokeStyle = "#A8702C";
  c.lineWidth = 0.9;
  for (let y = 0, b = 0; y < h + 8; y += 7, b++) {
    for (let x = (b % 2) * 5; x < w + 8; x += 10) {
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI);
      c.stroke();
      titik(c, x, y + 1.5, 0.8, "#FBEBC2");
    }
  }
  const batang = (y: number) => w / 2 + Math.sin((y / h) * Math.PI * 4) * w * 0.27;
  (
    [
      [7, BATIK_MOTIF_COLORS.wedel],
      [2, BATIK_MOTIF_COLORS.dasar],
    ] as const
  ).forEach(([t, wr]) => {
    c.beginPath();
    for (let y = -10; y <= h + 10; y += 4) c.lineTo(batang(y), y);
    c.lineWidth = t;
    c.strokeStyle = wr;
    c.stroke();
  });
  for (let y = 18, i = 0; y < h; y += 31, i++) {
    const sisi = i % 2 ? 1 : -1;
    const x = batang(y);
    daun(
      c,
      x,
      y,
      sisi > 0 ? -0.65 : Math.PI + 0.65,
      48,
      13,
      i % 3 ? BATIK_MOTIF_COLORS.wedel : BATIK_MOTIF_COLORS.sogan
    );
    daun(
      c,
      x,
      y + 12,
      sisi > 0 ? 0.55 : Math.PI - 0.55,
      28,
      8,
      BATIK_MOTIF_COLORS.sogan
    );
    if (i % 2) ukel(c, x - sisi * 30, y + 8, 15, sisi, 0);
  }
  manuk(c, w * 0.52, h * 0.25, 0.95);
  manuk(c, w * 0.46, h * 0.74, 0.95);
  kembang(c, w * 0.5, h * 0.085, 43);
  kembang(c, w * 0.48, h * 0.5, 58);
  kembang(c, w * 0.52, h * 0.915, 43);
}

function getOrCreateBatikCanvas(): HTMLCanvasElement {
  if (cachedBatikCanvas) return cachedBatikCanvas;
  const k = document.createElement("canvas");
  const W = CERT_PREVIEW_W;
  const H = CERT_PREVIEW_H;
  const S = CERT_EXPORT_W / W;
  k.width = CERT_EXPORT_W;
  k.height = CERT_EXPORT_H;
  const c = k.getContext("2d");
  if (!c) return k;
  c.setTransform(S, 0, 0, S, 0, 0);

  // pita kawung atas dan bawah
  [14, H - 40].forEach((y) => {
    c.save();
    c.beginPath();
    c.rect(149, y, W - 298, 26);
    c.clip();
    c.fillStyle = BATIK_MOTIF_COLORS.wedel;
    c.fillRect(149, y, W - 298, 26);
    for (let x = 149; x < W - 140; x += 26) {
      for (let i = 0; i < 4; i++) {
        daun(
          c,
          x + 13,
          y + 13,
          Math.PI / 4 + (i * Math.PI) / 2,
          17,
          6,
          BATIK_MOTIF_COLORS.dasar
        );
      }
      titik(c, x + 13, y + 13, 2.5, BATIK_MOTIF_COLORS.sogan);
      titik(c, x, y + 13, 2, BATIK_MOTIF_COLORS.cecek);
    }
    c.restore();
  });

  [false, true].forEach((cermin) => {
    c.save();
    if (cermin) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    c.translate(14, 14);
    c.beginPath();
    c.rect(0, 0, 135, H - 28);
    c.clip();
    panel(c, 135, H - 28);
    c.restore();
    const x = cermin ? W - 149 : 149;
    c.fillStyle = BATIK_MOTIF_COLORS.wedel;
    c.fillRect(x - 3, 14, 6, H - 28);
  });

  c.strokeStyle = BATIK_MOTIF_COLORS.wedel;
  c.lineWidth = 5;
  c.strokeRect(12, 12, W - 24, H - 24);
  c.strokeStyle = BATIK_CERT_COLORS.emas;
  c.lineWidth = 2;
  c.strokeRect(160, 48, W - 320, H - 96);

  cachedBatikCanvas = k;
  return k;
}

export async function ensureCertificateFonts(sampleText = ""): Promise<void> {
  if (typeof document === "undefined") return;
  if (!loadedFontsRef.requested && !document.getElementById(FONT_LINK_ID)) {
    loadedFontsRef.requested = true;
    const link = document.createElement("link");
    link.id = FONT_LINK_ID;
    link.rel = "stylesheet";
    link.href = FONT_STYLESHEET_URL;
    document.head.appendChild(link);
  }
  const sampel =
    sampleText ||
    "SERTIFIKAT Penghargaan Satupena Kabupaten Temanggung ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  try {
    await Promise.all([
      document.fonts.load('700 40px "Cinzel"', sampel),
      document.fonts.load('600 40px "Cinzel"', sampel),
      document.fonts.load('italic 700 40px "Cormorant Garamond"', sampel),
      document.fonts.load('700 40px "Cormorant Garamond"', sampel),
      document.fonts.load('400 20px "Source Sans 3"', sampel),
    ]);
  } catch {
    // Tetap lanjutkan render jika font eksternal lambat atau luring
  }
}

function loadImageSafe(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = "anonymous";
    }
    const timer = window.setTimeout(() => resolve(null), 8000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function loadCertificateImages(
  sources: BatikCertificateImageSources
): Promise<BatikCertificateImages> {
  const logoSrc = sources.logoUrl?.trim() || "/images/logo-satupena-hd.png";
  const [logo, ttd1, ttd2, latar] = await Promise.all([
    loadImageSafe(logoSrc),
    loadImageSafe(sources.ttd1Url),
    loadImageSafe(sources.ttd2Url),
    loadImageSafe(sources.latarUrl),
  ]);
  return { logo, ttd1, ttd2, latar };
}

/**
 * Menggambar sertifikat persis sesuai desain.js (koordinat 1123 × 794, diperbesar saat ekspor 3508 × 2480).
 */
export function renderBatikCertificate(
  k: HTMLCanvasElement,
  d: BatikCertificateData,
  img: BatikCertificateImages
): void {
  const W = CERT_PREVIEW_W;
  const H = CERT_PREVIEW_H;
  const c = k.getContext("2d");
  if (!c) return;
  const s = k.width / W;
  const tengah = W / 2;

  c.setTransform(s, 0, 0, s, 0, 0);
  c.clearRect(0, 0, W, H);

  const teks = (
    t: string,
    x: number,
    y: number,
    ukuran: number,
    font: string,
    warna: string,
    maks = 800,
    gaya = "500"
  ) => {
    let u = ukuran;
    c.textAlign = "center";
    c.fillStyle = warna;
    do {
      c.font = `${gaya} ${u}px "${font}", Georgia, serif`;
      u--;
    } while (c.measureText(t).width > maks && u > 8);
    c.fillText(t, x, y);
  };

  const garis = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    w = 1,
    warna: string = BATIK_CERT_COLORS.emas
  ) => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.lineWidth = w;
    c.strokeStyle = warna;
    c.stroke();
  };

  const taruh = (
    g: HTMLImageElement,
    x: number,
    y: number,
    mw: number,
    mh: number
  ) => {
    const r = Math.min(mw / g.width, mh / g.height);
    c.drawImage(
      g,
      x - (g.width * r) / 2,
      y - (g.height * r) / 2,
      g.width * r,
      g.height * r
    );
  };

  if (img.latar) {
    c.drawImage(img.latar, 0, 0, W, H);
  } else {
    c.fillStyle = BATIK_CERT_COLORS.gading;
    c.fillRect(0, 0, W, H);
    c.drawImage(getOrCreateBatikCanvas(), 0, 0, W, H);
  }

  if (img.logo) taruh(img.logo, tengah, 94, 90, 72);
  teks(d.organisasi.toUpperCase(), tengah, 153, 19, "Cinzel", BATIK_CERT_COLORS.navy, 600, "600");
  teks(d.judul, tengah, 227, 64, "Cinzel", BATIK_CERT_COLORS.navy, 760, "700");
  teks(d.jenis, tengah, 262, 25, "Cormorant Garamond", BATIK_CERT_COLORS.emas, 500, "700");
  teks("Nomor: " + d.nomor, tengah, 291, 14, "Source Sans 3", BATIK_CERT_COLORS.teks, 600, "400");
  teks("Diberikan kepada", tengah, 338, 17, "Source Sans 3", BATIK_CERT_COLORS.teks, 400, "400");
  teks(d.nama, tengah, 407, 58, "Cormorant Garamond", BATIK_CERT_COLORS.navy, 760, "italic 700");
  garis(262, 428, 861, 428, 1.5);
  teks("sebagai " + d.peran, tengah, 464, 21, "Cormorant Garamond", BATIK_CERT_COLORS.emas, 700, "700");

  // bungkus deskripsi, maksimal 3 baris
  let u = 18;
  let baris: string[] = [""];
  do {
    c.font = `400 ${u}px "Source Sans 3", sans-serif`;
    baris = [""];
    d.deskripsi.split(/\s+/).forEach((w) => {
      const i = baris.length - 1;
      const coba = (baris[i] + " " + w).trim();
      if (c.measureText(coba).width > 700 && baris[i]) baris.push(w);
      else baris[i] = coba;
    });
    u--;
  } while (baris.length > 3 && u > 11);
  baris.forEach((b, i) =>
    teks(b, tengah, 497 + i * 25, u + 1, "Source Sans 3", BATIK_CERT_COLORS.teks, 720, "400")
  );

  let tgl = "";
  if (d.tanggal) {
    const parsed = new Date(`${d.tanggal}T00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      tgl = parsed.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }
  const tempatTanggal = tgl ? `${d.tempat}, ${tgl}` : d.tempat;
  teks(tempatTanggal, tengah, 587, 15, "Source Sans 3", BATIK_CERT_COLORS.teks, 300, "400");

  const signers: Array<[number, string, string, HTMLImageElement | null | undefined]> = [
    [290, d.penanda1, d.jabatan1, img.ttd1],
  ];
  if (d.penanda2.trim() || d.jabatan2.trim()) {
    signers.push([833, d.penanda2, d.jabatan2, img.ttd2]);
  }
  signers.forEach(([x, n, j, g]) => {
    if (g) taruh(g, x, 643, 180, 66);
    garis(x - 115, 682, x + 115, 682, 1, BATIK_CERT_COLORS.navy);
    teks(n, x, 705, 19, "Cormorant Garamond", BATIK_CERT_COLORS.navy, 240, "700");
    teks(j, x, 725, 13, "Source Sans 3", BATIK_CERT_COLORS.teks, 240, "400");
  });

  // segel bintang 32 sudut persis seperti desain.js
  c.beginPath();
  for (let i = 0; i < 64; i++) {
    const r = i % 2 ? 50 : 56;
    const a = (i * Math.PI) / 32;
    c.lineTo(tengah + r * Math.cos(a), 665 + r * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = BATIK_CERT_COLORS.emas;
  c.fill();
  (
    [
      [44, BATIK_CERT_COLORS.navy],
      [36, BATIK_CERT_COLORS.emasMuda],
      [33, BATIK_CERT_COLORS.navy],
    ] as const
  ).forEach(([r, w]) => {
    c.beginPath();
    c.arc(tengah, 665, r, 0, 7);
    c.fillStyle = w;
    c.fill();
  });
  const inisial = d.organisasi
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
  teks(inisial || "ST", tengah, 674, 26, "Cinzel", BATIK_CERT_COLORS.emasMuda, 56, "700");
}

export function certificateDocToBatikData(cert: CertificateDoc): BatikCertificateData {
  const dateSource = cert.eventDate || cert.issuedAt || "";
  const tanggal = dateSource ? dateSource.slice(0, 10) : "";
  return {
    organisasi: cert.organizationLabel?.trim() || "Satupena Kabupaten Temanggung",
    judul: cert.title?.trim() || "SERTIFIKAT",
    jenis: cert.certificateType?.trim() || "Penghargaan",
    nomor: cert.certificateCode,
    nama: cert.recipientName,
    peran: cert.roleLabel || "Peserta",
    deskripsi:
      cert.descriptionText?.trim() ||
      `atas partisipasinya dalam kegiatan ${cert.eventTitle} dengan penuh semangat dan dedikasi.`,
    tempat: cert.placeLabel?.trim() || "Temanggung",
    tanggal,
    penanda1: cert.signerName || "",
    jabatan1: cert.signerTitle || "",
    penanda2: cert.signer2Name || "",
    jabatan2: cert.signer2Title || "",
  };
}

export interface BatikPdfItem {
  data: BatikCertificateData;
  images?: BatikCertificateImages;
  imageSources?: BatikCertificateImageSources;
}

export async function downloadBatikCertificatePdf(params: {
  items: BatikPdfItem[];
  fileName: string;
  displayTitle: string;
  onProgress?: (info: DownloadProgressInfo) => void;
}): Promise<SavedFileResult> {
  if (params.items.length === 0) {
    throw new Error("Tidak ada sertifikat untuk diunduh.");
  }

  const downloadId = createDownloadSessionId();
  const sampleText = params.items
    .map(
      (i) =>
        `${i.data.organisasi}${i.data.judul}${i.data.jenis}${i.data.nama}${i.data.peran}${i.data.deskripsi}${i.data.penanda1}${i.data.penanda2}`
    )
    .join("");

  reportDownloadProgress(
    downloadId,
    params.displayTitle,
    8,
    "Memuat tipografi & desain Batik Sogan...",
    params.onProgress
  );

  const [{ jsPDF }] = await Promise.all([
    import("jspdf"),
    ensureCertificateFonts(sampleText),
  ]);

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = CERT_EXPORT_W;
  exportCanvas.height = CERT_EXPORT_H;

  for (let i = 0; i < params.items.length; i++) {
    const item = params.items[i];
    const pct = 15 + Math.round(((i + 0.5) / params.items.length) * 62);
    reportDownloadProgress(
      downloadId,
      params.displayTitle,
      pct,
      `Membuat sertifikat ${i + 1} dari ${params.items.length}...`,
      params.onProgress
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    const imgs =
      item.images ?? (await loadCertificateImages(item.imageSources ?? {}));
    renderBatikCertificate(exportCanvas, item.data, imgs);
    if (i > 0) pdf.addPage();
    pdf.addImage(exportCanvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 297, 210);
  }

  reportDownloadProgress(
    downloadId,
    params.displayTitle,
    80,
    "Menyusun berkas PDF 300 DPI...",
    params.onProgress
  );

  const blob = pdf.output("blob");
  return saveGeneratedBlob({
    blob,
    fileName: params.fileName,
    mimeType: "application/pdf",
    displayTitle: params.displayTitle,
    downloadId,
    onProgress: params.onProgress,
  });
}
