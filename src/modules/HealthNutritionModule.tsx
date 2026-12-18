import React, { useMemo, useState } from 'react';
import { exportObjectsToExcel } from '../lib/spreadsheet';
import { Download, FileText, HeartPulse, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { calculateAgeYears, calculateBmiAndHfa } from '../lib/whoStandards';
import { generateSf8Pdf } from '../lib/pdfGenerator';
import { GRADE_LEVELS } from '../types/sdms';

export function HealthNutritionModule() {
  const { hasRole } = useAuth();
  const { learners, healthRecords, schoolSettings, saveHealthRecord } = useData();
  const { notify } = useUiFeedback();

  const canRecord = hasRole('admin', 'school_head', 'teacher');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [learnerId, setLearnerId] = useState('');
  const [heightCm, setHeightCm] = useState('158');
  const [weightKg, setWeightKg] = useState('49');
  const [monitoringDate, setMonitoringDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => Array.from(new Set(learners.map((l) => l.section).filter(Boolean))).sort(), [learners]);

  const activeLearners = useMemo(() => {
    return learners.filter((l) => {
      if (l.enrollmentStatus === 'Archived') return false;
      if (gradeFilter !== 'All' && l.gradeLevel !== gradeFilter) return false;
      if (sectionFilter !== 'All' && l.section !== sectionFilter) return false;
      return true;
    });
  }, [learners, gradeFilter, sectionFilter]);

  const selectedLearner = useMemo(() => {
    return activeLearners.find((l) => l.id === learnerId) ?? activeLearners[0] ?? null;
  }, [activeLearners, learnerId]);

  const previewCalc = useMemo(() => {
    if (!selectedLearner) return null;
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!h || !w || h < 50 || w < 10) return null;
    const age = calculateAgeYears(selectedLearner.dateOfBirth, monitoringDate);
    return {
      age,
      ...calculateBmiAndHfa(h, w, age, selectedLearner.gender),
    };
  }, [selectedLearner, heightCm, weightKg, monitoringDate]);

  const filteredRecords = useMemo(() => {
    const ids = new Set(activeLearners.map((l) => l.id));
    return healthRecords
      .filter((h) => ids.has(h.learnerId))
      .sort((a, b) => b.monitoringDate.localeCompare(a.monitoringDate));
  }, [healthRecords, activeLearners]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLearner) return;
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (Number.isNaN(h) || h < 50 || h > 250 || Number.isNaN(w) || w < 10 || w > 250) {
      notify('Please enter valid height (50–250 cm) and weight (10–250 kg).', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveHealthRecord(selectedLearner, h, w, monitoringDate, notes.trim());
      setNotes('');
      notify(`Recorded BMI & HFA measurement for ${selectedLearner.fullName}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save health record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = async () => {
    const rows = filteredRecords.map((r) => ({
      LRN: r.lrn,
      LearnerName: r.learnerName,
      Gender: r.gender,
      AgeYears: r.ageYears,
      GradeLevel: r.gradeLevel,
      Section: r.section,
      HeightCm: r.heightCm,
      WeightKg: r.weightKg,
      BMI: r.bmi,
      BMIStatus: r.bmiStatus,
      HFAStatus: r.hfaStatus,
      MonitoringDate: r.monitoringDate,
      Notes: r.notes,
    }));
    await exportObjectsToExcel(rows, 'BMI_HFA', `BMI_HFA_Monitoring_${schoolSettings.currentSchoolYear}.xlsx`);
    notify('Nutrition monitoring report exported to Excel.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Record Form */}
      {canRecord && (
        <form onSubmit={(e) => void handleRecord(e)} className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-[#064e3b]" />
              Record BMI &amp; Height-for-Age (WHO Reference Standards)
            </h2>
            {previewCalc && (
              <div className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 tabular-nums">
                Age: <strong>{previewCalc.age}</strong> · BMI: <strong>{previewCalc.bmi.toFixed(2)}</strong> ({previewCalc.bmiStatus}) · HFA: <strong>{previewCalc.hfaStatus}</strong>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">Learner *</label>
              <select
                value={selectedLearner?.id ?? ''}
                onChange={(e) => setLearnerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                {activeLearners.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.fullName} ({l.gradeLevel} - {l.section})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Height (cm) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Weight (kg) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Monitoring Date *</label>
              <input
                type="date"
                required
                value={monitoringDate}
                onChange={(e) => setMonitoringDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving || !selectedLearner}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Measurement'}
              </button>
            </div>
          </div>

          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional health observation or feeding program note..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
            />
          </div>
        </form>
      )}

      {/* Historical Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {canRecord ? (
              <>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <option value="All">All Grades</option>
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <option value="All">All Sections</option>
                  {sections.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </>
            ) : (
              <span className="text-sm font-bold text-slate-900">My Health &amp; Nutrition Records</span>
            )}
          </div>

          <div className="flex items-center gap-2">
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
              onClick={() =>
                generateSf8Pdf(
                  filteredRecords,
                  schoolSettings,
                  schoolSettings.currentSchoolYear,
                  gradeFilter === 'All' ? 'All' : gradeFilter,
                  sectionFilter === 'All' ? 'All' : sectionFilter,
                  activeLearners,
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white text-xs font-semibold"
            >
              <FileText className="w-4 h-4" />
              Print SF8 PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Learner</th>
                <th className="py-3 px-4">Grade &amp; Section</th>
                <th className="py-3 px-3 text-right">Height</th>
                <th className="py-3 px-3 text-right">Weight</th>
                <th className="py-3 px-3 text-right">BMI</th>
                <th className="py-3 px-4">BMI Classification</th>
                <th className="py-3 px-4">Height-for-Age (HFA)</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 text-xs">
                    No health &amp; nutrition records recorded yet.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900">{r.learnerName}</p>
                      <p className="text-xs font-mono text-slate-500">{r.gender} · {r.ageYears} yrs</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{r.gradeLevel} · {r.section}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.heightCm.toFixed(1)} cm</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.weightKg.toFixed(1)} kg</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">{r.bmi.toFixed(2)}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      <span
                        className={
                          r.bmiStatus === 'Normal'
                            ? 'text-emerald-700'
                            : r.bmiStatus === 'Overweight' || r.bmiStatus === 'Wasted'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }
                      >
                        {r.bmiStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      <span className={r.hfaStatus === 'Normal' || r.hfaStatus === 'Tall' ? 'text-emerald-700' : 'text-amber-700'}>
                        {r.hfaStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums">{r.monitoringDate}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
