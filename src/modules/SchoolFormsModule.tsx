import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  FileCheck,
  FileDown,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { DepEdOfficialFormPreview } from '../components/deped/DepEdOfficialFormPreview';
import { useUiFeedback } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { buildOfficialDepEdForm } from '../lib/deped/depedBuilders';
import {
  exportDepEdDocumentToExcel,
  exportPopulatedCustomTemplateExcel,
} from '../lib/deped/depedExcelExporter';
import {
  DEPED_FORM_SPECS,
  type DepEdCellOverrideMap,
  type DepEdFormCode,
} from '../lib/deped/depedFormTypes';
import { exportDepEdDocumentToPdf } from '../lib/deped/depedPdfExporter';
import { exportDepEdDocumentToWord } from '../lib/deped/depedWordExporter';
import { generateAutomationCertificatePdf } from '../lib/pdfGenerator';
import { GRADE_LEVELS, SCHOOL_YEARS, type BookIssue, type GeneratedForm } from '../types/sdms';

type FormTab = DepEdFormCode | 'AUTOMATION' | 'HISTORY';

const OVERRIDES_STORAGE_KEY = 'sdms_deped_form_overrides_v1';
const DEPED_CODES: DepEdFormCode[] = ['SF1', 'SF2', 'SF3', 'SF4', 'SF5', 'SF6', 'SF7', 'SF8', 'SF9', 'SF10'];

function isDepEdCode(tab: FormTab): tab is DepEdFormCode {
  return (DEPED_CODES as string[]).includes(tab);
}

