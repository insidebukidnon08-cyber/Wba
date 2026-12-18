import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { buildOfficialDepEdForm } from './deped/depedBuilders';
import { exportDepEdDocumentToPdf } from './deped/depedPdfExporter';
import type {
  AttendanceRecord,
  BookIssue,
  GradeRecord,
  HealthRecord,
  Learner,
  SchoolSettings,
} from '../types/sdms';

function drawOfficialHeader(
  doc: jsPDF,
  settings: SchoolSettings,
  formCode: string,
  formTitle: string,
  subtitle: string,
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Republic of the Philippines · Department of Education', pageWidth / 2, 13, { align: 'center' });
  doc.text(`${settings.region} · ${settings.division}`, pageWidth / 2, 17.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(settings.schoolName.toUpperCase(), pageWidth / 2, 24, { align: 'center' });

  doc.setFontSize(10.5);
  doc.setTextColor(11, 77, 44);
  doc.text(`${formCode ? formCode + ' — ' : ''}${formTitle}`, pageWidth / 2, 30, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(subtitle, pageWidth / 2, 35, { align: 'center' });

  doc.setDrawColor(203, 213, 225);
  doc.line(14, 38, pageWidth - 14, 38);
}

function drawFooterSignatures(doc: jsPDF, settings: SchoolSettings, preparedByLabel = 'Prepared by') {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const y = Math.min(pageHeight - 22, ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 150) + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${preparedByLabel}:`, 20, y);
  doc.text('Certified Correct:', pageWidth - 85, y);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Class Adviser / Registrar', 20, y + 10);
  doc.text(settings.schoolHeadName.toUpperCase(), pageWidth - 85, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(settings.schoolHeadTitle, pageWidth - 85, y + 14);
}

export function generateSf1Pdf(
  learners: Learner[],
  settings: SchoolSettings,
  schoolYear: string,
  gradeLevel: string,
  section: string,
) {
  const docModel = buildOfficialDepEdForm({
    formType: 'SF1',
    schoolSettings: settings,
    schoolYear,
    gradeLevel,
    section: section || 'All',
    month: new Date().toISOString().slice(0, 7),
    learners,
    personnel: [],
    attendance: [],
    grades: [],
    healthRecords: [],
    booksIssued: [],
    activeLearner: null,
    overrides: {},
  });
  void exportDepEdDocumentToPdf(docModel, settings.logoDataUrl);
}

export function generateSf2Pdf(
  learners: Learner[],
  attendance: AttendanceRecord[],
  settings: SchoolSettings,
  month: string,
  gradeLevel: string,
  section: string,
) {
  const docModel = buildOfficialDepEdForm({
    formType: 'SF2',
    schoolSettings: settings,
    schoolYear: settings.currentSchoolYear,
    gradeLevel,
    section: section || 'All',
    month,
    learners,
    personnel: [],
    attendance,
    grades: [],
    healthRecords: [],
    booksIssued: [],
    activeLearner: null,
    overrides: {},
  });
  void exportDepEdDocumentToPdf(docModel, settings.logoDataUrl);
}

export function generateSf3Pdf(
  books: BookIssue[],
  settings: SchoolSettings,
  schoolYear: string,
  gradeLevel: string,
  section: string,
  learners: Learner[] = [],
) {
  const docModel = buildOfficialDepEdForm({
    formType: 'SF3',
    schoolSettings: settings,
    schoolYear,
    gradeLevel,
    section: section || 'All',
    month: new Date().toISOString().slice(0, 7),
    learners,
    personnel: [],
    attendance: [],
    grades: [],
    healthRecords: [],
    booksIssued: books,
    activeLearner: null,
    overrides: {},
  });
  void exportDepEdDocumentToPdf(docModel, settings.logoDataUrl);
}

export function generateSf8Pdf(
  records: HealthRecord[],
  settings: SchoolSettings,
  schoolYear: string,
  gradeLevel: string,
  section: string,
  learners: Learner[] = [],
) {
  const docModel = buildOfficialDepEdForm({
    formType: 'SF8',
    schoolSettings: settings,
    schoolYear,
    gradeLevel,
    section: section || 'All',
    month: new Date().toISOString().slice(0, 7),
    learners,
    personnel: [],
    attendance: [],
    grades: [],
    healthRecords: records,
    booksIssued: [],
    activeLearner: null,
    overrides: {},
  });
  void exportDepEdDocumentToPdf(docModel, settings.logoDataUrl);
}

export function generateSf9Pdf(
  learner: Learner,
  grades: GradeRecord[],
  attendance: AttendanceRecord[],
  settings: SchoolSettings,
  adviserNote?: string,
) {
  const docModel = buildOfficialDepEdForm({
    formType: 'SF9',
    schoolSettings: settings,
    schoolYear: learner.schoolYear || settings.currentSchoolYear,
    gradeLevel: learner.gradeLevel,
    section: learner.section,
    month: new Date().toISOString().slice(0, 7),
    learners: [learner],
    personnel: [],
    attendance,
    grades,
    healthRecords: [],
    booksIssued: [],
    activeLearner: learner,
    overrides: adviserNote ? { [`SF9::${learner.id}::${learner.schoolYear}::sf9.remarks`]: adviserNote } : {},
  });
  void exportDepEdDocumentToPdf(docModel, settings.logoDataUrl);
}

export function generateSf10Pdf(
  learner: Learner,
  grades: GradeRecord[],
  settings: SchoolSettings,
) {
  const docModel = buildOfficialDepEdForm({
    formType: 'SF10',
    schoolSettings: settings,
    schoolYear: learner.schoolYear || settings.currentSchoolYear,
    gradeLevel: learner.gradeLevel,
    section: learner.section,
    month: new Date().toISOString().slice(0, 7),
    learners: [learner],
    personnel: [],
    attendance: [],
    grades,
    healthRecords: [],
    booksIssued: [],
    activeLearner: learner,
    overrides: {},
  });
  void exportDepEdDocumentToPdf(docModel, settings.logoDataUrl);
}

export function generateAutomationCertificatePdf(
  type: 'CERTIFICATE' | 'CLEARANCE',
  learner: Learner,
  settings: SchoolSettings,
  purpose: string,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const title = type === 'CERTIFICATE' ? 'Certificate of Enrollment & Good Moral' : 'Official Learner Clearance';
  drawOfficialHeader(doc, settings, 'CERTIFICATION', title, `School Year ${learner.schoolYear}`);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const todayStr = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  const bodyText =
    type === 'CERTIFICATE'
      ? `TO WHOM IT MAY CONCERN:\n\nThis is to certify that ${learner.fullName.toUpperCase()} (LRN: ${learner.lrn}) is a bona fide learner of ${settings.schoolName}, officially enrolled in ${learner.gradeLevel} - Section ${learner.section} for School Year ${learner.schoolYear}.\n\nThis further certifies that the above-named learner is of good moral character and has no pending disciplinary record in this institution.\n\nIssued this ${todayStr} for: ${purpose || 'Official Academic and Scholarship Purposes'}.`
      : `OFFICIAL CLEARANCE:\n\nThis is to certify that ${learner.fullName.toUpperCase()} (LRN: ${learner.lrn}) of ${learner.gradeLevel} - ${learner.section} has settled all textbook, library, laboratory, and school administrative requirements for School Year ${learner.schoolYear}.\n\nPurpose: ${purpose || 'End of School Year Clearance'}\nDate Issued: ${todayStr}`;

  doc.text(bodyText, 20, 62, { maxWidth: 170, lineHeightFactor: 1.55 });
  drawFooterSignatures(doc, settings, 'Verified by (Registrar)');
  doc.save(`${type}_${learner.lastName}_${learner.lrn}.pdf`);
}

export function generateTableReportPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  settings: SchoolSettings,
  filename: string,
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawOfficialHeader(doc, settings, 'REPORT', title, subtitle);

  autoTable(doc, {
    startY: 42,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [11, 77, 44], textColor: 255 },
    head: [headers],
    body: rows,
  });

  drawFooterSignatures(doc, settings, 'Generated by SDMS');
  doc.save(filename);
}
