import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import {
  generateSixDigitPin,
  hashPinOnly,
  isValidPinFormat,
  normalizePin,
} from '../lib/pinAuth';
import {
  GRADE_LEVELS,
  ROLE_LABELS,
  SCHOOL_YEARS,
  type AuthorizedAccount,
  type Personnel,
  type UserProfile,
  type UserRole,
} from '../types/sdms';

type AdminTab = 'accounts' | 'pins' | 'users' | 'personnel' | 'settings';
type PinTarget =
  | { type: 'user'; user: UserProfile }
  | { type: 'account'; account: AuthorizedAccount }
  | null;

export function UserManagementModule() {
  const { userProfile } = useAuth();
  const {
    authorizedAccounts,
    usersList,
    personnel,
    learners,
    schoolSettings,
    auditLogs,
    saveAuthorizedAccount,
    deleteAuthorizedAccount,
    updateUserAccount,
    upsertPersonnel,
    deletePersonnel,
    saveSchoolSettings,
  } = useData();
  const { notify, confirmAction } = useUiFeedback();

  const [tab, setTab] = useState<AdminTab>('accounts');

  const [acctEmail, setAcctEmail] = useState('');
  const [acctName, setAcctName] = useState('');
  const [acctRole, setAcctRole] = useState<UserRole>('teacher');
  const [acctPin, setAcctPin] = useState(() => generateSixDigitPin());
  const [acctEmployeeId, setAcctEmployeeId] = useState('');
  const [acctPosition, setAcctPosition] = useState('Faculty / Teacher');
  const [acctDepartment, setAcctDepartment] = useState('');
  const [acctGrade, setAcctGrade] = useState('');
  const [acctSection, setAcctSection] = useState('');
  const [acctContact, setAcctContact] = useState('');
  const [acctLearnerId, setAcctLearnerId] = useState('');

  const [lastIssuedPin, setLastIssuedPin] = useState<{ name: string; email: string; pin: string } | null>(null);

  const [pinTarget, setPinTarget] = useState<PinTarget>(null);
  const [modalPin, setModalPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const [perEmpId, setPerEmpId] = useState('');
  const [perName, setPerName] = useState('');
  const [perCategory, setPerCategory] = useState<'Teaching' | 'Non-Teaching'>('Teaching');
  const [perPosition, setPerPosition] = useState('Teacher I');
  const [perDept, setPerDept] = useState('');
  const [perEmail, setPerEmail] = useState('');

  const [settingsForm, setSettingsForm] = useState(schoolSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsForm(schoolSettings);
  }, [schoolSettings]);

  const applyPinHashToAccountAndUser = async (email: string, name: string, plainPin: string) => {
    const emailLower = email.trim().toLowerCase();
    const pinHash = await hashPinOnly(plainPin);

    const acctMatch = authorizedAccounts.find((a) => a.email.toLowerCase() === emailLower);
    if (acctMatch) {
      await saveAuthorizedAccount({ ...acctMatch, pinHash }, true);
    }

    const userMatch = usersList.find((u) => u.email.toLowerCase() === emailLower);
    if (userMatch) {
      await updateUserAccount(userMatch.uid, {
        pinHash,
        pinVerified: false,
      });
    }

    setLastIssuedPin({ name, email: emailLower, pin: plainPin });
  };

  const openPinModal = (target: PinTarget) => {
    setPinTarget(target);
    setModalPin(generateSixDigitPin());
  };

  const handleSaveModalPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    if (!isValidPinFormat(modalPin)) {
      notify('PIN must be 4 to 8 digits.', 'error');
      return;
    }
    setSavingPin(true);
    try {
      const targetEmail = pinTarget.type === 'account' ? pinTarget.account.email : pinTarget.user.email;
      const targetName = pinTarget.type === 'account' ? pinTarget.account.displayName : pinTarget.user.displayName;
      await applyPinHashToAccountAndUser(targetEmail, targetName, modalPin);
      notify(`Updated Portal PIN for ${targetName}.`, 'success');
      setPinTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save PIN.', 'error');
    } finally {
      setSavingPin(false);
    }
  };

  const handleAddAuthorized = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !acctEmail.trim() || !acctName.trim()) return;

    if (!isValidPinFormat(acctPin)) {
      notify('Please enter a valid 4 to 8 digit Login PIN.', 'error');
      return;
    }

    const isStudentOrParent = acctRole === 'student' || acctRole === 'parent';
    if (isStudentOrParent && !acctLearnerId) {
      notify('Please link this student/parent account to an enrolled Learner record.', 'error');
      return;
    }

    const cleanEmail = acctEmail.trim().toLowerCase();
    const cleanName = acctName.trim();
    const cleanPin = acctPin.trim();

    try {
      const pinHash = await hashPinOnly(cleanPin);
      await saveAuthorizedAccount({
        email: cleanEmail,
        displayName: cleanName,
        role: acctRole,
        assignedSection: isStudentOrParent ? '' : acctSection.trim(),
        linkedLearnerId: isStudentOrParent ? acctLearnerId : '',
        employeeId: isStudentOrParent ? '' : acctEmployeeId.trim(),
        position: isStudentOrParent ? ROLE_LABELS[acctRole] : acctPosition.trim(),
        department: isStudentOrParent ? '' : acctDepartment.trim(),
        assignedGrade: isStudentOrParent ? '' : acctGrade,
        contactNumber: acctContact.trim(),
        pinHash,
        active: true,
        createdBy: userProfile.email,
      });

      setLastIssuedPin({ name: cleanName, email: cleanEmail, pin: cleanPin });
      setAcctEmail('');
      setAcctName('');
      setAcctPin(generateSixDigitPin());
      setAcctEmployeeId('');
      setAcctDepartment('');
      setAcctGrade('');
      setAcctSection('');
      setAcctContact('');
      setAcctLearnerId('');
      notify('Authorized portal account & Login PIN saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create account.', 'error');
    }
  };

  const handleRevoke = async (emailId: string) => {
    const ok = await confirmAction({
      title: 'Revoke Account Authorization',
      message: `Remove ${emailId} from the authorized accounts list?`,
      confirmLabel: 'Revoke',
      danger: true,
    });
    if (!ok) return;
    await deleteAuthorizedAccount(emailId);
    notify('Authorization revoked.', 'info');
  };

  const handleAddPersonnel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!perEmpId.trim() || !perName.trim()) return;
    try {
      await upsertPersonnel({
        employeeId: perEmpId.trim(),
        fullName: perName.trim(),
        category: perCategory,
        position: perPosition.trim(),
        department: perDept.trim(),
        assignedGrade: '',
        assignedSection: '',
        email: perEmail.trim(),
        contactNumber: '',
        status: 'Active',
      });
      setPerEmpId('');
      setPerName('');
      setPerDept('');
      setPerEmail('');
      notify('Personnel record added.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add personnel.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveSchoolSettings(settingsForm);
      notify('School profile and system settings saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const copyPinText = (pin: string) => {
    void navigator.clipboard?.writeText(pin);
    notify('PIN copied to clipboard.', 'info');
  };

  const signedInEmails = new Set(usersList.map((u) => u.email.toLowerCase()));
  const preAuthorizedPendingUsers = authorizedAccounts.filter((a) => !signedInEmails.has(a.email.toLowerCase()));
  const getLearnerLabel = (id?: string) => {
    if (!id) return 'Not Linked';
    const match = learners.find((l) => l.id === id);
    return match ? `${match.fullName} (${match.gradeLevel} - ${match.section})` : id;
  };

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-fit">
          {[
            { id: 'accounts', label: 'Authorized Accounts & PINs', icon: Shield },
            { id: 'pins', label: 'PIN Access Directory', icon: KeyRound },
            { id: 'users', label: `Active Users (${usersList.length})`, icon: UserCheck },
            { id: 'personnel', label: `Personnel (${personnel.length})`, icon: Briefcase },
            { id: 'settings', label: 'School Settings & Audit Logs', icon: Building2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as AdminTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-[#5b46f6] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Shareable Newly Issued PIN Notice */}
      {lastIssuedPin && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="space-y-1">
              <p className="font-bold text-emerald-950">
                Portal Login PIN assigned for {lastIssuedPin.name} ({lastIssuedPin.email})
              </p>
              <p className="text-emerald-800">
                Share this PIN securely with the user — only the encrypted hash is stored in the database:
                <span className="ml-2 px-2.5 py-0.5 rounded-lg bg-white border border-emerald-200 font-mono font-bold text-sm text-slate-900">
                  {lastIssuedPin.pin}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyPinText(lastIssuedPin.pin)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy PIN
            </button>
            <button
              type="button"
              onClick={() => setLastIssuedPin(null)}
              className="p-1.5 rounded-xl text-emerald-700 hover:bg-emerald-100 transition-colors"
              aria-label="Dismiss PIN notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Tab 1: Pre-Authorized Accounts + Admin PIN Assignment */}
      {tab === 'accounts' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddAuthorized(e)} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-5">
            <div className="pb-3 border-b border-slate-200 space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                Provision Authorized Portal Account &amp; Login PIN
              </h2>
              <p className="text-xs text-slate-500">
                Add faculty, staff, or student accounts with their Administrator-assigned Login PIN. Student accounts are scoped to view only their own attendance, grades, SF9, health, and requirements.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left PIN Generator & Assignment Box */}
              <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <KeyRound className="w-3.5 h-3.5 text-[#5b46f6]" />
                    Portal Login PIN *
                  </span>
                  <button
                    type="button"
                    onClick={() => setAcctPin(generateSixDigitPin())}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 text-[11px] font-semibold text-[#5b46f6] transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate 6-Digit PIN
                  </button>
                </div>

                <div>
                  <input
                    required
                    inputMode="numeric"
                    maxLength={8}
                    value={acctPin}
                    onChange={(e) => setAcctPin(normalizePin(e.target.value))}
                    placeholder="6-digit PIN"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-center text-xl tracking-[0.35em] font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                  />
                  <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                    Enter 4–8 digits or use the generated PIN. Users must enter this PIN when logging into the portal.
                  </p>
                </div>
              </div>

              {/* Right Account / Student Link Fields */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Authorized Email *</label>
                  <input
                    type="email"
                    required
                    value={acctEmail}
                    onChange={(e) => setAcctEmail(e.target.value)}
                    placeholder="user@gmail.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Complete Name *</label>
                  <input
                    required
                    value={acctName}
                    onChange={(e) => setAcctName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Portal Role *</label>
                  <select
                    value={acctRole}
                    onChange={(e) => setAcctRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                  >
                    {Object.entries(ROLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>

                {acctRole === 'student' || acctRole === 'parent' ? (
                  <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-1.5">
                    <label className="block font-semibold text-emerald-900">
                      Link to Enrolled Learner (Required for Student View) *
                    </label>
                    <select
                      required
                      value={acctLearnerId}
                      onChange={(e) => setAcctLearnerId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b]"
                    >
                      <option value="">Select enrolled student...</option>
                      {learners.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.fullName} — LRN: {l.lrn} ({l.gradeLevel} · {l.section})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Employee ID</label>
                      <input
                        value={acctEmployeeId}
                        onChange={(e) => setAcctEmployeeId(e.target.value)}
                        placeholder="WBA-2026-014"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Position / Title</label>
                      <input
                        value={acctPosition}
                        onChange={(e) => setAcctPosition(e.target.value)}
                        placeholder="Teacher / Faculty"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Department</label>
                      <input
                        value={acctDepartment}
                        onChange={(e) => setAcctDepartment(e.target.value)}
                        placeholder="SHS Academic / JHS / Elem"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Assigned Grade Level</label>
                      <select
                        value={acctGrade}
                        onChange={(e) => setAcctGrade(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                      >
                        <option value="">All / Advisory Grade</option>
                        {GRADE_LEVELS.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Assigned Section</label>
                      <input
                        value={acctSection}
                        onChange={(e) => setAcctSection(e.target.value)}
                        placeholder="e.g. STEM-A"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Contact No.</label>
                      <input
                        value={acctContact}
                        onChange={(e) => setAcctContact(e.target.value)}
                        placeholder="09XX-XXX-XXXX"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#5b46f6] hover:bg-[#4a37d8] text-white font-semibold transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Save Account &amp; Assign PIN
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">User / Account</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role &amp; Assignment / Student Link</th>
                    <th className="py-3 px-4">Portal PIN</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {authorizedAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                        No authorized accounts provisioned yet. Add users and their Portal PINs above.
                      </td>
                    </tr>
                  ) : (
                    authorizedAccounts.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <p className="font-semibold text-slate-900">{a.displayName}</p>
                          <p className="text-[11px] text-slate-500">{a.position || a.employeeId || ROLE_LABELS[a.role]}</p>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{a.email}</td>
                        <td className="py-2.5 px-4 text-xs">
                          <span className="font-semibold text-[#5b46f6]">{ROLE_LABELS[a.role]}</span>
                          {(a.role === 'student' || a.role === 'parent') ? (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Learner: {getLearnerLabel(a.linkedLearnerId)}
                            </p>
                          ) : (a.assignedGrade || a.assignedSection) ? (
                            <span className="text-slate-500 ml-1">
                              ({[a.assignedGrade, a.assignedSection].filter(Boolean).join(' - ')})
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-4 text-xs">
                          <div className="flex items-center gap-2">
                            {a.pinHash ? (
                              <span className="text-emerald-700 font-semibold">PIN Set</span>
                            ) : (
                              <span className="text-amber-600 font-semibold">No PIN</span>
                            )}
                            <button
                              type="button"
                              onClick={() => openPinModal({ type: 'account', account: a })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold transition-colors"
                            >
                              <KeyRound className="w-3 h-3" />
                              {a.pinHash ? 'Reset PIN' : 'Add PIN'}
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs font-semibold">
                          <span className={a.active ? 'text-emerald-700' : 'text-rose-600'}>
                            {a.active ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                void saveAuthorizedAccount(
                                  {
                                    ...a,
                                    active: !a.active,
                                  },
                                  true,
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
                            >
                              {a.active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRevoke(a.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: PIN Access Directory */}
      {tab === 'pins' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">Administrator Portal PIN Directory</h3>
            <p className="text-xs text-slate-500">
              Add or reset Login PINs for Teachers, Staff, Students, and Parents. Users sign in using the PIN assigned here.
            </p>
          </div>

          {usersList.length === 0 && preAuthorizedPendingUsers.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No users or authorized accounts yet. Add accounts in the Authorized Accounts &amp; PINs tab first.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {usersList.map((u) => (
                <div key={u.uid} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-600 truncate">{ROLE_LABELS[u.role]}</p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">{u.email}</p>
                      {(u.role === 'student' || u.role === 'parent') && (
                        <p className="text-[11px] text-emerald-700 mt-1 truncate">
                          Student: {getLearnerLabel(u.linkedLearnerId)}
                        </p>
                      )}
                    </div>
                    <span
                      className={`py-0.5 px-2 rounded-md border text-[11px] font-semibold shrink-0 ${
                        u.pinHash
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-amber-50 border-amber-200 text-amber-700'
                      }`}
                    >
                      {u.pinHash ? 'PIN Assigned' : 'No PIN'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => openPinModal({ type: 'user', user: u })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {u.pinHash ? 'Reset PIN' : 'Add PIN'}
                    </button>
                  </div>
                </div>
              ))}

              {preAuthorizedPendingUsers.map((a) => (
                <div key={a.id} className="rounded-xl border border-dashed border-slate-300 bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">{a.displayName}</p>
                      <p className="text-xs text-slate-600 truncate">{ROLE_LABELS[a.role]}</p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">{a.email}</p>
                      {(a.role === 'student' || a.role === 'parent') && (
                        <p className="text-[11px] text-emerald-700 mt-1 truncate">
                          Student: {getLearnerLabel(a.linkedLearnerId)}
                        </p>
                      )}
                    </div>
                    <span
                      className={`py-0.5 px-2 rounded-md border text-[11px] font-semibold shrink-0 ${
                        a.pinHash
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-amber-50 border-amber-200 text-amber-700'
                      }`}
                    >
                      {a.pinHash ? 'PIN Ready' : 'Needs PIN'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => openPinModal({ type: 'account', account: a })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5b46f6] hover:bg-[#4a37d8] text-white text-xs font-semibold transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {a.pinHash ? 'Change PIN' : 'Add PIN'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Active Users */}
      {tab === 'users' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Linked Student (if Student/Parent)</th>
                  <th className="py-3 px-4">Portal PIN</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Toggle Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{u.displayName}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{u.email}</td>
                    <td className="py-2.5 px-4">
                      <select
                        value={u.role}
                        disabled={u.uid === userProfile?.uid}
                        onChange={(e) => void updateUserAccount(u.uid, { role: e.target.value as UserRole })}
                        className="px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs disabled:opacity-60"
                      >
                        {Object.entries(ROLE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      {u.role === 'student' || u.role === 'parent' ? (
                        <select
                          value={u.linkedLearnerId || ''}
                          onChange={(e) => void updateUserAccount(u.uid, { linkedLearnerId: e.target.value })}
                          className="px-2 py-1 rounded-xl border border-slate-200 bg-white text-slate-900 max-w-[200px]"
                        >
                          <option value="">Link Student...</option>
                          {learners.map((l) => (
                            <option key={l.id} value={l.id}>{l.fullName} ({l.lrn})</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={u.pinHash ? 'text-emerald-700 font-semibold' : 'text-amber-600 font-semibold'}>
                          {u.pinHash ? 'Set' : 'Unset'}
                        </span>
                        <button
                          type="button"
                          onClick={() => openPinModal({ type: 'user', user: u })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold transition-colors"
                        >
                          <KeyRound className="w-3 h-3" />
                          {u.pinHash ? 'Reset' : 'Add PIN'}
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      <span className={u.active ? 'text-emerald-700' : 'text-rose-600'}>
                        {u.active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {u.uid !== userProfile?.uid && (
                        <button
                          type="button"
                          onClick={() => void updateUserAccount(u.uid, { active: !u.active })}
                          className="px-3 py-1 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white text-xs font-semibold transition-colors"
                        >
                          {u.active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Personnel */}
      {tab === 'personnel' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddPersonnel(e)} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#064e3b]" />
              Add Teaching / Non-Teaching Personnel
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <input
                required
                value={perEmpId}
                onChange={(e) => setPerEmpId(e.target.value)}
                placeholder="Employee ID *"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
              />
              <input
                required
                value={perName}
                onChange={(e) => setPerName(e.target.value)}
                placeholder="Full Name *"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
              />
              <select
                value={perCategory}
                onChange={(e) => setPerCategory(e.target.value as Personnel['category'])}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
              >
                <option value="Teaching">Teaching</option>
                <option value="Non-Teaching">Non-Teaching</option>
              </select>
              <input
                required
                value={perPosition}
                onChange={(e) => setPerPosition(e.target.value)}
                placeholder="Position *"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
              />
              <input
                value={perDept}
                onChange={(e) => setPerDept(e.target.value)}
                placeholder="Department"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" /> Add Staff
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Position &amp; Department</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {personnel.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{p.employeeId}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{p.fullName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{p.category}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{p.position} {p.department ? `· ${p.department}` : ''}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deletePersonnel(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: School Settings & Audit Logs */}
      {tab === 'settings' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleSaveSettings(e)} className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-base font-bold text-slate-900">School Identity &amp; Form Header Settings</h3>
              <img
                src={settingsForm.logoDataUrl || '/assets/aistudio/unnamed_fe90b3a2.webp'}
                alt="School Logo"
                className="w-11 h-11 rounded-xl border border-slate-200 object-contain bg-white p-0.5 shadow-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School Name *</label>
                <input
                  required
                  value={settingsForm.schoolName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School ID</label>
                <input
                  value={settingsForm.schoolId}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current School Year</label>
                <select
                  value={settingsForm.currentSchoolYear}
                  onChange={(e) => setSettingsForm({ ...settingsForm, currentSchoolYear: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                >
                  {SCHOOL_YEARS.map((sy) => <option key={sy} value={sy}>{sy}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Division</label>
                <input
                  value={settingsForm.division}
                  onChange={(e) => setSettingsForm({ ...settingsForm, division: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Region</label>
                <input
                  value={settingsForm.region}
                  onChange={(e) => setSettingsForm({ ...settingsForm, region: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School Address</label>
                <input
                  value={settingsForm.schoolAddress}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School Head / Principal Name</label>
                <input
                  value={settingsForm.schoolHeadName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolHeadName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School Head Title</label>
                <input
                  value={settingsForm.schoolHeadTitle}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolHeadTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-4 py-2 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                {savingSettings ? 'Saving...' : 'Save School Settings'}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Security &amp; Activity Audit Logs</h3>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600 sticky top-0">
                    <th className="py-2.5 px-4">Actor</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Module</th>
                    <th className="py-2.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 font-mono text-slate-700">{log.actorEmail}</td>
                      <td className="py-2 px-4 text-slate-600">{log.actorRole}</td>
                      <td className="py-2 px-4 font-mono font-semibold text-[#5b46f6]">{log.action}</td>
                      <td className="py-2 px-4 text-slate-700">{log.module}</td>
                      <td className="py-2 px-4 text-slate-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Admin Set / Reset PIN Modal */}
      {pinTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveModalPin(e)}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Assign Portal Login PIN
              </h3>
              <button
                type="button"
                onClick={() => setPinTarget(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-bold text-slate-900">
                  {pinTarget.type === 'account' ? pinTarget.account.displayName : pinTarget.user.displayName}
                </p>
                <p className="font-mono text-slate-500 mt-0.5">
                  {pinTarget.type === 'account' ? pinTarget.account.email : pinTarget.user.email}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="font-semibold text-slate-700">New Login PIN (4–8 digits) *</label>
                  <button
                    type="button"
                    onClick={() => setModalPin(generateSixDigitPin())}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 text-[11px] font-semibold text-[#5b46f6] transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate Random
                  </button>
                </div>
                <input
                  required
                  inputMode="numeric"
                  maxLength={8}
                  value={modalPin}
                  onChange={(e) => setModalPin(normalizePin(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-center text-xl tracking-[0.4em] font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPinTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPin || !isValidPinFormat(modalPin)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold disabled:opacity-50 transition-colors"
                >
                  <KeyRound className="w-4 h-4" />
                  {savingPin ? 'Saving...' : 'Save Portal PIN'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