export function SchoolFormsModule() {
  const { userProfile, hasRole } = useAuth();
  const {
    learners,
    personnel,
    attendance,
    grades,
    healthRecords,
    booksIssued,
    generatedForms,
    schoolSettings,
    saveBookIssue,
    recordGeneratedForm,
  } = useData();
  const { notify } = useUiFeedback();

  const [activeTab, setActiveTab] = useState<FormTab>('SF1');
  const [schoolYear, setSchoolYear] = useState(schoolSettings.currentSchoolYear);
  const [gradeFilter, setGradeFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedLearnerId, setSelectedLearnerId] = useState('');
  const [autoDocType, setAutoDocType] = useState<'CERTIFICATE' | 'CLEARANCE'>('CERTIFICATE');
  const [purpose, setPurpose] = useState('');

  const [bookTitle, setBookTitle] = useState('');
  const [bookSubject, setBookSubject] = useState('Mathematics');
  const [bookLearnerId, setBookLearnerId] = useState('');

  const [exporting, setExporting] = useState<'xlsx' | 'docx' | 'pdf' | 'custom' | null>(null);
  const [customTemplates, setCustomTemplates] = useState<Partial<Record<DepEdFormCode, File>>>({});
  const templateInputRef = useRef<HTMLInputElement | null>(null);

  const [overrides, setOverrides] = useState<DepEdCellOverrideMap>(() => {
    try {
      const saved = localStorage.getItem(OVERRIDES_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as DepEdCellOverrideMap) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
    } catch {
      // Ignore storage quota errors
    }
  }, [overrides]);

  const sections = useMemo(() => {
    return Array.from(new Set(learners.map((l) => l.section).filter(Boolean))).sort();
  }, [learners]);

  const filteredLearners = useMemo(() => {
    return learners.filter((l) => {
      if (l.enrollmentStatus === 'Archived') return false;
      if (gradeFilter !== 'All' && l.gradeLevel !== gradeFilter) return false;
      if (sectionFilter !== 'All' && l.section !== sectionFilter) return false;
      return true;
    });
  }, [learners, gradeFilter, sectionFilter]);

  const activeLearner = useMemo(() => {
    return filteredLearners.find((l) => l.id === selectedLearnerId) ?? filteredLearners[0] ?? null;
  }, [filteredLearners, selectedLearnerId]);

  const filteredBooks = useMemo(() => {
    const ids = new Set(filteredLearners.map((l) => l.id));
    return booksIssued.filter((b) => ids.has(b.learnerId));
  }, [booksIssued, filteredLearners]);

  const activeDepEdDoc = useMemo(() => {
    if (!isDepEdCode(activeTab)) return null;
    const spec = DEPED_FORM_SPECS[activeTab];
    const scopedLearners = spec.scope === 'school' ? learners.filter((l) => l.enrollmentStatus !== 'Archived') : filteredLearners;
    const scopedBooks = spec.scope === 'school' ? booksIssued : filteredBooks;

    return buildOfficialDepEdForm({
      formType: activeTab,
      schoolSettings,
      schoolYear,
      gradeLevel: gradeFilter,
      section: sectionFilter,
      month,
      learners: scopedLearners,
      personnel,
      attendance,
      grades,
      healthRecords,
      booksIssued: scopedBooks,
      activeLearner,
      overrides,
    });
  }, [
    activeTab,
    schoolSettings,
    schoolYear,
    gradeFilter,
    sectionFilter,
    month,
    learners,
    filteredLearners,
    personnel,
    attendance,
    grades,
    healthRecords,
    booksIssued,
    filteredBooks,
    activeLearner,
    overrides,
  ]);

  const scopeOverrideCount = useMemo(() => {
    if (!activeDepEdDoc) return 0;
    const prefix = `${activeDepEdDoc.scopeKey}::`;
    return Object.keys(overrides).filter((k) => k.startsWith(prefix)).length;
  }, [activeDepEdDoc, overrides]);

  const handleEditCell = (key: string, value: string) => {
    setOverrides((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetOverrides = () => {
    if (!activeDepEdDoc) return;
    const prefix = `${activeDepEdDoc.scopeKey}::`;
    setOverrides((prev) => {
      const next: DepEdCellOverrideMap = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (!k.startsWith(prefix)) next[k] = v;
      });
      return next;
    });
    notify(`Reset inline edits for ${activeDepEdDoc.spec.code} back to system records.`, 'info');
  };

  const logForm = async (formType: GeneratedForm['formType'], title: string, learnerId = '', learnerName = '') => {
    if (!userProfile) return;
    await recordGeneratedForm({
      formType,
      title,
      schoolYear,
      gradeLevel: gradeFilter,
      section: sectionFilter,
      learnerId,
      learnerName,
      generatedBy: userProfile.email,
    });
  };

  const handleExportDepEd = async (format: 'xlsx' | 'docx' | 'pdf' | 'custom') => {
    if (!activeDepEdDoc) return;
    const code = activeDepEdDoc.spec.code;
    setExporting(format);
    try {
      if (format === 'xlsx') {
        await exportDepEdDocumentToExcel(activeDepEdDoc, schoolSettings.logoDataUrl);
      } else if (format === 'docx') {
        await exportDepEdDocumentToWord(activeDepEdDoc, schoolSettings.logoDataUrl);
      } else if (format === 'pdf') {
        await exportDepEdDocumentToPdf(activeDepEdDoc, schoolSettings.logoDataUrl);
      } else if (format === 'custom') {
        const tpl = customTemplates[code];
        if (!tpl) return;
        await exportPopulatedCustomTemplateExcel(tpl, activeDepEdDoc);
      }

      const gradeLabel = gradeFilter === 'All' ? 'All Grades' : gradeFilter;
      const isLearnerForm = activeDepEdDoc.spec.scope === 'learner';
      await logForm(
        code,
        `${code} Official ${format.toUpperCase()} (${isLearnerForm && activeLearner ? activeLearner.fullName : gradeLabel})`,
        isLearnerForm && activeLearner ? activeLearner.id : '',
        isLearnerForm && activeLearner ? activeLearner.fullName : '',
      );
      notify(`Downloaded ${code} official ${format === 'custom' ? 'populated template' : format.toUpperCase()} file.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to export ${code}.`, 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleGenerateCertificate = async () => {
    if (!activeLearner) return;
    generateAutomationCertificatePdf(autoDocType, activeLearner, schoolSettings, purpose);
    await logForm(autoDocType, `${autoDocType} - ${activeLearner.fullName}`, activeLearner.id, activeLearner.fullName);
    notify(`Generated ${autoDocType} PDF document.`, 'success');
  };

  const handleIssueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetLearner = filteredLearners.find((l) => l.id === (bookLearnerId || activeLearner?.id)) ?? filteredLearners[0];
    if (!targetLearner || !bookTitle.trim()) return;
    await saveBookIssue({
      learnerId: targetLearner.id,
      learnerName: targetLearner.fullName,
      gradeLevel: targetLearner.gradeLevel,
      section: targetLearner.section,
      schoolYear,
      bookTitle: bookTitle.trim(),
      subject: bookSubject,
      dateIssued: new Date().toISOString().slice(0, 10),
      dateReturned: '',
      condition: 'Good',
      status: 'Issued',
    });
    setBookTitle('');
    notify('Book issuance recorded for SF3.', 'success');
  };

  const markBookReturned = async (book: BookIssue) => {
    const { id, createdAt: _c, updatedAt: _u, ...rest } = book;
    await saveBookIssue(
      {
        ...rest,
        status: 'Returned',
        dateReturned: new Date().toISOString().slice(0, 10),
      },
      id,
    );
    notify('Book marked as returned.', 'success');
  };

  const handleUploadCustomTemplate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isDepEdCode(activeTab)) return;
    setCustomTemplates((prev) => ({ ...prev, [activeTab]: file }));
    notify(`Loaded school DepEd template "${file.name}" for ${activeTab}. Click Populate Uploaded .xlsx to export.`, 'success');
    e.target.value = '';
  };

  const tabs: { id: FormTab; label: string }[] = [
    ...DEPED_CODES.map((c) => ({ id: c, label: DEPED_FORM_SPECS[c].shortLabel })),
    { id: 'AUTOMATION', label: 'Certificates & Clearance' },
    { id: 'HISTORY', label: `Document History (${generatedForms.length})` },
  ];

  const canEdit = hasRole('admin', 'school_head', 'registrar', 'teacher');
  const activeCustomTpl = isDepEdCode(activeTab) ? customTemplates[activeTab] : undefined;

  return (
    <div className="space-y-5">
      {/* Form Selector & Action Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-4 no-print">
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id ? 'bg-[#5b46f6] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== 'HISTORY' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-900"
              >
                {SCHOOL_YEARS.map((sy) => (
                  <option key={sy} value={sy}>SY {sy}</option>
                ))}
              </select>

              {(!isDepEdCode(activeTab) || DEPED_FORM_SPECS[activeTab].scope !== 'school') && (
                <>
                  <select
                    value={gradeFilter}
                    onChange={(e) => setGradeFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-900"
                  >
                    <option value="All">All Grade Levels</option>
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <select
                    value={sectionFilter}
                    onChange={(e) => setSectionFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-900"
                  >
                    <option value="All">All Sections</option>
                    {sections.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </>
              )}

              {(activeTab === 'SF2' || activeTab === 'SF4') && (
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono text-slate-900"
                />
              )}

              {(activeTab === 'SF9' || activeTab === 'SF10' || activeTab === 'AUTOMATION') && (
                <select
                  value={activeLearner?.id ?? ''}
                  onChange={(e) => setSelectedLearnerId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-900 max-w-[240px]"
                >
                  {filteredLearners.map((l) => (
                    <option key={l.id} value={l.id}>{l.fullName} ({l.lrn})</option>
                  ))}
                </select>
              )}
            </div>

            {isDepEdCode(activeTab) ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={templateInputRef}
                  type="file"
                  accept=".xlsx"
                  onChange={handleUploadCustomTemplate}
                  className="hidden"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => templateInputRef.current?.click()}
                    title="Upload your own blank official DepEd .xlsx template to inject database records directly into it"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {activeCustomTpl ? 'Change .xlsx Template' : 'Upload DepEd .xlsx'}
                  </button>
                )}
                {activeCustomTpl && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => void handleExportDepEd('custom')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white font-semibold disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      {exporting === 'custom' ? 'Populating...' : `Populate ${activeCustomTpl.name.slice(0, 14)}`}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomTemplates((prev) => {
                          const copy = { ...prev };
                          delete copy[activeTab];
                          return copy;
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Remove uploaded template"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportDepEd('xlsx')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-semibold disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  {exporting === 'xlsx' ? 'Exporting...' : 'Excel (.xlsx)'}
                </button>

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportDepEd('docx')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-700 bg-sky-50 hover:bg-sky-100 text-sky-900 font-semibold disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  {exporting === 'docx' ? 'Exporting...' : 'Word (.docx)'}
                </button>

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportDepEd('pdf')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-4 h-4" />
                  {exporting === 'pdf' ? 'Exporting...' : 'Download PDF'}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Official Form"
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!activeLearner}
                onClick={() => void handleGenerateCertificate()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                Download PDF
              </button>
            )}
          </div>
        )}
      </div>

      {/* SF3 Book Issuance Quick Entry Bar */}
      {activeTab === 'SF3' && canEdit && (
        <div className="space-y-4 no-print">
          <form onSubmit={(e) => void handleIssueBook(e)} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end gap-3 text-xs">
            <div className="flex-1 min-w-[180px]">
              <label className="block font-semibold text-slate-600 mb-1">Issue Book to Learner (SF3)</label>
              <select
                value={bookLearnerId || activeLearner?.id || ''}
                onChange={(e) => setBookLearnerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                {filteredLearners.map((l) => (
                  <option key={l.id} value={l.id}>{l.fullName}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block font-semibold text-slate-600 mb-1">Book Title</label>
              <input
                required
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="e.g. Science 11 Learner Module"
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div className="w-40">
              <label className="block font-semibold text-slate-600 mb-1">Subject</label>
              <input
                value={bookSubject}
                onChange={(e) => setBookSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white font-semibold"
            >
              <Plus className="w-4 h-4" />
              Issue Book
            </button>
          </form>

          {filteredBooks.some((b) => b.status === 'Issued') && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <BookMarked className="w-4 h-4 text-[#064e3b]" />
                Currently Issued Books ({filteredBooks.filter((b) => b.status === 'Issued').length}) — Click to mark returned
              </p>
              <div className="flex flex-wrap gap-2">
                {filteredBooks
                  .filter((b) => b.status === 'Issued')
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => void markBookReturned(b)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-xs text-slate-700 transition-colors"
                    >
                      <strong>{b.learnerName}</strong> · {b.bookTitle} ({b.dateIssued}) — Mark Returned
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Official DepEd SF1-SF10 Interactive Preview & Live Cell Editor */}
      {activeDepEdDoc && (
        <DepEdOfficialFormPreview
          document={activeDepEdDoc}
          schoolLogoUrl={schoolSettings.logoDataUrl}
          readOnly={!canEdit}
          onEditCell={handleEditCell}
          onResetOverrides={handleResetOverrides}
          hasOverrides={scopeOverrideCount > 0}
        />
      )}

      {/* Certificates & Clearance Tab */}
      {activeTab === 'AUTOMATION' && activeLearner && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={autoDocType}
              onChange={(e) => setAutoDocType(e.target.value as 'CERTIFICATE' | 'CLEARANCE')}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold"
            >
              <option value="CERTIFICATE">Certificate of Enrollment &amp; Good Moral</option>
              <option value="CLEARANCE">Official Learner Clearance</option>
            </select>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Enter purpose of issuance (required)..."
              className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm text-slate-700 max-w-2xl">
            <p className="text-xs font-bold text-[#064e3b] uppercase tracking-wider">{schoolSettings.schoolName}</p>
            <h4 className="text-lg font-bold text-slate-900">
              {autoDocType === 'CERTIFICATE' ? 'Certificate of Enrollment & Good Moral' : 'Official Learner Clearance'}
            </h4>
            <p className="leading-relaxed">
              This is to certify that <strong>{activeLearner.fullName.toUpperCase()}</strong> (LRN:{' '}
              <span className="font-mono">{activeLearner.lrn}</span>), enrolled in{' '}
              <strong>
                {activeLearner.gradeLevel} - {activeLearner.section}
              </strong>{' '}
              for School Year <strong>{activeLearner.schoolYear}</strong>, is in good standing.
            </p>
            <p className="text-xs text-slate-500">
              Purpose: {purpose || <span className="text-amber-700 font-semibold">Not specified yet</span>}
            </p>
          </div>
        </div>
      )}

      {/* Generated Documents History Tab */}
      {activeTab === 'HISTORY' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-[#5b46f6]" />
            Generated Documents History
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Form</th>
                  <th className="py-2.5 px-3">Document Title</th>
                  <th className="py-2.5 px-3">School Year</th>
                  <th className="py-2.5 px-3">Generated By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {generatedForms.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">No documents generated yet.</td>
                  </tr>
                ) : (
                  generatedForms.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 px-3 font-mono font-bold text-[#064e3b]">{f.formType}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{f.title}</td>
                      <td className="py-2 px-3 font-mono">{f.schoolYear}</td>
                      <td className="py-2 px-3 text-slate-500">{f.generatedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
