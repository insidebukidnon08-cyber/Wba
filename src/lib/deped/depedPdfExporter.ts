import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getDepEdSealAsset, getSchoolLogoAsset } from './depedAssets';
import type { DepEdFormDocument } from './depedFormTypes';

function drawOfficialDepEdHeaderPdf(
  doc: jsPDF,
  docModel: DepEdFormDocument,
  sealDataUrl: string,
  schoolLogoDataUrl: string | null,
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.addImage(sealDataUrl, 'PNG', 14, 9, 17, 17);
  if (schoolLogoDataUrl) {
    doc.addImage(schoolLogoDataUrl, 'PNG', pageWidth - 31, 9, 17, 17);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Republic of the Philippines', pageWidth / 2, 12, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Department of Education', pageWidth / 2, 16.5, { align: 'center' });

  doc.setFontSize(11.5);
  doc.setTextColor(6, 78, 59);
  doc.text(docModel.spec.officialTitle, pageWidth / 2, 22, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(docModel.spec.replacesSubtitle, pageWidth / 2, 26.5, { align: 'center' });

  // Metadata Box Grid
  const metaRows: string[][] = [];
  for (let i = 0; i < docModel.metadataBoxes.length; i += 3) {
    const slice = docModel.metadataBoxes.slice(i, i + 3);
    const rowCells: string[] = [];
    slice.forEach((b) => {
      rowCells.push(`${b.label}:`, b.value || '');
    });
    while (rowCells.length < 6) rowCells.push('', '');
    metaRows.push(rowCells);
  }

  autoTable(doc, {
    startY: 30,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 1.6, textColor: [15, 23, 42], lineColor: [148, 163, 184], lineWidth: 0.2 },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 'auto' },
      2: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 'auto' },
      4: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 'auto' },
    },
    body: metaRows,
  });

  return ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 48) + 4;
}

