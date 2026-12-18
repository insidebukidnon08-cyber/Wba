import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Search,
  Download,
  Package,
  Upload,
  Camera,
  Shield,
  FileText,
  UserCheck,
  Building2,
  Trash2,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { compressImageFile } from '../lib/imageUtils';
import {
  renderTeacherIdFrontCanvas,
  renderTeacherIdBackCanvas,
  renderCombinedTeacherIdCanvas,
  exportTeacherIdsToPdf,
  createDefaultTeacherIdConfig,
  buildTeacherIdDataFromPersonnel,
  type TeacherIdDesignConfig,
  type TeacherIdEditableData,
} from '../lib/teacherIdRenderer';
import type { Personnel } from '../types/sdms';

export function TeacherIdGeneratorModule() {
  const { userProfile } = useAuth();
  const { personnel, schoolSettings, upsertPersonnel, deletePersonnel, saveSchoolSettings } = useData();
  const { notify, confirmAction } = useUiFeedback();

  const isAdmin = userProfile?.role === 'admin';

  const [search, setSearch] = useState('');
  const [selectedPersonnelId, setSelectedPersonnelId] = useState<string>('');
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'generator' | 'registry'>('generator');

  const [config, setConfig] = useState<TeacherIdDesignConfig>(() =>
    createDefaultTeacherIdConfig(schoolSettings),
  );

  const [editableData, setEditableData] = useState<TeacherIdEditableData>({
    id: '',
    employeeId: '',
    fullName: '',
    position: 'Teacher I',
    contactNumber: '',
    facePhotoDataUrl: '',
    dateOfBirth: '',
    civilStatus: '',
    address: '',
    gsisIdNo: '',
    tinNo: '',
    emergencyContactName: '',
    emergencyContactNumber: '',
    signatureDataUrl: '',
  });

  const [savingTeacher, setSavingTeacher] = useState(false);

  // New staff form state for registry tab
  const [newEmpId, setNewEmpId] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPosition, setNewPosition] = useState('Teacher I');
  const [newDept, setNewDept] = useState('Senior High School');
  const [newEmail, setNewEmail] = useState('');
  const [newContact, setNewContact] = useState('');

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const teachingPersonnel = useMemo(() => {
    const q = search.trim().toLowerCase();
    return personnel.filter((p) => {
      if (p.category !== 'Teaching') return false;
      if (!q) return true;
      return p.fullName.toLowerCase().includes(q) || p.employeeId.toLowerCase().includes(q);
    });
  }, [personnel, search]);

  const selectedStaff = useMemo(() => {
    return teachingPersonnel.find((p) => p.id === selectedPersonnelId) ?? teachingPersonnel[0] ?? null;
  }, [teachingPersonnel, selectedPersonnelId]);

  useEffect(() => {
    if (selectedStaff) {
      setEditableData(buildTeacherIdDataFromPersonnel(selectedStaff));
    }
  }, [selectedStaff]);

  useEffect(() => {
    if (schoolSettings) {
      setConfig((prev) => ({
        ...prev,
        schoolName: schoolSettings.schoolName || prev.schoolName,
        schoolLogoDataUrl: schoolSettings.logoDataUrl || prev.schoolLogoDataUrl,
        approvingOfficerName: schoolSettings.schoolHeadName || prev.approvingOfficerName,
        approvingOfficerTitle: schoolSettings.schoolHeadTitle || prev.approvingOfficerTitle,
        backSignatoryName: schoolSettings.schoolHeadName || prev.backSignatoryName,
        backSignatoryTitle: (schoolSettings.schoolHeadTitle || prev.backSignatoryTitle).toUpperCase(),
      }));
    }
  }, [schoolSettings]);

  useEffect(() => {
    if (!frontCanvasRef.current || !backCanvasRef.current) return;
    void renderTeacherIdFrontCanvas(frontCanvasRef.current, editableData, config);
    void renderTeacherIdBackCanvas(backCanvasRef.current, editableData, config);
  }, [editableData, config]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 300, 300, 0.88);
      setConfig((prev) => ({ ...prev, schoolLogoDataUrl: url }));
      await saveSchoolSettings({ ...schoolSettings, logoDataUrl: url });
      notify('School logo updated.', 'success');
    } catch {
      notify('Could not upload school logo.', 'error');
    }
  };

  const handleTeacherPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 400, 500, 0.85);
      setEditableData((prev) => ({ ...prev, facePhotoDataUrl: url }));
      if (selectedStaff) {
        await upsertPersonnel({ ...selectedStaff, facePhotoDataUrl: url }, selectedStaff.id);
        notify(`Updated ID portrait for ${selectedStaff.fullName}.`, 'success');
      }
    } catch {
      notify('Could not process teacher photograph.', 'error');
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 500, 200, 0.9);
      setEditableData((prev) => ({ ...prev, signatureDataUrl: url }));
      if (selectedStaff) {
        await upsertPersonnel({ ...selectedStaff, signatureDataUrl: url }, selectedStaff.id);
        notify('Updated employee signature.', 'success');
      }
    } catch {
      notify('Could not process signature image.', 'error');
    }
  };

  const handleSaveTeacherChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    if (!isAdmin) {
      notify('Only the Administrator can create, edit, and generate Teacher IDs.', 'error');
      return;
    }
    setSavingTeacher(true);
    try {
      await upsertPersonnel(
        {
          ...selectedStaff,
          employeeId: editableData.employeeId,
          fullName: editableData.fullName,
          position: editableData.position,
          contactNumber: editableData.contactNumber,
          facePhotoDataUrl: editableData.facePhotoDataUrl,
          dateOfBirth: editableData.dateOfBirth,
          civilStatus: editableData.civilStatus,
          address: editableData.address,
          gsisIdNo: editableData.gsisIdNo,
          tinNo: editableData.tinNo,
          emergencyContactName: editableData.emergencyContactName,
          emergencyContactNumber: editableData.emergencyContactNumber,
          signatureDataUrl: editableData.signatureDataUrl,
        },
        selectedStaff.id,
      );
      notify(`Saved teacher record & ID details for ${editableData.fullName}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save teacher information.', 'error');
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleAddNewStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      notify('Only the Administrator can add teachers.', 'error');
      return;
    }
    if (!newEmpId.trim() || !newFullName.trim()) {
      notify('Please enter Employee ID and Full Name.', 'error');
      return;
    }
    try {
      const newId = await upsertPersonnel({
        employeeId: newEmpId.trim(),
        fullName: newFullName.trim(),
        category: 'Teaching',
        position: newPosition.trim(),
        department: newDept.trim(),
        assignedGrade: '',
        assignedSection: '',
        email: newEmail.trim(),
        contactNumber: newContact.trim(),
        status: 'Active',
      });
      setSelectedPersonnelId(newId);
      setNewEmpId('');
      setNewFullName('');
      setNewEmail('');
      setNewContact('');
      setActiveTab('generator');
      notify('Teacher added to registry and selected in ID generator.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add teacher.', 'error');
    }
  };

  const handleDeleteStaff = async (staff: Personnel) => {
    if (!isAdmin) {
      notify('Only the Administrator can delete teacher records.', 'error');
      return;
    }
    const ok = await confirmAction({
      title: 'Delete Teacher Record',
      message: `Remove ${staff.fullName} (${staff.employeeId}) from the teacher registry?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await deletePersonnel(staff.id);
    notify('Teacher record removed.', 'info');
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const handleDownloadFront = () => {
    if (!frontCanvasRef.current || !editableData.fullName) return;
    triggerDownload(
      frontCanvasRef.current.toDataURL('image/png'),
      `Teacher_ID_Front_${editableData.fullName.replace(/[^a-zA-Z0-9]/g, '_')}.png`,
    );
    notify('Downloaded Teacher ID Front (PNG).', 'success');
  };

  const handleDownloadBack = () => {
    if (!backCanvasRef.current || !editableData.fullName) return;
    triggerDownload(
      backCanvasRef.current.toDataURL('image/png'),
      `Teacher_ID_Back_${editableData.fullName.replace(/[^a-zA-Z0-9]/g, '_')}.png`,
    );
    notify('Downloaded Teacher ID Back (PNG).', 'success');
  };

  const handleSaveBoth = async () => {
    if (!editableData.fullName) return;
    const combined = await renderCombinedTeacherIdCanvas(editableData, config);
    triggerDownload(
      combined.toDataURL('image/png'),
      `Teacher_ID_Front_Back_${editableData.fullName.replace(/[^a-zA-Z0-9]/g, '_')}.png`,
    );
    notify('Saved combined Teacher ID Front & Back sheet.', 'success');
  };

  const handleExportPdf = async () => {
    if (teachingPersonnel.length === 0) {
      notify('No teachers available to export.', 'error');
      return;
    }
    try {
      const allData = teachingPersonnel.map((p) => buildTeacherIdDataFromPersonnel(p));
      await exportTeacherIdsToPdf(allData, config, `Teacher_IDs_CR80_Printable_${schoolSettings.currentSchoolYear}.pdf`);
      notify(`Exported ${teachingPersonnel.length} Teacher IDs into CR80 print-ready PDF with crop marks.`, 'success');
    } catch {
      notify('Failed to generate Teacher ID PDF.', 'error');
    }
  };

  const handleBulkZip = async () => {
    if (teachingPersonnel.length === 0) {
      notify('No teachers available to export.', 'error');
      return;
    }
    setBulkProgress(`0 / ${teachingPersonnel.length}`);
    try {
      const zip = new JSZip();
      const tempFront = document.createElement('canvas');
      const tempBack = document.createElement('canvas');

      for (let i = 0; i < teachingPersonnel.length; i++) {
        const p = teachingPersonnel[i];
        setBulkProgress(`${i + 1} / ${teachingPersonnel.length}`);
        const tData = buildTeacherIdDataFromPersonnel(p);
        await renderTeacherIdFrontCanvas(tempFront, tData, config);
        await renderTeacherIdBackCanvas(tempBack, tData, config);

        const frontBase64 = tempFront.toDataURL('image/png').split(',')[1];
        const backBase64 = tempBack.toDataURL('image/png').split(',')[1];
        const folderName = (p.department || 'Teaching_Faculty').replace(/[^a-zA-Z0-9_-]/g, '_');
        const nameSlug = p.fullName.replace(/[^a-zA-Z0-9_-]/g, '_');
        zip.file(`${folderName}/${p.employeeId}_${nameSlug}_FRONT.png`, frontBase64, { base64: true });
        zip.file(`${folderName}/${p.employeeId}_${nameSlug}_BACK.png`, backBase64, { base64: true });
      }

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `Teacher_IDs_Archive_${schoolSettings.currentSchoolYear}.zip`);
      URL.revokeObjectURL(url);
      notify(`Exported ${teachingPersonnel.length} Teacher ID card pairs into ZIP archive.`, 'success');
    } catch {
      notify('Failed to generate bulk ZIP archive.', 'error');
    } finally {
      setBulkProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Access Restriction Banner */}
      {!isAdmin && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-900 flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-amber-700 shrink-0" />
          <span>
            Notice: Only the Administrator can create, edit, and generate Teacher IDs. You are currently viewing in read-only staff mode.
          </span>
        </div>
      )}

      {/* Top Navigation Switcher */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'generator' ? 'bg-[#5b46f6] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Teacher ID Generator &amp; Preview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('registry')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'registry' ? 'bg-[#5b46f6] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Teacher Registry &amp; Profiles ({teachingPersonnel.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={teachingPersonnel.length === 0}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold disabled:opacity-50 transition-colors"
          >
            <FileText className="w-4 h-4" />
            Print CR80 PDF (Crop Marks)
          </button>
          <button
            type="button"
            disabled={bulkProgress !== null || teachingPersonnel.length === 0}
            onClick={() => void handleBulkZip()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white text-xs font-semibold disabled:opacity-50 transition-colors"
          >
            <Package className="w-4 h-4" />
            {bulkProgress ? `Zipping (${bulkProgress})...` : 'Bulk Download All (ZIP)'}
          </button>
        </div>
      </div>

      {activeTab === 'generator' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Teacher Selection & Editable Fields */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-5">
            {/* Teacher Selection List */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
              <div className="bg-[#140c68] px-5 py-3.5 text-white flex items-center justify-between">
                <h2 className="text-sm font-bold">Select Teacher</h2>
                <span className="text-[11px] font-mono bg-white/10 px-2 py-0.5 rounded">
                  {teachingPersonnel.length} Faculty
                </span>
              </div>

              <div className="p-3 border-b border-slate-100 bg-slate-50/70">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Teacher Name or ID..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
                  />
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                {teachingPersonnel.length === 0 ? (
                  <p className="py-8 px-4 text-center text-xs text-slate-500">
                    No teaching personnel found. Add teachers in the Teacher Registry tab.
                  </p>
                ) : (
                  teachingPersonnel.map((p) => {
                    const isSelected = selectedStaff?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPersonnelId(p.id)}
                        className={`w-full text-left px-4 py-2.5 transition-colors ${
                          isSelected ? 'bg-[#f4f3ff] border-l-4 border-[#5b46f6]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <p className={`text-xs font-bold truncate ${isSelected ? 'text-[#281c7a]' : 'text-slate-900'}`}>
                          {p.fullName.toUpperCase()}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {p.employeeId} · {p.position}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Editable Teacher ID Form */}
            {selectedStaff && (
              <form
                onSubmit={(e) => void handleSaveTeacherChanges(e)}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h3 className="font-bold text-slate-900 text-sm">Edit Teacher ID Details</h3>
                  <button
                    type="submit"
                    disabled={!isAdmin || savingTeacher}
                    className="px-3.5 py-1.5 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white font-semibold disabled:opacity-50 transition-colors"
                  >
                    {savingTeacher ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Full Name (Reference Layout Style)</label>
                    <input
                      disabled={!isAdmin}
                      value={editableData.fullName}
                      onChange={(e) => setEditableData({ ...editableData, fullName: e.target.value })}
                      placeholder="DELA CRUZ, TOMAS CESAR B."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 uppercase disabled:bg-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Employee No.</label>
                      <input
                        disabled={!isAdmin}
                        value={editableData.employeeId}
                        onChange={(e) => setEditableData({ ...editableData, employeeId: e.target.value })}
                        placeholder="0101001"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Position / Rank</label>
                      <input
                        disabled={!isAdmin}
                        value={editableData.position}
                        onChange={(e) => setEditableData({ ...editableData, position: e.target.value })}
                        placeholder="TEACHER II"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 uppercase disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
                      <input
                        disabled={!isAdmin}
                        type="date"
                        value={editableData.dateOfBirth}
                        onChange={(e) => setEditableData({ ...editableData, dateOfBirth: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Civil Status</label>
                      <input
                        disabled={!isAdmin}
                        value={editableData.civilStatus}
                        onChange={(e) => setEditableData({ ...editableData, civilStatus: e.target.value })}
                        placeholder="Married"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Residential Address</label>
                    <input
                      disabled={!isAdmin}
                      value={editableData.address}
                      onChange={(e) => setEditableData({ ...editableData, address: e.target.value })}
                      placeholder="Bagong Bayan, San Simon, Pampanga"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 disabled:bg-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">GSIS ID NO</label>
                      <input
                        disabled={!isAdmin}
                        value={editableData.gsisIdNo}
                        onChange={(e) => setEditableData({ ...editableData, gsisIdNo: e.target.value })}
                        placeholder="123456789"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">TIN NO</label>
                      <input
                        disabled={!isAdmin}
                        value={editableData.tinNo}
                        onChange={(e) => setEditableData({ ...editableData, tinNo: e.target.value })}
                        placeholder="123456789"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <p className="font-bold text-slate-900">Emergency Contact (Back ID)</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Contact Name</label>
                        <input
                          disabled={!isAdmin}
                          value={editableData.emergencyContactName}
                          onChange={(e) => setEditableData({ ...editableData, emergencyContactName: e.target.value })}
                          placeholder="Name Mi. Surname"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Contact Number</label>
                        <input
                          disabled={!isAdmin}
                          value={editableData.emergencyContactNumber}
                          onChange={(e) => setEditableData({ ...editableData, emergencyContactNumber: e.target.value })}
                          placeholder="0990-001-0000"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    {isAdmin && (
                      <>
                        <label className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer">
                          <Camera className="w-4 h-4 text-slate-500" />
                          <span>Upload Photo</span>
                          <input type="file" accept="image/*" onChange={(e) => void handleTeacherPhotoUpload(e)} className="hidden" />
                        </label>
                        <label className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer">
                          <Upload className="w-4 h-4 text-slate-500" />
                          <span>Upload Signature</span>
                          <input type="file" accept="image/*" onChange={(e) => void handleSignatureUpload(e)} className="hidden" />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: Front & Back Live Preview & Downloads */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-5">
            {/* School Customization Toolbar */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">District Line</label>
                  <input
                    value={config.district}
                    onChange={(e) => setConfig({ ...config, district: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">School Name</label>
                  <input
                    value={config.schoolName}
                    onChange={(e) => setConfig({ ...config, schoolName: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Principal / Approving Officer</label>
                  <input
                    value={config.approvingOfficerName}
                    onChange={(e) => setConfig({ ...config, approvingOfficerName: e.target.value, backSignatoryName: e.target.value })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!selectedStaff}
                  onClick={handleDownloadFront}
                  className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold disabled:opacity-50"
                >
                  Download Front
                </button>
                <button
                  type="button"
                  disabled={!selectedStaff}
                  onClick={handleDownloadBack}
                  className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold disabled:opacity-50"
                >
                  Download Back
                </button>
                <button
                  type="button"
                  disabled={!selectedStaff}
                  onClick={() => void handleSaveBoth()}
                  className="px-3.5 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white font-semibold disabled:opacity-50"
                >
                  Save Both Sides
                </button>
              </div>
            </div>

            {/* Live Front and Back Side-by-Side Canvas Previews */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col items-center">
              {!selectedStaff ? (
                <div className="py-20 text-center text-sm text-slate-500">
                  Select a teacher on the left to preview and download high-resolution Teacher ID cards.
                </div>
              ) : (
                <div className="flex flex-row flex-nowrap items-center justify-center gap-8 overflow-x-auto w-full pb-3">
                  <div className="flex flex-col items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-[#140c68] uppercase tracking-wider">Front ID (CR80)</span>
                    <canvas
                      ref={frontCanvasRef}
                      className="w-[270px] xl:w-[310px] h-auto rounded-lg shadow-xl border border-slate-300"
                    />
                  </div>
                  <div className="flex flex-col items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-[#140c68] uppercase tracking-wider">Back ID (CR80)</span>
                    <canvas
                      ref={backCanvasRef}
                      className="w-[270px] xl:w-[310px] h-auto rounded-lg shadow-xl border border-slate-300"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Teacher Registry & Management Tab */
        <div className="space-y-6">
          {isAdmin && (
            <form onSubmit={(e) => void handleAddNewStaff(e)} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#5b46f6]" />
                Add New Teaching Personnel to Registry
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <input
                  required
                  value={newEmpId}
                  onChange={(e) => setNewEmpId(e.target.value)}
                  placeholder="Employee ID * (e.g. 0101001)"
                  className="px-3 py-2 rounded-lg border border-slate-200 font-mono"
                />
                <input
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Full Name * (DELA CRUZ, TOMAS B.)"
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
                <input
                  value={newPosition}
                  onChange={(e) => setNewPosition(e.target.value)}
                  placeholder="Position (TEACHER II)"
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
                <input
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  placeholder="Department / School"
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="Contact Number"
                  className="px-3 py-2 rounded-lg border border-slate-200 font-mono"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white font-semibold"
                >
                  <Plus className="w-4 h-4" /> Add Teacher
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Teaching Personnel Database ({teachingPersonnel.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <th className="py-3 px-4">Employee ID</th>
                    <th className="py-3 px-4">Full Name</th>
                    <th className="py-3 px-4">Position / Rank</th>
                    <th className="py-3 px-4">Department / School</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachingPersonnel.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono font-bold text-[#140c68]">{p.employeeId}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{p.fullName}</td>
                      <td className="py-2.5 px-4 font-semibold text-[#5b46f6]">{p.position}</td>
                      <td className="py-2.5 px-4 text-slate-600">{p.department || '—'}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">{p.contactNumber || '—'}</td>
                      <td className="py-2.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPersonnelId(p.id);
                            setActiveTab('generator');
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-semibold border border-emerald-200 transition-colors"
                        >
                          Generate ID
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteStaff(p)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors inline-block align-middle"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
