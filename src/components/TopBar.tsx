import React, { useEffect, useState } from 'react';
import { Bell, LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ROLE_LABELS, type ModuleId } from '../types/sdms';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
}

export function TopBar({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  onOpenMobile,
}: TopBarProps) {
  const { userProfile, firebaseUser, signOut } = useAuth();
  const { schoolSettings, requirements, calendarEvents } = useData();
  const [now, setNow] = useState(() => new Date());
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isStudentOrParent = userProfile?.role === 'student' || userProfile?.role === 'parent';
  const studentTitleMap: Partial<Record<ModuleId, string>> = {
    dashboard: 'My Student Overview',
    attendance: 'My Attendance',
    grades: 'My Grades',
    'sf9-generator': 'My SF9 Report Card',
    'health-nutrition': 'My Health & BMI',
    'remarks-requirements': 'My Requirements',
  };
  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule);
  const moduleTitle = ((isStudentOrParent && studentTitleMap[activeModule]) || currentNav?.label || 'Dashboard').toUpperCase();

  const dateLine = now
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();
  const timeLine = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const pendingReqCount = requirements.filter((r) => r.status === 'Pending').length;
  const upcomingEvents = calendarEvents.slice(0, 3);
  const totalNotifs = (pendingReqCount > 0 ? 1 : 0) + upcomingEvents.length;

  return (
    <header className="h-16 bg-[#064e3b] text-white px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 border-b border-emerald-950/40 no-print relative z-30">
      {/* Left Zone: Sidebar toggle + Module Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-2 rounded-lg bg-[#053f30] hover:bg-[#043427] text-white transition-colors"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-2 rounded-lg bg-[#053f30] hover:bg-[#043427] text-emerald-100 transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <h1 className="text-base sm:text-lg font-bold tracking-wide truncate">{moduleTitle}</h1>
      </div>

      {/* Right Zone: School Name + Live Clock + Notifications + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#053f30] border border-emerald-800/60 text-xs font-semibold tracking-wide whitespace-nowrap">
          <img
            src={schoolSettings.logoDataUrl || '/assets/aistudio/unnamed_fe90b3a2.webp'}
            alt={schoolSettings.schoolName}
            className="w-5 h-5 rounded-full bg-white object-contain shrink-0"
          />
          <span>{schoolSettings.schoolName.toUpperCase()}</span>
        </div>

        <div className="hidden xl:flex flex-col items-end px-3.5 py-1 rounded-lg bg-[#053f30] border border-emerald-800/60 leading-tight">
          <span className="text-[10px] font-medium text-emerald-200 tracking-wider">{dateLine}</span>
          <span className="text-xs font-mono font-semibold tabular-nums">{timeLine}</span>
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            className="relative p-2.5 rounded-lg bg-[#053f30] hover:bg-[#043427] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {totalNotifs > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#5b46f6] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {totalNotifs}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-xl p-4 z-40 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">School Alerts &amp; Schedule</span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  Close
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {pendingReqCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectModule('remarks-requirements');
                      setNotifOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-amber-50 border border-amber-100 hover:bg-amber-100/70 transition-colors"
                  >
                    <p className="font-semibold text-amber-900">
                      {pendingReqCount} Pending Learner Requirements
                    </p>
                    <p className="text-amber-700 mt-0.5">Click to review pending submissions.</p>
                  </button>
                )}
                {upcomingEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onSelectModule('school-calendar');
                      setNotifOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-colors"
                  >
                    <p className="font-semibold text-slate-900 truncate">{ev.title}</p>
                    <p className="text-slate-500 mt-0.5">
                      {ev.category} · {ev.startDate}
                    </p>
                  </button>
                ))}
                {totalNotifs === 0 && (
                  <p className="text-slate-500 py-3 text-center">No active alerts or upcoming events.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#053f30] hover:bg-[#043427] transition-colors"
          >
            {(userProfile?.facePhotoDataUrl || userProfile?.lastFaceCaptureDataUrl || firebaseUser?.photoURL) ? (
              <img
                src={userProfile?.facePhotoDataUrl || userProfile?.lastFaceCaptureDataUrl || firebaseUser?.photoURL || ''}
                alt={userProfile?.displayName ?? 'User'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-emerald-400/50 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-[#5b46f6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {(userProfile?.displayName?.[0] ?? 'U').toUpperCase()}
              </div>
            )}
            <div className="hidden sm:block text-left leading-tight max-w-[160px]">
              <p className="text-xs font-semibold truncate">{userProfile?.displayName ?? 'User'}</p>
              <p className="text-[10px] text-emerald-200 truncate">
                {userProfile?.position || (userProfile ? ROLE_LABELS[userProfile.role] : 'Staff')}
              </p>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-xl p-3 z-40 space-y-2.5">
              <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100">
                {(userProfile?.facePhotoDataUrl || userProfile?.lastFaceCaptureDataUrl || firebaseUser?.photoURL) ? (
                  <img
                    src={userProfile?.facePhotoDataUrl || userProfile?.lastFaceCaptureDataUrl || firebaseUser?.photoURL || ''}
                    alt={userProfile?.displayName ?? 'User'}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[#5b46f6] text-white text-sm font-bold flex items-center justify-center shrink-0">
                    {(userProfile?.displayName?.[0] ?? 'U').toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{userProfile?.displayName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{userProfile?.email}</p>
                  <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{userProfile ? ROLE_LABELS[userProfile.role] : ''}</span>
                  </div>
                </div>
              </div>
              {(userProfile?.employeeId || userProfile?.department || userProfile?.assignedSection) && (
                <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2 space-y-0.5 border border-slate-100">
                  {userProfile.employeeId && (
                    <p><span className="font-semibold text-slate-800">ID:</span> <span className="font-mono">{userProfile.employeeId}</span></p>
                  )}
                  {(userProfile.position || userProfile.department) && (
                    <p><span className="font-semibold text-slate-800">Assignment:</span> {[userProfile.position, userProfile.department].filter(Boolean).join(' · ')}</p>
                  )}
                  {(userProfile.assignedGrade || userProfile.assignedSection) && (
                    <p><span className="font-semibold text-slate-800">Advisory:</span> {[userProfile.assignedGrade, userProfile.assignedSection].filter(Boolean).join(' - ')}</p>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
