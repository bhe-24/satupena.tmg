import QRCode from "qrcode";
import { MEMBERSHIP_STATUS_LABELS } from "@/lib/auth/permissions";
import { getMembershipValidityInfo } from "@/lib/membership/validity";
import { formatDateID } from "@/lib/utils";
import type { MemberDoc } from "@/types/database";

/** Standar ukuran fisik e-KTP Indonesia / ISO 7810 ID-1 (CR80) dalam mm */
export const KTP_WIDTH_MM = 85.6;
export const KTP_HEIGHT_MM = 53.98;

/** Resolusi cetak 600 DPI (85.6mm / 25.4 * 600 ≈ 2022 px, 53.98mm / 25.4 * 600 ≈ 1275 px) */
export const CARD_PX_W = 2022;
export const CARD_PX_H = 1275;

export const SATUPENA_HD_LOGO_PATH = "/images/logo-satupena-hd.png";

export interface CardRenderOptions {
  verificationUrl?: string;
  logoUrl?: string | null;
}

function getVerificationUrl(memberNumber: string, override?: string): string {
  if (override) return override;
  const path = `/verifikasi/${encodeURIComponent(memberNumber)}`;
  if (typeof window !== "undefined") {
    return `${window.location.origin}${path}`;
  }
  const base =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://satupenatmg.vercel.app";
  return `${base}${path}`;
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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function getInitials(fullName: string): string {
  return (
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "ST"
  );
}

export async function generateMemberQrDataUrl(
  memberNumber: string,
  size = 1024,
  overrideUrl?: string
): Promise<string> {
  const url = getVerificationUrl(memberNumber, overrideUrl);
  return QRCode.toDataURL(url, {
    width: size,
    margin: 1,
    errorCorrectionLevel: "H",
    color: { dark: "#082C62", light: "#FFFFFF" },
  });
}

async function waitForFonts() {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Lanjutkan dengan font fallback sistem
    }
  }
}

/**
 * Sisi Depan Kartu Anggota KTP HD (600 DPI)
 * Mengadaptasi komposisi referensi biru royal (image_2.png) dengan aksen emas identitas Satupena.
 */
