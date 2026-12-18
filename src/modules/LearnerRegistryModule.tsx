import React, { useMemo, useRef, useState } from 'react';
import { exportObjectsToExcel, parseSpreadsheetFile } from '../lib/spreadsheet';
import {
  Search,
  Plus,
  Upload,
  Download,
  Eye,
  Edit3,
  Trash2,
  Archive,
  X,
  User,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { compressImageFile } from '../lib/imageUtils';
import { calculateAgeYears } from '../lib/whoStandards';
import {
  GRADE_LEVELS,
  isSeniorHighGrade,
  SCHOOL_YEARS,
  SHS_ACADEMIC_TRACKS,
  type Learner,
} from '../types/sdms';

const PAGE_SIZE = 10;

const emptyForm = (defaultSy: string): Omit<Learner, 'id' | 'createdAt' | 'updatedAt'> => ({
  lrn: '',
  lastName: '',
  firstName: '',
  middleName: '',
  extensionName: '',
  fullName: '',
  photoDataUrl: '',
  dateOfBirth: '2010-01-01',
  age: 16,
  gender: 'Male',
  gradeLevel: 'Grade 11',
  section: '',
  schoolYear: defaultSy,
  trackStrand: SHS_ACADEMIC_TRACKS[0],
  curriculum: 'Enhanced Basic Education Program (EBEP)',
  adviserName: '',
  address: '',
  parentGuardianName: '',
  parentGuardianRelation: 'Mother',
  emergencyContact: '',
  enrollmentStatus: 'Enrolled',
});

export function LearnerRegistryModule() {
  const { hasRole } = useAuth();
  const { learners, schoolSettings, grades, attendance, requirements, upsertLearner, importLearnersBatch, deleteLearner } = useData();
  const { notify, confirmAction } = useUiFeedback();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canEdit = hasRole('admin', 'registrar', 'school_head');

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [syFilter, setSyFilter] = useState('All');
  const [genderFilter, setGenderFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Learner, 'id' | 'createdAt' | 'updatedAt'>>(() =>
    emptyForm(schoolSettings.currentSchoolYear),
  );
  const [saving, setSaving] = useState(false);

  const [profileLearner, setProfileLearner] = useState<Learner | null>(null);

  const sections = useMemo(() => {
    const set = new Set(learners.map((l) => l.section).filter(Boolean));
    return Array.from(set).sort();
  }, [learners]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return learners.filter((l) => {
      if (statusFilter === 'Active' && l.enrollmentStatus === 'Archived') return false;
      if (statusFilter === 'Archived' && l.enrollmentStatus !== 'Archived') return false;
      if (gradeFilter !== 'All' && l.gradeLevel !== gradeFilter) return false;
      if (sectionFilter !== 'All' && l.section !== sectionFilter) return false;
      if (syFilter !== 'All' && l.schoolYear !== syFilter) return false;
      if (genderFilter !== 'All' && l.gender !== genderFilter) return false;
      if (q && !l.fullName.toLowerCase().includes(q) && !l.lrn.includes(q)) return false;
      return true;
    });
  }, [learners, searchQuery, gradeFilter, sectionFilter, syFilter, genderFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm(schoolSettings.currentSchoolYear));
    setModalOpen(true);
  };

  const openEdit = (l: Learner) => {
    setEditingId(l.id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = l;
    setForm(rest);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 420, 0.8);
      setForm((prev) => ({ ...prev, photoDataUrl: compressed }));
      notify('Learner photo attached.', 'success');
    } catch {
      notify('Could not process image file.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6,20}$/.test(form.lrn.trim())) {
      notify('LRN must be numeric (6 to 20 digits, typically 12 digits).', 'error');
      return;
    }
    if (!form.lastName.trim() || !form.firstName.trim() || !form.section.trim()) {
      notify('Please fill in Last Name, First Name, and Section.', 'error');
      return;
    }
    const composedName = `${form.lastName.trim()}, ${form.firstName.trim()}${
      form.middleName.trim() ? ' ' + form.middleName.trim() : ''
    }${form.extensionName.trim() ? ' ' + form.extensionName.trim() : ''}`;

    const shsGrade = isSeniorHighGrade(form.gradeLevel);
    const computedAge = calculateAgeYears(form.dateOfBirth);
    setSaving(true);
    try {
      await upsertLearner(
        {
          ...form,
          lrn: form.lrn.trim(),
          fullName: composedName,
          age: computedAge,
          trackStrand: shsGrade ? (form.trackStrand || SHS_ACADEMIC_TRACKS[0]) : '',
        },
        editingId ?? undefined,
      );
      notify(editingId ? 'Learner record updated.' : 'New learner enrolled successfully.', 'success');
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save learner.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (l: Learner) => {
    const ok = await confirmAction({
      title: l.enrollmentStatus === 'Archived' ? 'Restore Learner Record' : 'Archive Learner Record',
      message: `Are you sure you want to ${l.enrollmentStatus === 'Archived' ? 'restore' : 'archive'} ${l.fullName} (LRN: ${l.lrn})?`,
      confirmLabel: l.enrollmentStatus === 'Archived' ? 'Restore' : 'Archive',
    });
    if (!ok) return;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = l;
    await upsertLearner(
      { ...rest, enrollmentStatus: l.enrollmentStatus === 'Archived' ? 'Enrolled' : 'Archived' },
      l.id,
    );
    notify('Learner status updated.', 'info');
  };

  const handleDelete = async (l: Learner) => {
    const ok = await confirmAction({
      title: 'Delete Learner Permanently',
      message: `This will permanently delete ${l.fullName} (LRN: ${l.lrn}) from the Learner Registry. This action cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      danger: true,
    });
    if (!ok) return;
    await deleteLearner(l.id, l.fullName);
    notify('Learner record deleted.', 'info');
  };

  const handleExportExcel = async () => {
    const rows = filtered.map((l) => ({
      LRN: l.lrn,
      LastName: l.lastName,
      FirstName: l.firstName,
      MiddleName: l.middleName,
      Gender: l.gender,
      DateOfBirth: l.dateOfBirth,
      Age: l.age,
      GradeLevel: l.gradeLevel,
      Section: l.section,
      SchoolYear: l.schoolYear,
      TrackStrand: l.trackStrand,
      Adviser: l.adviserName,
      Address: l.address,
      ParentGuardian: l.parentGuardianName,
      EmergencyContact: l.emergencyContact,
      Status: l.enrollmentStatus,
    }));
    await exportObjectsToExcel(rows, 'Learners', `Learner_Registry_${schoolSettings.currentSchoolYear}.xlsx`);
    notify(`Exported ${rows.length} learner records to Excel.`, 'success');
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      if (rows.length === 0) {
        notify('The uploaded file contains no rows.', 'error');
        return;
      }
      const mapped: Omit<Learner, 'id' | 'createdAt' | 'updatedAt'>[] = [];
      for (const r of rows) {
        const lrnRaw = String(r.LRN ?? r.lrn ?? '').replace(/\D/g, '');
        const last = String(r.LastName ?? r.lastName ?? r['Last Name'] ?? '').trim();
        const first = String(r.FirstName ?? r.firstName ?? r['First Name'] ?? '').trim();
        if (!lrnRaw || !last || !first) continue;
        const mid = String(r.MiddleName ?? r.middleName ?? '').trim();
        const dob = String(r.DateOfBirth ?? r.dateOfBirth ?? '2010-01-01');
        mapped.push({
          lrn: lrnRaw.padStart(12, '0').slice(0, 12),
          lastName: last,
          firstName: first,
          middleName: mid,
          extensionName: '',
          fullName: `${last}, ${first}${mid ? ' ' + mid : ''}`,
          photoDataUrl: '',
          dateOfBirth: dob,
          age: calculateAgeYears(dob),
          gender: String(r.Gender ?? r.gender ?? 'Male').toLowerCase().startsWith('f') ? 'Female' : 'Male',
          gradeLevel: String(r.GradeLevel ?? r.gradeLevel ?? 'Grade 11'),
          section: String(r.Section ?? r.section ?? 'Section A'),
          schoolYear: String(r.SchoolYear ?? r.schoolYear ?? schoolSettings.currentSchoolYear),
          trackStrand: isSeniorHighGrade(String(r.GradeLevel ?? r.gradeLevel ?? 'Grade 11'))
            ? (SHS_ACADEMIC_TRACKS.find((t) =>
                t.toLowerCase() === String(r.TrackStrand ?? r.trackStrand ?? '').trim().toLowerCase(),
              ) ?? SHS_ACADEMIC_TRACKS[0])
            : '',
          curriculum: 'Enhanced Basic Education Program (EBEP)',
          adviserName: String(r.Adviser ?? r.adviserName ?? ''),
          address: String(r.Address ?? r.address ?? ''),
          parentGuardianName: String(r.ParentGuardian ?? r.parentGuardianName ?? ''),
          parentGuardianRelation: 'Guardian',
          emergencyContact: String(r.EmergencyContact ?? r.emergencyContact ?? ''),
          enrollmentStatus: 'Enrolled',
        });
      }
      if (mapped.length === 0) {
        notify('No valid rows found. Required columns: LRN, LastName, FirstName.', 'error');
        return;
      }
      const count = await importLearnersBatch(mapped);
      notify(`Imported ${count} learners successfully.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import Excel/CSV file.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Grade Level Categories Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
        <button
          type="button"
          onClick={() => { setGradeFilter('All'); setPage(1); }}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            gradeFilter === 'All'
              ? 'bg-[#5b46f6] text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          All Grades ({learners.length})
        </button>
        {GRADE_LEVELS.map((g) => {
          const count = learners.filter((l) => l.gradeLevel === g).length;
          const active = gradeFilter === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => { setGradeFilter(g); setPage(1); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                active
                  ? 'bg-[#5b46f6] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{g}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search learner name or 12-digit LRN..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleImportExcel(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <Upload className="w-4 h-4 text-slate-500" />
                  Import Excel/CSV
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export Excel
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Learner
              </button>
            )}
          </div>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          <select
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <option value="All">All Grade Levels</option>
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <option value="All">All Sections</option>
            {sections.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={syFilter}
            onChange={(e) => {
              setSyFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <option value="All">All School Years</option>
            {SCHOOL_YEARS.map((sy) => (
              <option key={sy} value={sy}>SY {sy}</option>
            ))}
          </select>

          <select
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <option value="All">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <option value="Active">Active Records</option>
            <option value="Archived">Archived Records</option>
            <option value="All">All Statuses</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Learner</th>
                <th className="py-3 px-4">LRN</th>
                <th className="py-3 px-4">Grade &amp; Section</th>
                <th className="py-3 px-4">Gender / Age</th>
                <th className="py-3 px-4">School Year</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No learner records match the current filters.
                  </td>
                </tr>
              ) : (
                pageItems.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {l.photoDataUrl ? (
                          <img
                            src={l.photoDataUrl}
                            alt={l.fullName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{l.fullName}</p>
                          <p className="text-xs text-slate-500 truncate">{l.adviserName || 'No adviser assigned'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">{l.lrn}</td>
                    <td className="py-3 px-4 text-slate-700">
                      <span className="font-medium">{l.gradeLevel}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span>{l.section}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">
                      {l.gender} · {l.age} yrs
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">{l.schoolYear}</td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span
                        className={
                          l.enrollmentStatus === 'Enrolled'
                            ? 'text-emerald-700'
                            : l.enrollmentStatus === 'Archived'
                              ? 'text-slate-500'
                              : 'text-amber-700'
                        }
                      >
                        {l.enrollmentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setProfileLearner(l)}
                          title="View Complete Profile"
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#5b46f6] hover:bg-violet-50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(l)}
                              title="Edit Learner"
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#064e3b] hover:bg-emerald-50 transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleArchive(l)}
                              title={l.enrollmentStatus === 'Archived' ? 'Restore' : 'Archive'}
                              className="p-1.5 rounded-md text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(l)}
                              title="Delete Permanently"
                              className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} learners
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Learner Information' : 'Add New Learner'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="p-6 overflow-y-auto space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-4 pb-4 border-b border-slate-100">
                {form.photoDataUrl ? (
                  <img
                    src={form.photoDataUrl}
                    alt="Learner preview"
                    className="w-20 h-20 rounded-xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                    <User className="w-8 h-8" />
                  </div>
                )}
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Profile Picture</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="block text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold hover:file:bg-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">LRN (12 Digits) *</label>
                  <input
                    required
                    value={form.lrn}
                    onChange={(e) => setForm({ ...form, lrn: e.target.value })}
                    placeholder="123456789123"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Last Name *</label>
                  <input
                    required
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">First Name *</label>
                  <input
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Middle Name</label>
                  <input
                    value={form.middleName}
                    onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Date of Birth *</label>
                  <input
                    type="date"
                    required
                    value={form.dateOfBirth}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        dateOfBirth: e.target.value,
                        age: calculateAgeYears(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Gender *</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as 'Male' | 'Female' })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Grade Level (K–12) *</label>
                  <select
                    value={form.gradeLevel}
                    onChange={(e) => {
                      const nextGrade = e.target.value;
                      const nextIsShs = isSeniorHighGrade(nextGrade);
                      setForm({
                        ...form,
                        gradeLevel: nextGrade,
                        trackStrand: nextIsShs
                          ? (SHS_ACADEMIC_TRACKS.includes(form.trackStrand as (typeof SHS_ACADEMIC_TRACKS)[number])
                              ? form.trackStrand
                              : SHS_ACADEMIC_TRACKS[0])
                          : '',
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Section *</label>
                  <input
                    required
                    value={form.section}
                    onChange={(e) => setForm({ ...form, section: e.target.value })}
                    placeholder="e.g. STEM-A"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">School Year *</label>
                  <select
                    value={form.schoolYear}
                    onChange={(e) => setForm({ ...form, schoolYear: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {SCHOOL_YEARS.map((sy) => (
                      <option key={sy} value={sy}>{sy}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Academic Track (Senior High Only)
                  </label>
                  {isSeniorHighGrade(form.gradeLevel) ? (
                    <select
                      value={form.trackStrand || SHS_ACADEMIC_TRACKS[0]}
                      onChange={(e) => setForm({ ...form, trackStrand: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {SHS_ACADEMIC_TRACKS.map((track) => (
                        <option key={track} value={track}>{track}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      disabled
                      value="Not applicable (Grades K–10)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Class Adviser</label>
                  <input
                    value={form.adviserName}
                    onChange={(e) => setForm({ ...form, adviserName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Enrollment Status</label>
                  <select
                    value={form.enrollmentStatus}
                    onChange={(e) => setForm({ ...form, enrollmentStatus: e.target.value as Learner['enrollmentStatus'] })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Enrolled">Enrolled</option>
                    <option value="Pending">Pending</option>
                    <option value="Transferred Out">Transferred Out</option>
                    <option value="Dropped">Dropped</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Home Address</label>
                  <input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Parent / Guardian Name</label>
                  <input
                    value={form.parentGuardianName}
                    onChange={(e) => setForm({ ...form, parentGuardianName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Relationship</label>
                  <input
                    value={form.parentGuardianRelation}
                    onChange={(e) => setForm({ ...form, parentGuardianRelation: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Emergency Contact No.</label>
                  <input
                    value={form.emergencyContact}
                    onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-[#064e3b] hover:bg-[#053f30] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Enroll Learner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Learner Profile Modal */}
      {profileLearner && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-4">
                {profileLearner.photoDataUrl ? (
                  <img
                    src={profileLearner.photoDataUrl}
                    alt={profileLearner.fullName}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                    <User className="w-7 h-7" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{profileLearner.fullName}</h3>
                  <p className="text-xs font-mono text-slate-500">
                    LRN: {profileLearner.lrn} · {profileLearner.gradeLevel} - {profileLearner.section}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileLearner(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Birthdate &amp; Age</p>
                <p className="font-medium text-slate-900">{profileLearner.dateOfBirth} ({profileLearner.age} yrs, {profileLearner.gender})</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Track / Curriculum</p>
                <p className="font-medium text-slate-900">{profileLearner.trackStrand || profileLearner.curriculum}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Parent / Guardian</p>
                <p className="font-medium text-slate-900">{profileLearner.parentGuardianName || '—'} ({profileLearner.parentGuardianRelation})</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Emergency Contact</p>
                <p className="font-medium text-slate-900 font-mono">{profileLearner.emergencyContact || '—'}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Address</p>
                <p className="font-medium text-slate-900">{profileLearner.address || '—'}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs text-slate-500">Encoded Subjects</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {grades.filter((g) => g.learnerId === profileLearner.id).length}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs text-slate-500">Attendance Logs</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {attendance.filter((a) => a.learnerId === profileLearner.id).length}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs text-slate-500">Pending Req.</p>
                <p className="text-lg font-bold text-amber-700 tabular-nums">
                  {requirements.filter((r) => r.learnerId === profileLearner.id && r.status === 'Pending').length}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
