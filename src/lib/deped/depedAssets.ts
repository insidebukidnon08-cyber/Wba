export interface LoadedImageAsset {
  dataUrl: string;
  bytes: Uint8Array;
  width: number;
  height: number;
}

let cachedDepEdSeal: LoadedImageAsset | null = null;
const cachedSchoolLogos = new Map<string, LoadedImageAsset>();

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates a crisp official-style Department of Education seal image in PNG format
 * for embedding in Excel (.xlsx), Word (.docx), PDF, and browser previews.
 */
export async function getDepEdSealAsset(): Promise<LoadedImageAsset> {
  if (cachedDepEdSeal) return cachedDepEdSeal;

  const size = 240;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Outer white disc
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.fill();

    // Royal blue outer ring
    ctx.strokeStyle = '#0038a8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Gold inner ring
    ctx.strokeStyle = '#fcd116';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();

    // Crimson shield/book core accent
    ctx.fillStyle = '#0038a8';
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fill();

    // Philippine sun rays inside emblem
    ctx.fillStyle = '#fcd116';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(cx, cy - 12);
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(0, -34);
      ctx.lineTo(4, -14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Open book icon at bottom of emblem
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 8);
    ctx.quadraticCurveTo(cx - 22, cy + 2, cx - 36, cy + 12);
    ctx.lineTo(cx - 36, cy + 32);
    ctx.quadraticCurveTo(cx - 20, cy + 24, cx, cy + 30);
    ctx.quadraticCurveTo(cx + 20, cy + 24, cx + 36, cy + 32);
    ctx.lineTo(cx + 36, cy + 12);
    ctx.quadraticCurveTo(cx + 22, cy + 2, cx, cy + 8);
    ctx.closePath();
    ctx.fill();

    // Flame / Torch
    ctx.fillStyle = '#ce1126';
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 11, 0, Math.PI * 2);
    ctx.fill();

    // Text around ring
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KAGAWARAN NG EDUKASYON', cx, 36);
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = '#ce1126';
    ctx.fillText('REPUBLIKA NG PILIPINAS', cx, 212);
  }

  const dataUrl = canvas.toDataURL('image/png');
  cachedDepEdSeal = {
    dataUrl,
    bytes: dataUrlToBytes(dataUrl),
    width: size,
    height: size,
  };
  return cachedDepEdSeal;
}

/**
 * Loads the configured school logo (WebP/PNG/JPEG/dataURL) and converts it to
 * a clean PNG asset compatible with ExcelJS, docx, and jsPDF.
 */
export async function getSchoolLogoAsset(logoUrl?: string): Promise<LoadedImageAsset | null> {
  const src = logoUrl || '/assets/aistudio/unnamed_fe90b3a2.webp';
  const existing = cachedSchoolLogos.get(src);
  if (existing) return existing;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load school logo'));
      image.src = src;
    });

    const size = 240;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);

    const dataUrl = canvas.toDataURL('image/png');
    const asset: LoadedImageAsset = {
      dataUrl,
      bytes: dataUrlToBytes(dataUrl),
      width: size,
      height: size,
    };
    cachedSchoolLogos.set(src, asset);
    return asset;
  } catch {
    return null;
  }
}