export async function renderMemberCardFrontCanvas(
  member: MemberDoc,
  options?: CardRenderOptions
): Promise<HTMLCanvasElement> {
  void member;
  await waitForFonts();

  const canvas = document.createElement("canvas");
  canvas.width = CARD_PX_W;
  canvas.height = CARD_PX_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Kanvas grafis tidak tersedia pada perangkat ini.");
  }

  const logoSrc = options?.logoUrl?.trim() || SATUPENA_HD_LOGO_PATH;
  const logoImg =
    (await loadImageSafe(logoSrc)) ||
    (await loadImageSafe("/images/logo-satupena.jpg"));

  // Latar biru royal -> navy gelap
  const bg = ctx.createLinearGradient(0, 0, CARD_PX_W, CARD_PX_H);
  bg.addColorStop(0, "#0C58B3");
  bg.addColorStop(0.55, "#083C85");
  bg.addColorStop(1, "#062454");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_PX_W, CARD_PX_H);

  // Sorotan radial halus di kiri atas
  const glow = ctx.createRadialGradient(340, 260, 40, 340, 260, 960);
  glow.addColorStop(0, "rgba(25, 169, 214, 0.28)");
  glow.addColorStop(1, "rgba(25, 169, 214, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_PX_W, CARD_PX_H);

  // Watermark logo resmi berukuran besar di sisi kanan
  if (logoImg) {
    ctx.save();
    ctx.globalAlpha = 0.1;
    drawImageContain(ctx, logoImg, 1060, 80, 1060, 1060);
    ctx.restore();
  }

  // Aksen lengkung geometris tipis kanan
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(1650, 620, 620, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Garis aksen emas tipis kiri atas (referensi image_2.png)
  ctx.fillStyle = "#D4AD52";
  ctx.fillRect(0, 0, 560, 26);

  // Emblem putih + logo resmi HD di kiri atas
  ctx.save();
  drawRoundedRect(ctx, 118, 108, 186, 186, 34);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 8;
  ctx.stroke();
  if (logoImg) {
    drawImageContain(ctx, logoImg, 134, 124, 154, 154);
  }
  ctx.restore();

  // Nama lembaga kecil di samping emblem
  ctx.fillStyle = "rgba(232, 242, 251, 0.92)";
  ctx.font = '700 32px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("PERKUMPULAN", 342, 184);
  ctx.fillText("PENULIS INDONESIA", 342, 226);

  // Konten utama tengah-kiri: KARTU ANGGOTA / SATUPENA / Kab. Temanggung
  ctx.fillStyle = "#F0DFB9";
  ctx.font = '800 44px "Plus Jakarta Sans", Arial, sans-serif';
  drawSpacedText(ctx, "KARTU ANGGOTA", 118, 520, 12);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 176px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("SATUPENA", 112, 704);

  // Garis pemisah emas pendek
  ctx.fillStyle = "#D4AD52";
  ctx.fillRect(118, 754, 210, 12);

  ctx.fillStyle = "#DBEeff";
  ctx.font = '600 72px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("Kab. Temanggung", 118, 862);

  // Strip footer tipis gelap
  ctx.fillStyle = "rgba(4, 24, 56, 0.58)";
  ctx.fillRect(0, CARD_PX_H - 134, CARD_PX_W, 134);

  ctx.fillStyle = "rgba(219, 238, 255, 0.92)";
  ctx.font = '600 36px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("Tenda Besar Penulis Indonesia", 118, CARD_PX_H - 54);

  // Pita aksen emas kanan bawah (referensi image_2.png)
  ctx.fillStyle = "#D4AD52";
  ctx.fillRect(CARD_PX_W - 560, CARD_PX_H - 134, 560, 134);
  ctx.fillStyle = "#062454";
  ctx.font = '800 36px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("KAB. TEMANGGUNG", CARD_PX_W - 280, CARD_PX_H - 54);
  ctx.textAlign = "left";

  return canvas;
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number
) {
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
}

/**
 * Sisi Data Diri / Belakang Kartu Anggota KTP HD (600 DPI)
 * Mengadaptasi layout referensi kurva header + kapsul kanan + pita bawah (image.png)
 * dengan palet biru Satupena dan QR Code kecil 1x1 di kanan bawah.
 */
export async function renderMemberCardDataCanvas(
  member: MemberDoc,
  options?: CardRenderOptions
): Promise<HTMLCanvasElement> {
  await waitForFonts();

  const canvas = document.createElement("canvas");
  canvas.width = CARD_PX_W;
  canvas.height = CARD_PX_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Kanvas grafis tidak tersedia pada perangkat ini.");
  }

  const validity = getMembershipValidityInfo(member);
  const logoSrc = options?.logoUrl?.trim() || SATUPENA_HD_LOGO_PATH;

  const [logoImg, photoImg, qrDataUrl] = await Promise.all([
    loadImageSafe(logoSrc).then((img) => img || loadImageSafe("/images/logo-satupena.jpg")),
    loadImageSafe(member.profilePhoto),
    generateMemberQrDataUrl(member.memberNumber, 1024, options?.verificationUrl).catch(() => ""),
  ]);
  const qrImg = qrDataUrl ? await loadImageSafe(qrDataUrl) : null;

  // Latar dasar putih bersih
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, CARD_PX_W, CARD_PX_H);

  // Watermark logo resmi samar di tengah area putih
  if (logoImg) {
    ctx.save();
    ctx.globalAlpha = 0.085;
    drawImageContain(ctx, logoImg, 700, 320, 680, 680);
    ctx.restore();
  }

  // Dekorasi pita lengkung kanan bawah abu-biru lembut (referensi image.png)
  ctx.save();
  const decorGrad = ctx.createLinearGradient(1180, 960, CARD_PX_W, CARD_PX_H);
  decorGrad.addColorStop(0, "#E8F1FA");
  decorGrad.addColorStop(1, "#C5D7EA");
  ctx.fillStyle = decorGrad;
  ctx.beginPath();
  ctx.moveTo(1060, CARD_PX_H);
  ctx.bezierCurveTo(1320, 1110, 1620, 1085, CARD_PX_W, 880);
  ctx.lineTo(CARD_PX_W, CARD_PX_H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pita trim silver-biru di bawah header melengkung
  const silverGrad = ctx.createLinearGradient(0, 260, CARD_PX_W, 330);
  silverGrad.addColorStop(0, "#9CB8D4");
  silverGrad.addColorStop(0.5, "#E1ECF7");
  silverGrad.addColorStop(1, "#8AA8C7");
  ctx.fillStyle = silverGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CARD_PX_W, 0);
  ctx.lineTo(CARD_PX_W, 250);
  ctx.bezierCurveTo(1680, 335, 1180, 345, 760, 320);
  ctx.bezierCurveTo(420, 300, 180, 315, 0, 320);
  ctx.closePath();
  ctx.fill();

  // Header biru melengkung utama
  const headerGrad = ctx.createLinearGradient(0, 0, CARD_PX_W, 280);
  headerGrad.addColorStop(0, "#087FC3");
  headerGrad.addColorStop(0.55, "#0756A8");
  headerGrad.addColorStop(1, "#082C62");
  ctx.fillStyle = headerGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CARD_PX_W, 0);
  ctx.lineTo(CARD_PX_W, 224);
  ctx.bezierCurveTo(1660, 298, 1160, 308, 740, 286);
  ctx.bezierCurveTo(410, 268, 175, 284, 0, 288);
  ctx.closePath();
  ctx.fill();

  // Garis tipis emas di tepi paling atas
  ctx.fillStyle = "#B99755";
  ctx.fillRect(0, 0, CARD_PX_W, 14);

  // Kapsul lengkung kanan atas dengan border silver ("Kartu Anggota" ala image.png)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1485, 0);
  ctx.lineTo(CARD_PX_W, 0);
  ctx.lineTo(CARD_PX_W, 240);
  ctx.bezierCurveTo(1820, 240, 1525, 225, 1438, 118);
  ctx.bezierCurveTo(1396, 68, 1425, 16, 1485, 0);
  ctx.closePath();
  ctx.fillStyle = "#E1ECF7";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(1505, 0);
  ctx.lineTo(CARD_PX_W, 0);
  ctx.lineTo(CARD_PX_W, 218);
  ctx.bezierCurveTo(1830, 218, 1546, 206, 1466, 108);
  ctx.bezierCurveTo(1432, 66, 1452, 18, 1505, 0);
  ctx.closePath();
  const tabGrad = ctx.createLinearGradient(1480, 0, CARD_PX_W, 220);
  tabGrad.addColorStop(0, "#0B69C2");
  tabGrad.addColorStop(1, "#082C62");
  ctx.fillStyle = tabGrad;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 54px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("Kartu Anggota", 1742, 134);
  ctx.textAlign = "left";

  // Badge logo resmi HD kiri atas
  ctx.save();
  drawRoundedRect(ctx, 74, 46, 184, 184, 30);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = 6;
  ctx.stroke();
  if (logoImg) {
    drawImageContain(ctx, logoImg, 88, 60, 156, 156);
  }
  ctx.restore();

  // Judul organisasi sederhana: hanya SATUPENA TEMANGGUNG
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 72px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("SATUPENA", 296, 130);
  ctx.fillStyle = "#DBEeff";
  ctx.font = '700 50px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("TEMANGGUNG", 298, 192);

  // Nama lengkap tebal di atas area data
  ctx.fillStyle = "#082C62";
  ctx.font = '800 66px "Plus Jakarta Sans", Arial, sans-serif';
  const nameLine = truncateToWidth(ctx, member.fullName.toUpperCase(), 1340);
  ctx.textAlign = "center";
  ctx.fillText(nameLine, 1185, 434);
  ctx.textAlign = "left";

  // Bingkai foto potret 3:4 di kolom kiri
  const photoX = 112;
  const photoY = 448;
  const photoW = 360;
  const photoH = 478;
  ctx.save();
  drawRoundedRect(ctx, photoX - 18, photoY - 18, photoW + 36, photoH + 36, 26);
  const frameGrad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
  frameGrad.addColorStop(0, "#087FC3");
  frameGrad.addColorStop(1, "#082C62");
  ctx.fillStyle = frameGrad;
  ctx.fill();

  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 16);
  ctx.clip();
  if (photoImg) {
    drawImageCover(ctx, photoImg, photoX, photoY, photoW, photoH);
  } else {
    ctx.fillStyle = "#E8F2FB";
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = "#0756A8";
    ctx.font = '800 120px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitials(member.fullName), photoX + photoW / 2, photoY + photoH / 2);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();

  // Tabel data diri sejajar titik dua (:)
  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "NO. ANGGOTA", value: member.memberNumber, mono: true },
    ...(member.penName ? [{ label: "NAMA PENA", value: member.penName }] : []),
    {
      label: "BIDANG",
      value: member.writingFields.slice(0, 2).join(", ") || "Penulis",
    },
    { label: "BERGABUNG", value: formatDateID(member.joinedAt) },
    { label: "BERLAKU S.D.", value: formatDateID(member.expiresAt) },
    { label: "STATUS", value: MEMBERSHIP_STATUS_LABELS[validity.effectiveStatus] },
  ];

  const labelX = 556;
  const colonX = 918;
  const valueX = 958;
  const maxValW = 680;
  let rowY = 540;
  const rowStep = rows.length >= 6 ? 70 : 80;

  for (const row of rows) {
    ctx.fillStyle = "#3E566E";
    ctx.font = '700 38px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(row.label, labelX, rowY);

    ctx.fillStyle = "#082C62";
    ctx.font = '700 40px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(":", colonX, rowY);

    if (row.mono) {
      ctx.fillStyle = "#0756A8";
      ctx.font = '700 40px "JetBrains Mono", monospace';
    } else if (row.label === "STATUS") {
      ctx.fillStyle =
        validity.effectiveStatus === "ACTIVE" ? "#0F766E" : "#B45309";
      ctx.font = '800 40px "Plus Jakarta Sans", Arial, sans-serif';
    } else {
      ctx.fillStyle = "#14263B";
      ctx.font = '600 40px "Plus Jakarta Sans", Arial, sans-serif';
    }
    ctx.fillText(truncateToWidth(ctx, row.value, maxValW), valueX, rowY);
    rowY += rowStep;
  }

  // Pita bawah kiri lengkung dengan teks "*Kartu ini berlaku selama 5 tahun"
  ctx.save();
  ctx.fillStyle = "#C5D7EA";
  ctx.beginPath();
  ctx.moveTo(0, 1020);
  ctx.bezierCurveTo(380, 1020, 740, 1038, 1080, 1148);
  ctx.lineTo(1080, 1172);
  ctx.lineTo(0, 1172);
  ctx.closePath();
  ctx.fill();

  const botGrad = ctx.createLinearGradient(0, 1044, 1040, 1168);
  botGrad.addColorStop(0, "#087FC3");
  botGrad.addColorStop(1, "#082C62");
  ctx.fillStyle = botGrad;
  ctx.beginPath();
  ctx.moveTo(0, 1044);
  ctx.bezierCurveTo(360, 1044, 710, 1062, 1032, 1168);
  ctx.lineTo(0, 1168);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = 'italic 600 35px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("*Kartu ini berlaku selama 5 tahun", 74, 1126);

  // Slogan tepat di bawahnya
  ctx.fillStyle = "#082C62";
  ctx.font = '800 38px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("Tenda Besar Penulis Indonesia", 74, 1230);

  // QR Code kecil 1x1 (~11.2mm x 11.2mm di kartu KTP) di pojok kanan bawah
  const qrBoxSize = 264;
  const qrX = CARD_PX_W - qrBoxSize - 68;
  const qrY = CARD_PX_H - qrBoxSize - 62;
  ctx.save();
  drawRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 22);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBDCEB";
  ctx.lineWidth = 6;
  ctx.stroke();
  if (qrImg) {
    ctx.drawImage(qrImg, qrX + 16, qrY + 16, qrBoxSize - 32, qrBoxSize - 32);
  }
  ctx.restore();

  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal membentuk berkas gambar HD."));
      },
      "image/png",
      1.0
    );
  });
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Ekspor PDF 2 halaman bolak-balik ukuran standar e-KTP Indonesia (85,6 × 53,98 mm, 600 DPI) */
export async function downloadMemberCardPdfHD(
  member: MemberDoc,
  options?: CardRenderOptions
): Promise<void> {
  const [{ jsPDF }, frontCanvas, backCanvas] = await Promise.all([
    import("jspdf"),
    renderMemberCardFrontCanvas(member, options),
    renderMemberCardDataCanvas(member, options),
  ]);

  const frontPng = frontCanvas.toDataURL("image/png", 1.0);
  const backPng = backCanvas.toDataURL("image/png", 1.0);

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [KTP_WIDTH_MM, KTP_HEIGHT_MM],
    compress: true,
  });

  pdf.addImage(frontPng, "PNG", 0, 0, KTP_WIDTH_MM, KTP_HEIGHT_MM, undefined, "SLOW");
  pdf.addPage([KTP_WIDTH_MM, KTP_HEIGHT_MM], "landscape");
  pdf.addImage(backPng, "PNG", 0, 0, KTP_WIDTH_MM, KTP_HEIGHT_MM, undefined, "SLOW");

  pdf.save(`Kartu-Anggota-KTP-${member.memberNumber}.pdf`);
}

/** Ekspor PNG lossless 2022×1275 px (600 DPI) untuk sisi depan atau belakang */
export async function downloadMemberCardSidePngHD(
  member: MemberDoc,
  side: "front" | "back",
  options?: CardRenderOptions
): Promise<void> {
  const canvas =
    side === "front"
      ? await renderMemberCardFrontCanvas(member, options)
      : await renderMemberCardDataCanvas(member, options);
  const blob = await canvasToBlob(canvas);
  const suffix = side === "front" ? "Depan" : "Belakang";
  triggerDownload(blob, `Kartu-Anggota-${suffix}-HD-${member.memberNumber}.png`);
}
