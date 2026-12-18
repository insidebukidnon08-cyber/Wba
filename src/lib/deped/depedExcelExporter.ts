import ExcelJS from 'exceljs';
import { getDepEdSealAsset, getSchoolLogoAsset } from './depedAssets';
import type { DepEdFormDocument } from './depedFormTypes';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF1E293B' } },
  left: { style: 'thin', color: { argb: 'FF1E293B' } },
  bottom: { style: 'thin', color: { argb: 'FF1E293B' } },
  right: { style: 'thin', color: { argb: 'FF1E293B' } },
};

function colLetter(colNumber: number): string {
  let n = colNumber;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function applyCellStyle(
  cell: ExcelJS.Cell,
  opts: {
    bold?: boolean;
    size?: number;
    fill?: string;
    align?: 'left' | 'center' | 'right';
    wrap?: boolean;
    border?: boolean;
    color?: string;
  },
) {
  cell.font = {
    name: 'Arial',
    size: opts.size ?? 9,
    bold: opts.bold ?? false,
    color: { argb: opts.color ?? 'FF0F172A' },
  };
  cell.alignment = {
    horizontal: opts.align ?? 'left',
    vertical: 'middle',
    wrapText: opts.wrap ?? true,
  };
  if (opts.fill) {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: opts.fill },
    };
  }
  if (opts.border) {
    cell.border = THIN_BORDER;
  }
}