export async function exportDepEdDocumentToPdf(
  docModel: DepEdFormDocument,
  schoolLogoUrl?: string,
): Promise<void> {
  const [sealAsset, schoolAsset] = await Promise.all([
    getDepEdSealAsset(),
    getSchoolLogoAsset(schoolLogoUrl),
  ]);

  const doc = new jsPDF({
    orientation: docModel.spec.orientation,
    unit: 'mm',
    format: 'a4',
  });

  let yCursor = drawOfficialDepEdHeaderPdf(
    doc,
    docModel,
    sealAsset.dataUrl,
    schoolAsset?.dataUrl ?? null,
  );

  // Table sections (SF1 - SF8)
  for (const section of docModel.tableSections) {
    const hasGroups = section.columns.some((c) => Boolean(c.groupLabel));
    const headRows: (string | { content: string; colSpan?: number; rowSpan?: number })[][] = [];

    if (hasGroups) {
      const topRow: (string | { content: string; colSpan?: number; rowSpan?: number })[] = [];
      const botRow: string[] = [];
      let i = 0;
      while (i < section.columns.length) {
        const col = section.columns[i];
        if (col.groupLabel) {
          let end = i;
          while (end + 1 < section.columns.length && section.columns[end + 1].groupLabel === col.groupLabel) {
            end++;
          }
          topRow.push({ content: col.groupLabel, colSpan: end - i + 1 });
          for (let k = i; k <= end; k++) {
            botRow.push(section.columns[k].label);
          }
          i = end + 1;
        } else {
          topRow.push({ content: col.label, rowSpan: 2 });
          i++;
        }
      }
      headRows.push(topRow, botRow);
    } else {
      headRows.push(section.columns.map((c) => c.label));
    }

    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: {
        fontSize: section.columns.length > 18 ? 5.5 : section.columns.length > 11 ? 6.5 : 7.5,
        cellPadding: section.columns.length > 18 ? 1 : 1.6,
        textColor: [15, 23, 42],
        lineColor: [100, 116, 139],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [226, 239, 218],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
      },
      head: headRows,
      body: section.rows.map((r) => section.columns.map((c) => r.cells[c.key]?.value ?? '')),
      didParseCell: (hook) => {
        if (hook.section === 'body') {
          const rowModel = section.rows[hook.row.index];
          if (rowModel?.rowKind === 'subtotal') {
            hook.cell.styles.fillColor = [241, 245, 249];
            hook.cell.styles.fontStyle = 'bold';
          } else if (rowModel?.rowKind === 'total') {
            hook.cell.styles.fillColor = [217, 225, 242];
            hook.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });

    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 40) + 5;
  }

  // SF9 Report Card
  if (docModel.sf9Card) {
    const sf9 = docModel.sf9Card;
    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2, textColor: [15, 23, 42] },
      body: [
        ['Name:', sf9.learnerName, 'LRN:', sf9.lrn],
        ['Age / Sex:', `${sf9.age} / ${sf9.sex}`, 'Grade & Section:', `${sf9.grade} - ${sf9.section}`],
        ['Track / Curriculum:', sf9.trackStrand, 'Class Adviser:', sf9.adviserName],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 32 },
        2: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 32 },
      },
    });
    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 20) + 5;

    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2, textColor: [15, 23, 42] },
      headStyles: { fillColor: [226, 239, 218], textColor: [15, 23, 42], fontStyle: 'bold' },
      head: [['Learning Areas', 'Q1', 'Q2', 'Q3', 'Q4', 'Final Rating', 'Remarks']],
      body: [
        ...sf9.gradeRows.map((g) => [g.subject, g.q1, g.q2, g.q3, g.q4, g.finalRating, g.remarks]),
        [
          { content: 'General Average', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: [217, 225, 242] } },
          { content: sf9.generalAverage, styles: { halign: 'center', fontStyle: 'bold', fillColor: [217, 225, 242] } },
          { content: sf9.generalRemarks, styles: { halign: 'center', fontStyle: 'bold', fillColor: [217, 225, 242] } },
        ],
      ],
    });
    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 40) + 5;

    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [15, 23, 42] },
      headStyles: { fillColor: [226, 239, 218], textColor: [15, 23, 42], fontStyle: 'bold' },
      head: [['Core Values', 'Behavior Statements', 'Q1', 'Q2', 'Q3', 'Q4']],
      body: sf9.observedValues.map((ov) => [ov.coreValue, ov.statement, ov.q1, ov.q2, ov.q3, ov.q4]),
    });
    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 40) + 5;

    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 1.5, textColor: [15, 23, 42], halign: 'center' },
      headStyles: { fillColor: [226, 239, 218], textColor: [15, 23, 42], fontStyle: 'bold' },
      head: [['Attendance', ...sf9.monthlyAttendance.map((m) => m.monthLabel), 'Total']],
      body: [
        ['School Days', ...sf9.monthlyAttendance.map((m) => m.schoolDays), sf9.totalSchoolDays],
        ['Days Present', ...sf9.monthlyAttendance.map((m) => m.daysPresent), sf9.totalPresent],
        ['Days Absent', ...sf9.monthlyAttendance.map((m) => m.daysAbsent), sf9.totalAbsent],
      ],
    });
    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 25) + 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Adviser Remarks:', 14, yCursor);
    doc.setFont('helvetica', 'normal');
    doc.text(sf9.adviserRemarks || '_____________________________________________________________________', 45, yCursor, { maxWidth: 150 });
    yCursor += 10;
  }

  // SF10 Permanent Record
  if (docModel.sf10Record) {
    const sf10 = docModel.sf10Record;
    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.8, textColor: [15, 23, 42] },
      body: [
        ['Last Name:', sf10.lastName, 'First Name:', sf10.firstName],
        ['Middle Name:', sf10.middleName, 'Name Extn.:', sf10.extensionName],
        ['LRN:', sf10.lrn, 'Birthdate / Sex:', `${sf10.birthdate} / ${sf10.sex}`],
        ['Eligibility School:', sf10.eligibilitySchool, 'Elig. Average / Credential:', [sf10.eligibilityGenAvg, sf10.eligibilityCompleter || sf10.eligibilityOtherCredential].filter(Boolean).join(' · ')],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 32 },
        2: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 38 },
      },
    });
    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 25) + 5;

    for (const box of sf10.scholasticBoxes) {
      autoTable(doc, {
        startY: yCursor,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2, textColor: [15, 23, 42] },
        headStyles: { fillColor: [226, 239, 218], textColor: [15, 23, 42], fontStyle: 'bold' },
        head: [
          [{ content: `SCHOLASTIC RECORD — ${box.classifiedGrade} - ${box.section} (SY ${box.schoolYear})`, colSpan: 7, styles: { fillColor: [217, 225, 242] } }],
          ['Learning Areas', 'Q1', 'Q2', 'Q3', 'Q4', 'Final Rating', 'Remarks'],
        ],
        body: [
          ...box.rows.map((r) => [r.subject, r.q1, r.q2, r.q3, r.q4, r.finalRating, r.remarks]),
          [
            { content: 'General Average', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: [241, 245, 249] } },
            { content: box.generalAverage, styles: { halign: 'center', fontStyle: 'bold', fillColor: [241, 245, 249] } },
            { content: box.generalRemarks, styles: { halign: 'center', fontStyle: 'bold', fillColor: [241, 245, 249] } },
          ],
        ],
      });
      yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 30) + 5;
    }
  }

  // Summary Tables
  for (const sum of docModel.summaryTables) {
    autoTable(doc, {
      startY: yCursor,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [15, 23, 42] },
      headStyles: { fillColor: [226, 239, 218], textColor: [15, 23, 42], fontStyle: 'bold' },
      head: [
        [{ content: sum.title, colSpan: sum.headers.length, styles: { fillColor: [217, 225, 242] } }],
        sum.headers,
      ],
      body: sum.rows.map((sr) => [sr.label, ...sr.values]),
    });
    yCursor = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? yCursor + 25) + 5;
  }

  // Signatory Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const sigY = Math.min(pageHeight - 24, yCursor + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(docModel.signatories.preparedByLabel, 18, sigY);
  doc.text(docModel.signatories.certifiedByLabel, pageWidth - 82, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    docModel.signatories.preparedByName ? docModel.signatories.preparedByName.toUpperCase() : '______________________________',
    18,
    sigY + 9,
  );
  doc.text(
    docModel.signatories.certifiedByName ? docModel.signatories.certifiedByName.toUpperCase() : '______________________________',
    pageWidth - 82,
    sigY + 9,
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(docModel.signatories.preparedByTitle, 18, sigY + 13);
  doc.text(docModel.signatories.certifiedByTitle, pageWidth - 82, sigY + 13);

  doc.save(`${docModel.spec.code}_${docModel.scopeKey.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}
