import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Search,
  Download,
  Package,
  Upload,
  SlidersHorizontal,
  Image as ImageIcon,
  Camera,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUiFeedback } from '../components/Toast';
import { compressImageFile } from '../lib/imageUtils';
import {
  renderCombinedBothSides,
  renderIdBackCanvas,
  renderIdFrontCanvas,
  type IdCardDesignConfig,
} from '../lib/idCardRenderer';

export function IdGeneratorModule() {
  const { learners, schoolSettings, upsertLearner, saveSchoolSettings } = useData();
  const { notify } = useUiFeedback();

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);

  const [config, setConfig] = useState<IdCardDesignConfig>(() => ({
    templateStyle: schoolSettings.idTemplateStyle || 'aroroy',
    themeColor: schoolSettings.idThemeColor || '#166534',
    bgImageDataUrl: '',
    bgOpacity: 0.2,
    bgOffsetX: 0,
    bgOffsetY: 0,
    customHeaderLine: 'Republic of the Philippines · Department of Education',
    customCurriculumLabel: 'ENHANCED BASIC EDUCATION PROGRAM (EBEP)',
    customReminders: [
      `This is an official Student's Identification Card of ${schoolSettings.schoolName}.`,
      'This card is non-transferable.',
      'It must be always worn inside the School Campus.',
      'If tampered, corresponding sanction will be subjected.',
      `If lost and found, please return to the Principal's Office, ${schoolSettings.schoolName}.`,
    ],
    schoolLogoDataUrl: schoolSettings.logoDataUrl || '/assets/aistudio/unnamed_fe90b3a2.webp',
  }));

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeLearners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learners.filter((l) => {
      if (l.enrollmentStatus === 'Archived') return false;
      if (!q) return true;
      return l.fullName.toLowerCase().includes(q) || l.lrn.includes(q);
    });
  }, [learners, search]);

  const selectedLearner = useMemo(() => {
    return activeLearners.find((l) => l.id === selectedId) ?? activeLearners[0] ?? null;
  }, [activeLearners, selectedId]);

  useEffect(() => {
    if (schoolSettings.logoDataUrl) {
      setConfig((prev) =>
        prev.schoolLogoDataUrl ? prev : { ...prev, schoolLogoDataUrl: schoolSettings.logoDataUrl },
      );
    }
  }, [schoolSettings.logoDataUrl]);

  useEffect(() => {
    if (!selectedLearner) return;
    if (frontCanvasRef.current) {
      void renderIdFrontCanvas(frontCanvasRef.current, selectedLearner, schoolSettings, config);
    }
    if (backCanvasRef.current) {
      void renderIdBackCanvas(backCanvasRef.current, selectedLearner, schoolSettings, config);
    }
  }, [selectedLearner, schoolSettings, config]);

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 800, 1200, 0.85);
      setConfig((prev) => ({ ...prev, bgImageDataUrl: url }));
    } catch {
      notify('Could not load background image.', 'error');
    }
  };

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

  const handleLearnerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedLearner) return;
    try {
      const url = await compressImageFile(file, 360, 420, 0.82);
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = selectedLearner;
      await upsertLearner({ ...rest, photoDataUrl: url }, selectedLearner.id);
      notify(`Updated photo for ${selectedLearner.fullName}.`, 'success');
    } catch {
      notify('Could not update learner photo.', 'error');
    }
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const handleDownloadFront = () => {
    if (!frontCanvasRef.current || !selectedLearner) return;
    triggerDownload(frontCanvasRef.current.toDataURL('image/png'), `ID_Front_${selectedLearner.lastName}_${selectedLearner.lrn}.png`);
  };

  const handleDownloadBack = () => {
    if (!backCanvasRef.current || !selectedLearner) return;
    triggerDownload(backCanvasRef.current.toDataURL('image/png'), `ID_Back_${selectedLearner.lastName}_${selectedLearner.lrn}.png`);
  };

  const handleSaveBoth = async () => {
    if (!selectedLearner) return;
    const combined = await renderCombinedBothSides(selectedLearner, schoolSettings, config);
    triggerDownload(combined.toDataURL('image/png'), `ID_Front_Back_${selectedLearner.lastName}_${selectedLearner.lrn}.png`);
    notify('Saved combined Front & Back ID sheet.', 'success');
  };

  const handleBulkZip = async () => {
    if (activeLearners.length === 0) {
      notify('No learners available to export.', 'error');
      return;
    }
    setBulkProgress(`0 / ${activeLearners.length}`);
    try {
      const zip = new JSZip();
      const tempFront = document.createElement('canvas');
      const tempBack = document.createElement('canvas');

      for (let i = 0; i < activeLearners.length; i++) {
        const l = activeLearners[i];
        setBulkProgress(`${i + 1} / ${activeLearners.length}`);
        await renderIdFrontCanvas(tempFront, l, schoolSettings, config);
        await renderIdBackCanvas(tempBack, l, schoolSettings, config);
        const frontBase64 = tempFront.toDataURL('image/png').split(',')[1];
        const backBase64 = tempBack.toDataURL('image/png').split(',')[1];
        const folderName = `${l.gradeLevel}_${l.section}`.replace(/[^a-zA-Z0-9_-]/g, '_');
        zip.file(`${folderName}/${l.lrn}_${l.lastName}_FRONT.png`, frontBase64, { base64: true });
        zip.file(`${folderName}/${l.lrn}_${l.lastName}_BACK.png`, backBase64, { base64: true });
      }

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `Learner_IDs_${schoolSettings.currentSchoolYear}.zip`);
      URL.revokeObjectURL(url);
      notify(`Exported ${activeLearners.length} ID pairs into ZIP archive.`, 'success');
    } catch {
      notify('Failed to generate bulk ID ZIP.', 'error');
    } finally {
      setBulkProgress(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Learner Selection */}
      <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="bg-[#5b46f6] px-5 py-4 text-white">
          <h2 className="text-base font-bold">Learner Selection</h2>
        </div>

        <div className="p-4 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Name or LRN..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
            />
          </div>
        </div>

        <div className="max-h-[430px] overflow-y-auto divide-y divide-slate-100">
          {activeLearners.length === 0 ? (
            <p className="py-10 px-4 text-center text-xs text-slate-500">
              No learners found. Enroll learners in Learner Registry first.
            </p>
          ) : (
            activeLearners.map((l) => {
              const isSelected = selectedLearner?.id === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedId(l.id)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    isSelected ? 'bg-[#f4f3ff] border-l-4 border-[#5b46f6]' : 'hover:bg-slate-50'
                  }`}
                >
                  <p className={`text-sm font-bold truncate ${isSelected ? 'text-[#281c7a]' : 'text-slate-900'}`}>
                    {l.fullName.toUpperCase()}
                  </p>
                  <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                    LRN: {l.lrn} | {l.gradeLevel.replace('Grade ', 'G')}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/70">
          <button
            type="button"
            disabled={bulkProgress !== null || activeLearners.length === 0}
            onClick={() => void handleBulkZip()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#064e3b] hover:bg-[#053f30] text-white text-xs font-bold transition-colors disabled:opacity-50"
          >
            <Package className="w-4 h-4" />
            {bulkProgress ? `Generating ZIP (${bulkProgress})...` : 'Bulk Download All IDs (ZIP)'}
          </button>
        </div>
      </div>

      {/* Right Column: ID Controls & Dual Preview */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-5">
        {/* Toolbar Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium text-slate-700">
              <ImageIcon className="w-4 h-4 text-slate-500" />
              <span>ID BG Image</span>
              <input type="file" accept="image/*" onChange={(e) => void handleBgUpload(e)} className="hidden" />
            </label>

            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-600">Opacity</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={config.bgOpacity}
                onChange={(e) => setConfig({ ...config, bgOpacity: Number(e.target.value) })}
                className="w-20 accent-[#5b46f6]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-600">X</span>
              <input
                type="range"
                min={-100}
                max={100}
                value={config.bgOffsetX}
                onChange={(e) => setConfig({ ...config, bgOffsetX: Number(e.target.value) })}
                className="w-16 accent-[#5b46f6]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-600">Y</span>
              <input
                type="range"
                min={-100}
                max={100}
                value={config.bgOffsetY}
                onChange={(e) => setConfig({ ...config, bgOffsetY: Number(e.target.value) })}
                className="w-16 accent-[#5b46f6]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-600">Theme Color</span>
              <input
                type="color"
                value={config.themeColor}
                onChange={(e) => setConfig({ ...config, themeColor: e.target.value })}
                className="w-8 h-7 rounded border border-slate-200 cursor-pointer"
              />
            </div>

            <select
              value={config.templateStyle}
              onChange={(e) => setConfig({ ...config, templateStyle: e.target.value as 'malaya' | 'aroroy' })}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-medium text-slate-700"
            >
              <option value="aroroy">Template: Official Multi-Year ID (WBA Style)</option>
              <option value="malaya">Template: Classic Vertical ID</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700">
                <Upload className="w-3.5 h-3.5" />
                Change School Logo
                <input type="file" accept="image/*" onChange={(e) => void handleLogoUpload(e)} className="hidden" />
              </label>

              {selectedLearner && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700">
                  <Camera className="w-3.5 h-3.5" />
                  Upload Learner Photo
                  <input type="file" accept="image/*" onChange={(e) => void handleLearnerPhotoUpload(e)} className="hidden" />
                </label>
              )}

              <button
                type="button"
                onClick={() => setShowTextEditor((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showTextEditor ? 'Hide Text Layout' : 'Edit ID Text'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!selectedLearner}
                onClick={handleDownloadFront}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Download Front
              </button>
              <button
                type="button"
                disabled={!selectedLearner}
                onClick={handleDownloadBack}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Download Back
              </button>
              <button
                type="button"
                disabled={!selectedLearner}
                onClick={() => void handleSaveBoth()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white text-xs font-semibold disabled:opacity-50"
              >
                Save Both
              </button>
            </div>
          </div>

          {showTextEditor && (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Top Header Line</label>
                <input
                  value={config.customHeaderLine}
                  onChange={(e) => setConfig({ ...config, customHeaderLine: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Curriculum Label</label>
                <input
                  value={config.customCurriculumLabel}
                  onChange={(e) => setConfig({ ...config, customCurriculumLabel: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-600 mb-1">Important Reminders (one per line)</label>
                <textarea
                  rows={3}
                  value={config.customReminders.join('\n')}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      customReminders: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
                />
              </div>
            </div>
          )}
        </div>

        {/* Front & Back Live Canvas Previews (Landscape Side-by-Side) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6">
          {!selectedLearner ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Select a learner on the left to preview and download high-resolution ID cards.
            </div>
          ) : (
            <div className="flex flex-row flex-nowrap items-center justify-center gap-6 overflow-x-auto pb-2">
              <div className="flex flex-col items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-slate-500">Front Design (300 DPI)</span>
                <canvas
                  ref={frontCanvasRef}
                  className="w-[260px] xl:w-[300px] h-auto rounded-lg shadow-lg border border-slate-200"
                />
              </div>
              <div className="flex flex-col items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-slate-500">Back Design (300 DPI)</span>
                <canvas
                  ref={backCanvasRef}
                  className="w-[260px] xl:w-[300px] h-auto rounded-lg shadow-lg border border-slate-200"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