export async function exportDepEdDocumentToExcel(
  docModel: DepEdFormDocument,
  schoolLogoUrl?: string,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'School Data Management System';
  wb.created = new Date();

  const isPortrait = docModel.spec.orientation === 'portrait';
  const ws = wb.addWorksheet(docModel.spec.code, {
    pageSetup: {
      orientation: isPortrait ? 'portrait' : 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  const [sealAsset, schoolAsset] = await Promise.all([
    getDepEdSealAsset(),
    getSchoolLogoAsset(schoolLogoUrl),
  ]);

  const maxTableCols =
    docModel.tableSections[0]?.columns.length ??
    (docModel.spec.code === 'SF9' || docModel.spec.code === 'SF10' ? 8 : 10);
  const totalSpan = Math.max(8, maxTableCols);
  const lastCol = colLetter(totalSpan);

  // Header lines rows 1..4
  ws.mergeCells(`A1:${lastCol}1`);
  ws.getCell('A1').value = 'Republic of the Philippines';
  applyCellStyle(ws.getCell('A1'), { size: 9, align: 'center' });

  ws.mergeCells(`A2:${lastCol}2`);
  ws.getCell('A2').value = 'Department of Education';
  applyCellStyle(ws.getCell('A2'), { size: 10, bold: true, align: 'center' });

  ws.mergeCells(`A3:${lastCol}3`);
  ws.getCell('A3').value = docModel.spec.officialTitle;
  applyCellStyle(ws.getCell('A3'), { size: 12, bold: true, align: 'center' });

  ws.mergeCells(`A4:${lastCol}4`);
  ws.getCell('A4').value = docModel.spec.replacesSubtitle;
  applyCellStyle(ws.getCell('A4'), { size: 8, align: 'center', color: 'FF475569' });

  ws.getRow(1).height = 16;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 22;
  ws.getRow(4).height = 15;

  // Embed Official DepEd Seal & School Logo
  const sealId = wb.addImage({ base64: sealAsset.dataUrl, extension: 'png' });
  ws.addImage(sealId, {
    tl: { col: 0.2, row: 0.1 },
    ext: { width: 58, height: 58 },
  });

  if (schoolAsset) {
    const logoId = wb.addImage({ base64: schoolAsset.dataUrl, extension: 'png' });
    ws.addImage(logoId, {
      tl: { col: Math.max(1, totalSpan - 1.2), row: 0.1 },
      ext: { width: 58, height: 58 },
    });
  }

  // Metadata Boxes (Rows 6..)
  let cursorRow = 6;
  const boxesPerRow = Math.max(2, Math.min(4, Math.floor(totalSpan / 3)));
  const spanPerBox = Math.max(2, Math.floor(totalSpan / boxesPerRow));

  for (let i = 0; i < docModel.metadataBoxes.length; i += boxesPerRow) {
    const slice = docModel.metadataBoxes.slice(i, i + boxesPerRow);
    let colCur = 1;
    slice.forEach((box, idx) => {
      const boxEnd = idx === slice.length - 1 ? totalSpan : Math.min(totalSpan, colCur + spanPerBox - 1);
      const labelCol = colCur;
      const valStart = Math.min(boxEnd, colCur + 1);

      const lblCell = ws.getCell(cursorRow, labelCol);
      lblCell.value = box.label;
      applyCellStyle(lblCell, { size: 8, bold: true, fill: 'FFF1F5F9', border: true });

      if (valStart < boxEnd) {
        ws.mergeCells(cursorRow, valStart, cursorRow, boxEnd);
      }
      const valCell = ws.getCell(cursorRow, valStart);
      valCell.value = box.value;
      applyCellStyle(valCell, { size: 9, bold: true, border: true, align: 'left' });
      // Ensure merged border on end cells
      for (let c = labelCol; c <= boxEnd; c++) {
        ws.getCell(cursorRow, c).border = THIN_BORDER;
      }
      colCur = boxEnd + 1;
    });
    ws.getRow(cursorRow).height = 20;
    cursorRow++;
  }

  cursorRow++;

  // Standard Table Sections (SF1 - SF8)
  for (const section of docModel.tableSections) {
    const cols = section.columns;
    cols.forEach((col, cIdx) => {
      ws.getColumn(cIdx + 1).width = col.excelWidth ?? 14;
    });

    const hasGroupHeaders = cols.some((c) => Boolean(c.groupLabel));
    if (hasGroupHeaders) {
      const groupRow = cursorRow;
      const subRow = cursorRow + 1;
      let c = 1;
      while (c <= cols.length) {
        const colDef = cols[c - 1];
        if (colDef.groupLabel) {
          let endC = c;
          while (endC < cols.length && cols[endC].groupLabel === colDef.groupLabel) {
            endC++;
          }
          if (endC > c) {
            ws.mergeCells(groupRow, c, groupRow, endC);
          }
          const gCell = ws.getCell(groupRow, c);
          gCell.value = colDef.groupLabel;
          applyCellStyle(gCell, { size: 8, bold: true, fill: 'FFD9E1F2', align: 'center', border: true });
          for (let k = c; k <= endC; k++) {
            ws.getCell(groupRow, k).border = THIN_BORDER;
            ws.getCell(groupRow, k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
            const sCell = ws.getCell(subRow, k);
            sCell.value = cols[k - 1].label;
            applyCellStyle(sCell, { size: 8, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
          }
          c = endC + 1;
        } else {
          ws.mergeCells(groupRow, c, subRow, c);
          const cell = ws.getCell(groupRow, c);
          cell.value = colDef.label;
          applyCellStyle(cell, { size: 8, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
          ws.getCell(subRow, c).border = THIN_BORDER;
          c++;
        }
      }
      ws.getRow(groupRow).height = 20;
      ws.getRow(subRow).height = 28;
      cursorRow += 2;
    } else {
      cols.forEach((col, cIdx) => {
        const cell = ws.getCell(cursorRow, cIdx + 1);
        cell.value = col.label;
        applyCellStyle(cell, { size: 8.5, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
      });
      ws.getRow(cursorRow).height = 28;
      cursorRow++;
    }

    for (const row of section.rows) {
      const isSub = row.rowKind === 'subtotal';
      const isTot = row.rowKind === 'total';
      cols.forEach((col, cIdx) => {
        const cellData = row.cells[col.key];
        const xlCell = ws.getCell(cursorRow, cIdx + 1);
        const rawVal = cellData?.value ?? '';
        const asNum =
          rawVal !== '' &&
          !col.key.includes('lrn') &&
          !col.key.includes('empNo') &&
          !col.key.includes('contact') &&
          /^-?\d+(\.\d+)?$/.test(rawVal)
            ? Number(rawVal)
            : null;
        xlCell.value = asNum !== null ? asNum : rawVal;
        applyCellStyle(xlCell, {
          size: 8.5,
          bold: isSub || isTot,
          fill: isTot ? 'FFD9E1F2' : isSub ? 'FFF1F5F9' : undefined,
          align: cellData?.align ?? col.align ?? 'left',
          border: true,
        });
      });
      ws.getRow(cursorRow).height = 19;
      cursorRow++;
    }
    cursorRow++;
  }

  // SF9 Official Card in Excel
  if (docModel.sf9Card) {
    const sf9 = docModel.sf9Card;
    [28, 12, 12, 12, 12, 14, 18, 16].forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });

    ws.mergeCells(cursorRow, 1, cursorRow, 7);
    ws.getCell(cursorRow, 1).value = 'REPORT ON LEARNING PROGRESS AND ACHIEVEMENT';
    applyCellStyle(ws.getCell(cursorRow, 1), { size: 10, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
    cursorRow++;

    ['Learning Areas', 'Q1', 'Q2', 'Q3', 'Q4', 'Final Rating', 'Remarks'].forEach((h, i) => {
      const c = ws.getCell(cursorRow, i + 1);
      c.value = h;
      applyCellStyle(c, { size: 9, bold: true, fill: 'FFF1F5F9', align: i === 0 ? 'left' : 'center', border: true });
    });
    ws.getRow(cursorRow).height = 20;
    cursorRow++;

    const gradeStartRow = cursorRow;
    sf9.gradeRows.forEach((gr) => {
      const vals = [gr.subject, gr.q1, gr.q2, gr.q3, gr.q4, gr.finalRating, gr.remarks];
      vals.forEach((v, i) => {
        const c = ws.getCell(cursorRow, i + 1);
        c.value = v !== '' && i >= 1 && i <= 5 && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v;
        applyCellStyle(c, { size: 9, align: i === 0 || i === 6 ? 'left' : 'center', border: true });
      });
      ws.getRow(cursorRow).height = 18;
      cursorRow++;
    });
    const gradeEndRow = cursorRow - 1;

    ws.mergeCells(cursorRow, 1, cursorRow, 5);
    ws.getCell(cursorRow, 1).value = 'General Average';
    applyCellStyle(ws.getCell(cursorRow, 1), { size: 9, bold: true, fill: 'FFD9E1F2', align: 'right', border: true });
    for (let k = 1; k <= 5; k++) ws.getCell(cursorRow, k).border = THIN_BORDER;

    const avgCell = ws.getCell(cursorRow, 6);
    if (gradeEndRow >= gradeStartRow && sf9.generalAverage !== '') {
      avgCell.value = { formula: `AVERAGE(F${gradeStartRow}:F${gradeEndRow})`, result: Number(sf9.generalAverage) };
      avgCell.numFmt = '0.00';
    } else {
      avgCell.value = sf9.generalAverage;
    }
    applyCellStyle(avgCell, { size: 9, bold: true, fill: 'FFD9E1F2', align: 'center', border: true });
    const remCell = ws.getCell(cursorRow, 7);
    remCell.value = sf9.generalRemarks;
    applyCellStyle(remCell, { size: 9, bold: true, fill: 'FFD9E1F2', align: 'center', border: true });
    cursorRow += 2;

    // Observed Values
    ws.mergeCells(cursorRow, 1, cursorRow, 6);
    ws.getCell(cursorRow, 1).value = "REPORT ON LEARNER'S OBSERVED VALUES";
    applyCellStyle(ws.getCell(cursorRow, 1), { size: 10, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
    cursorRow++;

    ['Core Values', 'Behavior Statements', 'Q1', 'Q2', 'Q3', 'Q4'].forEach((h, i) => {
      const c = ws.getCell(cursorRow, i + 1);
      c.value = h;
      applyCellStyle(c, { size: 8.5, bold: true, fill: 'FFF1F5F9', align: i < 2 ? 'left' : 'center', border: true });
    });
    cursorRow++;

    sf9.observedValues.forEach((ov) => {
      [ov.coreValue, ov.statement, ov.q1, ov.q2, ov.q3, ov.q4].forEach((v, i) => {
        const c = ws.getCell(cursorRow, i + 1);
        c.value = v;
        applyCellStyle(c, { size: 8.5, align: i < 2 ? 'left' : 'center', border: true });
      });
      ws.getRow(cursorRow).height = 22;
      cursorRow++;
    });
    cursorRow++;

    // Attendance Record
    ws.mergeCells(cursorRow, 1, cursorRow, 14);
    ws.getCell(cursorRow, 1).value = 'REPORT ON ATTENDANCE';
    applyCellStyle(ws.getCell(cursorRow, 1), { size: 10, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
    cursorRow++;

    const attHeaders = ['Attendance Indicator', ...sf9.monthlyAttendance.map((m) => m.monthLabel), 'Total'];
    attHeaders.forEach((h, i) => {
      const c = ws.getCell(cursorRow, i + 1);
      c.value = h;
      applyCellStyle(c, { size: 8, bold: true, fill: 'FFF1F5F9', align: i === 0 ? 'left' : 'center', border: true });
    });
    cursorRow++;

    const attRows: [string, number[], number][] = [
      ['No. of School Days', sf9.monthlyAttendance.map((m) => m.schoolDays), sf9.totalSchoolDays],
      ['No. of Days Present', sf9.monthlyAttendance.map((m) => m.daysPresent), sf9.totalPresent],
      ['No. of Days Absent', sf9.monthlyAttendance.map((m) => m.daysAbsent), sf9.totalAbsent],
    ];
    attRows.forEach(([lbl, vals, tot]) => {
      ws.getCell(cursorRow, 1).value = lbl;
      applyCellStyle(ws.getCell(cursorRow, 1), { size: 8.5, bold: true, border: true });
      vals.forEach((v, i) => {
        const c = ws.getCell(cursorRow, i + 2);
        c.value = v;
        applyCellStyle(c, { size: 8.5, align: 'center', border: true });
      });
      const totCell = ws.getCell(cursorRow, vals.length + 2);
      totCell.value = tot;
      applyCellStyle(totCell, { size: 8.5, bold: true, align: 'center', border: true });
      cursorRow++;
    });
    cursorRow += 2;
  }

  // SF10 Official Permanent Record in Excel
  if (docModel.sf10Record) {
    const sf10 = docModel.sf10Record;
    [28, 12, 12, 12, 12, 14, 18, 16].forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });

    ws.mergeCells(cursorRow, 1, cursorRow, 7);
    ws.getCell(cursorRow, 1).value = `LEARNER'S INFORMATION (${sf10.variant})`;
    applyCellStyle(ws.getCell(cursorRow, 1), { size: 10, bold: true, fill: 'FFE2EFDA', align: 'center', border: true });
    cursorRow++;

    const infoPairs: [string, string, string, string][] = [
      ['LAST NAME:', sf10.lastName, 'FIRST NAME:', sf10.firstName],
      ['MIDDLE NAME:', sf10.middleName, 'NAME EXTN.:', sf10.extensionName],
      ['LRN:', sf10.lrn, 'Birthdate (mm/dd/yyyy) / Sex:', `${sf10.birthdate} / ${sf10.sex}`],
    ];
    infoPairs.forEach(([l1, v1, l2, v2]) => {
      ws.getCell(cursorRow, 1).value = l1;
      applyCellStyle(ws.getCell(cursorRow, 1), { size: 8.5, bold: true, fill: 'FFF1F5F9', border: true });
      ws.mergeCells(cursorRow, 2, cursorRow, 3);
      ws.getCell(cursorRow, 2).value = v1;
      applyCellStyle(ws.getCell(cursorRow, 2), { size: 9, border: true });
      ws.getCell(cursorRow, 3).border = THIN_BORDER;

      ws.getCell(cursorRow, 4).value = l2;
      applyCellStyle(ws.getCell(cursorRow, 4), { size: 8.5, bold: true, fill: 'FFF1F5F9', border: true });
      ws.mergeCells(cursorRow, 5, cursorRow, 7);
      ws.getCell(cursorRow, 5).value = v2;
      applyCellStyle(ws.getCell(cursorRow, 5), { size: 9, border: true });
      ws.getCell(cursorRow, 6).border = THIN_BORDER;
      ws.getCell(cursorRow, 7).border = THIN_BORDER;
      cursorRow++;
    });
    cursorRow++;

    for (const box of sf10.scholasticBoxes) {
      ws.mergeCells(cursorRow, 1, cursorRow, 7);
      ws.getCell(cursorRow, 1).value = `SCHOLASTIC RECORD — ${box.classifiedGrade} - ${box.section} (SY ${box.schoolYear})`;
      applyCellStyle(ws.getCell(cursorRow, 1), { size: 9.5, bold: true, fill: 'FFD9E1F2', align: 'left', border: true });
      cursorRow++;

      ['LEARNING AREAS', 'Q1', 'Q2', 'Q3', 'Q4', 'FINAL RATING', 'REMARKS'].forEach((h, i) => {
        const c = ws.getCell(cursorRow, i + 1);
        c.value = h;
        applyCellStyle(c, { size: 8.5, bold: true, fill: 'FFE2EFDA', align: i === 0 ? 'left' : 'center', border: true });
      });
      cursorRow++;

      box.rows.forEach((r) => {
        [r.subject, r.q1, r.q2, r.q3, r.q4, r.finalRating, r.remarks].forEach((v, i) => {
          const c = ws.getCell(cursorRow, i + 1);
          c.value = v !== '' && i >= 1 && i <= 5 && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v;
          applyCellStyle(c, { size: 8.5, align: i === 0 || i === 6 ? 'left' : 'center', border: true });
        });
        cursorRow++;
      });

      ws.mergeCells(cursorRow, 1, cursorRow, 5);
      ws.getCell(cursorRow, 1).value = 'General Average';
      applyCellStyle(ws.getCell(cursorRow, 1), { size: 8.5, bold: true, fill: 'FFF1F5F9', align: 'right', border: true });
      for (let k = 1; k <= 5; k++) ws.getCell(cursorRow, k).border = THIN_BORDER;
      ws.getCell(cursorRow, 6).value = box.generalAverage;
      applyCellStyle(ws.getCell(cursorRow, 6), { size: 8.5, bold: true, fill: 'FFF1F5F9', align: 'center', border: true });
      ws.getCell(cursorRow, 7).value = box.generalRemarks;
      applyCellStyle(ws.getCell(cursorRow, 7), { size: 8.5, bold: true, fill: 'FFF1F5F9', align: 'center', border: true });
      cursorRow += 2;
    }
  }

  // Summary Tables
  for (const sum of docModel.summaryTables) {
    ws.mergeCells(cursorRow, 1, cursorRow, Math.max(2, sum.headers.length));
    ws.getCell(cursorRow, 1).value = sum.title;
    applyCellStyle(ws.getCell(cursorRow, 1), { size: 9, bold: true, fill: 'FFE2EFDA', border: true });
    cursorRow++;

    sum.headers.forEach((h, i) => {
      const c = ws.getCell(cursorRow, i + 1);
      c.value = h;
      applyCellStyle(c, { size: 8.5, bold: true, fill: 'FFF1F5F9', align: i === 0 ? 'left' : 'center', border: true });
    });
    cursorRow++;

    sum.rows.forEach((sr) => {
      ws.getCell(cursorRow, 1).value = sr.label;
      applyCellStyle(ws.getCell(cursorRow, 1), { size: 8.5, bold: sr.isTotal, border: true });
      sr.values.forEach((v, i) => {
        const c = ws.getCell(cursorRow, i + 2);
        c.value = v;
        applyCellStyle(c, { size: 8.5, bold: sr.isTotal, align: 'center', border: true });
      });
      cursorRow++;
    });
    cursorRow++;
  }

  // Signatories
  cursorRow++;
  ws.getCell(cursorRow, 1).value = docModel.signatories.preparedByLabel;
  applyCellStyle(ws.getCell(cursorRow, 1), { size: 8.5, color: 'FF475569' });
  const rightSigCol = Math.max(4, Math.ceil(totalSpan * 0.6));
  ws.getCell(cursorRow, rightSigCol).value = docModel.signatories.certifiedByLabel;
  applyCellStyle(ws.getCell(cursorRow, rightSigCol), { size: 8.5, color: 'FF475569' });
  cursorRow += 2;

  ws.getCell(cursorRow, 1).value = docModel.signatories.preparedByName.toUpperCase();
  applyCellStyle(ws.getCell(cursorRow, 1), { size: 9.5, bold: true });
  ws.getCell(cursorRow, rightSigCol).value = docModel.signatories.certifiedByName.toUpperCase();
  applyCellStyle(ws.getCell(cursorRow, rightSigCol), { size: 9.5, bold: true });
  cursorRow++;

  ws.getCell(cursorRow, 1).value = docModel.signatories.preparedByTitle;
  applyCellStyle(ws.getCell(cursorRow, 1), { size: 8, color: 'FF64748B' });
  ws.getCell(cursorRow, rightSigCol).value = docModel.signatories.certifiedByTitle;
  applyCellStyle(ws.getCell(cursorRow, rightSigCol), { size: 8, color: 'FF64748B' });

  // Notes
  if (docModel.legendNotes.length > 0) {
    cursorRow += 2;
    docModel.legendNotes.forEach((note) => {
      ws.mergeCells(cursorRow, 1, cursorRow, totalSpan);
      ws.getCell(cursorRow, 1).value = note;
      applyCellStyle(ws.getCell(cursorRow, 1), { size: 7.5, color: 'FF64748B' });
      cursorRow++;
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${docModel.spec.code}_${docModel.scopeKey.replace(/[^a-zA-Z0-9_-]/g, '_')}.xlsx`);
}

/**
 * Injects system data directly into a user-uploaded official DepEd .xlsx template file,
 * preserving 100% of the uploaded workbook's sheets, logos, borders, formulas, and styling.
 */
export async function exportPopulatedCustomTemplateExcel(
  templateFile: File,
  docModel: DepEdFormDocument,
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const arrayBuf = await templateFile.arrayBuffer();
  await wb.xlsx.load(arrayBuf);

  const ws = wb.worksheets[0];
  if (!ws) throw new Error('No worksheet found inside uploaded Excel template.');

  // 1. Auto-map metadata label cells in rows 1..12
  const metaMap = docModel.metadataBoxes.map((m) => ({
    needle: m.label.toLowerCase().replace(/[^a-z0-9]/g, ''),
    value: m.value,
  }));

  for (let r = 1; r <= Math.min(14, ws.rowCount); r++) {
    const row = ws.getRow(r);
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const txt = String(cell.value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!txt) return;
      const hit = metaMap.find((m) => txt.includes(m.needle) || (m.needle === 'nameofschool' && txt.includes('schoolname')));
      if (hit && hit.value) {
        // Put in the next cell to the right if empty or short
        const target = ws.getCell(r, colNumber + 1);
        target.value = hit.value;
      }
    });
  }

  // 2. Find data table header row (contains LRN or NAME) and fill rows starting right below it
  const section = docModel.tableSections[0];
  if (section) {
    let headerRowNum = -1;
    for (let r = 5; r <= Math.min(25, ws.rowCount); r++) {
      const rowValues = ws.getRow(r).values as unknown[];
      const joined = rowValues.map((v) => String(v ?? '').toUpperCase()).join(' ');
      if (joined.includes('LRN') || joined.includes("LEARNER'S NAME") || joined.includes('EMPLOYEE') || joined.includes('NAME (')) {
        headerRowNum = r;
        break;
      }
    }

    const startWriteRow = headerRowNum > 0 ? headerRowNum + 2 : 11;
    section.rows.forEach((rowModel, rOffset) => {
      const targetRow = ws.getRow(startWriteRow + rOffset);
      section.columns.forEach((col, cIdx) => {
        const cellVal = rowModel.cells[col.key]?.value ?? '';
        if (cellVal !== '') {
          targetRow.getCell(cIdx + 1).value = cellVal;
        }
      });
    });
  }

  const outBuf = await wb.xlsx.writeBuffer();
  const blob = new Blob([outBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${docModel.spec.code}_Populated_${templateFile.name}`);
}
