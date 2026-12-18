import React, { useEffect, useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { DepEdOfficialFormPreview } from '../components/deped/DepEdOfficialFormPreview';
import { useUiFeedback } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { buildOfficialDepEdForm } from '../lib/deped/depedBuilders';
import { exportDepEdDocumentToExcel } from '../lib/deped/depedExcelExporter';
import type { DepEdCellOverrideMap } from '../lib/deped/depedFormTypes';
import { exportDepEdDocumentToPdf } from '../lib/deped/depedPdfExporter';
import { exportDepEdDocumentToWord } from '../lib/deped/depedWordExporter';
import { GRADE_LEVELS, SCHOOL_YEARS } from '../types/sdms';

const OVERRIDES_STORAGE_KEY = 'sdms_deped_form_overrides_v1';

export function Sf9GeneratorModule() {
  const { userProfile } = useAuth();
  const {
    learners,
    personnel,
    grades,
    attendance,
    healthRecords,
    booksIssued,
    schoolSettings,
    recordGeneratedForm,
  } = useData();
  const { notify } = useUiFeedback();

  const [schoolYear, setSchoolYear] = useState(schoolSettings.currentSchoolYear);
  const [gradeFilter, setGradeFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [selectedLearnerId, setSelectedLearnerId] = useState('');
  const [exporting, setExporting] = useState<'xlsx' | 'docx' | 'pdf' | null>(null);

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
      // Ignore quota errors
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

  const sf9Doc = useMemo(() => {
    return buildOfficialDepEdForm({
      formType: 'SF9',
      schoolSettings,
      schoolYear,
      gradeLevel: gradeFilter,
      section: sectionFilter,
      month: new Date().toISOString().slice(0, 7),
      learners: filteredLearners,
      personnel,
      attendance,
      grades,
      healthRecords,
      booksIssued,
      activeLearner,
      overrides,
    });
  }, [
    schoolSettings,
    schoolYear,
    gradeFilter,
    sectionFilter,
    filteredLearners,
    personnel,
    attendance,
    grades,
    healthRecords,
    booksIssued,
    activeLearner,
    overrides,
  ]);

  const isStudentOrParent = userProfile?.role === 'student' || userProfile?.role === 'parent';

  const scopeOverrideCount = useMemo(() => {
    const prefix = `${sf9Doc.scopeKey}::`;
    return Object.keys(overrides).filter((k) => k.startsWith(prefix)).length;
  }, [sf9Doc.scopeKey, overrides]);

  const handleEditCell = (key: string, value: string) => {
    setOverrides((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetOverrides = () => {
    const prefix = `${sf9Doc.scopeKey}::`;
    setOverrides((prev) => {
      const next: DepEdCellOverrideMap = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (!k.startsWith(prefix)) next[k] = v;
      });
      return next;
    });
    notify('Reset inline SF9 edits back to system records.', 'info');
  };

  const handleExport = async (format: 'xlsx' | 'docx' | 'pdf') => {
    if (!activeLearner) return;
    setExporting(format);
    try {
      if (format === 'xlsx') {
        await exportDepEdDocumentToExcel(sf9Doc, schoolSettings.logoDataUrl);
      } else if (format === 'docx') {
        await exportDepEdDocumentToWord(sf9Doc, schoolSettings.logoDataUrl);
      } else {
        await exportDepEdDocumentToPdf(sf9Doc, schoolSettings.logoDataUrl);
      }
      if (userProfile && ['admin', 'school_head', 'registrar', 'teacher'].includes(userProfile.role)) {
        await recordGeneratedForm({
          formType: 'SF9',
          title: `SF9 Report Card (${format.toUpperCase()}) - ${activeLearner.fullName}`,
          schoolYear,
          gradeLevel: activeLearner.gradeLevel,
          section: activeLearner.section,
          learnerId: activeLearner.id,
          learnerName: activeLearner.fullName,
          generatedBy: userProfile.email,
        });
      }
      notify(`Downloaded official SF9 ${format.toUpperCase()} for ${activeLearner.fullName}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to export SF9.', 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Selector Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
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

          {!isStudentOrParent && (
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

              <select
                value={activeLearner?.id ?? ''}
                onChange={(e) => setSelectedLearnerId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-900 max-w-[260px]"
              >
                {filteredLearners.map((l) => (
                  <option key={l.id} value={l.id}>{l.fullName} ({l.lrn})</option>
                ))}
              </select>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!activeLearner || exporting !== null}
            onClick={() => void handleExport('docx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-700 bg-sky-50 hover:bg-sky-100 text-sky-900 font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            {exporting === 'docx' ? 'Exporting...' : 'Word (.docx)'}
          </button>
          <button
            type="button"
            disabled={!activeLearner || exporting !== null}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exporting === 'xlsx' ? 'Exporting...' : 'Excel (.xlsx)'}
          </button>
          <button
            type="button"
            disabled={!activeLearner || exporting !== null}
            onClick={() => void handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            {exporting === 'pdf' ? 'Exporting...' : 'Download PDF'}
          </button>
          <button
            type="button"
            disabled={!activeLearner}
            onClick={() => window.print()}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-50"
            title="Print Preview"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!activeLearner ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          No learner selected. Add or select an enrolled learner to generate SF9.
        </div>
      ) : (
        <DepEdOfficialFormPreview
          document={sf9Doc}
          schoolLogoUrl={schoolSettings.logoDataUrl}
          readOnly={isStudentOrParent}
          onEditCell={handleEditCell}
          onResetOverrides={handleResetOverrides}
          hasOverrides={scopeOverrideCount > 0}
        />
      )}
    </div>
  );
}
