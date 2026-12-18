import JSZip from 'jszip';

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetters(index: number): string {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function lettersToColIndex(letters: string): number {
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

export async function exportObjectsToExcel(
  rows: Record<string, unknown>[],
  sheetName: string,
  filename: string,
): Promise<void> {
  const safeSheet = escapeXml((sheetName || 'Sheet1').replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Sheet1');
  const keys = rows.length > 0 ? Object.keys(rows[0]) : [];

  const allRows: unknown[][] = [];
  if (keys.length > 0) {
    allRows.push(keys);
    for (const row of rows) {
      allRows.push(keys.map((k) => row[k] ?? ''));
    }
  }

  let sheetDataXml = '';
  allRows.forEach((cells, rIdx) => {
    const rNum = rIdx + 1;
    let cellsXml = '';
    cells.forEach((val, cIdx) => {
      const ref = `${colIndexToLetters(cIdx)}${rNum}`;
      if (typeof val === 'number' && Number.isFinite(val)) {
        cellsXml += `<c r="${ref}"><v>${val}</v></c>`;
      } else {
        const text = escapeXml(String(val ?? ''));
        cellsXml += `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`;
      }
    });
    sheetDataXml += `<row r="${rNum}">${cellsXml}</row>`;
  });

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetDataXml}</sheetData>
</worksheet>`,
  );

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function parseCsvText(text: string): Record<string, unknown>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const parseLine = (line: string) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };
  const headers = parseLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = values[i] ?? '';
    });
    return obj;
  });
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, unknown>[]> {
  const nameLower = file.name.toLowerCase();
  if (nameLower.endsWith('.csv')) {
    const text = await file.text();
    return parseCsvText(text);
  }

  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();

  // Read shared strings if present
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await ssFile.async('text');
    const ssDoc = parser.parseFromString(ssXml, 'application/xml');
    const siNodes = Array.from(ssDoc.getElementsByTagName('si'));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName('t'));
      sharedStrings.push(tNodes.map((t) => t.textContent ?? '').join(''));
    }
  }

  const sheetFiles = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
    .sort();
  if (sheetFiles.length === 0) return [];

  const sheetXml = await zip.file(sheetFiles[0])!.async('text');
  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const rowNodes = Array.from(sheetDoc.getElementsByTagName('row'));
  if (rowNodes.length < 2) return [];

  const matrix: string[][] = [];
  for (const rowNode of rowNodes) {
    const rowArr: string[] = [];
    const cellNodes = Array.from(rowNode.getElementsByTagName('c'));
    for (let idx = 0; idx < cellNodes.length; idx++) {
      const c = cellNodes[idx];
      const ref = c.getAttribute('r') || '';
      const colMatch = ref.match(/^([A-Z]+)/i);
      const colIdx = colMatch ? lettersToColIndex(colMatch[1].toUpperCase()) : idx;
      const type = c.getAttribute('t');
      let value = '';
      if (type === 's') {
        const vNode = c.getElementsByTagName('v')[0];
        const ssIdx = Number(vNode?.textContent ?? '-1');
        value = sharedStrings[ssIdx] ?? '';
      } else if (type === 'inlineStr') {
        const tNodes = Array.from(c.getElementsByTagName('t'));
        value = tNodes.map((t) => t.textContent ?? '').join('');
      } else if (type === 'str') {
        value = c.getElementsByTagName('v')[0]?.textContent ?? '';
      } else {
        value = c.getElementsByTagName('v')[0]?.textContent ?? '';
      }
      rowArr[colIdx] = value.trim();
    }
    matrix.push(rowArr);
  }

  const headers = matrix[0] || [];
  return matrix.slice(1).map((rowArr) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = rowArr[i] ?? '';
    });
    return obj;
  });
}
