import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Eye, FileText, Search, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { readFileAsDataUrl } from '../lib/imageUtils';
import { DEFAULT_SUBJECTS, GRADE_LEVELS, SCHOOL_YEARS, type LearningResource } from '../types/sdms';

function detectFileType(name: string): LearningResource['fileType'] {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'PDF';
  if (ext === 'doc' || ext === 'docx') return 'DOCX';
  if (ext === 'ppt' || ext === 'pptx') return 'PPTX';
  if (ext === 'xls' || ext === 'xlsx') return 'XLSX';
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return 'IMAGE';
  return 'OTHER';
}

export function LearningResourcesModule() {
  const { userProfile, hasRole } = useAuth();
  const { learningResources, schoolSettings, addLearningResource, deleteLearningResource } = useData();
  const { notify, confirmAction } = useUiFeedback();

  const canUpload = hasRole('admin', 'school_head', 'teacher');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [syFilter, setSyFilter] = useState('All');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [gradeLevel, setGradeLevel] = useState<string>(GRADE_LEVELS[0]);
  const [subject, setSubject] = useState<string>(DEFAULT_SUBJECTS[0]);
  const [schoolYear, setSchoolYear] = useState(schoolSettings.currentSchoolYear);
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [previewItem, setPreviewItem] = useState<LearningResource | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learningResources.filter((r) => {
      if (gradeFilter !== 'All' && r.gradeLevel !== gradeFilter) return false;
      if (subjectFilter !== 'All' && r.subject !== subjectFilter) return false;
      if (syFilter !== 'All' && r.schoolYear !== syFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !r.fileName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [learningResources, search, gradeFilter, subjectFilter, syFilter]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !fileObj || !title.trim()) {
      notify('Please provide a title and select a file.', 'error');
      return;
    }
    if (fileObj.size > 450 * 1024) {
      notify('File exceeds 450 KB limit for direct database storage. Please compress or upload a smaller document.', 'error');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(fileObj);
      await addLearningResource({
        title: title.trim(),
        description: description.trim(),
        gradeLevel,
        subject,
        schoolYear,
        fileName: fileObj.name,
        fileType: detectFileType(fileObj.name),
        fileSizeBytes: fileObj.size,
        fileDataUrl: dataUrl,
        uploadedBy: userProfile.email,
      });
      setTitle('');
      setDescription('');
      setFileObj(null);
      notify('Learning resource uploaded to library.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload resource.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (r: LearningResource) => {
    const ok = await confirmAction({
      title: 'Delete Learning Resource',
      message: `Remove "${r.title}" (${r.fileName}) from the digital library?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await deleteLearningResource(r.id);
    notify('Resource removed.', 'info');
  };

  const handleDownload = (r: LearningResource) => {
    const a = document.createElement('a');
    a.href = r.fileDataUrl;
    a.download = r.fileName;
    a.click();
  };

  return (
    <div className="space-y-5">
      {canUpload && (
        <form onSubmit={(e) => void handleUpload(e)} className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Upload className="w-5 h-5 text-[#5b46f6]" />
            Upload Learning Material (PDF, DOCX, PPTX, XLSX, Image)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resource title (e.g. Quarter 2 Calculus Module) *"
              className="px-3 py-2 rounded-lg border border-slate-200 lg:col-span-2"
            />
            <select
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
            >
              {GRADE_LEVELS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
            >
              {DEFAULT_SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={schoolYear}
              onChange={(e) => setSchoolYear(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
            >
              {SCHOOL_YEARS.map((sy) => (
                <option key={sy} value={sy}>SY {sy}</option>
              ))}
            </select>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short topic description..."
              className="px-3 py-2 rounded-lg border border-slate-200 lg:col-span-2"
            />
            <input
              type="file"
              required
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,image/*"
              onChange={(e) => setFileObj(e.target.files?.[0] ?? null)}
              className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Publish to Resource Library'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search learning materials..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
          />
        </div>
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
          <option value="All">All Grades</option>
          {GRADE_LEVELS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
          <option value="All">All Subjects</option>
          {DEFAULT_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={syFilter} onChange={(e) => setSyFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
          <option value="All">All School Years</option>
          {SCHOOL_YEARS.map((sy) => <option key={sy} value={sy}>SY {sy}</option>)}
        </select>
      </div>

      {/* Resource Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          No learning resources available for the selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-lg bg-violet-50 text-[#5b46f6] flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono font-bold text-slate-500">
                    {r.fileType} · {Math.max(1, Math.round(r.fileSizeBytes / 1024))} KB
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{r.title}</h3>
                <p className="text-xs text-slate-500">
                  {r.gradeLevel} · {r.subject} · SY {r.schoolYear}
                </p>
                {r.description && <p className="text-xs text-slate-600 line-clamp-2">{r.description}</p>}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {(r.fileType === 'PDF' || r.fileType === 'IMAGE') && (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownload(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
                {canUpload && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(r)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete Resource"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full h-[82vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="w-4 h-4 text-[#5b46f6]" />
                <span>{previewItem.title}</span>
              </div>
              <button type="button" onClick={() => setPreviewItem(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100 p-4 overflow-auto flex items-center justify-center">
              {previewItem.fileType === 'IMAGE' ? (
                <img src={previewItem.fileDataUrl} alt={previewItem.title} className="max-h-full max-w-full rounded-lg shadow" />
              ) : (
                <iframe src={previewItem.fileDataUrl} title={previewItem.title} className="w-full h-full rounded-lg bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
