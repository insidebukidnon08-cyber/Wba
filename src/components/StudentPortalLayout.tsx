import React, { useMemo } from 'react';
import {
  FileSpreadsheet,
  GraduationCap,
  CalendarCheck,
  ClipboardCheck,
  HeartPulse,
  BookOpen,
  CalendarDays,
  LogOut,
  ArrowLeft,
  Home,
  ChevronRight,
  Sparkles,
  Calendar,
  Layers,
  ArrowUpRight,
  User,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { ModuleId } from '../types/sdms';

const WBA_LOGO = '/assets/aistudio/unnamed_fe90b3a2.webp';

interface StudentPortalLayoutProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  renderModule: () => React.ReactNode;
}

interface StudentToolCard {
  id: ModuleId;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  badgeBg: string;
  borderHover: string;
}

const STUDENT_TOOLS: StudentToolCard[] = [
  {
    id: 'sf9-generator',
    title: 'My SF9 Report Card',
    subtitle: 'View and download your official DepEd Form 138 / SF9 learner progress report card.',
    badge: 'Official Card',
    icon: FileSpreadsheet,
    accentBg: 'bg-sky-500/10 text-sky-600',
    badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
    borderHover: 'hover:border-sky-300',
  },
  {
    id: 'grades',
    title: 'My Subject Grades',
    subtitle: 'Review your Quarterly Marks (Q1 to Q4), final ratings, and subject remarks.',
    badge: 'Quarterly Marks',
    icon: GraduationCap,
    accentBg: 'bg-indigo-500/10 text-indigo-600',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    borderHover: 'hover:border-indigo-300',
  },
  {
    id: 'attendance',
    title: 'My Attendance Logs',
    subtitle: 'Track your daily attendance record, days present, tardiness, and monthly totals.',
    badge: 'Daily Log',
    icon: CalendarCheck,
    accentBg: 'bg-teal-500/10 text-teal-600',
    badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
    borderHover: 'hover:border-teal-300',
  },
  {
    id: 'remarks-requirements',
    title: 'My Requirements & Status',
    subtitle: 'Check the status of your submitted documents (PSA Birth Cert, SF10) and teacher remarks.',
    badge: 'Checklist',
    icon: ClipboardCheck,
    accentBg: 'bg-violet-500/10 text-violet-600',
    badgeBg: 'bg-violet-50 text-violet-700 border-violet-200',
    borderHover: 'hover:border-violet-300',
  },
  {
    id: 'health-nutrition',
    title: 'Health & Nutrition (SF8)',
    subtitle: 'Review your height, weight, Body Mass Index (BMI), and Height-for-Age health metrics.',
    badge: 'SF8 Health',
    icon: HeartPulse,
    accentBg: 'bg-emerald-500/10 text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderHover: 'hover:border-emerald-300',
  },
  {
    id: 'learning-resources',
    title: 'Learning Resources',
    subtitle: 'Download class lecture handouts, study modules, worksheets, and instructional materials.',
    badge: 'Handouts',
    icon: BookOpen,
    accentBg: 'bg-blue-500/10 text-blue-600',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    borderHover: 'hover:border-blue-300',
  },
  {
    id: 'school-calendar',
    title: 'School Calendar & Events',
    subtitle: 'Stay updated on quarterly exam dates, school holidays, and campus activities.',
    badge: 'Exams & Events',
    icon: CalendarDays,
    accentBg: 'bg-rose-500/10 text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    borderHover: 'hover:border-rose-300',
  },
];

