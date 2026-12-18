import type { Learner, SchoolSettings } from '../types/sdms';

export interface IdCardDesignConfig {
  templateStyle: 'malaya' | 'aroroy';
  themeColor: string;
  bgImageDataUrl: string;
  bgOpacity: number; // 0 - 1
  bgOffsetX: number; // -100 to 100
  bgOffsetY: number; // -100 to 100
  customHeaderLine: string;
  customCurriculumLabel: string;
  customReminders: string[];
  schoolLogoDataUrl: string;
}

const CARD_W = 640;
const CARD_H = 1012;

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + (line ? ' ' : '') + words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

function drawSchoolCrestFallback(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  themeColor: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = themeColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#d97706';
  ctx.stroke();

  ctx.fillStyle = themeColor;
  ctx.font = `bold ${Math.round(r * 0.6)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SD', cx, cy);
  ctx.restore();
}

function formatBirthdateDisplay(isoDate: string): string {
  if (!isoDate) return '—';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export async function renderIdFrontCanvas(
  canvas: HTMLCanvasElement,
  learner: Learner,
  settings: SchoolSettings,
  config: IdCardDesignConfig,
): Promise<void> {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, CARD_W, CARD_H);

  // Card Clip
  ctx.save();
  drawRoundedRect(ctx, 0, 0, CARD_W, CARD_H, 24);
  ctx.clip();

  // Base white
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Custom BG image
  const bgImg = await loadImageSafe(config.bgImageDataUrl);
  if (bgImg) {
    ctx.save();
    ctx.globalAlpha = config.bgOpacity;
    const scale = Math.max(CARD_W / bgImg.width, CARD_H / bgImg.height);
    const drawW = bgImg.width * scale;
    const drawH = bgImg.height * scale;
    const dx = (CARD_W - drawW) / 2 + config.bgOffsetX * 2;
    const dy = (CARD_H - drawH) / 2 + config.bgOffsetY * 2;
    ctx.drawImage(bgImg, dx, dy, drawW, drawH);
    ctx.restore();
  }

  const logoImg = await loadImageSafe(config.schoolLogoDataUrl || settings.logoDataUrl || '/assets/aistudio/unnamed_fe90b3a2.webp');
  const photoImg = await loadImageSafe(learner.photoDataUrl);
  const theme = config.themeColor || '#166534';

  if (config.templateStyle === 'aroroy') {
    // Official Multi-Year ID Template matching attached reference (1_2bdf7cad.jpeg)
    // Lime & green sweeping background waves at bottom-left/bottom-right
    ctx.save();
    const waveGrad = ctx.createLinearGradient(0, CARD_H - 360, CARD_W, CARD_H);
    waveGrad.addColorStop(0, '#84cc16');
    waveGrad.addColorStop(0.55, theme);
    waveGrad.addColorStop(1, '#14532d');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.moveTo(0, CARD_H - 280);
    ctx.bezierCurveTo(180, CARD_H - 360, 420, CARD_H - 220, CARD_W, CARD_H - 340);
    ctx.lineTo(CARD_W, CARD_H);
    ctx.lineTo(0, CARD_H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, CARD_H - 210);
    ctx.bezierCurveTo(200, CARD_H - 270, 440, CARD_H - 130, CARD_W, CARD_H - 230);
    ctx.lineTo(CARD_W, CARD_H - 180);
    ctx.bezierCurveTo(440, CARD_H - 95, 200, CARD_H - 230, 0, CARD_H - 165);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Outer navy border
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, CARD_W - 8, CARD_H - 8);

    // Header (auto-fit long school names cleanly)
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    const nameUpper = settings.schoolName.toUpperCase();
    const headerFontSize = nameUpper.length > 26 ? 24 : 30;
    ctx.font = `bold ${headerFontSize}px "Plus Jakarta Sans", Georgia, serif`;
    ctx.fillText(nameUpper, CARD_W / 2, 52, CARD_W - 44);
    ctx.font = 'italic 18px "DM Sans", Georgia, serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(settings.schoolAddress || settings.division, CARD_W / 2, 82, CARD_W - 48);

    // Left Logo + LRN Box
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(155, 222, 102, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(logoImg, 53, 120, 204, 204);
      ctx.restore();
    } else {
      drawSchoolCrestFallback(ctx, 155, 222, 96, theme);
    }

    // LRN box below logo
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(42, 344, 226, 46);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 344, 226, 46);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(learner.lrn, 155, 375);
    ctx.font = 'bold 15px "DM Sans", sans-serif';
    ctx.fillText("Learner's Reference Number", 155, 412);

    // Right Photo Box with yellow-lime gradient frame
    const px = 310;
    const py = 118;
    const pw = 288;
    const ph = 322;
    const grad = ctx.createLinearGradient(px, py, px + pw, py + ph);
    grad.addColorStop(0, '#f7fee7');
    grad.addColorStop(1, '#bef264');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, pw, ph);

    if (photoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();
      const s = Math.max(pw / photoImg.width, ph / photoImg.height);
      const dw = photoImg.width * s;
      const dh = photoImg.height * s;
      ctx.drawImage(photoImg, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#365314';
      ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('LEARNER PHOTO', px + pw / 2, py + ph / 2);
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);

    // Name box (with underlined name)
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 36, 472, CARD_W - 72, 62, 6);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "Plus Jakarta Sans", Georgia, serif';
    ctx.textAlign = 'center';
    const displayFullName = `${learner.firstName}${learner.middleName ? ' ' + learner.middleName[0] + '.' : ''} ${learner.lastName}${learner.extensionName ? ' ' + learner.extensionName : ''}`.toUpperCase();
    ctx.fillText(displayFullName, CARD_W / 2, 513, CARD_W - 104);
    const nameWidth = Math.min(ctx.measureText(displayFullName).width, CARD_W - 110);
    ctx.beginPath();
    ctx.moveTo(CARD_W / 2 - nameWidth / 2, 519);
    ctx.lineTo(CARD_W / 2 + nameWidth / 2, 519);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = 'bold 18px "DM Sans", sans-serif';
    ctx.fillText('Name', CARD_W / 2, 562);

    // Curriculum & Grade Level / Academic Track box
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 36, 588, CARD_W - 72, 86, 10);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 17px "Plus Jakarta Sans", Georgia, serif';
    const currText = config.customCurriculumLabel || learner.curriculum || 'ENHANCED BASIC EDUCATION PROGRAM (EBEP)';
    ctx.fillText(currText.toUpperCase(), CARD_W / 2, 622, CARD_W - 96);
    ctx.font = 'bold 16px "DM Sans", sans-serif';
    ctx.fillStyle = theme;
    const isShs = learner.gradeLevel === 'Grade 11' || learner.gradeLevel === 'Grade 12';
    ctx.fillText(
      `${learner.gradeLevel} · ${learner.section}${isShs && learner.trackStrand ? ' · ' + learner.trackStrand : ''}`,
      CARD_W / 2,
      654,
      CARD_W - 96,
    );

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px "DM Sans", sans-serif';
    ctx.fillText('Curriculum', CARD_W / 2, 702);

    // Signature box
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 36, 750, CARD_W - 72, 66, 10);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px "DM Sans", sans-serif';
    ctx.fillText('Signature', CARD_W / 2, 846);

    // SY Footer badge
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px "JetBrains Mono", monospace';
    ctx.fillText(`SY ${learner.schoolYear}`, CARD_W / 2, 960);
  } else {
    // Classic Vertical Template
    // Top Header Banner
    ctx.fillStyle = theme;
    ctx.fillRect(0, 0, CARD_W, 136);

    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(82, 68, 42, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(logoImg, 40, 26, 84, 84);
      ctx.restore();
    } else {
      drawSchoolCrestFallback(ctx, 82, 68, 40, theme);
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.fillText(config.customHeaderLine || 'Republic of the Philippines · Department of Education', CARD_W / 2 + 24, 46);
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(settings.schoolName.toUpperCase(), CARD_W / 2 + 24, 82, CARD_W - 150);
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(settings.division || settings.schoolAddress, CARD_W / 2 + 24, 108);

    // Centered Learner Photo Frame
    const pw = 250;
    const ph = 290;
    const px = (CARD_W - pw) / 2;
    const py = 166;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(px, py, pw, ph);
    if (photoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();
      const s = Math.max(pw / photoImg.width, ph / photoImg.height);
      const dw = photoImg.width * s;
      const dh = photoImg.height * s;
      ctx.drawImage(photoImg, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('1x1 / 2x2 PHOTO', CARD_W / 2, py + ph / 2);
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);

    // Colored Nameplate Bar
    ctx.fillStyle = theme;
    drawRoundedRect(ctx, 44, 480, CARD_W - 88, 62, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 27px "Plus Jakarta Sans", sans-serif';
    const shortName = `${learner.lastName}, ${learner.firstName}${learner.middleName ? ' ' + learner.middleName[0] + '.' : ''}`.toUpperCase();
    ctx.fillText(shortName, CARD_W / 2, 520);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px "DM Sans", sans-serif';
    ctx.fillText('LEARNER', CARD_W / 2, 566);

    // Details Grid
    const isShs = learner.gradeLevel === 'Grade 11' || learner.gradeLevel === 'Grade 12';
    const infoRows = [
      ['LRN', learner.lrn],
      ['Grade & Section', `${learner.gradeLevel} - ${learner.section}`],
      ['Track / Strand', isShs ? learner.trackStrand || 'Academic Track' : 'Basic Education'],
      ['Birthdate', formatBirthdateDisplay(learner.dateOfBirth)],
      ['Adviser', learner.adviserName || '—'],
    ];

    let yPos = 612;
    ctx.textAlign = 'center';
    for (const [label, val] of infoRows) {
      ctx.font = 'bold 19px "DM Sans", sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${label}: `, CARD_W / 2 - ctx.measureText(val).width / 2, yPos);
      const labelW = ctx.measureText(`${label}: `).width;
      ctx.font = label === 'LRN' ? '600 19px "JetBrains Mono", monospace' : '500 19px "DM Sans", sans-serif';
      ctx.fillStyle = '#1e293b';
      ctx.fillText(val, CARD_W / 2 + labelW / 2, yPos);
      yPos += 34;
    }

    // School Year
    ctx.fillStyle = theme;
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.fillText(`SY: ${learner.schoolYear}`, CARD_W / 2, 808);

    // Signature lines
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 902);
    ctx.lineTo(276, 902);
    ctx.moveTo(364, 902);
    ctx.lineTo(576, 902);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px "DM Sans", sans-serif';
    ctx.fillText(settings.schoolHeadName.toUpperCase(), 470, 892);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 13px "DM Sans", sans-serif';
    ctx.fillText("LEARNER'S SIGNATURE", 170, 924);
    ctx.fillText(settings.schoolHeadTitle.toUpperCase(), 470, 924);

    // Bottom Footer Band
    ctx.fillStyle = theme;
    ctx.fillRect(0, CARD_H - 40, CARD_W, 40);
  }

  ctx.restore();
}

