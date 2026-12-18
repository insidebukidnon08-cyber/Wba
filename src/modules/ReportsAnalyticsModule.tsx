import React, { useMemo, useState } from 'react';
import { exportObjectsToExcel } from '../lib/spreadsheet';
import { BarChart3, Download, FileText } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { generateTableReportPdf } from '../lib/pdfGenerator';
import { GRADE_LEVELS } from '../types/sdms';

type ReportTab = 'population' | 'attendance' | 'academics' | 'nutrition' | 'requirements';

export function ReportsAnalyticsModule() {
  const { learners, attendance, grades, healthRecords, requirements, schoolSettings } = useData();
  const { notify } = useUiFeedback();
  const [tab, setTab] = useState<ReportTab>('population');

  const activeLearners = useMemo(
    () => learners.filter((l) => l.enrollmentStatus !== 'Archived'),
    [learners],
  );

  const populationRows = useMemo(() => {
    return GRADE_LEVELS.map((grade) => {
      const list = activeLearners.filter((l) => l.gradeLevel === grade);
      const male = list.filter((l) => l.gender === 'Male').length;
      const female = list.filter((l) => l.gender === 'Female').length;
      const enrolled = list.filter((l) => l.enrollmentStatus === 'Enrolled').length;
      const pending = list.filter((l) => l.enrollmentStatus === 'Pending').length;
      return { grade, male, female, total: list.length, enrolled, pending };
    });
  }, [activeLearners]);

  const attendanceRows = useMemo(() => {
    return GRADE_LEVELS.map((grade) => {
      const logs = attendance.filter((a) => a.gradeLevel === grade);
      const present = logs.filter((a) => a.status === 'Present').length;
      const absent = logs.filter((a) => a.status === 'Absent').length;
      const late = logs.filter((a) => a.status === 'Late').length;
      const excused = logs.filter((a) => a.status === 'Excused').length;
      const total = logs.length;
      const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
      return { grade, present, absent, late, excused, total, rate };
    });
  }, [attendance]);

  const academicRows = useMemo(() => {
    return GRADE_LEVELS.map((grade) => {
      const gList = grades.filter((g) => g.gradeLevel === grade && g.finalRating !== null);
      const passed = gList.filter((g) => g.remarks === 'Passed').length;
      const failed = gList.filter((g) => g.remarks === 'Failed').length;
      const avg = gList.length > 0 ? gList.reduce((s, g) => s + (g.finalRating ?? 0), 0) / gList.length : 0;
      return { grade, encoded: gList.length, passed, failed, avg };
    });
  }, [grades]);

  const nutritionStats = useMemo(() => {
    const categories = ['Severely Wasted', 'Wasted', 'Normal', 'Overweight', 'Obese'] as const;
    return categories.map((cat) => ({
      category: cat,
      count: healthRecords.filter((h) => h.bmiStatus === cat).length,
    }));
  }, [healthRecords]);

  const reqRows = useMemo(() => {
    return GRADE_LEVELS.map((grade) => {
      const list = requirements.filter((r) => r.gradeLevel === grade);
      const submitted = list.filter((r) => r.status === 'Submitted').length;
      const pending = list.filter((r) => r.status === 'Pending').length;
      const pct = list.length > 0 ? Math.round((submitted / list.length) * 100) : 0;
      return { grade, total: list.length, submitted, pending, pct };
    });
  }, [requirements]);

  const exportCurrentExcel = async () => {
    let data: Record<string, unknown>[] = [];
    if (tab === 'population') data = populationRows;
    else if (tab === 'attendance') data = attendanceRows;
    else if (tab === 'academics') data = academicRows;
    else if (tab === 'nutrition') data = nutritionStats;
    else data = reqRows;

    await exportObjectsToExcel(data, tab, `SDMS_${tab}_Report_${schoolSettings.currentSchoolYear}.xlsx`);
    notify(`Exported ${tab} analytics to Excel.`, 'success');
  };

  const exportCurrentPdf = () => {
    if (tab === 'population') {
      generateTableReportPdf(
        'Learner Population & Gender Distribution Report',
        `School Year ${schoolSettings.currentSchoolYear}`,
        ['Grade Level', 'Male', 'Female', 'Total', 'Enrolled', 'Pending'],
        populationRows.map((r) => [r.grade, r.male, r.female, r.total, r.enrolled, r.pending]),
        schoolSettings,
        `Population_Report_${schoolSettings.currentSchoolYear}.pdf`,
      );
    } else if (tab === 'attendance') {
      generateTableReportPdf(
        'School Attendance Analytics Report',
        `School Year ${schoolSettings.currentSchoolYear}`,
        ['Grade Level', 'Present', 'Absent', 'Late', 'Excused', 'Total Logs', 'Rate %'],
        attendanceRows.map((r) => [r.grade, r.present, r.absent, r.late, r.excused, r.total, `${r.rate}%`]),
        schoolSettings,
        `Attendance_Analytics_${schoolSettings.currentSchoolYear}.pdf`,
      );
    } else if (tab === 'academics') {
      generateTableReportPdf(
        'Academic Performance Report',
        `School Year ${schoolSettings.currentSchoolYear}`,
        ['Grade Level', 'Graded Subjects', 'Passed', 'Failed', 'Mean Final Grade'],
        academicRows.map((r) => [r.grade, r.encoded, r.passed, r.failed, r.avg.toFixed(2)]),
        schoolSettings,
        `Academic_Performance_${schoolSettings.currentSchoolYear}.pdf`,
      );
    } else if (tab === 'nutrition') {
      generateTableReportPdf(
        'BMI & Nutritional Status Report',
        `School Year ${schoolSettings.currentSchoolYear}`,
        ['BMI Category', 'Learner Count'],
        nutritionStats.map((r) => [r.category, r.count]),
        schoolSettings,
        `Nutrition_Report_${schoolSettings.currentSchoolYear}.pdf`,
      );
    } else {
      generateTableReportPdf(
        'Requirements Completion Report',
        `School Year ${schoolSettings.currentSchoolYear}`,
        ['Grade Level', 'Total Checked', 'Submitted', 'Pending', 'Completion %'],
        reqRows.map((r) => [r.grade, r.total, r.submitted, r.pending, `${r.pct}%`]),
        schoolSettings,
        `Requirements_Report_${schoolSettings.currentSchoolYear}.pdf`,
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'population', label: 'Population & Gender' },
            { id: 'attendance', label: 'Attendance Analytics' },
            { id: 'academics', label: 'Academic Performance' },
            { id: 'nutrition', label: 'BMI & HFA Nutrition' },
            { id: 'requirements', label: 'Requirements Completion' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ReportTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-[#5b46f6] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => void exportCurrentExcel()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={exportCurrentPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold transition-colors"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Report Content */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <BarChart3 className="w-5 h-5 text-[#5b46f6]" />
          <span>
            {tab === 'population' && 'Learner Population & Enrollment Statistics'}
            {tab === 'attendance' && 'Attendance Rate & Daily Breakdown'}
            {tab === 'academics' && 'Academic Performance by Grade Level'}
            {tab === 'nutrition' && 'Nutritional Status Distribution (WHO BMI-for-Age)'}
            {tab === 'requirements' && 'Learner Requirements Completion Status'}
          </span>
        </h2>

        {tab === 'population' && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Grade Level</th>
                  <th className="py-3 px-4 text-right">Male</th>
                  <th className="py-3 px-4 text-right">Female</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Enrolled</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {populationRows.map((r) => (
                  <tr key={r.grade} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.grade}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5b46f6]">{r.male}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-600">{r.female}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">{r.total}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{r.enrolled}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-600">{r.pending}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'attendance' && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Grade Level</th>
                  <th className="py-3 px-4 text-right">Present</th>
                  <th className="py-3 px-4 text-right">Absent</th>
                  <th className="py-3 px-4 text-right">Late</th>
                  <th className="py-3 px-4 text-right">Excused</th>
                  <th className="py-3 px-4 text-right">Attendance Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceRows.map((r) => (
                  <tr key={r.grade} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.grade}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{r.present}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-600">{r.absent}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-600">{r.late}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-600">{r.excused}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">{r.rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'academics' && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Grade Level</th>
                  <th className="py-3 px-4 text-right">Completed Subject Grades</th>
                  <th className="py-3 px-4 text-right">Passed</th>
                  <th className="py-3 px-4 text-right">Failed</th>
                  <th className="py-3 px-4 text-right">Mean Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {academicRows.map((r) => (
                  <tr key={r.grade} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.grade}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">{r.encoded}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{r.passed}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-600">{r.failed}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">{r.avg ? r.avg.toFixed(2) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'nutrition' && (
          <div className="space-y-3">
            {nutritionStats.map((item) => {
              const pct = healthRecords.length > 0 ? Math.round((item.count / healthRecords.length) * 100) : 0;
              return (
                <div key={item.category} className="border border-slate-200 rounded-xl bg-slate-50/50 p-3.5 space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-900">{item.category}</span>
                    <span className="font-mono tabular-nums text-slate-600">{item.count} learners ({pct}%)</span>
                  </div>
                  <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full ${
                        item.category === 'Normal'
                          ? 'bg-emerald-600'
                          : item.category === 'Overweight' || item.category === 'Wasted'
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'requirements' && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Grade Level</th>
                  <th className="py-3 px-4 text-right">Checked</th>
                  <th className="py-3 px-4 text-right">Submitted</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Completion Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reqRows.map((r) => (
                  <tr key={r.grade} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.grade}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">{r.total}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{r.submitted}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-600">{r.pending}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
