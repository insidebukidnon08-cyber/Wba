import React, { useMemo } from 'react';
import {
  Users,
  GraduationCap,
  CalendarCheck,
  FileSpreadsheet,
  Award,
  ClipboardCheck,
  FolderKanban,
  BookOpen,
  CalendarDays,
  LogOut,
  ArrowLeft,
  Home,
  ChevronRight,
  Clock,
  Sparkles,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { ModuleId } from '../types/sdms';

const WBA_LOGO = '/assets/aistudio/unnamed_fe90b3a2.webp';

interface TeacherPortalLayoutProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  renderModule: () => React.ReactNode;
}

interface TeacherToolCard {
  id: ModuleId;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  accentText: string;
  badgeBg: string;
  borderHover: string;
}

const TEACHER_TOOLS: TeacherToolCard[] = [
  {
    id: 'learners',
    title: 'Learner Registry',
    subtitle: 'View and manage learners assigned to your advisory and subject classes.',
    badge: 'Class Roster',
    icon: Users,
    accentBg: 'bg-emerald-500/10 text-emerald-600',
    accentText: 'text-emerald-700',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderHover: 'hover:border-emerald-300',
  },
  {
    id: 'grades',
    title: 'Grade Center',
    subtitle: 'Encode Quarter 1 to Quarter 4 subject ratings, compute general averages, and track honors.',
    badge: 'Grading Sheets',
    icon: GraduationCap,
    accentBg: 'bg-indigo-500/10 text-indigo-600',
    accentText: 'text-indigo-700',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    borderHover: 'hover:border-indigo-300',
  },
  {
    id: 'attendance',
    title: 'Daily Attendance',
    subtitle: 'Record and track daily attendance (Present, Late, Absent, Excused) with monthly totals.',
    badge: 'Daily Tracker',
    icon: CalendarCheck,
    accentBg: 'bg-teal-500/10 text-teal-600',
    accentText: 'text-teal-700',
    badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
    borderHover: 'hover:border-teal-300',
  },
  {
    id: 'sf9-generator',
    title: 'SF9 Learner Progress Card',
    subtitle: 'Generate and print official DepEd Form 138 / SF9 progress report cards with core values.',
    badge: 'DepEd SF9',
    icon: FileSpreadsheet,
    accentBg: 'bg-sky-500/10 text-sky-600',
    accentText: 'text-sky-700',
    badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
    borderHover: 'hover:border-sky-300',
  },
  {
    id: 'certificate-generator',
    title: 'Certificate Generator',
    subtitle: 'Create awards, recognition certificates, and academic honors with custom templates.',
    badge: 'Awards & Honors',
    icon: Award,
    accentBg: 'bg-amber-500/10 text-amber-600',
    accentText: 'text-amber-700',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
    borderHover: 'hover:border-amber-300',
  },
  {
    id: 'remarks-requirements',
    title: 'Remarks & Requirements',
    subtitle: 'Track student document submissions (PSA Birth Cert, SF10) and record teacher observations.',
    badge: 'Checklist',
    icon: ClipboardCheck,
    accentBg: 'bg-violet-500/10 text-violet-600',
    accentText: 'text-violet-700',
    badgeBg: 'bg-violet-50 text-violet-700 border-violet-200',
    borderHover: 'hover:border-violet-300',
  },
  {
    id: 'school-forms',
    title: 'School Forms (SF1–SF10)',
    subtitle: 'Generate official DepEd school registers, daily attendance summaries, and promotion records.',
    badge: 'Official Forms',
    icon: FolderKanban,
    accentBg: 'bg-slate-500/10 text-slate-700',
    accentText: 'text-slate-800',
    badgeBg: 'bg-slate-50 text-slate-700 border-slate-200',
    borderHover: 'hover:border-slate-300',
  },
  {
    id: 'learning-resources',
    title: 'Learning Resources',
    subtitle: 'Upload and access instructional lesson plans, modules, handouts, and reference materials.',
    badge: 'Modules & Handouts',
    icon: BookOpen,
    accentBg: 'bg-blue-500/10 text-blue-600',
    accentText: 'text-blue-700',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    borderHover: 'hover:border-blue-300',
  },
  {
    id: 'school-calendar',
    title: 'School Calendar & Events',
    subtitle: 'View upcoming periodic examination schedules, school activities, and academic milestones.',
    badge: 'Calendar',
    icon: CalendarDays,
    accentBg: 'bg-rose-500/10 text-rose-600',
    accentText: 'text-rose-700',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    borderHover: 'hover:border-rose-300',
  },
];

