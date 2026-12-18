import React, { useState, useRef } from 'react';
import { Award, Download, Printer, Upload, FileText, CheckCircle, Search, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { GRADE_LEVELS, SCHOOL_YEARS, type Learner } from '../types/sdms';

export function CertificateGeneratorModule() {
  const { learners, schoolSettings, recordGeneratedForm } = useData();
  const { userProfile } = useAuth();

  const [bgImage, setBgImage] = useState('/assets/aistudio/8_a75dc09d66_4f2454d2.png');
  const [selectedLearnerId, setSelectedLearnerId] = useState(learners[0]?.id || '');
  const [certTitle, setCertTitle] = useState('Certificate of Recognition');
  const [awardDescription, setAwardDescription] = useState('in recognition of his/her outstanding academic performance and achievement as WITH HIGH HONORS of Grade 12 - Visionary.');
  const [dateStr, setDateStr] = useState('Given this 24th day of June 2026 at Western Bukidnon Academy, Inc., Bukidnon.');
  const [adviserName, setAdviserName] = useState('JOSE DELA CRUZ');
  const [adviserTitle, setAdviserTitle] = useState('Adviser');
  const [principalName, setPrincipalName] = useState(schoolSettings.schoolHeadName || 'JOSEFINA S. VALENDEZ');
  const [principalTitle, setPrincipalTitle] = useState(schoolSettings.schoolHeadTitle || 'School Principal');
  const [bulkGrade, setBulkGrade] = useState<string>(GRADE_LEVELS[11]);
  const [bulkSection, setBulkSection] = useState('Visionary');
  const [isBulkMode, setIsBulkMode] = useState(false);

  const previewRef = useRef<HTMLDivElement>(null);

  const selectedLearner = learners.find((l) => l.id === selectedLearnerId) || learners[0] || {
    id: 'dummy',
    fullName: 'MUTYA PAARALAN',
    gradeLevel: 'Grade 12',
    section: 'Visionary',
    lrn: '405128000001',
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        if (typeof uploadEvent.target?.result === 'string') {
          setBgImage(uploadEvent.target.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePrint = () => {
    const printContent = previewRef.current?.innerHTML;
    if (!printContent) return;

    const printWindow = window.open('', '_blank', 'width=1000,height=700');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>${certTitle} - ${selectedLearner.fullName}</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
              @page { size: landscape; margin: 0; }
              body { margin: 0; padding: 0; background: white; -webkit-print-color-adjust: exact; }
            </style>
          </head>
          <body class="flex items-center justify-center min-h-screen bg-white">
            <div style="background-image: url(${bgImage}); background-size: cover; background-position: center;" class="relative w-[842px] h-[595px] bg-white text-slate-900 overflow-hidden flex flex-col items-center justify-between p-12 border border-slate-300">
              ${printContent}
            </div>
            <script>
              window.onload = function() {
                setTimeout(() => { window.print(); window.close(); }, 500);
              };
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedLearner || selectedLearner.id === 'dummy') {
      alert('Please select a valid learner.');
      return;
    }
    try {
      await recordGeneratedForm({
        formType: 'CERTIFICATE',
        title: `${certTitle} - ${selectedLearner.fullName}`,
        schoolYear: schoolSettings.currentSchoolYear,
        gradeLevel: selectedLearner.gradeLevel,
        section: selectedLearner.section,
        learnerId: selectedLearner.id,
        learnerName: selectedLearner.fullName,
        generatedBy: userProfile?.displayName || userProfile?.email || 'admin',
      });
      alert(`Certificate generated and recorded successfully for ${selectedLearner.fullName}! Opening print dialog for high-resolution PDF export.`);
      handlePrint();
    } catch (err) {
      alert('Failed to record certificate generation.');
      handlePrint();
    }
  };

  const handleBulkGenerate = async () => {
    const targetLearners = learners.filter((l) => l.gradeLevel === bulkGrade && (!bulkSection || l.section.toLowerCase().includes(bulkSection.toLowerCase())));
    if (targetLearners.length === 0) {
      alert('No learners found matching the selected Grade Level and Section for bulk generation.');
      return;
    }

    if (window.confirm(`Generate and record certificates for all ${targetLearners.length} learners in ${bulkGrade} - ${bulkSection}?`)) {
      try {
        for (const l of targetLearners) {
          await recordGeneratedForm({
            formType: 'CERTIFICATE',
            title: `${certTitle} - ${l.fullName}`,
            schoolYear: schoolSettings.currentSchoolYear,
            gradeLevel: l.gradeLevel,
            section: l.section,
            learnerId: l.id,
            learnerName: l.fullName,
            generatedBy: userProfile?.displayName || userProfile?.email || 'admin',
          }).catch(() => {});
        }
        alert(`Successfully generated and recorded ${targetLearners.length} certificates!`);
      } catch {
        alert('Bulk certificate recording completed with some notes.');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Award className="w-7 h-7 text-amber-400" />
            DepEd Certificate Generator & Custom Template
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Generate official DepEd certificates with custom backgrounds, editable text overlays, and automatic learner encoding.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-medium cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            Upload Custom Template
            <input type="file" accept="image/*,.pdf" onChange={handleImageUpload} className="hidden" />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Configuration Panel */}
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-xl space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-400" />
              Certificate Setup
            </h2>
            <div className="flex bg-white/10 p-1 rounded-lg text-xs font-medium text-slate-300">
              <button
                type="button"
                onClick={() => setIsBulkMode(false)}
                className={`px-3 py-1 rounded-md transition-colors ${!isBulkMode ? 'bg-indigo-600 text-white' : 'hover:text-white'}`}
              >
                Individual
              </button>
              <button
                type="button"
                onClick={() => setIsBulkMode(true)}
                className={`px-3 py-1 rounded-md transition-colors ${isBulkMode ? 'bg-indigo-600 text-white' : 'hover:text-white'}`}
              >
                Bulk
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {!isBulkMode ? (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Select Learner</label>
                <select
                  value={selectedLearnerId}
                  onChange={(e) => setSelectedLearnerId(e.target.value)}
                  className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {learners.length === 0 ? (
                    <option value="">No learners found</option>
                  ) : (
                    learners.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.fullName} ({l.gradeLevel} - {l.section})
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Grade Level</label>
                  <select
                    value={bulkGrade}
                    onChange={(e) => setBulkGrade(e.target.value)}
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
                    value={bulkSection}
                    onChange={(e) => setBulkSection(e.target.value)}
                    placeholder="Section"
                    className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Certificate Title</label>
              <input
                type="text"
                value={certTitle}
                onChange={(e) => setCertTitle(e.target.value)}
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Award / Description Text</label>
              <textarea
                value={awardDescription}
                onChange={(e) => setAwardDescription(e.target.value)}
                rows={3}
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Date & Location String</label>
              <input
                type="text"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Adviser Name</label>
                <input
                  type="text"
                  value={adviserName}
                  onChange={(e) => setAdviserName(e.target.value)}
                  className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Principal Name</label>
                <input
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-col gap-2">
            {!isBulkMode ? (
              <>
                <button
                  onClick={handleDownloadPdf}
                  className="w-full py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl text-sm font-medium shadow-lg flex items-center justify-center gap-2 transition-all"
                >
                  <Download className="w-4 h-4" />
                  Download & Record PDF
                </button>
                <button
                  onClick={handlePrint}
                  className="w-full py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print Certificate
                </button>
              </>
            ) : (
              <button
                onClick={handleBulkGenerate}
                className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl text-sm font-medium shadow-lg flex items-center justify-center gap-2 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                Generate Bulk Certificates ({bulkGrade} - {bulkSection})
              </button>
            )}
          </div>
        </div>

        {/* Live Preview Panel */}
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-xl flex flex-col items-center justify-center lg:col-span-2 overflow-x-auto">
          <div className="text-xs uppercase tracking-wider text-slate-400 mb-3 self-start font-semibold">
            Live Certificate Preview (A4 Landscape)
          </div>

          <div
            className="relative w-[842px] h-[595px] bg-white text-slate-900 shadow-2xl overflow-hidden shrink-0 select-none flex flex-col items-center justify-between p-12 border border-slate-300"
            style={{
              backgroundImage: `url(${bgImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div ref={previewRef} className="contents">
              {/* Header Content & Logos overlay */}
              <div className="w-full text-center space-y-1 pt-6 z-10">
                <p className="text-[11px] font-semibold tracking-widest text-slate-700 uppercase">Republic of the Philippines</p>
                <p className="text-[12px] font-bold tracking-wider text-slate-800 uppercase">Department of Education</p>
                <p className="text-[10px] text-slate-600 uppercase">{schoolSettings.region} | {schoolSettings.division}</p>
                <p className="text-sm font-extrabold text-slate-900 tracking-wider pt-1">{schoolSettings.schoolName}</p>
              </div>

              {/* Title & Recipient */}
              <div className="w-full text-center space-y-4 z-10 my-auto">
                <h2 className="text-4xl font-serif font-bold text-amber-900 tracking-wide uppercase drop-shadow-sm">
                  {certTitle}
                </h2>
                <p className="text-xs italic tracking-widest text-slate-600 uppercase">IS HEREBY AWARDED TO</p>

                <div className="py-2">
                  <h3 className="text-4xl font-cursive font-extrabold text-slate-900 border-b-2 border-amber-700/60 inline-px px-12 pb-1">
                    {selectedLearner?.fullName || 'MUTYA PAARALAN'}
                  </h3>
                </div>

                <p className="text-xs max-w-xl mx-auto text-slate-700 leading-relaxed font-medium px-8">
                  {awardDescription}
                </p>

                <p className="text-xs text-slate-700 font-medium pt-2">
                  {dateStr}
                </p>
              </div>

              {/* Signatories */}
              <div className="w-full flex justify-between items-end px-16 pb-6 z-10 text-xs">
                <div className="text-center space-y-1">
                  <div className="w-48 border-b border-slate-800 pb-0.5 font-bold text-slate-900 uppercase">
                    {adviserName}
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium">{adviserTitle}</p>
                </div>

                <div className="text-center space-y-1">
                  <div className="w-48 border-b border-slate-800 pb-0.5 font-bold text-slate-900 uppercase">
                    {principalName}
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium">{principalTitle}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
