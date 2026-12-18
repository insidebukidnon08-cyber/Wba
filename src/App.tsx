import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { UiFeedbackProvider } from './components/Toast';
import { TopBar } from './components/TopBar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { AttendanceModule } from './modules/AttendanceModule';
import { BackupRestoreModule } from './modules/BackupRestoreModule';
import { DashboardModule } from './modules/DashboardModule';
import { GradeCenterModule } from './modules/GradeCenterModule';
import { HealthNutritionModule } from './modules/HealthNutritionModule';
import { IdGeneratorModule } from './modules/IdGeneratorModule';
import { LearnerRegistryModule } from './modules/LearnerRegistryModule';
import { LearningResourcesModule } from './modules/LearningResourcesModule';
import { RemarksRequirementsModule } from './modules/RemarksRequirementsModule';
import { ReportsAnalyticsModule } from './modules/ReportsAnalyticsModule';
import { SchoolCalendarModule } from './modules/SchoolCalendarModule';
import { SchoolFormsModule } from './modules/SchoolFormsModule';
import { Sf9GeneratorModule } from './modules/Sf9GeneratorModule';
import { TeacherIdGeneratorModule } from './modules/TeacherIdGeneratorModule';
import { UserManagementModule } from './modules/UserManagementModule';
import { CertificateGeneratorModule } from './modules/CertificateGeneratorModule';
import { TeacherAssignmentModule } from './modules/TeacherAssignmentModule';
import { TeacherPortalLayout } from './components/TeacherPortalLayout';
import { StudentPortalLayout } from './components/StudentPortalLayout';
import type { ModuleId } from './types/sdms';

function AuthenticatedWorkspace() {
  const { accessStatus, userProfile, needsPinVerification } = useAuth();
  const { loadingData, schoolSettings } = useData();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (accessStatus !== 'authorized' || !userProfile || needsPinVerification) {
    return <LoginScreen />;
  }

  const navEntry = NAV_ITEMS.find((n) => n.id === activeModule);
  const effectiveModule: ModuleId =
    navEntry && navEntry.allowedRoles.includes(userProfile.role) ? activeModule : 'dashboard';

  const renderModule = () => {
    switch (effectiveModule) {
      case 'dashboard':
        return <DashboardModule onNavigate={setActiveModule} />;
      case 'learners':
        return <LearnerRegistryModule />;
      case 'id-generator':
        return <IdGeneratorModule />;
      case 'teacher-id':
        return <TeacherIdGeneratorModule />;
      case 'certificate-generator':
        return <CertificateGeneratorModule />;
      case 'teacher-assignment':
        return <TeacherAssignmentModule />;
      case 'attendance':
        return <AttendanceModule />;
      case 'learning-resources':
        return <LearningResourcesModule />;
      case 'grades':
        return <GradeCenterModule />;
      case 'sf9-generator':
        return <Sf9GeneratorModule />;
      case 'health-nutrition':
        return <HealthNutritionModule />;
      case 'remarks-requirements':
        return <RemarksRequirementsModule />;
      case 'school-forms':
        return <SchoolFormsModule />;
      case 'reports-analytics':
        return <ReportsAnalyticsModule />;
      case 'school-calendar':
        return <SchoolCalendarModule />;
      case 'backup-restore':
        return <BackupRestoreModule />;
      case 'user-management':
        return <UserManagementModule />;
      default:
        return <DashboardModule onNavigate={setActiveModule} />;
    }
  };

  // 1. TEACHER: Welcoming Faculty Home Portal layout (no sidebar / not just side-side)
  if (userProfile.role === 'teacher') {
    return (
      <TeacherPortalLayout
        activeModule={effectiveModule}
        onSelectModule={setActiveModule}
        renderModule={renderModule}
      />
    );
  }

  // 2. STUDENT / PARENT: Welcoming Learner Home Portal layout (no sidebar / not just side-side)
  if (userProfile.role === 'student' || userProfile.role === 'parent') {
    return (
      <StudentPortalLayout
        activeModule={effectiveModule}
        onSelectModule={setActiveModule}
        renderModule={renderModule}
      />
    );
  }

  // 3. ADMIN / SCHOOL HEAD / REGISTRAR: Keep the original sidebar + topbar workspace
  return (
    <div className="min-h-screen flex bg-[#f4f6f9] text-slate-900">
      <Sidebar
        activeModule={effectiveModule}
        onSelectModule={setActiveModule}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userRole={userProfile.role}
        logoUrl={schoolSettings.logoDataUrl}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeModule={effectiveModule}
          onSelectModule={setActiveModule}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onOpenMobile={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1800px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
                ))}
              </div>
              <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
            </div>
          ) : (
            renderModule()
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <UiFeedbackProvider>
        <AuthProvider>
          <DataProvider>
            <AuthenticatedWorkspace />
          </DataProvider>
        </AuthProvider>
      </UiFeedbackProvider>
    </ErrorBoundary>
  );
}
