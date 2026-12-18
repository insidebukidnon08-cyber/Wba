import React, { useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  Briefcase,
  Building2,
  ClipboardList,
  Plus,
  IdCard,
  CalendarCheck,
  FileSpreadsheet,
  DatabaseBackup,
  Sparkles,
  CalendarDays,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { GRADE_LEVELS, type ModuleId } from '../types/sdms';

interface DashboardModuleProps {
  onNavigate: (id: ModuleId) => void;
}

export function DashboardModule({ onNavigate }: DashboardModuleProps) {
  const { userProfile, hasRole } = useAuth();
  const {
    learners,
    personnel,
    attendance,
    grades,
    healthRecords,
    requirements,
    calendarEvents,
    auditLogs,
    schoolSettings,
    loadingData,
    seedSampleSchoolData,
  } = useData();
  const { notify } = useUiFeedback();
  const [seeding, setSeeding] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const activeLearners = learners.filter((l) => l.enrollmentStatus !== 'Archived');
    const male = activeLearners.filter((l) => l.gender === 'Male').length;
    const female = activeLearners.filter((l) => l.gender === 'Female').length;
    const teaching = personnel.filter((p) => p.category === 'Teaching' && p.status === 'Active').length;
    const nonTeaching = personnel.filter((p) => p.category === 'Non-Teaching' && p.status === 'Active').length;

    const todayAtt = attendance.filter((a) => a.date === today);
    const presentToday = todayAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const absentToday = todayAtt.filter((a) => a.status === 'Absent').length;
    const pendingReqs = requirements.filter((r) => r.status === 'Pending').length;

    return {
      totalLearners: activeLearners.length,
      male,
      female,
      teaching,
      nonTeaching,
      presentToday,
      absentToday,
      pendingReqs,
    };
  }, [learners, personnel, attendance, requirements, today]);

  const gradeDistribution = useMemo(() => {
    return GRADE_LEVELS.map((grade) => {
      const inGrade = learners.filter((l) => l.gradeLevel === grade && l.enrollmentStatus !== 'Archived');
      return {
        grade: grade === 'Kindergarten' ? 'Kinder' : grade.replace('Grade ', 'G'),
        male: inGrade.filter((l) => l.gender === 'Male').length,
        female: inGrade.filter((l) => l.gender === 'Female').length,
        total: inGrade.length,
      };
    });
  }, [learners]);

  const attendanceOverview = useMemo(() => {
    const datesMap = new Map<string, { present: number; absent: number; late: number }>();
    attendance.forEach((a) => {
      const cur = datesMap.get(a.date) ?? { present: 0, absent: 0, late: 0 };
      if (a.status === 'Present') cur.present += 1;
      else if (a.status === 'Absent') cur.absent += 1;
      else if (a.status === 'Late') cur.late += 1;
      datesMap.set(a.date, cur);
    });
    const sorted = Array.from(datesMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6);
    if (sorted.length === 0) {
      return [{ date: today, present: 0, absent: 0, late: 0 }];
    }
    return sorted.map(([date, counts]) => ({ date, ...counts }));
  }, [attendance, today]);

  const maxGradeCount = Math.max(1, ...gradeDistribution.map((g) => g.total));
  const maxAttCount = Math.max(1, ...attendanceOverview.map((d) => d.present + d.absent + d.late));

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleSchoolData();
      notify('Sample fictional school records loaded into database.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const kpiCards = [
    { label: 'Total Registered Learners', value: stats.totalLearners, icon: Users, accent: 'text-[#064e3b] bg-emerald-50' },
    { label: 'Total Male Learners', value: stats.male, icon: Users, accent: 'text-[#5b46f6] bg-violet-50' },
    { label: 'Total Female Learners', value: stats.female, icon: Users, accent: 'text-sky-700 bg-sky-50' },
    { label: 'Teaching Personnel', value: stats.teaching, icon: Briefcase, accent: 'text-slate-700 bg-slate-100' },
    { label: 'Non-Teaching Personnel', value: stats.nonTeaching, icon: Building2, accent: 'text-slate-700 bg-slate-100' },
    { label: 'Present Today', value: stats.presentToday, icon: UserCheck, accent: 'text-emerald-700 bg-emerald-50' },
    { label: 'Absent Today', value: stats.absentToday, icon: UserX, accent: 'text-rose-700 bg-rose-50' },
    { label: 'Pending Requirements', value: stats.pendingReqs, icon: ClipboardList, accent: 'text-amber-700 bg-amber-50' },
  ];

  const upcomingEvents = useMemo(
    () => [...calendarEvents].sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 5),
    [calendarEvents],
  );

  const isStudentOrParent = hasRole('student', 'parent');
  const myLearner = learners[0] ?? null;

  const studentStats = useMemo(() => {
    const present = attendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const totalAtt = attendance.length;
    const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : null;
    const finals = grades.map((g) => g.finalRating).filter((v): v is number => typeof v === 'number');
    const genAvg = finals.length > 0 ? finals.reduce((a, b) => a + b, 0) / finals.length : null;
    const pendingReq = requirements.filter((r) => r.status === 'Pending').length;
    const latestHealth = [...healthRecords].sort((a, b) => b.monitoringDate.localeCompare(a.monitoringDate))[0] ?? null;
    return { present, totalAtt, attRate, genAvg, pendingReq, latestHealth };
  }, [attendance, grades, requirements, healthRecords]);

  if (isStudentOrParent) {
    return (
      <div className="space-y-6">
        {/* Student Identity Banner */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {myLearner?.photoDataUrl ? (
              <img
                src={myLearner.photoDataUrl}
                alt={myLearner.fullName}
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <img
                src={schoolSettings.logoDataUrl || '/assets/aistudio/unnamed_fe90b3a2.webp'}
                alt={schoolSettings.schoolName}
                className="w-14 h-14 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
              />
            )}
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {myLearner ? myLearner.fullName : userProfile?.displayName ?? 'Student Portal'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
                {myLearner
                  ? `LRN: ${myLearner.lrn} · ${myLearner.gradeLevel} - ${myLearner.section}${myLearner.trackStrand ? ` · ${myLearner.trackStrand}` : ''} · SY ${schoolSettings.currentSchoolYear}`
                  : `${schoolSettings.schoolName} · SY ${schoolSettings.currentSchoolYear}`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              My Attendance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('grades')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white text-xs font-semibold transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              My Grades
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sf9-generator')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
            >
              SF9 Report Card
            </button>
          </div>
        </div>

        {!myLearner ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-sm text-amber-900">
            Your portal account is active, but it has not been linked to a Learner profile yet. Please ask your School Administrator to link your Learner record in User &amp; System Admin so your attendance and grades appear here.
          </div>
        ) : (
          <>
            {/* 4 Student KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
                <p className="text-xs font-medium text-slate-500">My Attendance Rate</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {studentStats.attRate !== null ? `${studentStats.attRate}%` : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {studentStats.present} / {studentStats.totalAtt} days logged
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
                <p className="text-xs font-medium text-slate-500">My General Average</p>
                <p className="text-2xl font-bold text-[#5b46f6] mt-1 tabular-nums">
                  {studentStats.genAvg !== null ? studentStats.genAvg.toFixed(2) : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-1">{grades.length} subject(s) recorded</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
                <p className="text-xs font-medium text-slate-500">Pending Requirements</p>
                <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{studentStats.pendingReq}</p>
                <p className="text-xs text-slate-500 mt-1">{requirements.length} total checklist items</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
                <p className="text-xs font-medium text-slate-500">Health &amp; Nutrition (BMI)</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {studentStats.latestHealth ? studentStats.latestHealth.bmiStatus : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {studentStats.latestHealth ? `BMI ${studentStats.latestHealth.bmi.toFixed(1)} · ${studentStats.latestHealth.hfaStatus}` : 'No measurement yet'}
                </p>
              </div>
            </div>

            {/* Student Detail Grids */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">My Grades Overview</h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('grades')}
                    className="text-xs font-semibold text-[#5b46f6] hover:underline"
                  >
                    View Full Grades
                  </button>
                </div>
                {grades.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No grades encoded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {grades.slice(0, 8).map((g) => (
                      <div key={g.id} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                        <span className="font-semibold text-slate-800">{g.subject}</span>
                        <div className="flex items-center gap-4 font-mono">
                          <span className="text-slate-500">
                            Q1:{g.q1 ?? '—'} · Q2:{g.q2 ?? '—'} · Q3:{g.q3 ?? '—'} · Q4:{g.q4 ?? '—'}
                          </span>
                          <span className="font-bold text-slate-900 w-12 text-right">
                            {g.finalRating !== null ? g.finalRating.toFixed(1) : '—'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">Recent Attendance &amp; Events</h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('attendance')}
                    className="text-xs font-semibold text-[#064e3b] hover:underline"
                  >
                    View History
                  </button>
                </div>
                {attendance.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No attendance logs recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {[...attendance]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 5)
                      .map((a) => (
                        <div key={a.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
                          <span className="font-mono text-slate-700">{a.date}</span>
                          <span
                            className={`font-semibold ${
                              a.status === 'Present'
                                ? 'text-emerald-700'
                                : a.status === 'Absent'
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {a.status}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
                {upcomingEvents.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Upcoming School Events</p>
                    {upcomingEvents.slice(0, 3).map((ev) => (
                      <div key={ev.id} className="text-xs flex items-center justify-between text-slate-700">
                        <span className="font-medium truncate">{ev.title}</span>
                        <span className="font-mono text-slate-500 shrink-0 ml-2">{ev.startDate}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Sample Loader */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={schoolSettings.logoDataUrl || '/assets/aistudio/unnamed_fe90b3a2.webp'}
            alt={schoolSettings.schoolName}
            className="w-12 h-12 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
              Welcome back, {userProfile?.displayName ?? 'User'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
              {schoolSettings.schoolName} · Principal: {schoolSettings.schoolHeadName} · SY {schoolSettings.currentSchoolYear} (Kindergarten – Senior High)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {hasRole('admin', 'registrar', 'school_head') && learners.length === 0 && !loadingData && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Loading Sample Data...' : 'Load Sample School Data'}
            </button>
          )}
          {hasRole('admin', 'registrar', 'school_head') && (
            <button
              type="button"
              onClick={() => onNavigate('learners')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Enroll Learner
            </button>
          )}
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 truncate">{card.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{card.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions Strip (for Staff) */}
      {hasRole('admin', 'school_head', 'registrar', 'teacher') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Quick Actions</p>
          <div className="flex flex-wrap gap-2.5">
            {hasRole('admin', 'registrar', 'school_head') && (
              <button
                type="button"
                onClick={() => onNavigate('id-generator')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
              >
                <IdCard className="w-4 h-4 text-[#5b46f6]" />
                Generate Learner IDs
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <CalendarCheck className="w-4 h-4 text-emerald-700" />
              Record Daily Attendance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sf9-generator')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-sky-700" />
              Print SF9 Report Card
            </button>
            <button
              type="button"
              onClick={() => onNavigate('school-forms')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <ClipboardList className="w-4 h-4 text-amber-700" />
              School Forms (SF1–SF10)
            </button>
            {hasRole('admin') && (
              <button
                type="button"
                onClick={() => onNavigate('backup-restore')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
              >
                <DatabaseBackup className="w-4 h-4 text-slate-700" />
                Backup Database
              </button>
            )}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Overview Chart */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Attendance Overview</h3>
              <p className="text-xs text-slate-500">Recent daily attendance breakdown</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" /> Present
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> Late
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Absent
              </span>
            </div>
          </div>
          <div className="h-56 flex items-end justify-around gap-3 pt-4 border-b border-slate-100 pb-2">
            {attendanceOverview.map((d) => {
              const pH = Math.round((d.present / maxAttCount) * 140);
              const lH = Math.round((d.late / maxAttCount) * 140);
              const aH = Math.round((d.absent / maxAttCount) * 140);
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <div className="w-full max-w-[42px] h-[144px] flex flex-col justify-end gap-0.5">
                    {aH > 0 && <div style={{ height: `${Math.max(4, aH)}px` }} className="w-full bg-rose-500 rounded-t-sm" title={`Absent: ${d.absent}`} />}
                    {lH > 0 && <div style={{ height: `${Math.max(4, lH)}px` }} className="w-full bg-amber-500" title={`Late: ${d.late}`} />}
                    {pH > 0 && <div style={{ height: `${Math.max(4, pH)}px` }} className="w-full bg-emerald-600 rounded-b-sm" title={`Present: ${d.present}`} />}
                    {pH === 0 && lH === 0 && aH === 0 && <div className="w-full h-1 bg-slate-200 rounded" />}
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 truncate tabular-nums">{d.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Learner Population by Grade Level */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Learner Population by Grade Level</h3>
              <p className="text-xs text-slate-500">Male and Female enrollment distribution</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#5b46f6]" /> Male
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" /> Female
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            {gradeDistribution.map((row) => (
              <div key={row.grade} className="flex items-center gap-2.5">
                <span className="w-12 text-xs font-mono font-semibold text-slate-700 tabular-nums shrink-0">{row.grade}</span>
                <div className="flex-1 h-5 bg-slate-100 rounded-md overflow-hidden flex">
                  <div
                    style={{ width: `${(row.male / maxGradeCount) * 100}%` }}
                    className="bg-[#5b46f6] h-full transition-all"
                    title={`Male: ${row.male}`}
                  />
                  <div
                    style={{ width: `${(row.female / maxGradeCount) * 100}%` }}
                    className="bg-sky-500 h-full transition-all"
                    title={`Female: ${row.female}`}
                  />
                </div>
                <span className="w-16 text-right text-[11px] font-mono text-slate-600 tabular-nums shrink-0">
                  {row.total} ({row.male}M/{row.female}F)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Activities & Upcoming School Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Recent System Activities</h3>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No activity logs recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{log.details || log.action}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {log.module} · {log.actorEmail}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">{log.action}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Upcoming School Events</h3>
            <button
              type="button"
              onClick={() => onNavigate('school-calendar')}
              className="text-xs font-semibold text-[#5b46f6] hover:underline"
            >
              View Calendar
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No scheduled school events yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="py-3 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#064e3b] flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">{ev.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {ev.category} · {ev.startDate} · {ev.location || 'School Campus'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
