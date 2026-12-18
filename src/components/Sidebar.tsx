import React from 'react';
import {
  LayoutGrid,
  Users,
  IdCard,
  CalendarCheck,
  BookOpen,
  GraduationCap,
  FileSpreadsheet,
  HeartPulse,
  ClipboardCheck,
  FolderKanban,
  BarChart3,
  CalendarDays,
  DatabaseBackup,
  Shield,
  Award,
  X,
} from 'lucide-react';
import type { ModuleId, UserRole } from '../types/sdms';

export interface NavItemConfig {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: UserRole[];
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher', 'parent', 'student'] },
  { id: 'learners', label: 'Learner Registry', icon: Users, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher'] },
  { id: 'id-generator', label: 'Learner ID Generator', icon: IdCard, allowedRoles: ['admin', 'school_head', 'registrar'] },
  { id: 'teacher-id', label: 'Teacher ID Generator', icon: IdCard, allowedRoles: ['admin'] },
  { id: 'certificate-generator', label: 'Certificate Generator', icon: Award, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher'] },
  { id: 'teacher-assignment', label: 'Teacher Assignment', icon: Users, allowedRoles: ['admin', 'school_head', 'teacher'] },
  { id: 'attendance', label: 'Attendance Center', icon: CalendarCheck, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher', 'parent', 'student'] },
  { id: 'learning-resources', label: 'Learning Resources', icon: BookOpen, allowedRoles: ['admin', 'school_head', 'teacher', 'parent', 'student'] },
  { id: 'grades', label: 'Grade Center', icon: GraduationCap, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher', 'parent', 'student'] },
  { id: 'sf9-generator', label: 'SF9 Generator', icon: FileSpreadsheet, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher', 'parent', 'student'] },
  { id: 'health-nutrition', label: 'Health & Nutrition', icon: HeartPulse, allowedRoles: ['admin', 'school_head', 'teacher', 'parent', 'student'] },
  { id: 'remarks-requirements', label: 'Remarks & Requirements', icon: ClipboardCheck, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher', 'parent', 'student'] },
  { id: 'school-forms', label: 'School Forms', icon: FolderKanban, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher'] },
  { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3, allowedRoles: ['admin', 'school_head', 'registrar'] },
  { id: 'school-calendar', label: 'School Calendar', icon: CalendarDays, allowedRoles: ['admin', 'school_head', 'registrar', 'teacher', 'parent', 'student'] },
  { id: 'backup-restore', label: 'Backup & Restore', icon: DatabaseBackup, allowedRoles: ['admin'] },
  { id: 'user-management', label: 'User & System Admin', icon: Shield, allowedRoles: ['admin'] },
];

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userRole: UserRole;
  logoUrl?: string;
}

export function Sidebar({
  activeModule,
  onSelectModule,
  collapsed,
  mobileOpen,
  onCloseMobile,
  userRole,
  logoUrl = '/assets/aistudio/unnamed_fe90b3a2.webp',
}: SidebarProps) {
  const isStudentOrParent = userRole === 'student' || userRole === 'parent';
  const studentLabels: Partial<Record<ModuleId, string>> = {
    dashboard: 'My Overview',
    attendance: 'My Attendance',
    grades: 'My Grades',
    'sf9-generator': 'My SF9 Report Card',
    'health-nutrition': 'My Health & BMI',
    'remarks-requirements': 'My Requirements',
  };
  const visibleItems = NAV_ITEMS.filter((item) => item.allowedRoles.includes(userRole));

  const navContent = (
    <div className="flex flex-col h-full bg-[#0d1526] text-slate-300 select-none">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm overflow-hidden p-0.5">
            <img
              src={logoUrl || '/assets/aistudio/unnamed_fe90b3a2.webp'}
              alt="WBA School Logo"
              className="w-full h-full object-contain"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold text-white tracking-wide leading-tight truncate">WBA INC.</p>
              <p className="text-[10px] font-medium text-sky-400 tracking-wider leading-tight truncate">
                {isStudentOrParent ? 'STUDENT PORTAL' : 'SCHOOL DATA SYSTEM'}
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          const label = (isStudentOrParent && studentLabels[item.id]) || item.label;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectModule(item.id);
                onCloseMobile();
              }}
              title={collapsed ? label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#5b46f6] text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={onCloseMobile} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{navContent}</div>
        </div>
      )}
    </>
  );
}