export async function renderIdBackCanvas(
  canvas: HTMLCanvasElement,
  learner: Learner,
  settings: SchoolSettings,
  config: IdCardDesignConfig,
): Promise<void> {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, CARD_W, CARD_H);
  ctx.save();
  drawRoundedRect(ctx, 0, 0, CARD_W, CARD_H, 24);
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const bgImg = await loadImageSafe(config.bgImageDataUrl);
  if (bgImg) {
    ctx.save();
    ctx.globalAlpha = config.bgOpacity * 0.65;
    const scale = Math.max(CARD_W / bgImg.width, CARD_H / bgImg.height);
    const drawW = bgImg.width * scale;
    const drawH = bgImg.height * scale;
    ctx.drawImage(bgImg, (CARD_W - drawW) / 2 + config.bgOffsetX * 2, (CARD_H - drawH) / 2 + config.bgOffsetY * 2, drawW, drawH);
    ctx.restore();
  }

  const theme = config.themeColor || '#166534';

  if (config.templateStyle === 'aroroy') {
    // Sweeping right/bottom lime-green wave accent matching reference 1_2bdf7cad.jpeg
    ctx.save();
    const backGrad = ctx.createLinearGradient(CARD_W - 220, 0, CARD_W, CARD_H);
    backGrad.addColorStop(0, '#84cc16');
    backGrad.addColorStop(0.6, theme);
    backGrad.addColorStop(1, '#14532d');
    ctx.fillStyle = backGrad;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(CARD_W - 70, 0);
    ctx.bezierCurveTo(CARD_W - 10, 260, CARD_W - 160, 520, CARD_W - 40, CARD_H);
    ctx.lineTo(CARD_W, CARD_H);
    ctx.lineTo(CARD_W, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, CARD_W - 8, CARD_H - 8);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 25px "Plus Jakarta Sans", Georgia, serif';
    ctx.fillText('IMPORTANT REMINDERS', CARD_W / 2, 48);

    ctx.textAlign = 'left';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.fillStyle = '#1e293b';
    let ry = 80;
    const reminders = config.customReminders.length
      ? config.customReminders
      : [
          `This is an official Student's Identification Card of ${settings.schoolName}.`,
          'This card is non-transferable.',
          'It must be always worn inside the School Campus.',
          'If tampered, corresponding sanction will be subjected.',
          `If lost and found, please return to the Principal's Office, ${settings.schoolName}.`,
        ];
    for (const item of reminders) {
      ctx.fillText('•', 34, ry);
      ry = drawWrappedText(ctx, item, 54, ry, CARD_W - 104, 21) + 3;
    }

    // 6-Year Grade & Principal Initial Table (exact reference style)
    const tableTop = Math.max(ry + 8, 250);
    const colWidths = [156, 244, 168];
    const tableX = 36;
    const rowH = 44;

    ctx.fillStyle = '#65a30d';
    ctx.fillRect(tableX, tableTop, 568, 52);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(tableX, tableTop, 568, 52);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "Plus Jakarta Sans", Georgia, serif';
    ctx.fillText('SCHOOL YEAR', tableX + colWidths[0] / 2, tableTop + 31);
    ctx.fillText('GRADE LEVEL & SECTION', tableX + colWidths[0] + colWidths[1] / 2, tableTop + 31);
    ctx.fillText("Principal's Initial", tableX + colWidths[0] + colWidths[1] + colWidths[2] / 2, tableTop + 31);

    const years = ['2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027', '2027-2028'];
    years.forEach((sy, idx) => {
      const y = tableTop + 52 + idx * rowH;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(tableX, y, 568, rowH);
      ctx.strokeRect(tableX, y, 568, rowH);

      ctx.beginPath();
      ctx.moveTo(tableX + colWidths[0], tableTop);
      ctx.lineTo(tableX + colWidths[0], y + rowH);
      ctx.moveTo(tableX + colWidths[0] + colWidths[1], tableTop);
      ctx.lineTo(tableX + colWidths[0] + colWidths[1], y + rowH);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 17px "JetBrains Mono", monospace';
      ctx.fillText(sy, tableX + colWidths[0] / 2, y + 29);
      if (sy === learner.schoolYear) {
        ctx.font = '600 15px "DM Sans", sans-serif';
        ctx.fillText(`${learner.gradeLevel} - ${learner.section}`, tableX + colWidths[0] + colWidths[1] / 2, y + 29, colWidths[1] - 12);
      }
    });

    // Emergency Contact Box
    const emY = tableTop + 52 + years.length * rowH + 22;
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 36, emY, CARD_W - 72, 152, 16);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('IN CASE OF EMERGENCY, PLEASE NOTIFY:', CARD_W / 2, emY + 32);

    ctx.textAlign = 'left';
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.fillText(`NAME: ${learner.parentGuardianName || '_____________________________'}`, 54, emY + 68, CARD_W - 110);
    ctx.fillText(`ADDRESS: ${learner.address || '__________________________'}`, 54, emY + 100, CARD_W - 110);
    ctx.fillText(`CONTACT NUMBER: ${learner.emergencyContact || '___________________'}`, 54, emY + 132, CARD_W - 110);

    // Principal Box
    const prY = emY + 170;
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 36, prY, CARD_W - 72, 92, 16);
    ctx.fill();
    ctx.strokeRect(36, prY, CARD_W - 72, 92);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
    const principalText = settings.schoolHeadName.toUpperCase();
    ctx.fillText(principalText, CARD_W / 2, prY + 42);
    const pW = Math.min(ctx.measureText(principalText).width, CARD_W - 120);
    ctx.beginPath();
    ctx.moveTo(CARD_W / 2 - pW / 2, prY + 47);
    ctx.lineTo(CARD_W / 2 + pW / 2, prY + 47);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'italic 17px "DM Sans", sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(settings.schoolHeadTitle, CARD_W / 2, prY + 73);
  } else {
    // Malaya Back Template (Screenshot 1)
    ctx.fillStyle = theme;
    ctx.fillRect(0, 0, CARD_W, 42);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('EMERGENCY CONTACT', CARD_W / 2, 118);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 142);
    ctx.lineTo(CARD_W - 64, 142);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = 'bold 21px "DM Sans", sans-serif';
    ctx.fillStyle = '#1e293b';
    let ey = 192;
    const contactRows = [
      ['Guardian', learner.parentGuardianName || '—'],
      ['Relation', learner.parentGuardianRelation || 'Parent / Guardian'],
      ['Address', learner.address || '—'],
      ['Contact No.', learner.emergencyContact || '—'],
    ];
    for (const [k, v] of contactRows) {
      ctx.font = 'bold 20px "DM Sans", sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${k}: `, 72, ey);
      const kw = ctx.measureText(`${k}: `).width;
      ctx.font = '500 20px "DM Sans", sans-serif';
      ctx.fillStyle = '#334155';
      ey = drawWrappedText(ctx, v, 72 + kw, ey, CARD_W - 144 - kw, 26) + 12;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 27px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('IMPORTANT REMINDERS', CARD_W / 2, 420);

    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(64, 444);
    ctx.lineTo(CARD_W - 64, 444);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '500 20px "DM Sans", sans-serif';
    ctx.fillStyle = '#334155';
    let ry = 496;
    const reminders = config.customReminders.length
      ? config.customReminders
      : [
          'Always wear this ID while inside the school premises.',
          'This ID is non-transferable.',
          'In case of loss, please report immediately to the Office of the Principal.',
        ];
    for (const item of reminders) {
      ctx.fillText('•', 72, ry);
      ry = drawWrappedText(ctx, item, 96, ry, CARD_W - 168, 28) + 14;
    }

    // Footer school name
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(settings.schoolName.toUpperCase(), CARD_W / 2, CARD_H - 72);

    ctx.fillStyle = theme;
    ctx.fillRect(0, CARD_H - 42, CARD_W, 42);
  }

  ctx.restore();
}

export async function renderCombinedBothSides(
  learner: Learner,
  settings: SchoolSettings,
  config: IdCardDesignConfig,
): Promise<HTMLCanvasElement> {
  const front = document.createElement('canvas');
  const back = document.createElement('canvas');
  await renderIdFrontCanvas(front, learner, settings, config);
  await renderIdBackCanvas(back, learner, settings, config);

  const combined = document.createElement('canvas');
  combined.width = CARD_W * 2 + 80;
  combined.height = CARD_H + 80;
  const ctx = combined.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, combined.width, combined.height);
    ctx.drawImage(front, 24, 40);
    ctx.drawImage(back, CARD_W + 56, 40);
  }
  return combined;
}
