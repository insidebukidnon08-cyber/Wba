import React, { useState } from 'react';
import { Users, Plus, Trash2, Edit3, CheckCircle, Search, ShieldAlert, Award, BookOpen } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { GRADE_LEVELS, SCHOOL_YEARS, DEFAULT_SUBJECTS, type TeacherAssignment } from '../types/sdms';

export function TeacherAssignmentModule() {
  const { learners, personnel, teacherAssignments, saveTeacherAssignment, deleteTeacherAssignment } = useData();
  const { userProfile } = useAuth();
  const isAdminOrHead = userProfile?.role === 'admin' || userProfile?.role === 'school_head';

  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState('');
  const [gradeLevel, setGradeLevel] = useState<string>(GRADE_LEVELS[7]);
  const [section, setSection] = useState('Visionary');
  const [subject, setSubject] = useState<string>(DEFAULT_SUBJECTS[0]);
  const [schoolYear, setSchoolYear] = useState<string>(SCHOOL_YEARS[1]);
  const [selectedLearnerIds, setSelectedLearnerIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const teachers = personnel.filter((p) => p.category === 'Teaching');

  const filteredLearners = learners.filter(
    (l) =>
      (!gradeLevel || l.gradeLevel === gradeLevel) &&
      (!section || l.section.toLowerCase().includes(section.toLowerCase())) &&
      (l.fullName.toLowerCase().includes(searchQuery.toLowerCase()) || l.lrn.includes(searchQuery)),
  );

  const handleToggleLearner = (id: string) => {
    setSelectedLearnerIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    if (selectedLearnerIds.length === filteredLearners.length) {
      setSelectedLearnerIds([]);
    } else {
      setSelectedLearnerIds(filteredLearners.map((l) => l.id));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacherEmail) {
      alert('Please select a teacher.');
      return;
    }
    const teacher = teachers.find((t) => t.email === selectedTeacherEmail);
    const teacherName = teacher ? teacher.fullName : selectedTeacherEmail;

    try {
      await saveTeacherAssignment(
        {
          teacherEmail: selectedTeacherEmail,
          teacherName,
          gradeLevel,
          section,
          subject,
          learnerIds: selectedLearnerIds,
          schoolYear,
          assignedBy: userProfile?.displayName || userProfile?.email || 'admin',
        },
        editingId || undefined,
      );
      alert('Teacher assignment saved successfully!');
      setEditingId(null);
      setSelectedLearnerIds([]);
    } catch (err) {
      alert('Failed to save teacher assignment.');
    }
  };

  const handleEdit = (ta: TeacherAssignment) => {
    setEditingId(ta.id);
    setSelectedTeacherEmail(ta.teacherEmail);
    setGradeLevel(ta.gradeLevel);
    setSection(ta.section);
    setSubject(ta.subject);
    setSchoolYear(ta.schoolYear);
    setSelectedLearnerIds(ta.learnerIds || []);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to remove this assignment?')) {
      await deleteTeacherAssignment(id);
    }
  };

  const myAssignments = isAdminOrHead
    ? teacherAssignments
    : teacherAssignments.filter((ta) => ta.teacherEmail.toLowerCase() === userProfile?.email?.toLowerCase());

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Users className="w-7 h-7 text-indigo-400" />
            Teacher-Student Assignment & Access Control
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Assign learners to teachers by grade level, section, and subject. Teachers are restricted to their assigned students.
          </p>
        </div>
      </div>

      {isAdminOrHead && (
        <form onSubmit={handleSave} className="bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-xl space-y-6">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-400" />
            {editingId ? 'Edit Teacher Assignment' : 'Create New Teacher Assignment'}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Select Teacher</label>
              <select
                value={selectedTeacherEmail}
                onChange={(e) => setSelectedTeacherEmail(e.target.value)}
                required
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Choose Teacher --</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.email}>
                    {t.fullName} ({t.position || 'Teacher'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Grade Level</label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Section</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                required
                placeholder="e.g. Visionary"
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Subject / Advisory</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Advisory Class">Advisory Class (All Subjects)</option>
                {DEFAULT_SUBJECTS.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Learner Selection Section */}
          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Assign Learners ({selectedLearnerIds.length} selected)
              </h3>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search learners..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-slate-900/60 border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-medium transition-colors"
                >
                  {selectedLearnerIds.length === filteredLearners.length ? 'Deselect All' : 'Select All Filtered'}
                </button>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto bg-slate-900/40 border border-white/10 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {filteredLearners.length === 0 ? (
                <p className="col-span-full text-center text-xs text-slate-400 py-4">No learners found matching grade and section filters.</p>
              ) : (
                filteredLearners.map((l) => {
                  const isChecked = selectedLearnerIds.includes(l.id);
                  return (
                    <label
                      key={l.id}
                      className={`flex items-center gap-3 p-2 rounded-lg border transition-all cursor-pointer ${
                        isChecked ? 'bg-indigo-600/20 border-indigo-500/50 text-white' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleLearner(l.id)}
                        className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{l.fullName}</p>
                        <p className="text-[10px] text-slate-400">LRN: {l.lrn} | {l.gradeLevel} - {l.section}</p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setSelectedLearnerIds([]);
                }}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-medium transition-colors"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="px-6 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl text-sm font-medium shadow-lg transition-all"
            >
              {editingId ? 'Update Assignment' : 'Save Assignment'}
            </button>
          </div>
        </form>
      )}

      {/* Assignments Overview */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-xl space-y-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-400" />
          Active Teacher Assignments Overview ({myAssignments.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-white/10 text-xs uppercase text-white font-semibold">
              <tr>
                <th className="px-4 py-3 rounded-l-xl">Teacher</th>
                <th className="px-4 py-3">Grade & Section</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Assigned Students</th>
                <th className="px-4 py-3">School Year</th>
                {isAdminOrHead && <th className="px-4 py-3 rounded-r-xl text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {myAssignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    No teacher-student assignments found.
                  </td>
                </tr>
              ) : (
                myAssignments.map((ta) => (
                  <tr key={ta.id} className="hover:bg-white/5 transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{ta.teacherName}</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
                        {ta.gradeLevel} - {ta.section}
                      </span>
                    </td>
                    <td className="px-4 py-3">{ta.subject}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-400">{ta.learnerIds?.length || 0} learners</td>
                    <td className="px-4 py-3 text-slate-400">{ta.schoolYear}</td>
                    {isAdminOrHead && (
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => handleEdit(ta)}
                          className="p-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors"
                          title="Edit Assignment"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(ta.id)}
                          className="p-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-lg transition-colors"
                          title="Delete Assignment"
                        >
                          <Trash2 className="w-4 h-4" />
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