export function TeacherPortalLayout({
  activeModule,
  onSelectModule,
  renderModule,
}: TeacherPortalLayoutProps) {
  const { userProfile, signOut } = useAuth();
  const { schoolSettings, learners, attendance, grades, calendarEvents, teacherAssignments } = useData();

  const isHome = activeModule === 'dashboard';

  // Compute teacher-specific stats
  const teacherStats = useMemo(() => {
    const teacherEmailLower = (userProfile?.email ?? '').toLowerCase();
    const myAssignments = teacherAssignments.filter(
      (a) => a.teacherEmail.toLowerCase() === teacherEmailLower,
    );

    const assignedIds = new Set<string>();
    myAssignments.forEach((a) => a.learnerIds.forEach((id) => assignedIds.add(id)));

    // Learners assigned either by explicit IDs or by advisory section
    const myLearners = learners.filter(
      (l) =>
        assignedIds.has(l.id) ||
        (userProfile?.assignedGrade &&
          l.gradeLevel === userProfile.assignedGrade &&
          (!userProfile.assignedSection || l.section.toLowerCase() === userProfile.assignedSection.toLowerCase())),
    );

    const effectiveLearners = myLearners.length > 0 ? myLearners : learners;
    const effectiveIds = new Set(effectiveLearners.map((l) => l.id));

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayAtt = attendance.filter((a) => a.date === todayStr && effectiveIds.has(a.learnerId));
    const presentToday = todayAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;

    const myGrades = grades.filter((g) => effectiveIds.has(g.learnerId));
    const encodedGrades = myGrades.filter((g) => g.finalRating !== null && g.finalRating !== undefined).length;

    const upcoming = [...calendarEvents]
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 3);

    return {
      learnerCount: effectiveLearners.length,
      presentToday,
      todayTotal: todayAtt.length,
      encodedGrades,
      totalGradeRecords: myGrades.length,
      upcomingEvents: upcoming,
      assignments: myAssignments,
    };
  }, [userProfile, teacherAssignments, learners, attendance, grades, calendarEvents]);

  const activeToolConfig = TEACHER_TOOLS.find((t) => t.id === activeModule);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans">
      {/* 1. TOP TEACHER PORTAL NAVIGATION BAR */}
      <header className="sticky top-0 z-30 bg-[#064e3b] text-white border-b border-emerald-950/40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Info with Click-to-Home */}
          <button
            type="button"
            onClick={() => onSelectModule('dashboard')}
            className="flex items-center gap-3 text-left group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-sm border border-emerald-600/30 group-hover:scale-105 transition-transform">
              <img
                src={schoolSettings.logoDataUrl || WBA_LOGO}
                alt="WBA Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white group-hover:text-emerald-200 transition-colors">
                  WESTERN BUKIDNON ACADEMY
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30">
                  Teacher Portal
                </span>
              </div>
              <p className="text-[11px] text-emerald-200/90 truncate">
                {schoolSettings.schoolName} · SY {schoolSettings.currentSchoolYear}
              </p>
            </div>
          </button>

          {/* Quick Home and Tool Tabs */}
          <nav className="hidden lg:flex items-center gap-1.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onSelectModule('dashboard')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                isHome
                  ? 'bg-emerald-700/80 text-white shadow-xs'
                  : 'text-emerald-100/90 hover:bg-emerald-700/40 hover:text-white'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('learners')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'learners'
                  ? 'bg-emerald-700/80 text-white shadow-xs'
                  : 'text-emerald-100/90 hover:bg-emerald-700/40 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Learners</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('grades')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'grades'
                  ? 'bg-emerald-700/80 text-white shadow-xs'
                  : 'text-emerald-100/90 hover:bg-emerald-700/40 hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Grades</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('attendance')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'attendance'
                  ? 'bg-emerald-700/80 text-white shadow-xs'
                  : 'text-emerald-100/90 hover:bg-emerald-700/40 hover:text-white'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('sf9-generator')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'sf9-generator'
                  ? 'bg-emerald-700/80 text-white shadow-xs'
                  : 'text-emerald-100/90 hover:bg-emerald-700/40 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>SF9</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('certificate-generator')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors ${
                activeModule === 'certificate-generator'
                  ? 'bg-emerald-700/80 text-white shadow-xs'
                  : 'text-emerald-100/90 hover:bg-emerald-700/40 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Certificates</span>
            </button>
          </nav>

          {/* Right User Controls */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Teacher Profile Chip */}
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-emerald-900/60 border border-emerald-700/40 text-left">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                {userProfile?.displayName ? userProfile.displayName[0].toUpperCase() : 'T'}
              </div>
              <div className="hidden sm:block text-xs leading-tight">
                <p className="font-bold text-white truncate max-w-[140px]">
                  {userProfile?.displayName || 'Faculty Teacher'}
                </p>
                <p className="text-[10px] text-emerald-200 truncate">
                  {userProfile?.assignedGrade || userProfile?.assignedSection
                    ? `${userProfile.assignedGrade ?? ''} ${userProfile.assignedSection ?? ''}`.trim()
                    : 'Teacher'}
                </p>
              </div>
            </div>

            {/* Sign Out Button */}
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 hover:text-white border border-rose-500/30 text-xs font-semibold transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN TEACHER PORTAL CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* VIEW A: TEACHER HOME VIEW */}
        {isHome ? (
          <div className="space-y-7 animate-in fade-in duration-200">
            {/* Hero Welcome Banner */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#064e3b] via-[#053f30] to-[#0d5945] text-white p-6 sm:p-8 shadow-xl border border-emerald-800/40">
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold border border-emerald-400/30">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Faculty &amp; Teacher Portal · DepEd SDMS</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                    Welcome back, {userProfile?.displayName || 'Teacher'}!
                  </h1>
                  <p className="text-sm text-emerald-100/90 leading-relaxed">
                    Here is your instructional dashboard for{' '}
                    <strong className="text-white">
                      {[userProfile?.assignedGrade, userProfile?.assignedSection].filter(Boolean).join(' - ') ||
                        'your assigned classes'}
                    </strong>
                    . Select any tool below to manage grades, attendance, certificates, and learner progress.
                  </p>
                </div>

                <div className="shrink-0 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 text-xs space-y-1.5 text-emerald-100">
                  <div className="flex items-center gap-2 font-bold text-white text-sm">
                    <Calendar className="w-4 h-4 text-emerald-300" />
                    <span>SY {schoolSettings.currentSchoolYear}</span>
                  </div>
                  <p>Principal: <strong>{schoolSettings.schoolHeadName}</strong></p>
                  <p>School ID: <strong>{schoolSettings.schoolId || '405021'}</strong></p>
                  <p>Status: <span className="text-emerald-300 font-semibold">Active Term</span></p>
                </div>
              </div>

              {/* Decorative background circle */}
              <div className="absolute -right-16 -bottom-16 w-64 h-64 rounded-full bg-emerald-500/10 pointer-events-none blur-2xl" />
            </div>

            {/* Quick Stats Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Assigned Learners
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {teacherStats.learnerCount}
                  </p>
                  <p className="text-[11px] text-emerald-600 font-medium">In Advisory &amp; Classes</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Today&apos;s Attendance
                  </p>
                  <p className="text-2xl font-extrabold text-teal-700 tabular-nums">
                    {teacherStats.presentToday}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {teacherStats.todayTotal > 0
                      ? `${teacherStats.todayTotal} logged today`
                      : 'Pending daily log'}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <CalendarCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Grades Recorded
                  </p>
                  <p className="text-2xl font-extrabold text-indigo-700 tabular-nums">
                    {teacherStats.encodedGrades}
                  </p>
                  <p className="text-[11px] text-slate-500">Completed Ratings</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Upcoming Events
                  </p>
                  <p className="text-2xl font-extrabold text-rose-700 tabular-nums">
                    {teacherStats.upcomingEvents.length}
                  </p>
                  <p className="text-[11px] text-slate-500">On School Calendar</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <CalendarDays className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Portal Feature Card Tiles */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                    Teacher Management &amp; Academic Tools
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any card below to launch the module in full-width view
                  </p>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                  <Layers className="w-3.5 h-3.5" />
                  <span>9 Faculty Modules</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {TEACHER_TOOLS.map((tool) => {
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
                          <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors flex items-center gap-1.5">
                            <span>{tool.title}</span>
                            <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600" />
                          </h3>
                          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                            {tool.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-emerald-700">
                        <span>Open Module</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Widgets: Advisory Info & Upcoming School Events */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              {/* Left: Advisory Class Info */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                    <Users className="w-4 h-4 text-emerald-600" />
                    <span>My Assigned Advisory &amp; Classes</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectModule('learners')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    View All Learners →
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-1">
                    <p className="text-xs font-semibold text-emerald-900">
                      Advisory Section: {[userProfile?.assignedGrade, userProfile?.assignedSection].filter(Boolean).join(' - ') || 'Not Configured'}
                    </p>
                    <p className="text-xs text-emerald-700">
                      Faculty Adviser: <strong>{userProfile?.displayName}</strong> ({userProfile?.email})
                    </p>
                    <p className="text-[11px] text-emerald-800 mt-1">
                      Enrolled Learners in Section: <strong>{teacherStats.learnerCount} students</strong>
                    </p>
                  </div>

                  {teacherStats.assignments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-700">Subject Teaching Assignments:</p>
                      <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
                        {teacherStats.assignments.map((asg) => (
                          <div key={asg.id} className="py-2 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">{asg.subject}</span>
                            <span className="text-slate-500 font-mono">
                              {asg.gradeLevel} - {asg.section} ({asg.learnerIds.length} learners)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Upcoming School Calendar Schedule */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                    <CalendarDays className="w-4 h-4 text-rose-600" />
                    <span>Upcoming School Activities &amp; Exams</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectModule('school-calendar')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Open Calendar →
                  </button>
                </div>

                {teacherStats.upcomingEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No scheduled calendar events for this period.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {teacherStats.upcomingEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3 text-xs"
                      >
                        <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 font-bold text-[10px]">
                          {ev.startDate.slice(5)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-900 truncate">{ev.title}</p>
                          <p className="text-slate-500 mt-0.5">
                            {ev.category} · {ev.startDate} to {ev.endDate} · {ev.location || 'WBA Campus'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 transition-colors cursor-pointer group"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                  <span>Back to Teacher Home</span>
                </button>

                <div className="h-6 w-px bg-slate-200 hidden sm:block" />

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Teacher Home</span>
                  <span className="text-slate-300">/</span>
                  <span className="font-bold text-slate-800">
                    {activeToolConfig?.title || activeModule}
                  </span>
                </div>
              </div>

              {/* Quick Jump Switcher Pills */}
              <div className="flex items-center gap-1 overflow-x-auto text-xs py-1">
                {TEACHER_TOOLS.filter((t) => t.id !== activeModule).slice(0, 4).map((t) => (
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
