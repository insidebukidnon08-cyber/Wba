import React, { useMemo, useState } from 'react';
import { exportObjectsToExcel } from '../lib/spreadsheet';
import { CalendarCheck, CheckCheck, Download, FileText, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { generateSf2Pdf } from '../lib/pdfGenerator';
import { GRADE_LEVELS, type AttendanceStatus } from '../types/sdms';

export function AttendanceModule() {
  const { hasRole } = useAuth();
  const { learners, attendance, schoolSettings, saveAttendanceBatch } = useData();
  const { notify } = useUiFeedback();

  const canRecord = hasRole('admin', 'school_head', 'registrar', 'teacher');
  const [tab, setTab] = useState<'daily' | 'monthly' | 'history'>(canRecord ? 'daily' : 'history');

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [gradeFilter, setGradeFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [selectedLearnerId, setSelectedLearnerId] = useState('');

  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const activeLearners = useMemo(() => {
    return learners.filter((l) => {
      if (l.enrollmentStatus === 'Archived') return false;
      if (gradeFilter !== 'All' && l.gradeLevel !== gradeFilter) return false;
      if (sectionFilter !== 'All' && l.section !== sectionFilter) return false;
      return true;
    });
  }, [learners, gradeFilter, sectionFilter]);

  const sections = useMemo(() => {
    return Array.from(new Set(learners.map((l) => l.section).filter(Boolean))).sort();
  }, [learners]);

  const getEffectiveStatus = (learnerId: string): AttendanceStatus => {
    if (draftStatuses[learnerId]) return draftStatuses[learnerId];
    const rec = attendance.find((a) => a.date === selectedDate && a.learnerId === learnerId);
    return rec?.status ?? 'Present';
  };

  const getEffectiveRemark = (learnerId: string): string => {
    if (draftRemarks[learnerId] !== undefined) return draftRemarks[learnerId];
    const rec = attendance.find((a) => a.date === selectedDate && a.learnerId === learnerId);
    return rec?.remarks ?? '';
  };

  const dailyCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    activeLearners.forEach((l) => {
      const st = getEffectiveStatus(l.id);
      if (st === 'Present') present += 1;
      else if (st === 'Absent') absent += 1;
      else if (st === 'Late') late += 1;
      else if (st === 'Excused') excused += 1;
    });
    return { present, absent, late, excused };
  }, [activeLearners, attendance, selectedDate, draftStatuses]);

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = { ...draftStatuses };
    activeLearners.forEach((l) => {
      next[l.id] = 'Present';
    });
    setDraftStatuses(next);
  };

  const handleSaveAttendance = async () => {
    if (activeLearners.length === 0) return;
    setSaving(true);
    try {
      await saveAttendanceBatch(
        activeLearners.map((l) => ({
          learner: l,
          date: selectedDate,
          status: getEffectiveStatus(l.id),
          remarks: getEffectiveRemark(l.id),
        })),
      );
      setDraftStatuses({});
      setDraftRemarks({});
      notify(`Saved attendance for ${activeLearners.length} learners on ${selectedDate}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save attendance.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportMonthlyExcel = async () => {
    const rows = activeLearners.map((l) => {
      const logs = attendance.filter((a) => a.learnerId === l.id && a.month === selectedMonth);
      return {
        LRN: l.lrn,
        Name: l.fullName,
        GradeLevel: l.gradeLevel,
        Section: l.section,
        Month: selectedMonth,
        Present: logs.filter((a) => a.status === 'Present').length,
        Absent: logs.filter((a) => a.status === 'Absent').length,
        Late: logs.filter((a) => a.status === 'Late').length,
        Excused: logs.filter((a) => a.status === 'Excused').length,
      };
    });
    await exportObjectsToExcel(rows, 'Monthly Attendance', `Attendance_${selectedMonth}.xlsx`);
    notify('Monthly attendance exported to Excel.', 'success');
  };

  const historyLearnerId = selectedLearnerId || activeLearners[0]?.id || '';
  const learnerLogs = useMemo(() => {
    return attendance
      .filter((a) => a.learnerId === historyLearnerId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, historyLearnerId]);

  return (
    <div className="space-y-5">
      {/* Header Tabs & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {canRecord && (
            <button
              type="button"
              onClick={() => setTab('daily')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'daily' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily Recording
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('monthly')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'monthly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly Summary
            </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Learner History
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {tab === 'daily' && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setDraftStatuses({});
                setDraftRemarks({});
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono"
            />
          )}
          {tab === 'monthly' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono"
            />
          )}
          {canRecord && (
            <>
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                <option value="All">All Grades</option>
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
            </>
          )}
        </div>
      </div>

      {tab === 'daily' && canRecord && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Present</p>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{dailyCounts.present}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Absent</p>
              <p className="text-2xl font-bold text-rose-700 tabular-nums mt-1">{dailyCounts.absent}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Late</p>
              <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">{dailyCounts.late}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Excused</p>
              <p className="text-2xl font-bold text-sky-700 tabular-nums mt-1">{dailyCounts.excused}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CalendarCheck className="w-4 h-4 text-[#064e3b]" />
                <span>Attendance Sheet · {selectedDate}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={markAllPresent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <CheckCheck className="w-4 h-4 text-emerald-700" />
                  Mark All Present
                </button>
                <button
                  type="button"
                  disabled={saving || activeLearners.length === 0}
                  onClick={() => void handleSaveAttendance()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Daily Attendance'}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Learner</th>
                    <th className="py-3 px-4">Grade &amp; Section</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeLearners.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-500">
                        No learners match the selected grade/section.
                      </td>
                    </tr>
                  ) : (
                    activeLearners.map((l) => {
                      const status = getEffectiveStatus(l.id);
                      return (
                        <tr key={l.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <p className="font-semibold text-slate-900">{l.fullName}</p>
                            <p className="text-xs font-mono text-slate-500">{l.lrn}</p>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">
                            {l.gradeLevel} · {l.section}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                              {(['Present', 'Absent', 'Late', 'Excused'] as AttendanceStatus[]).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => setDraftStatuses((p) => ({ ...p, [l.id]: st }))}
                                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                                    status === st
                                      ? st === 'Present'
                                        ? 'bg-emerald-600 text-white'
                                        : st === 'Absent'
                                          ? 'bg-rose-600 text-white'
                                          : st === 'Late'
                                            ? 'bg-amber-500 text-white'
                                            : 'bg-sky-600 text-white'
                                      : 'text-slate-600 hover:bg-white'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <input
                              type="text"
                              value={getEffectiveRemark(l.id)}
                              onChange={(e) => setDraftRemarks((p) => ({ ...p, [l.id]: e.target.value }))}
                              placeholder="Optional note..."
                              className="w-full max-w-xs px-2.5 py-1 text-xs rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'monthly' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Monthly Attendance Summary · {selectedMonth}</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExportMonthlyExcel()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Download className="w-4 h-4" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() =>
                  generateSf2Pdf(
                    activeLearners,
                    attendance,
                    schoolSettings,
                    selectedMonth,
                    gradeFilter === 'All' ? 'All Grades' : gradeFilter,
                    sectionFilter === 'All' ? '' : sectionFilter,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold"
              >
                <FileText className="w-4 h-4" />
                Printable SF2 PDF
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Learner</th>
                  <th className="py-3 px-4">Grade &amp; Section</th>
                  <th className="py-3 px-4 text-right">Present</th>
                  <th className="py-3 px-4 text-right">Absent</th>
                  <th className="py-3 px-4 text-right">Late</th>
                  <th className="py-3 px-4 text-right">Excused</th>
                  <th className="py-3 px-4 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeLearners.map((l) => {
                  const logs = attendance.filter((a) => a.learnerId === l.id && a.month === selectedMonth);
                  const present = logs.filter((a) => a.status === 'Present').length;
                  const absent = logs.filter((a) => a.status === 'Absent').length;
                  const late = logs.filter((a) => a.status === 'Late').length;
                  const excused = logs.filter((a) => a.status === 'Excused').length;
                  const rate = logs.length > 0 ? `${Math.round(((present + late) / logs.length) * 100)}%` : '—';
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-900">{l.fullName}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">{l.gradeLevel} · {l.section}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{present}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-700">{absent}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">{late}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-700">{excused}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{rate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              {canRecord ? 'Individual Learner Attendance History' : 'My Attendance History'}
            </h3>
            {canRecord ? (
              <select
                value={historyLearnerId}
                onChange={(e) => setSelectedLearnerId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs max-w-xs"
              >
                {activeLearners.map((l) => (
                  <option key={l.id} value={l.id}>{l.fullName} ({l.lrn})</option>
                ))}
              </select>
            ) : activeLearners[0] ? (
              <span className="text-xs font-medium text-slate-600">
                {activeLearners[0].fullName} · LRN {activeLearners[0].lrn}
              </span>
            ) : null}
          </div>

          {!canRecord && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">Present</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums">
                  {learnerLogs.filter((l) => l.status === 'Present').length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">Absent</p>
                <p className="text-lg font-bold text-rose-700 tabular-nums">
                  {learnerLogs.filter((l) => l.status === 'Absent').length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">Late</p>
                <p className="text-lg font-bold text-amber-700 tabular-nums">
                  {learnerLogs.filter((l) => l.status === 'Late').length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">Excused</p>
                <p className="text-lg font-bold text-sky-700 tabular-nums">
                  {learnerLogs.filter((l) => l.status === 'Excused').length}
                </p>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Remarks</th>
                  <th className="py-2.5 px-4">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {learnerLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500 text-xs">
                      No attendance logs found for this learner.
                    </td>
                  </tr>
                ) : (
                  learnerLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums">{log.date}</td>
                      <td className="py-2.5 px-4 font-semibold text-xs">{log.status}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{log.remarks || '—'}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">{log.recordedBy}</td>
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
