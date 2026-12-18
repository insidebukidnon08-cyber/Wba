import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { getDepEdSealAsset, getSchoolLogoAsset } from './depedAssets';
import type { DepEdFormDocument } from './depedFormTypes';

const CELL_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: '334155' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: '334155' },
  left: { style: BorderStyle.SINGLE, size: 4, color: '334155' },
  right: { style: BorderStyle.SINGLE, size: 4, color: '334155' },
};

const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function makeCell(
  text: string,
  opts?: {
    bold?: boolean;
    size?: number;
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    colSpan?: number;
    color?: string;
  },
): TableCell {
  return new TableCell({
    columnSpan: opts?.colSpan,
    borders: CELL_BORDER,
    shading: opts?.fill ? { type: ShadingType.CLEAR, fill: opts.fill, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: [
      new Paragraph({
        alignment: opts?.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text: text || '',
            bold: opts?.bold ?? false,
            size: (opts?.size ?? 8.5) * 2,
            font: 'Arial',
            color: opts?.color ?? '0F172A',
          }),
        ],
      }),
    ],
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportDepEdDocumentToWord(
  docModel: DepEdFormDocument,
  schoolLogoUrl?: string,
): Promise<void> {
  const [sealAsset, schoolAsset] = await Promise.all([
    getDepEdSealAsset(),
    getSchoolLogoAsset(schoolLogoUrl),
  ]);

  const isPortrait = docModel.spec.orientation === 'portrait';
  const children: (Paragraph | Table)[] = [];

  // Official Double-Logo Header Table
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 14, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    type: 'png',
                    data: sealAsset.bytes,
                    transformation: { width: 56, height: 56 },
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 72, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: 'Republic of the Philippines', size: 18, font: 'Arial' })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: 'Department of Education', bold: true, size: 20, font: 'Arial' })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: docModel.spec.officialTitle, bold: true, size: 22, font: 'Arial', color: '064E3B' })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: docModel.spec.replacesSubtitle, size: 15, font: 'Arial', color: '475569' })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 14, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: schoolAsset
                  ? [
                      new ImageRun({
                        type: 'png',
                        data: schoolAsset.bytes,
                        transformation: { width: 56, height: 56 },
                      }),
                    ]
                  : [new TextRun({ text: '' })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
  children.push(headerTable, new Paragraph({ text: '' }));

  // Metadata Box Table
  const metaRows: TableRow[] = [];
  for (let i = 0; i < docModel.metadataBoxes.length; i += 3) {
    const slice = docModel.metadataBoxes.slice(i, i + 3);
    const cells: TableCell[] = [];
    slice.forEach((box) => {
      cells.push(makeCell(box.label, { bold: true, size: 8, fill: 'F1F5F9' }));
      cells.push(makeCell(box.value, { bold: true, size: 8.5 }));
    });
    while (cells.length < 6) cells.push(makeCell('', { size: 8 }));
    metaRows.push(new TableRow({ children: cells }));
  }
  children.push(
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: metaRows }),
    new Paragraph({ text: '' }),
  );

  // Table sections (SF1–SF8)
  for (const section of docModel.tableSections) {
    const tRows: TableRow[] = [];
    tRows.push(
      new TableRow({
        tableHeader: true,
        children: section.columns.map((c) =>
          makeCell(c.groupLabel ? `${c.groupLabel}\n${c.label}` : c.label, {
            bold: true,
            size: 7.5,
            fill: 'E2EFDA',
            align: AlignmentType.CENTER,
          }),
        ),
      }),
    );

    section.rows.forEach((row) => {
      const fill = row.rowKind === 'total' ? 'D9E1F2' : row.rowKind === 'subtotal' ? 'F1F5F9' : undefined;
      tRows.push(
        new TableRow({
          children: section.columns.map((c) => {
            const cell = row.cells[c.key];
            const align =
              (cell?.align ?? c.align) === 'center'
                ? AlignmentType.CENTER
                : (cell?.align ?? c.align) === 'right'
                  ? AlignmentType.RIGHT
                  : AlignmentType.LEFT;
            return makeCell(cell?.value ?? '', {
              bold: row.rowKind !== 'data',
              size: 7.5,
              fill,
              align,
            });
          }),
        }),
      );
    });

    children.push(
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tRows }),
      new Paragraph({ text: '' }),
    );
  }

  // SF9 Report Card Official Word Layout
  if (docModel.sf9Card) {
    const sf9 = docModel.sf9Card;
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('Name:', { bold: true, size: 8.5, fill: 'F1F5F9' }),
              makeCell(sf9.learnerName, { bold: true, size: 9, colSpan: 3 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('LRN:', { bold: true, size: 8.5, fill: 'F1F5F9' }),
              makeCell(sf9.lrn, { bold: true, size: 9 }),
              makeCell('Age / Sex:', { bold: true, size: 8.5, fill: 'F1F5F9' }),
              makeCell(`${sf9.age} / ${sf9.sex}`, { size: 9 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('Grade & Section:', { bold: true, size: 8.5, fill: 'F1F5F9' }),
              makeCell(`${sf9.grade} - ${sf9.section}`, { size: 9 }),
              makeCell('School Year / Track:', { bold: true, size: 8.5, fill: 'F1F5F9' }),
              makeCell(`${sf9.schoolYear}${sf9.trackStrand ? ` · ${sf9.trackStrand}` : ''}`, { size: 9 }),
            ],
          }),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({
        children: [new TextRun({ text: 'REPORT ON LEARNING PROGRESS AND ACHIEVEMENT', bold: true, size: 20, font: 'Arial' })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeCell('Learning Areas', { bold: true, size: 8.5, fill: 'E2EFDA' }),
              makeCell('Q1', { bold: true, size: 8.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Q2', { bold: true, size: 8.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Q3', { bold: true, size: 8.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Q4', { bold: true, size: 8.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Final Rating', { bold: true, size: 8.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Remarks', { bold: true, size: 8.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
            ],
          }),
          ...sf9.gradeRows.map(
            (g) =>
              new TableRow({
                children: [
                  makeCell(g.subject, { size: 8.5 }),
                  makeCell(g.q1, { size: 8.5, align: AlignmentType.CENTER }),
                  makeCell(g.q2, { size: 8.5, align: AlignmentType.CENTER }),
                  makeCell(g.q3, { size: 8.5, align: AlignmentType.CENTER }),
                  makeCell(g.q4, { size: 8.5, align: AlignmentType.CENTER }),
                  makeCell(g.finalRating, { bold: true, size: 8.5, align: AlignmentType.CENTER }),
                  makeCell(g.remarks, { size: 8.5, align: AlignmentType.CENTER }),
                ],
              }),
          ),
          new TableRow({
            children: [
              makeCell('General Average', { bold: true, size: 8.5, fill: 'D9E1F2', align: AlignmentType.RIGHT, colSpan: 5 }),
              makeCell(sf9.generalAverage, { bold: true, size: 9, fill: 'D9E1F2', align: AlignmentType.CENTER }),
              makeCell(sf9.generalRemarks, { bold: true, size: 8.5, fill: 'D9E1F2', align: AlignmentType.CENTER }),
            ],
          }),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({
        children: [new TextRun({ text: "REPORT ON LEARNER'S OBSERVED VALUES", bold: true, size: 20, font: 'Arial' })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeCell('Core Values', { bold: true, size: 8, fill: 'E2EFDA' }),
              makeCell('Behavior Statements', { bold: true, size: 8, fill: 'E2EFDA' }),
              makeCell('Q1', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Q2', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Q3', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              makeCell('Q4', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
            ],
          }),
          ...sf9.observedValues.map(
            (ov) =>
              new TableRow({
                children: [
                  makeCell(ov.coreValue, { bold: true, size: 8 }),
                  makeCell(ov.statement, { size: 8 }),
                  makeCell(ov.q1, { size: 8, align: AlignmentType.CENTER }),
                  makeCell(ov.q2, { size: 8, align: AlignmentType.CENTER }),
                  makeCell(ov.q3, { size: 8, align: AlignmentType.CENTER }),
                  makeCell(ov.q4, { size: 8, align: AlignmentType.CENTER }),
                ],
              }),
          ),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({
        children: [new TextRun({ text: 'REPORT ON ATTENDANCE', bold: true, size: 20, font: 'Arial' })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('Attendance', { bold: true, size: 7.5, fill: 'E2EFDA' }),
              ...sf9.monthlyAttendance.map((m) => makeCell(m.monthLabel, { bold: true, size: 7.5, fill: 'E2EFDA', align: AlignmentType.CENTER })),
              makeCell('Total', { bold: true, size: 7.5, fill: 'E2EFDA', align: AlignmentType.CENTER }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('No. of School Days', { bold: true, size: 7.5 }),
              ...sf9.monthlyAttendance.map((m) => makeCell(String(m.schoolDays), { size: 7.5, align: AlignmentType.CENTER })),
              makeCell(String(sf9.totalSchoolDays), { bold: true, size: 7.5, align: AlignmentType.CENTER }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('No. of Days Present', { bold: true, size: 7.5 }),
              ...sf9.monthlyAttendance.map((m) => makeCell(String(m.daysPresent), { size: 7.5, align: AlignmentType.CENTER })),
              makeCell(String(sf9.totalPresent), { bold: true, size: 7.5, align: AlignmentType.CENTER }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('No. of Days Absent', { bold: true, size: 7.5 }),
              ...sf9.monthlyAttendance.map((m) => makeCell(String(m.daysAbsent), { size: 7.5, align: AlignmentType.CENTER })),
              makeCell(String(sf9.totalAbsent), { bold: true, size: 7.5, align: AlignmentType.CENTER }),
            ],
          }),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Adviser Remarks: ', bold: true, size: 18, font: 'Arial' }),
          new TextRun({ text: sf9.adviserRemarks || '____________________________________________________________', size: 18, font: 'Arial' }),
        ],
      }),
      new Paragraph({ text: '' }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('CERTIFICATE OF TRANSFER', { bold: true, size: 8.5, fill: 'F1F5F9', colSpan: 4 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('Admitted to Grade:', { bold: true, size: 8 }),
              makeCell(sf9.transferAdmittedToGrade, { size: 8 }),
              makeCell('Section:', { bold: true, size: 8 }),
              makeCell(sf9.transferSection, { size: 8 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('Eligibility for Admission to Grade:', { bold: true, size: 8, colSpan: 2 }),
              makeCell(sf9.transferEligibility, { size: 8, colSpan: 2 }),
            ],
          }),
        ],
      }),
      new Paragraph({ text: '' }),
    );
  }

  // SF10 Official Permanent Academic Record Word Layout
  if (docModel.sf10Record) {
    const sf10 = docModel.sf10Record;
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `LEARNER'S INFORMATION (SF10 - ${sf10.variant})`, bold: true, size: 20, font: 'Arial' })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('LAST NAME:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.lastName, { bold: true, size: 8.5 }),
              makeCell('FIRST NAME:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.firstName, { bold: true, size: 8.5 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('MIDDLE NAME:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.middleName, { size: 8.5 }),
              makeCell('NAME EXTN.:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.extensionName, { size: 8.5 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('LRN:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.lrn, { bold: true, size: 8.5 }),
              makeCell('Birthdate / Sex:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(`${sf10.birthdate} / ${sf10.sex}`, { size: 8.5 }),
            ],
          }),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({
        children: [new TextRun({ text: 'ELIGIBILITY FOR ENROLMENT / ADMISSION', bold: true, size: 18, font: 'Arial' })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('Completer / Credential:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.eligibilityCompleter || sf10.eligibilityOtherCredential, { size: 8 }),
              makeCell('General Average:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.eligibilityGenAvg, { size: 8 }),
            ],
          }),
          new TableRow({
            children: [
              makeCell('Name of School:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell(sf10.eligibilitySchool, { size: 8 }),
              makeCell('School ID / Address:', { bold: true, size: 8, fill: 'F1F5F9' }),
              makeCell([sf10.eligibilitySchoolId, sf10.eligibilitySchoolAddress].filter(Boolean).join(' · '), { size: 8 }),
            ],
          }),
        ],
      }),
      new Paragraph({ text: '' }),
    );

    for (const box of sf10.scholasticBoxes) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `SCHOLASTIC RECORD — ${box.classifiedGrade} (${box.section}) · SY ${box.schoolYear}`,
              bold: true,
              size: 18,
              font: 'Arial',
            }),
          ],
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                makeCell('Learning Areas', { bold: true, size: 8, fill: 'E2EFDA' }),
                makeCell('Q1', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
                makeCell('Q2', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
                makeCell('Q3', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
                makeCell('Q4', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
                makeCell('Final Rating', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
                makeCell('Remarks', { bold: true, size: 8, fill: 'E2EFDA', align: AlignmentType.CENTER }),
              ],
            }),
            ...box.rows.map(
              (r) =>
                new TableRow({
                  children: [
                    makeCell(r.subject, { size: 8 }),
                    makeCell(r.q1, { size: 8, align: AlignmentType.CENTER }),
                    makeCell(r.q2, { size: 8, align: AlignmentType.CENTER }),
                    makeCell(r.q3, { size: 8, align: AlignmentType.CENTER }),
                    makeCell(r.q4, { size: 8, align: AlignmentType.CENTER }),
                    makeCell(r.finalRating, { bold: true, size: 8, align: AlignmentType.CENTER }),
                    makeCell(r.remarks, { size: 8, align: AlignmentType.CENTER }),
                  ],
                }),
            ),
            new TableRow({
              children: [
                makeCell('General Average', { bold: true, size: 8, fill: 'D9E1F2', align: AlignmentType.RIGHT, colSpan: 5 }),
                makeCell(box.generalAverage, { bold: true, size: 8.5, fill: 'D9E1F2', align: AlignmentType.CENTER }),
                makeCell(box.generalRemarks, { bold: true, size: 8, fill: 'D9E1F2', align: AlignmentType.CENTER }),
              ],
            }),
          ],
        }),
        new Paragraph({ text: '' }),
      );
    }

    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'CERTIFICATION: ', bold: true, size: 18, font: 'Arial' }),
          new TextRun({
            text: `I CERTIFY that this is a true record of ${sf10.lastName}, ${sf10.firstName} ${sf10.middleName} (LRN: ${sf10.lrn}) and that he/she is eligible for admission to ${sf10.certificationEligibleGrade || '____________________'}.`,
            size: 17,
            font: 'Arial',
          }),
        ],
      }),
      new Paragraph({ text: '' }),
    );
  }

  // Summary Tables
  for (const sum of docModel.summaryTables) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: sum.title, bold: true, size: 18, font: 'Arial' })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: sum.headers.map((h, i) =>
              makeCell(h, { bold: true, size: 8, fill: 'E2EFDA', align: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER }),
            ),
          }),
          ...sum.rows.map(
            (sr) =>
              new TableRow({
                children: [
                  makeCell(sr.label, { bold: sr.isTotal, size: 8 }),
                  ...sr.values.map((v) => makeCell(String(v), { bold: sr.isTotal, size: 8, align: AlignmentType.CENTER })),
                ],
              }),
          ),
        ],
      }),
      new Paragraph({ text: '' }),
    );
  }

  // Signatories
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: NO_BORDER,
              children: [
                new Paragraph({ children: [new TextRun({ text: docModel.signatories.preparedByLabel, size: 17, font: 'Arial' })] }),
                new Paragraph({ text: '' }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: docModel.signatories.preparedByName
                        ? docModel.signatories.preparedByName.toUpperCase()
                        : '__________________________________',
                      bold: true,
                      size: 18,
                      font: 'Arial',
                    }),
                  ],
                }),
                new Paragraph({ children: [new TextRun({ text: docModel.signatories.preparedByTitle, size: 16, font: 'Arial', color: '475569' })] }),
              ],
            }),
            new TableCell({
              borders: NO_BORDER,
              children: [
                new Paragraph({ children: [new TextRun({ text: docModel.signatories.certifiedByLabel, size: 17, font: 'Arial' })] }),
                new Paragraph({ text: '' }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: docModel.signatories.certifiedByName
                        ? docModel.signatories.certifiedByName.toUpperCase()
                        : '__________________________________',
                      bold: true,
                      size: 18,
                      font: 'Arial',
                    }),
                  ],
                }),
                new Paragraph({ children: [new TextRun({ text: docModel.signatories.certifiedByTitle, size: 16, font: 'Arial', color: '475569' })] }),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: isPortrait ? PageOrientation.PORTRAIT : PageOrientation.LANDSCAPE,
            },
            margin: { top: 540, bottom: 540, left: 540, right: 540 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerBlobDownload(blob, `${docModel.spec.code}_${docModel.scopeKey.replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`);
}