export function StudentPortalLayout({
  activeModule,
  onSelectModule,
  renderModule,
}: StudentPortalLayoutProps) {
  const { userProfile, signOut } = useAuth();
  const { schoolSettings, learners, attendance, grades, requirements, healthRecords, calendarEvents } = useData();

  const isHome = activeModule === 'dashboard';

  // Identify linked learner
  const studentLearner = useMemo(() => {
    if (!userProfile) return learners[0] ?? null;
    if (userProfile.linkedLearnerId) {
      const match = learners.find((l) => l.id === userProfile.linkedLearnerId);
      if (match) return match;
    }
    // Fallback match by email or name
    const emailLower = userProfile.email.toLowerCase();
    const matchByEmail = learners.find(
      (l) => l.lrn === userProfile.employeeId || l.fullName.toLowerCase() === userProfile.displayName.toLowerCase(),
    );
    return matchByEmail ?? learners[0] ?? null;
  }, [userProfile, learners]);

  // Compute student stats
  const studentStats = useMemo(() => {
    const present = attendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const totalAtt = attendance.length;
    const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 100;

    const finals = grades
      .map((g) => g.finalRating)
      .filter((v): v is number => typeof v === 'number');
    const genAvg = finals.length > 0 ? finals.reduce((a, b) => a + b, 0) / finals.length : null;

    const pendingReqs = requirements.filter((r) => r.status === 'Pending').length;
    const latestHealth = [...healthRecords].sort((a, b) => b.monitoringDate.localeCompare(a.monitoringDate))[0] ?? null;

    const upcoming = [...calendarEvents]
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 3);

    return {
      present,
      totalAtt,
      attRate,
      genAvg,
      pendingReqs,
      latestHealth,
      upcoming,
    };
  }, [attendance, grades, requirements, healthRecords, calendarEvents]);

  const activeToolConfig = STUDENT_TOOLS.find((t) => t.id === activeModule);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans">
      {/* 1. TOP STUDENT PORTAL NAVIGATION BAR */}
      <header className="sticky top-0 z-30 bg-[#0f172a] text-white border-b border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand with Click-to-Home */}
          <button
            type="button"
            onClick={() => onSelectModule('dashboard')}
            className="flex items-center gap-3 text-left group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-sm border border-slate-700 group-hover:scale-105 transition-transform">
              <img
                src={schoolSettings.logoDataUrl || WBA_LOGO}
                alt="WBA Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white group-hover:text-sky-300 transition-colors">
                  WESTERN BUKIDNON ACADEMY
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-bold uppercase tracking-wider border border-sky-500/30">
                  Student Portal
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {schoolSettings.schoolName} · SY {schoolSettings.currentSchoolYear}
              </p>
            </div>
          </button>

          {/* Quick Tabs */}
          <nav className="hidden md:flex items-center gap-1.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onSelectModule('dashboard')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                isHome
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('sf9-generator')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'sf9-generator'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>SF9 Report Card</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('grades')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'grades'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>My Grades</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('attendance')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'attendance'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Attendance</span>
            </button>
          </nav>

          {/* Right Student Info & Sign Out */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-left">
              {studentLearner?.photoDataUrl ? (
                <img
                  src={studentLearner.photoDataUrl}
                  alt={studentLearner.fullName}
                  className="w-8 h-8 rounded-full object-cover border border-slate-600"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  {studentLearner ? studentLearner.fullName[0].toUpperCase() : 'S'}
                </div>
              )}
              <div className="hidden sm:block text-xs leading-tight">
                <p className="font-bold text-white truncate max-w-[130px]">
                  {studentLearner ? studentLearner.fullName : userProfile?.displayName || 'Learner'}
                </p>
                <p className="text-[10px] text-sky-400 font-mono truncate">
                  {studentLearner ? `LRN: ${studentLearner.lrn}` : 'Student'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-semibold transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN STUDENT PORTAL CONTENT */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {isHome ? (
          /* VIEW A: STUDENT HOME PORTAL */
          <div className="space-y-7 animate-in fade-in duration-200">
            {/* Student Welcome Banner */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f243a] text-white p-6 sm:p-8 shadow-xl border border-slate-800">
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 text-xs font-semibold border border-sky-400/30">
                    <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                    <span>Official Learner Portal · Western Bukidnon Academy</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                    Welcome back, {studentLearner ? studentLearner.firstName : userProfile?.displayName || 'Student'}!
                  </h1>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Access your official DepEd SF9 report card, subject grades, daily attendance records, and learning resources anytime.
                  </p>
                </div>

                {studentLearner && (
                  <div className="shrink-0 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 text-xs space-y-1.5 text-slate-200">
                    <p className="font-bold text-white text-sm">
                      {studentLearner.gradeLevel} - {studentLearner.section}
                    </p>
                    <p className="font-mono text-sky-300">LRN: {studentLearner.lrn}</p>
                    <p>Adviser: <strong>{studentLearner.adviserName || 'Class Adviser'}</strong></p>
                    <p>Status: <span className="text-emerald-400 font-semibold">{studentLearner.enrollmentStatus}</span></p>
                  </div>
                )}
              </div>

              {/* Decorative accent */}
              <div className="absolute -right-16 -bottom-16 w-64 h-64 rounded-full bg-sky-500/10 pointer-events-none blur-2xl" />
            </div>

            {/* Academic Highlight Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Attendance Rate
                  </p>
                  <p className="text-2xl font-extrabold text-teal-700 tabular-nums">
                    {studentStats.attRate !== null ? `${studentStats.attRate}%` : '100%'}
                  </p>
                  <p className="text-[11px] text-teal-600 font-medium">
                    {studentStats.present} days present logged
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <CalendarCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    General Average
                  </p>
                  <p className="text-2xl font-extrabold text-indigo-700 tabular-nums">
                    {studentStats.genAvg !== null ? studentStats.genAvg.toFixed(2) : '—'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {grades.length} learning areas recorded
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Requirements
                  </p>
                  <p className="text-2xl font-extrabold text-amber-700 tabular-nums">
                    {studentStats.pendingReqs}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {studentStats.pendingReqs === 0 ? 'All submitted' : 'Pending submissions'}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ClipboardCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Nutritional Status (BMI)
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-700">
                    {studentStats.latestHealth?.bmiStatus || 'Normal'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {studentStats.latestHealth
                      ? `BMI: ${studentStats.latestHealth.bmi.toFixed(1)} · ${studentStats.latestHealth.hfaStatus}`
                      : 'Annual health check'}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <HeartPulse className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Student Feature Card Tiles */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    My Student Academic Services
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any portal card to open full-screen report cards, grades, and records
                  </p>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                  <Layers className="w-3.5 h-3.5" />
                  <span>7 Student Services</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {STUDENT_TOOLS.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectModule(tool.id)}
                      className={`group relative text-left bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-200 hover:-translate-y-1 ${tool.borderHover} cursor-pointer flex flex-col justify-between space-y-5`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${tool.accentBg} transition-transform group-hover:scale-110`}>
                            <Icon className="w-6 h-6" />
                          </div>
                          <span className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${tool.badgeBg}`}>
                            {tool.badge}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-slate-900 group-hover:text-sky-700 transition-colors flex items-center gap-1.5">
                            <span>{tool.title}</span>
                            <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-sky-600" />
                          </h3>
                          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                            {tool.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-sky-700">
                        <span>Open Record</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Schedule & School Calendar Widget */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <CalendarDays className="w-4 h-4 text-sky-600" />
                  <span>School Calendar &amp; Examination Reminders</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectModule('school-calendar')}
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  View Full Calendar →
                </button>
              </div>

              {studentStats.upcoming.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No upcoming activities posted at this time.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {studentStats.upcoming.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-sky-700">{ev.startDate}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border text-[10px] text-slate-600 font-medium">
                          {ev.category}
                        </span>
                      </div>
                      <p className="font-bold text-slate-900 truncate">{ev.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{ev.location || 'WBA Campus'}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* VIEW B: FULL-WIDTH MODULE WORKSPACE WITH BACK-TO-HOME BAR */
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Top Workspace Header with Back to Home Button */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectModule('dashboard')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold border border-sky-200 transition-colors cursor-pointer group"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                  <span>Back to Student Home</span>
                </button>

                <div className="h-6 w-px bg-slate-200 hidden sm:block" />

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Student Home</span>
                  <span className="text-slate-300">/</span>
                  <span className="font-bold text-slate-800">
                    {activeToolConfig?.title || activeModule}
                  </span>
                </div>
              </div>

              {/* Quick Jump Switcher Pills */}
              <div className="flex items-center gap-1 overflow-x-auto text-xs py-1">
                {STUDENT_TOOLS.filter((t) => t.id !== activeModule).slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectModule(t.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] whitespace-nowrap transition-colors"
                  >
                    {t.badge}
                  </button>
                ))}
              </div>
            </div>

            {/* The Active Module rendered full-width */}
            <div className="w-full">
              {renderModule()}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
