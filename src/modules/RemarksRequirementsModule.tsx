import React, { useMemo, useState } from 'react';
import { exportObjectsToExcel } from '../lib/spreadsheet';
import { CheckCircle2, Clock, ClipboardCheck, Download, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { GRADE_LEVELS, STANDARD_REQUIREMENTS, type LearnerRequirement } from '../types/sdms';

export function RemarksRequirementsModule() {
  const { userProfile, hasRole } = useAuth();
  const { learners, requirements, schoolSettings, saveRequirement } = useData();
  const { notify } = useUiFeedback();

  const canEdit = hasRole('admin', 'school_head', 'registrar', 'teacher');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [learnerFilter, setLearnerFilter] = useState('All');

  const [formLearnerId, setFormLearnerId] = useState('');
  const [docName, setDocName] = useState<string>(STANDARD_REQUIREMENTS[0]);
  const [docStatus, setDocStatus] = useState<'Submitted' | 'Pending'>('Pending');
  const [teacherRemark, setTeacherRemark] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const activeLearners = useMemo(
    () => learners.filter((l) => l.enrollmentStatus !== 'Archived'),
    [learners],
  );

  const filteredReqs = useMemo(() => {
    return requirements.filter((r) => {
      if (gradeFilter !== 'All' && r.gradeLevel !== gradeFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (learnerFilter !== 'All' && r.learnerId !== learnerFilter) return false;
      return true;
    });
  }, [requirements, gradeFilter, statusFilter, learnerFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    const target = activeLearners.find((l) => l.id === (formLearnerId || activeLearners[0]?.id));
    if (!target) return;
    setSaving(true);
    try {
      await saveRequirement({
        learnerId: target.id,
        lrn: target.lrn,
        learnerName: target.fullName,
        gradeLevel: target.gradeLevel,
        section: target.section,
        schoolYear: target.schoolYear,
        documentName: docName,
        status: docStatus,
        teacherRemark: teacherRemark.trim(),
        note: note.trim(),
        updatedBy: userProfile.email,
      });
      setTeacherRemark('');
      setNote('');
      notify('Requirement and teacher remark saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save requirement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (req: LearnerRequirement) => {
    if (!userProfile) return;
    const { id, createdAt: _c, updatedAt: _u, ...rest } = req;
    const nextStatus = req.status === 'Submitted' ? 'Pending' : 'Submitted';
    await saveRequirement({ ...rest, status: nextStatus, updatedBy: userProfile.email }, id);
    notify(`Marked ${req.documentName} as ${nextStatus}.`, 'info');
  };

  const handleExport = async () => {
    const rows = filteredReqs.map((r) => ({
      LRN: r.lrn,
      LearnerName: r.learnerName,
      GradeLevel: r.gradeLevel,
      Section: r.section,
      Document: r.documentName,
      Status: r.status,
      TeacherRemark: r.teacherRemark,
      Note: r.note,
      UpdatedBy: r.updatedBy,
    }));
    await exportObjectsToExcel(rows, 'Requirements', `Requirements_Summary_${schoolSettings.currentSchoolYear}.xlsx`);
    notify('Requirements summary exported.', 'success');
  };

  return (
    <div className="space-y-5">
      {canEdit && (
        <form onSubmit={(e) => void handleAdd(e)} className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#5b46f6]" />
            Add Requirement Checklist &amp; Teacher Remark
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Learner *</label>
              <select
                value={formLearnerId || activeLearners[0]?.id || ''}
                onChange={(e) => setFormLearnerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                {activeLearners.map((l) => (
                  <option key={l.id} value={l.id}>{l.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Requirement Document *</label>
              <select
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                {STANDARD_REQUIREMENTS.map((req) => (
                  <option key={req} value={req}>{req}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Status</label>
              <select
                value={docStatus}
                onChange={(e) => setDocStatus(e.target.value as 'Submitted' | 'Pending')}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50"
              >
                <option value="Pending">Pending</option>
                <option value="Submitted">Submitted</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving || activeLearners.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white font-semibold disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Entry'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              value={teacherRemark}
              onChange={(e) => setTeacherRemark(e.target.value)}
              placeholder="Teacher remark on learner progress or conduct..."
              className="px-3 py-2 rounded-lg border border-slate-200"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document verification note..."
              className="px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>
        </form>
      )}

      {/* Summary & List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <option value="All">All Grades</option>
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={learnerFilter}
                  onChange={(e) => setLearnerFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <option value="All">All Learners</option>
                  {activeLearners.map((l) => (
                    <option key={l.id} value={l.id}>{l.fullName}</option>
                  ))}
                </select>
              </>
            )}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
            >
              <option value="All">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
          >
            <Download className="w-4 h-4" />
            Export Summary
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Learner</th>
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-4">Teacher Remark &amp; Notes</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReqs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                    No requirements or remarks found.
                  </td>
                </tr>
              ) : (
                filteredReqs.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900">{r.learnerName}</p>
                      <p className="text-xs text-slate-500">{r.gradeLevel} · {r.section}</p>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{r.documentName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 max-w-md">
                      {r.teacherRemark && <p className="text-slate-800 font-medium">{r.teacherRemark}</p>}
                      {r.note && <p className="text-slate-500 mt-0.5">{r.note}</p>}
                      {!r.teacherRemark && !r.note && '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      {r.status === 'Submitted' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Clock className="w-3.5 h-3.5" /> Pending
                        </span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void toggleStatus(r)}
                          className="text-xs font-semibold text-[#5b46f6] hover:underline"
                        >
                          Mark {r.status === 'Submitted' ? 'Pending' : 'Submitted'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
