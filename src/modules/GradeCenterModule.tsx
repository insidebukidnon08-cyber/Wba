import React, { useMemo, useState } from 'react';
import { exportObjectsToExcel } from '../lib/spreadsheet';
import { AlertCircle, Download, FileText, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { generateTableReportPdf } from '../lib/pdfGenerator';
import { DEFAULT_SUBJECTS, GRADE_LEVELS, SCHOOL_YEARS, type GradeRecord } from '../types/sdms';

type QuarterDraft = {
  q1: string;
  q2: string;
  q3: string;
  q4: string;
};

function parseGrade(val: string): number | null {
  if (val.trim() === '') return null;
  const n = Number(val);
  if (Number.isNaN(n) || n < 0 || n > 100) return null;
  return Math.round(n * 10) / 10;
}

function computeFinal(q1: number | null, q2: number | null, q3: number | null, q4: number | null) {
  if (q1 !== null && q2 !== null && q3 !== null && q4 !== null) {
    const avg = Math.round(((q1 + q2 + q3 + q4) / 4) * 10) / 10;
    return {
      finalRating: avg,
      remarks: (avg >= 75 ? 'Passed' : 'Failed') as GradeRecord['remarks'],
    };
  }
  return { finalRating: null, remarks: 'Incomplete' as GradeRecord['remarks'] };
}

export function GradeCenterModule() {
  const { userProfile, hasRole } = useAuth();
  const { learners, grades, schoolSettings, saveGradeRecord } = useData();
  const { notify } = useUiFeedback();

  const canEncode = hasRole('admin', 'school_head', 'registrar', 'teacher');
  const [tab, setTab] = useState<'encode' | 'missing' | 'summary' | 'my-grades'>(canEncode ? 'encode' : 'my-grades');

  const [schoolYear, setSchoolYear] = useState(schoolSettings.currentSchoolYear);
  const [gradeFilter, setGradeFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [subject, setSubject] = useState<string>(DEFAULT_SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState('');
  const [drafts, setDrafts] = useState<Record<string, QuarterDraft>>({});
  const [savingAll, setSavingAll] = useState(false);

  const activeSubject = customSubject.trim() || subject;

  const availableSubjects = useMemo(() => {
    const set = new Set<string>([...DEFAULT_SUBJECTS]);
    grades.forEach((g) => set.add(g.subject));
    return Array.from(set);
  }, [grades]);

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

  const getGradeFor = (learnerId: string, subj: string) => {
    return grades.find(
      (g) => g.learnerId === learnerId && g.schoolYear === schoolYear && g.subject === subj,
    );
  };

  const getDraft = (learnerId: string): QuarterDraft => {
    if (drafts[learnerId]) return drafts[learnerId];
    const existing = getGradeFor(learnerId, activeSubject);
    return {
      q1: existing?.q1 !== null && existing?.q1 !== undefined ? String(existing.q1) : '',
      q2: existing?.q2 !== null && existing?.q2 !== undefined ? String(existing.q2) : '',
      q3: existing?.q3 !== null && existing?.q3 !== undefined ? String(existing.q3) : '',
      q4: existing?.q4 !== null && existing?.q4 !== undefined ? String(existing.q4) : '',
    };
  };

  const updateDraftField = (learnerId: string, field: keyof QuarterDraft, value: string) => {
    const base = getDraft(learnerId);
    setDrafts((prev) => ({
      ...prev,
      [learnerId]: { ...base, [field]: value },
    }));
  };

  const handleSaveAllGrades = async () => {
    if (!userProfile || filteredLearners.length === 0) return;
    setSavingAll(true);
    try {
      for (const l of filteredLearners) {
        const d = getDraft(l.id);
        const q1 = parseGrade(d.q1);
        const q2 = parseGrade(d.q2);
        const q3 = parseGrade(d.q3);
        const q4 = parseGrade(d.q4);
        if (q1 === null && q2 === null && q3 === null && q4 === null && !getGradeFor(l.id, activeSubject)) {
          continue;
        }
        const { finalRating, remarks } = computeFinal(q1, q2, q3, q4);
        const existing = getGradeFor(l.id, activeSubject);
        await saveGradeRecord(
          {
            learnerId: l.id,
            lrn: l.lrn,
            learnerName: l.fullName,
            gradeLevel: l.gradeLevel,
            section: l.section,
            schoolYear,
            subject: activeSubject,
            q1,
            q2,
            q3,
            q4,
            finalRating,
            remarks,
            encodedBy: userProfile.email,
          },
          existing?.id,
        );
      }
      setDrafts({});
      notify(`Saved ${activeSubject} grades for ${schoolYear}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save grades.', 'error');
    } finally {
      setSavingAll(false);
    }
  };

  const missingEntries = useMemo(() => {
    const list: { learnerName: string; lrn: string; gradeLevel: string; section: string; subject: string; missingQuarters: string[] }[] = [];
    filteredLearners.forEach((l) => {
      const rec = getGradeFor(l.id, activeSubject);
      const missing: string[] = [];
      if (!rec || rec.q1 === null) missing.push('Q1');
      if (!rec || rec.q2 === null) missing.push('Q2');
      if (!rec || rec.q3 === null) missing.push('Q3');
      if (!rec || rec.q4 === null) missing.push('Q4');
      if (missing.length > 0) {
        list.push({
          learnerName: l.fullName,
          lrn: l.lrn,
          gradeLevel: l.gradeLevel,
          section: l.section,
          subject: activeSubject,
          missingQuarters: missing,
        });
      }
    });
    return list;
  }, [filteredLearners, grades, schoolYear, activeSubject]);

  const learnerSummaries = useMemo(() => {
    return filteredLearners.map((l) => {
      const lGrades = grades.filter((g) => g.learnerId === l.id && g.schoolYear === schoolYear);
      const finals = lGrades.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
      const genAvg = finals.length > 0 ? finals.reduce((a, b) => a + b, 0) / finals.length : null;
      return {
        learner: l,
        subjectsEncoded: lGrades.length,
        genAvg,
        status: genAvg === null ? 'Incomplete' : genAvg >= 75 ? 'Passed' : 'Failed',
      };
    });
  }, [filteredLearners, grades, schoolYear]);

  const myLearner = learners[0] ?? null;
  const mySubjectGrades = useMemo(() => {
    if (!myLearner) return [];
    return grades
      .filter((g) => g.learnerId === myLearner.id && g.schoolYear === schoolYear)
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [grades, myLearner, schoolYear]);

  const myGenAvg = useMemo(() => {
    const finals = mySubjectGrades.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
    return finals.length > 0 ? finals.reduce((a, b) => a + b, 0) / finals.length : null;
  }, [mySubjectGrades]);

  const handleExportExcel = async () => {
    if (!canEncode && myLearner) {
      const rows = mySubjectGrades.map((g) => ({
        LRN: myLearner.lrn,
        LearnerName: myLearner.fullName,
        GradeLevel: myLearner.gradeLevel,
        Section: myLearner.section,
        Subject: g.subject,
        SchoolYear: g.schoolYear,
        Q1: g.q1 ?? '',
        Q2: g.q2 ?? '',
        Q3: g.q3 ?? '',
        Q4: g.q4 ?? '',
        FinalRating: g.finalRating ?? '',
        Remarks: g.remarks,
      }));
      await exportObjectsToExcel(rows, 'My Grades', `My_Grades_${myLearner.lrn}_${schoolYear}.xlsx`);
      notify('Your grade report was exported to Excel.', 'success');
      return;
    }
    const rows = filteredLearners.map((l) => {
      const rec = getGradeFor(l.id, activeSubject);
      return {
        LRN: l.lrn,
        LearnerName: l.fullName,
        GradeLevel: l.gradeLevel,
        Section: l.section,
        Subject: activeSubject,
        SchoolYear: schoolYear,
        Q1: rec?.q1 ?? '',
        Q2: rec?.q2 ?? '',
        Q3: rec?.q3 ?? '',
        Q4: rec?.q4 ?? '',
        FinalRating: rec?.finalRating ?? '',
        Remarks: rec?.remarks ?? 'Incomplete',
      };
    });
    await exportObjectsToExcel(rows, 'Grades', `Grades_${activeSubject}_${schoolYear}.xlsx`);
    notify('Grade report exported to Excel.', 'success');
  };

  const handleExportPdf = () => {
    if (!canEncode && myLearner) {
      generateTableReportPdf(
        `My Subject Grades — ${myLearner.fullName}`,
        `LRN: ${myLearner.lrn} | ${myLearner.gradeLevel} - ${myLearner.section} | School Year: ${schoolYear}`,
        ['Subject', 'Q1', 'Q2', 'Q3', 'Q4', 'Final', 'Remarks'],
        mySubjectGrades.map((g) => [
          g.subject,
          g.q1 ?? '—',
          g.q2 ?? '—',
          g.q3 ?? '—',
          g.q4 ?? '—',
          g.finalRating !== null && g.finalRating !== undefined ? g.finalRating.toFixed(1) : '—',
          g.remarks,
        ]),
        schoolSettings,
        `My_Grades_${myLearner.lrn}_${schoolYear}.pdf`,
      );
      return;
    }
    generateTableReportPdf(
      `Grade Summary — ${activeSubject}`,
      `School Year: ${schoolYear} | Grade: ${gradeFilter} | Section: ${sectionFilter}`,
      ['LRN', 'Learner Name', 'Grade & Section', 'Q1', 'Q2', 'Q3', 'Q4', 'Final', 'Remarks'],
      filteredLearners.map((l) => {
        const rec = getGradeFor(l.id, activeSubject);
        return [
          l.lrn,
          l.fullName,
          `${l.gradeLevel} - ${l.section}`,
          rec?.q1 ?? '—',
          rec?.q2 ?? '—',
          rec?.q3 ?? '—',
          rec?.q4 ?? '—',
          rec?.finalRating !== null && rec?.finalRating !== undefined ? rec.finalRating.toFixed(1) : '—',
          rec?.remarks ?? 'Incomplete',
        ];
      }),
      schoolSettings,
      `Grade_Report_${activeSubject}_${schoolYear}.pdf`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {!canEncode && (
              <button
                type="button"
                onClick={() => setTab('my-grades')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'my-grades' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My Subject Grades
              </button>
            )}
            {canEncode && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('encode')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    tab === 'encode' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Encode Grades
                </button>
                <button
                  type="button"
                  onClick={() => setTab('missing')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    tab === 'missing' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Missing Grades ({missingEntries.length})
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setTab('summary')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'summary' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {canEncode ? 'General Average Summary' : 'General Average'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Download className="w-4 h-4" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <FileText className="w-4 h-4" />
              Export PDF
            </button>
            {canEncode && tab === 'encode' && (
              <button
                type="button"
                disabled={savingAll || filteredLearners.length === 0}
                onClick={() => void handleSaveAllGrades()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingAll ? 'Saving...' : 'Save Grades'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100 text-xs">
          <select
            value={schoolYear}
            onChange={(e) => {
              setSchoolYear(e.target.value);
              setDrafts({});
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
          >
            {SCHOOL_YEARS.map((sy) => (
              <option key={sy} value={sy}>SY {sy}</option>
            ))}
          </select>

          {canEncode ? (
            <>
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                <option value="All">All Grade Levels</option>
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                <option value="All">All Sections</option>
                {sections.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setCustomSubject('');
                  setDrafts({});
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <input
                type="text"
                value={customSubject}
                onChange={(e) => {
                  setCustomSubject(e.target.value);
                  setDrafts({});
                }}
                placeholder="Or enter custom subject..."
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              />
            </>
          ) : (
            <div className="sm:col-span-1 lg:col-span-4 flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
              <span className="font-medium truncate">
                {myLearner
                  ? `${myLearner.fullName} · LRN ${myLearner.lrn} (${myLearner.gradeLevel} - ${myLearner.section})`
                  : 'Learner record not linked yet'}
              </span>
              <span className="font-mono font-bold text-[#064e3b] shrink-0 ml-2">
                General Average: {myGenAvg !== null ? myGenAvg.toFixed(2) : '—'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Student View: My Subject Grades */}
      {tab === 'my-grades' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Learning Area / Subject</th>
                  <th className="py-3 px-3 text-center">Q1</th>
                  <th className="py-3 px-3 text-center">Q2</th>
                  <th className="py-3 px-3 text-center">Q3</th>
                  <th className="py-3 px-3 text-center">Q4</th>
                  <th className="py-3 px-4 text-right">Final Rating</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mySubjectGrades.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 text-xs">
                      No subject grades recorded for SY {schoolYear} yet.
                    </td>
                  </tr>
                ) : (
                  mySubjectGrades.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{g.subject}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs tabular-nums">{g.q1 ?? '—'}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs tabular-nums">{g.q2 ?? '—'}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs tabular-nums">{g.q3 ?? '—'}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs tabular-nums">{g.q4 ?? '—'}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                        {g.finalRating !== null && g.finalRating !== undefined ? g.finalRating.toFixed(1) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-semibold">
                        <span
                          className={
                            g.remarks === 'Passed'
                              ? 'text-emerald-700'
                              : g.remarks === 'Failed'
                                ? 'text-rose-700'
                                : 'text-slate-500'
                          }
                        >
                          {g.remarks}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 1: Grade Encoding Table */}
      {tab === 'encode' && canEncode && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Learner</th>
                  <th className="py-3 px-4">Grade &amp; Section</th>
                  <th className="py-3 px-3 text-center w-24">Q1</th>
                  <th className="py-3 px-3 text-center w-24">Q2</th>
                  <th className="py-3 px-3 text-center w-24">Q3</th>
                  <th className="py-3 px-3 text-center w-24">Q4</th>
                  <th className="py-3 px-4 text-right">Final</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLearners.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      No learners match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredLearners.map((l) => {
                    const d = getDraft(l.id);
                    const { finalRating, remarks } = computeFinal(
                      parseGrade(d.q1),
                      parseGrade(d.q2),
                      parseGrade(d.q3),
                      parseGrade(d.q4),
                    );
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <p className="font-semibold text-slate-900">{l.fullName}</p>
                          <p className="text-xs font-mono text-slate-500">{l.lrn}</p>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">{l.gradeLevel} · {l.section}</td>
                        {(['q1', 'q2', 'q3', 'q4'] as (keyof QuarterDraft)[]).map((qk) => (
                          <td key={qk} className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.5"
                              value={d[qk]}
                              onChange={(e) => updateDraftField(l.id, qk, e.target.value)}
                              placeholder="—"
                              className="w-20 mx-auto block text-center font-mono text-xs py-1.5 px-2 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
                            />
                          </td>
                        ))}
                        <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                          {finalRating !== null ? finalRating.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-semibold">
                          <span
                            className={
                              remarks === 'Passed'
                                ? 'text-emerald-700'
                                : remarks === 'Failed'
                                  ? 'text-rose-700'
                                  : 'text-slate-400'
                            }
                          >
                            {remarks}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Missing Grades */}
      {tab === 'missing' && canEncode && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <span>Missing Quarterly Grades for {activeSubject} ({schoolYear})</span>
          </div>
          {missingEntries.length === 0 ? (
            <p className="py-8 text-center text-sm text-emerald-700 font-medium">
              All filtered learners have complete quarterly grades for {activeSubject}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {missingEntries.map((m) => (
                <div key={m.lrn} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{m.learnerName}</p>
                    <p className="text-xs text-slate-500">
                      LRN: {m.lrn} · {m.gradeLevel} - {m.section}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-amber-700">
                    Missing: {m.missingQuarters.join(', ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Class General Average Summary */}
      {tab === 'summary' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Learner</th>
                  <th className="py-3 px-4">Grade &amp; Section</th>
                  <th className="py-3 px-4 text-right">Subjects Encoded</th>
                  <th className="py-3 px-4 text-right">General Average</th>
                  <th className="py-3 px-4">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {learnerSummaries.map((item) => (
                  <tr key={item.learner.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900">{item.learner.fullName}</p>
                      <p className="text-xs font-mono text-slate-500">{item.learner.lrn}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {item.learner.gradeLevel} · {item.learner.section}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{item.subjectsEncoded}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                      {item.genAvg !== null ? item.genAvg.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      <span
                        className={
                          item.status === 'Passed'
                            ? 'text-emerald-700'
                            : item.status === 'Failed'
                              ? 'text-rose-700'
                              : 'text-slate-500'
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
