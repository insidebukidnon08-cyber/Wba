import React, { useEffect, useState } from 'react';
import { DatabaseBackup, Download, RotateCcw, ShieldAlert, Upload } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import type { BackupRecord } from '../types/sdms';

const AUTO_BACKUP_KEY = 'sdms_auto_backup_schedule';

export function BackupRestoreModule() {
  const { backups, learners, grades, attendance, healthRecords, createBackup, restoreBackup } = useData();
  const { notify, confirmAction } = useUiFeedback();

  const [label, setLabel] = useState(() => `Manual Backup ${new Date().toISOString().slice(0, 10)}`);
  const [creating, setCreating] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [autoSchedule, setAutoSchedule] = useState<'off' | 'daily' | 'weekly'>(() => {
    const saved = localStorage.getItem(AUTO_BACKUP_KEY);
    return saved === 'daily' || saved === 'weekly' ? saved : 'off';
  });

  useEffect(() => {
    localStorage.setItem(AUTO_BACKUP_KEY, autoSchedule);
  }, [autoSchedule]);

  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setCreating(true);
    try {
      await createBackup(label.trim(), 'Manual');
      notify('Database snapshot created and stored securely.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create backup.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadJson = (backup: BackupRecord) => {
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SDMS_Backup_${backup.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = async (backup: BackupRecord) => {
    const ok = await confirmAction({
      title: 'Confirm Database Restore',
      message: `Restoring "${backup.label}" (${backup.recordCount} records) will overwrite matching records in your live database. Continue?`,
      confirmLabel: 'Restore Backup',
      danger: true,
    });
    if (!ok) return;
    setRestoringId(backup.id);
    try {
      await restoreBackup(backup);
      notify(`Restored backup "${backup.label}" successfully.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoringId(null);
    }
  };

  const handleUploadRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupRecord;
      if (!parsed || !parsed.snapshot) {
        notify('Invalid backup file format.', 'error');
        return;
      }
      await handleRestore(parsed);
    } catch {
      notify('Could not parse backup JSON file.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual & Scheduled Controls */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <DatabaseBackup className="w-5 h-5 text-[#064e3b]" />
            <span>Create Manual Backup Snapshot</span>
          </h2>

          <p className="text-xs text-slate-600 leading-relaxed">
            Current database contains{' '}
            <strong className="font-mono tabular-nums text-slate-900">{learners.length}</strong> learners,{' '}
            <strong className="font-mono tabular-nums text-slate-900">{grades.length}</strong> grade entries,{' '}
            <strong className="font-mono tabular-nums text-slate-900">{attendance.length}</strong> attendance logs, and{' '}
            <strong className="font-mono tabular-nums text-slate-900">{healthRecords.length}</strong> health records.
          </p>

          <form onSubmit={(e) => void handleCreateBackup(e)} className="flex flex-wrap gap-3 text-xs">
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Backup label..."
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white font-semibold disabled:opacity-50 transition-colors"
            >
              <DatabaseBackup className="w-4 h-4" />
              {creating ? 'Backing up...' : 'Create Backup Now'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Automatic Scheduled Backups</p>
              <p className="text-slate-500 mt-0.5">Configure automated snapshot cadence when admins sign in.</p>
            </div>
            <select
              value={autoSchedule}
              onChange={(e) => {
                const v = e.target.value as 'off' | 'daily' | 'weekly';
                setAutoSchedule(v);
                notify(`Automatic backup schedule set to: ${v.toUpperCase()}`, 'info');
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#5b46f6]/20 focus:border-[#5b46f6]"
            >
              <option value="off">Manual Only</option>
              <option value="daily">Daily Scheduled Backup</option>
              <option value="weekly">Weekly Scheduled Backup</option>
            </select>
          </div>
        </div>

        {/* File Restore Box */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldAlert className="w-5 h-5 text-amber-600" />
            <span>Restore from Backup File</span>
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Upload a previously exported SDMS JSON backup file to restore learner, grade, attendance, and school configuration records. Administrator confirmation is required before overwriting.
          </p>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#5b46f6] bg-slate-50 hover:bg-violet-50/40 rounded-xl p-6 cursor-pointer transition-colors">
            <Upload className="w-6 h-6 text-[#5b46f6] mb-2" />
            <span className="text-xs font-semibold text-slate-700">Select JSON Backup File to Restore</span>
            <input type="file" accept=".json,application/json" onChange={(e) => void handleUploadRestore(e)} className="hidden" />
          </label>
        </div>
      </div>

      {/* Backup History Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">Backup History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Label</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Records</th>
                <th className="py-3 px-4">Created By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {backups.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                    No database backups created yet.
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{b.label}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{b.backupType}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">{b.recordCount}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{b.createdBy}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => handleDownloadJson(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        <button
                          type="button"
                          disabled={restoringId === b.id}
                          onClick={() => void handleRestore(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d8] text-white disabled:opacity-50 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {restoringId === b.id ? 'Restoring...' : 'Restore'}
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
  );
}
