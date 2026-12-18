import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { getDepEdSealAsset, getSchoolLogoAsset } from '../../lib/deped/depedAssets';
import type { DepEdColumnDef, DepEdFormDocument } from '../../lib/deped/depedFormTypes';

interface DepEdOfficialFormPreviewProps {
  document: DepEdFormDocument;
  schoolLogoUrl?: string;
  readOnly?: boolean;
  onEditCell: (overrideKey: string, value: string) => void;
  onResetOverrides: () => void;
  hasOverrides: boolean;
}

function buildGroupedHeaderSpans(columns: DepEdColumnDef[]) {
  const topHeaders: { label: string; colSpan: number; rowSpan: number; col?: DepEdColumnDef }[] = [];
  const subHeaders: DepEdColumnDef[] = [];

  let i = 0;
  while (i < columns.length) {
    const col = columns[i];
    if (col.groupLabel) {
      let end = i;
      while (end + 1 < columns.length && columns[end + 1].groupLabel === col.groupLabel) {
        end++;
      }
      topHeaders.push({ label: col.groupLabel, colSpan: end - i + 1, rowSpan: 1 });
      for (let k = i; k <= end; k++) {
        subHeaders.push(columns[k]);
      }
      i = end + 1;
    } else {
      topHeaders.push({ label: col.label, colSpan: 1, rowSpan: 2, col });
      i++;
    }
  }
  return { topHeaders, subHeaders };
}

export function DepEdOfficialFormPreview({
  document: docModel,
  schoolLogoUrl,
  readOnly = false,
  onEditCell,
  onResetOverrides,
  hasOverrides,
}: DepEdOfficialFormPreviewProps) {
  const [sealUrl, setSealUrl] = useState<string>('');
  const [logoUrl, setLogoUrl] = useState<string>(schoolLogoUrl || '/assets/aistudio/unnamed_fe90b3a2.webp');
  const [showFlags, setShowFlags] = useState<boolean>(true);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getDepEdSealAsset().then((a) => {
      if (active) setSealUrl(a.dataUrl);
    });
    void getSchoolLogoAsset(schoolLogoUrl).then((a) => {
      if (active && a) setLogoUrl(a.dataUrl);
    });
    return () => {
      active = false;
    };
  }, [schoolLogoUrl]);

  const requiredFlags = docModel.flags.filter((f) => f.severity === 'required');
  const recommendedFlags = docModel.flags.filter((f) => f.severity === 'recommended');

  const jumpToKey = (key?: string) => {
    if (!key) return;
    setFocusedKey(key);
    const el = window.document.querySelector<HTMLElement>(`[data-deped-key="${CSS.escape(key)}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  };

  return (
    <div className="space-y-4">
      {/* Incomplete Fields Review Panel */}
      <div
        className={`rounded-xl border p-4 no-print ${
          requiredFlags.length > 0
            ? 'bg-rose-50/70 border-rose-200'
            : recommendedFlags.length > 0
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-emerald-50/70 border-emerald-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            {docModel.flags.length === 0 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  requiredFlags.length > 0 ? 'text-rose-700' : 'text-amber-700'
                }`}
              />
            )}
            <div className="text-slate-900 font-semibold">
              {docModel.flags.length === 0 ? (
                <span>All official DepEd fields for {docModel.spec.code} are populated and verified.</span>
              ) : (
                <span>
                  Review Flagged Fields: {requiredFlags.length} required · {recommendedFlags.length} recommended missing
                </span>
              )}
            </div>
            <span className="text-xs text-slate-500 hidden sm:inline">
              · {docModel.spec.depEdOrderRef} · Blank fields are never invented
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasOverrides && !readOnly && (
              <button
                type="button"
                onClick={onResetOverrides}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Edits
              </button>
            )}
            {docModel.flags.length > 0 && (
              <button
                type="button"
                onClick={() => setShowFlags((s) => !s)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
              >
                {showFlags ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {showFlags ? 'Hide Review List' : `Show Review List (${docModel.flags.length})`}
              </button>
            )}
          </div>
        </div>

        {showFlags && docModel.flags.length > 0 && (
          <div className="mt-3 max-h-48 overflow-y-auto border border-slate-200 rounded-lg bg-white divide-y divide-slate-100 text-xs">
            {docModel.flags.map((flag) => (
              <div key={flag.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span
                    className={`font-semibold mr-2 ${
                      flag.severity === 'required' ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    [{flag.severity === 'required' ? 'Required' : 'Recommended'}]
                  </span>
                  <span className="font-semibold text-slate-900">{flag.recordLabel}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-medium text-slate-700">{flag.fieldLabel}</span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-mono text-[11px] text-slate-500">Cell {flag.cellRef}</span>
                  <p className="text-slate-500 mt-0.5">{flag.message}</p>
                </div>
                {flag.editableKey && !readOnly && (
                  <button
                    type="button"
                    onClick={() => jumpToKey(flag.editableKey)}
                    className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#5b46f6] hover:text-white text-slate-700 font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Edit Cell
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Authentic DepEd Paper Sheet Preview & Inline Cell Editor */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-4 sm:p-7 overflow-x-auto">
        <div
          className={`mx-auto space-y-5 text-slate-900 ${
            docModel.spec.orientation === 'portrait' ? 'max-w-4xl' : 'min-w-[960px]'
          }`}
        >
          {/* Official DepEd Header Block */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-slate-800 pb-3">
            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              {sealUrl && <img src={sealUrl} alt="Department of Education Seal" className="w-15 h-15 object-contain" />}
            </div>
            <div className="text-center space-y-0.5 flex-1">
              <p className="text-[11px] uppercase tracking-wide text-slate-700">Republic of the Philippines</p>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-900">Department of Education</p>
              <h2 className="text-base sm:text-lg font-bold text-slate-950 tracking-tight">
                {docModel.spec.officialTitle}
              </h2>
              <p className="text-[11px] italic text-slate-600">{docModel.spec.replacesSubtitle}</p>
            </div>
            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              <img src={logoUrl} alt="School Logo" className="w-15 h-15 object-contain" />
            </div>
          </div>

          {/* Official DepEd Metadata Grid Boxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-slate-400 text-xs">
            {docModel.metadataBoxes.map((box) => {
              const isMissing = box.value.trim().length === 0;
              return (
                <div
                  key={box.key}
                  className={`flex items-stretch border-r border-b border-slate-400 ${
                    box.colSpan === 2 ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 border-r border-slate-400 flex items-center min-w-[115px] shrink-0">
                    <span>{box.label}</span>
                  </div>
                  <div
                    className={`flex-1 flex items-center ${
                      isMissing
                        ? box.required
                          ? 'bg-rose-50'
                          : 'bg-amber-50/70'
                        : 'bg-white'
                    }`}
                  >
                    {readOnly || !box.editable ? (
                      <span className="px-2.5 py-1.5 font-semibold text-slate-900">
                        {box.value || <span className="text-rose-600 italic text-[11px]">Missing</span>}
                      </span>
                    ) : (
                      <input
                        data-deped-key={box.key}
                        type="text"
                        value={box.value}
                        onChange={(e) => onEditCell(box.key, e.target.value)}
                        placeholder={box.required ? 'Required — click to enter' : 'Optional / blank'}
                        className={`w-full px-2.5 py-1.5 bg-transparent font-semibold text-slate-900 focus:outline-none focus:bg-violet-50/60 placeholder:text-[11px] placeholder:italic ${
                          box.required ? 'placeholder:text-rose-500' : 'placeholder:text-amber-600'
                        } ${focusedKey === box.key ? 'ring-2 ring-inset ring-[#5b46f6]' : ''}`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Standard Official Tables (SF1 - SF8) */}
          {docModel.tableSections.map((section) => {
            const hasGroups = section.columns.some((c) => Boolean(c.groupLabel));
            const { topHeaders, subHeaders } = buildGroupedHeaderSpans(section.columns);

            return (
              <div key={section.id} className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  {section.title}
                </p>
                <div className="border border-slate-500 overflow-x-auto">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      {hasGroups ? (
                        <>
                          <tr className="bg-[#d9e1f2] text-slate-900 font-bold text-center">
                            {topHeaders.map((th, idx) => (
                              <th
                                key={idx}
                                colSpan={th.colSpan}
                                rowSpan={th.rowSpan}
                                className="border border-slate-500 px-1.5 py-1.5 leading-tight"
                              >
                                {th.label}
                              </th>
                            ))}
                          </tr>
                          <tr className="bg-[#e2efda] text-slate-900 font-bold text-center">
                            {subHeaders.map((sh) => (
                              <th key={sh.key} className="border border-slate-500 px-1.5 py-1.5 leading-tight whitespace-pre-line">
                                {sh.label}
                              </th>
                            ))}
                          </tr>
                        </>
                      ) : (
                        <tr className="bg-[#e2efda] text-slate-900 font-bold text-center">
                          {section.columns.map((c) => (
                            <th key={c.key} className="border border-slate-500 px-2 py-1.5 leading-tight">
                              {c.label}
                            </th>
                          ))}
                        </tr>
                      )}
                    </thead>
                    <tbody>
                      {section.rows.map((row) => {
                        const rowBg =
                          row.rowKind === 'total'
                            ? 'bg-[#d9e1f2] font-bold'
                            : row.rowKind === 'subtotal'
                              ? 'bg-slate-100 font-bold'
                              : 'bg-white hover:bg-slate-50/80';

                        return (
                          <tr key={row.id} className={rowBg}>
                            {section.columns.map((col) => {
                              const cell = row.cells[col.key];
                              const val = cell?.value ?? '';
                              const isMissing = row.rowKind === 'data' && Boolean(cell?.missing);
                              const alignCls =
                                (cell?.align ?? col.align) === 'center'
                                  ? 'text-center'
                                  : (cell?.align ?? col.align) === 'right'
                                    ? 'text-right'
                                    : 'text-left';

                              const highlightCls = isMissing
                                ? cell?.required
                                  ? 'bg-rose-50/90'
                                  : 'bg-amber-50/50'
                                : '';

                              return (
                                <td
                                  key={col.key}
                                  className={`border border-slate-400 p-0 ${alignCls} ${highlightCls} ${
                                    col.mono || cell?.mono ? 'font-mono tabular-nums' : ''
                                  }`}
                                >
                                  {readOnly || !cell?.editableKey || row.rowKind !== 'data' ? (
                                    <div className="px-1.5 py-1 min-h-[24px]">{val}</div>
                                  ) : cell.inputType === 'select' && cell.options ? (
                                    <select
                                      data-deped-key={cell.editableKey}
                                      value={val}
                                      onChange={(e) => onEditCell(cell.editableKey!, e.target.value)}
                                      className={`w-full px-1 py-1 bg-transparent text-[11px] focus:outline-none focus:bg-violet-50 ${alignCls} ${
                                        focusedKey === cell.editableKey ? 'ring-2 ring-inset ring-[#5b46f6]' : ''
                                      }`}
                                    >
                                      {cell.options.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt || '—'}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      data-deped-key={cell.editableKey}
                                      type={cell.inputType === 'number' ? 'number' : 'text'}
                                      value={val}
                                      title={isMissing ? `Incomplete (${cell.cellRef}) — click to fill` : cell.cellRef}
                                      onChange={(e) => onEditCell(cell.editableKey!, e.target.value)}
                                      placeholder={isMissing && cell.required ? 'Missing' : ''}
                                      className={`w-full px-1.5 py-1 bg-transparent text-[11px] focus:outline-none focus:bg-violet-50 placeholder:text-rose-400 placeholder:italic ${alignCls} ${
                                        focusedKey === cell.editableKey ? 'ring-2 ring-inset ring-[#5b46f6]' : ''
                                      }`}
                                    />
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          {/* Official SF9 Progress Report Card Layout */}
          {docModel.sf9Card && (
            <div className="space-y-5">
              {/* Learner Identification Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-l border-slate-500 text-xs">
                <div className="border-r border-b border-slate-500 px-3 py-2">
                  <span className="text-slate-500 mr-2">Name:</span>
                  <strong className="text-slate-950">{docModel.sf9Card.learnerName}</strong>
                </div>
                <div className="border-r border-b border-slate-500 px-3 py-2">
                  <span className="text-slate-500 mr-2">Learner Reference Number (LRN):</span>
                  <strong className="font-mono text-slate-950">{docModel.sf9Card.lrn}</strong>
                </div>
                <div className="border-r border-b border-slate-500 px-3 py-2">
                  <span className="text-slate-500 mr-2">Age / Sex:</span>
                  <span className="font-semibold">
                    {docModel.sf9Card.age} / {docModel.sf9Card.sex}
                  </span>
                </div>
                <div className="border-r border-b border-slate-500 px-3 py-2">
                  <span className="text-slate-500 mr-2">Grade &amp; Section:</span>
                  <span className="font-semibold">
                    {docModel.sf9Card.grade} - {docModel.sf9Card.section}
                  </span>
                </div>
                <div className="border-r border-b border-slate-500 px-3 py-2 sm:col-span-2">
                  <span className="text-slate-500 mr-2">Track / Curriculum:</span>
                  <span className="font-semibold">{docModel.sf9Card.trackStrand || 'Basic Education'}</span>
                </div>
              </div>

              {/* Report on Learning Progress and Achievement */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1.5">
                  Report on Learning Progress and Achievement ({docModel.sf9Card.variant})
                </h3>
                <table className="w-full border-collapse border border-slate-500 text-xs">
                  <thead>
                    <tr className="bg-[#e2efda] font-bold text-slate-900">
                      <th rowSpan={2} className="border border-slate-500 px-3 py-1.5 text-left">
                        Learning Areas
                      </th>
                      <th colSpan={4} className="border border-slate-500 px-2 py-1 text-center">
                        Quarter
                      </th>
                      <th rowSpan={2} className="border border-slate-500 px-2 py-1.5 text-center">
                        Final Rating
                      </th>
                      <th rowSpan={2} className="border border-slate-500 px-3 py-1.5 text-center">
                        Remarks
                      </th>
                    </tr>
                    <tr className="bg-[#e2efda] font-bold text-slate-900 text-center">
                      <th className="border border-slate-500 px-2 py-1 w-14">1</th>
                      <th className="border border-slate-500 px-2 py-1 w-14">2</th>
                      <th className="border border-slate-500 px-2 py-1 w-14">3</th>
                      <th className="border border-slate-500 px-2 py-1 w-14">4</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docModel.sf9Card.gradeRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="border border-slate-400 py-6 text-center text-rose-700 bg-rose-50/70">
                          No subject grades encoded for SY {docModel.sf9Card.schoolYear}. Encode in Grade Center.
                        </td>
                      </tr>
                    ) : (
                      docModel.sf9Card.gradeRows.map((gr) => (
                        <tr key={gr.id}>
                          <td className="border border-slate-400 px-3 py-1.5 font-medium">{gr.subject}</td>
                          <td className={`border border-slate-400 px-2 py-1.5 text-center font-mono tabular-nums ${!gr.q1 ? 'bg-amber-50/70' : ''}`}>{gr.q1}</td>
                          <td className={`border border-slate-400 px-2 py-1.5 text-center font-mono tabular-nums ${!gr.q2 ? 'bg-amber-50/70' : ''}`}>{gr.q2}</td>
                          <td className={`border border-slate-400 px-2 py-1.5 text-center font-mono tabular-nums ${!gr.q3 ? 'bg-amber-50/70' : ''}`}>{gr.q3}</td>
                          <td className={`border border-slate-400 px-2 py-1.5 text-center font-mono tabular-nums ${!gr.q4 ? 'bg-amber-50/70' : ''}`}>{gr.q4}</td>
                          <td className="border border-slate-400 px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                            {gr.finalRating}
                          </td>
                          <td className="border border-slate-400 px-3 py-1.5 text-center font-semibold">
                            {gr.remarks}
                          </td>
                        </tr>
                      ))
                    )}
                    <tr className="bg-[#d9e1f2] font-bold">
                      <td colSpan={5} className="border border-slate-500 px-3 py-1.5 text-right">
                        General Average
                      </td>
                      <td className="border border-slate-500 px-2 py-1.5 text-center font-mono tabular-nums">
                        {docModel.sf9Card.generalAverage}
                      </td>
                      <td className="border border-slate-500 px-3 py-1.5 text-center">
                        {docModel.sf9Card.generalRemarks}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Report on Learner's Observed Values */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1.5">
                  Report on Learner&apos;s Observed Values
                </h3>
                <table className="w-full border-collapse border border-slate-500 text-xs">
                  <thead>
                    <tr className="bg-[#e2efda] font-bold text-slate-900">
                      <th rowSpan={2} className="border border-slate-500 px-2.5 py-1.5 text-left w-36">
                        Core Values
                      </th>
                      <th rowSpan={2} className="border border-slate-500 px-2.5 py-1.5 text-left">
                        Behavior Statements
                      </th>
                      <th colSpan={4} className="border border-slate-500 px-2 py-1 text-center">
                        Quarter
                      </th>
                    </tr>
                    <tr className="bg-[#e2efda] font-bold text-slate-900 text-center">
                      <th className="border border-slate-500 px-2 py-1 w-16">1</th>
                      <th className="border border-slate-500 px-2 py-1 w-16">2</th>
                      <th className="border border-slate-500 px-2 py-1 w-16">3</th>
                      <th className="border border-slate-500 px-2 py-1 w-16">4</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docModel.sf9Card.observedValues.map((ov, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-400 px-2.5 py-1.5 font-semibold">{ov.coreValue}</td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-slate-700">{ov.statement}</td>
                        {[
                          { k: ov.q1Key, v: ov.q1 },
                          { k: ov.q2Key, v: ov.q2 },
                          { k: ov.q3Key, v: ov.q3 },
                          { k: ov.q4Key, v: ov.q4 },
                        ].map((qItem, qi) => (
                          <td key={qi} className={`border border-slate-400 p-0 text-center ${!qItem.v ? 'bg-amber-50/40' : ''}`}>
                            {readOnly ? (
                              <span className="px-2 py-1 block">{qItem.v}</span>
                            ) : (
                              <select
                                value={qItem.v}
                                onChange={(e) => onEditCell(qItem.k, e.target.value)}
                                className="w-full px-1 py-1 bg-transparent text-center font-semibold focus:outline-none focus:bg-violet-50"
                              >
                                <option value="">—</option>
                                <option value="AO">AO</option>
                                <option value="SO">SO</option>
                                <option value="RO">RO</option>
                                <option value="NO">NO</option>
                              </select>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Report on Attendance */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1.5">
                  Report on Attendance
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-500 text-[11px]">
                    <thead>
                      <tr className="bg-[#e2efda] font-bold text-slate-900 text-center">
                        <th className="border border-slate-500 px-2 py-1.5 text-left">Attendance</th>
                        {docModel.sf9Card.monthlyAttendance.map((m) => (
                          <th key={m.monthKey} className="border border-slate-500 px-1.5 py-1.5">
                            {m.monthLabel}
                          </th>
                        ))}
                        <th className="border border-slate-500 px-2 py-1.5">Total</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums text-center">
                      <tr>
                        <td className="border border-slate-400 px-2 py-1 text-left font-sans font-semibold">
                          No. of School Days
                        </td>
                        {docModel.sf9Card.monthlyAttendance.map((m) => (
                          <td key={m.monthKey} className="border border-slate-400 px-1 py-1">
                            {m.schoolDays}
                          </td>
                        ))}
                        <td className="border border-slate-400 px-2 py-1 font-bold">{docModel.sf9Card.totalSchoolDays}</td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-2 py-1 text-left font-sans font-semibold">
                          No. of Days Present
                        </td>
                        {docModel.sf9Card.monthlyAttendance.map((m) => (
                          <td key={m.monthKey} className="border border-slate-400 px-1 py-1">
                            {m.daysPresent}
                          </td>
                        ))}
                        <td className="border border-slate-400 px-2 py-1 font-bold text-emerald-700">
                          {docModel.sf9Card.totalPresent}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-400 px-2 py-1 text-left font-sans font-semibold">
                          No. of Days Absent
                        </td>
                        {docModel.sf9Card.monthlyAttendance.map((m) => (
                          <td key={m.monthKey} className="border border-slate-400 px-1 py-1">
                            {m.daysAbsent}
                          </td>
                        ))}
                        <td className="border border-slate-400 px-2 py-1 font-bold text-rose-700">
                          {docModel.sf9Card.totalAbsent}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Editable Adviser Remarks & Certificate of Transfer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="border border-slate-400 p-3 space-y-1.5">
                  <p className="font-bold uppercase text-slate-800">Adviser&apos;s Narrative Remarks</p>
                  {readOnly ? (
                    <p className="text-slate-700 min-h-[44px]">
                      {docModel.sf9Card.adviserRemarks || <span className="italic text-slate-400">Blank</span>}
                    </p>
                  ) : (
                    <textarea
                      data-deped-key={docModel.sf9Card.adviserRemarksKey}
                      rows={2}
                      value={docModel.sf9Card.adviserRemarks}
                      onChange={(e) => onEditCell(docModel.sf9Card!.adviserRemarksKey, e.target.value)}
                      placeholder="Enter official adviser remarks (never auto-invented)..."
                      className="w-full px-2 py-1.5 border border-slate-300 bg-amber-50/40 focus:bg-white focus:outline-none focus:border-[#5b46f6]"
                    />
                  )}
                </div>
                <div className="border border-slate-400 p-3 space-y-2">
                  <p className="font-bold uppercase text-slate-800">Certificate of Transfer</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[11px] text-slate-500">Admitted to Grade:</span>
                      <input
                        disabled={readOnly}
                        value={docModel.sf9Card.transferAdmittedToGrade}
                        onChange={(e) => onEditCell(docModel.sf9Card!.transferAdmittedToGradeKey, e.target.value)}
                        placeholder="Leave blank if N/A"
                        className="w-full px-2 py-1 border-b border-slate-400 bg-transparent font-semibold focus:outline-none focus:border-[#5b46f6]"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500">Section:</span>
                      <input
                        disabled={readOnly}
                        value={docModel.sf9Card.transferSection}
                        onChange={(e) => onEditCell(docModel.sf9Card!.transferSectionKey, e.target.value)}
                        placeholder="Leave blank if N/A"
                        className="w-full px-2 py-1 border-b border-slate-400 bg-transparent font-semibold focus:outline-none focus:border-[#5b46f6]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Official SF10 Permanent Academic Record Layout */}
          {docModel.sf10Record && (
            <div className="space-y-5 text-xs">
              {/* Learner's Information */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider bg-[#e2efda] border border-b-0 border-slate-500 px-3 py-1.5">
                  Learner&apos;s Information (SF10 - {docModel.sf10Record.variant})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 border-t border-l border-slate-500">
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">LAST NAME</span>
                    <strong className="text-slate-950">{docModel.sf10Record.lastName || '—'}</strong>
                  </div>
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">FIRST NAME</span>
                    <strong className="text-slate-950">{docModel.sf10Record.firstName || '—'}</strong>
                  </div>
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">NAME EXTN. (Jr, I, II)</span>
                    <strong className="text-slate-950">{docModel.sf10Record.extensionName || '—'}</strong>
                  </div>
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">MIDDLE NAME</span>
                    <strong className="text-slate-950">{docModel.sf10Record.middleName || '—'}</strong>
                  </div>
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5 sm:col-span-2">
                    <span className="text-[10px] text-slate-500 block">Learner Reference Number (LRN)</span>
                    <strong className="font-mono text-slate-950">{docModel.sf10Record.lrn}</strong>
                  </div>
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">Birthdate (mm/dd/yyyy)</span>
                    <strong className="font-mono text-slate-950">{docModel.sf10Record.birthdate || '—'}</strong>
                  </div>
                  <div className="border-r border-b border-slate-500 px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">Sex</span>
                    <strong className="text-slate-950">{docModel.sf10Record.sex}</strong>
                  </div>
                </div>
              </div>

              {/* Eligibility for Admission */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider bg-[#e2efda] border border-b-0 border-slate-500 px-3 py-1.5">
                  Eligibility for Enrolment / Admission
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-l border-slate-500">
                  {[
                    {
                      label: 'Completer Level (e.g., Elementary / JHS Completer)',
                      key: docModel.sf10Record.eligibilityCompleterKey,
                      val: docModel.sf10Record.eligibilityCompleter,
                    },
                    {
                      label: 'Previous General Average',
                      key: docModel.sf10Record.eligibilityGenAvgKey,
                      val: docModel.sf10Record.eligibilityGenAvg,
                    },
                    {
                      label: 'Previous School Name',
                      key: docModel.sf10Record.eligibilitySchoolKey,
                      val: docModel.sf10Record.eligibilitySchool,
                    },
                    {
                      label: 'Previous School ID',
                      key: docModel.sf10Record.eligibilitySchoolIdKey,
                      val: docModel.sf10Record.eligibilitySchoolId,
                    },
                    {
                      label: 'Previous School Address',
                      key: docModel.sf10Record.eligibilitySchoolAddressKey,
                      val: docModel.sf10Record.eligibilitySchoolAddress,
                    },
                    {
                      label: 'Other Credential (PEPT / ALS A&E)',
                      key: docModel.sf10Record.eligibilityOtherCredentialKey,
                      val: docModel.sf10Record.eligibilityOtherCredential,
                    },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className={`border-r border-b border-slate-500 px-2.5 py-1.5 ${
                        !item.val ? 'bg-amber-50/50' : 'bg-white'
                      }`}
                    >
                      <span className="text-[10px] text-slate-500 block">{item.label}</span>
                      <input
                        data-deped-key={item.key}
                        disabled={readOnly}
                        value={item.val}
                        onChange={(e) => onEditCell(item.key, e.target.value)}
                        placeholder="Click to fill if applicable"
                        className="w-full bg-transparent font-semibold text-slate-900 focus:outline-none focus:bg-violet-50/60 placeholder:text-[10px] placeholder:text-amber-600 placeholder:italic"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Scholastic Record Boxes */}
              {docModel.sf10Record.scholasticBoxes.map((box) => (
                <div key={box.id} className="border border-slate-500">
                  <div className="bg-[#d9e1f2] px-3 py-1.5 border-b border-slate-500 flex flex-wrap justify-between gap-2 font-bold text-slate-900">
                    <span>
                      SCHOLASTIC RECORD — {box.classifiedGrade} · Section: {box.section}
                    </span>
                    <span className="font-mono">SY {box.schoolYear}</span>
                  </div>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#e2efda] font-bold text-center">
                        <th className="border-b border-r border-slate-500 px-3 py-1.5 text-left">Learning Areas</th>
                        <th className="border-b border-r border-slate-500 px-2 py-1.5 w-14">Q1</th>
                        <th className="border-b border-r border-slate-500 px-2 py-1.5 w-14">Q2</th>
                        <th className="border-b border-r border-slate-500 px-2 py-1.5 w-14">Q3</th>
                        <th className="border-b border-r border-slate-500 px-2 py-1.5 w-14">Q4</th>
                        <th className="border-b border-r border-slate-500 px-2 py-1.5 w-20">Final Rating</th>
                        <th className="border-b border-slate-500 px-3 py-1.5">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {box.rows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-5 text-center text-rose-700 bg-rose-50/70">
                            No grades recorded for {box.classifiedGrade} ({box.schoolYear}).
                          </td>
                        </tr>
                      ) : (
                        box.rows.map((r, i) => (
                          <tr key={i}>
                            <td className="border-b border-r border-slate-400 px-3 py-1.5 font-medium">{r.subject}</td>
                            <td className="border-b border-r border-slate-400 px-2 py-1.5 text-center font-mono">{r.q1}</td>
                            <td className="border-b border-r border-slate-400 px-2 py-1.5 text-center font-mono">{r.q2}</td>
                            <td className="border-b border-r border-slate-400 px-2 py-1.5 text-center font-mono">{r.q3}</td>
                            <td className="border-b border-r border-slate-400 px-2 py-1.5 text-center font-mono">{r.q4}</td>
                            <td className="border-b border-r border-slate-400 px-2 py-1.5 text-center font-mono font-bold">{r.finalRating}</td>
                            <td className="border-b border-slate-400 px-3 py-1.5 text-center">{r.remarks}</td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-slate-100 font-bold">
                        <td colSpan={5} className="border-r border-slate-400 px-3 py-1.5 text-right">
                          General Average
                        </td>
                        <td className="border-r border-slate-400 px-2 py-1.5 text-center font-mono">{box.generalAverage}</td>
                        <td className="px-3 py-1.5 text-center">{box.generalRemarks}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ))}

              {/* Certification Box */}
              <div className="border border-slate-500 p-3 bg-slate-50/60 space-y-2">
                <p className="font-bold uppercase text-slate-900">Certification</p>
                <div className="flex flex-wrap items-center gap-2 leading-relaxed">
                  <span>
                    I CERTIFY that this is a true record of <strong>{docModel.sf10Record.lastName}, {docModel.sf10Record.firstName} {docModel.sf10Record.middleName}</strong> (LRN: <strong className="font-mono">{docModel.sf10Record.lrn}</strong>) and that he/she is eligible for admission to:
                  </span>
                  <input
                    data-deped-key={docModel.sf10Record.certificationEligibleGradeKey}
                    disabled={readOnly}
                    value={docModel.sf10Record.certificationEligibleGrade}
                    onChange={(e) => onEditCell(docModel.sf10Record!.certificationEligibleGradeKey, e.target.value)}
                    placeholder="e.g. Grade 12 / College"
                    className="px-2 py-0.5 border-b border-slate-500 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#5b46f6]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Official DepEd Summary Tables */}
          {docModel.summaryTables.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {docModel.summaryTables.map((sum) => (
                <div key={sum.id} className="border border-slate-500">
                  <div className="bg-[#d9e1f2] px-3 py-1.5 border-b border-slate-500 text-xs font-bold text-slate-900">
                    {sum.title}
                  </div>
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-[#e2efda] font-bold">
                        {sum.headers.map((h, i) => (
                          <th
                            key={h}
                            className={`border-b border-r last:border-r-0 border-slate-400 px-2.5 py-1 ${
                              i === 0 ? 'text-left' : 'text-center'
                            }`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sum.rows.map((sr) => (
                        <tr key={sr.label} className={sr.isTotal ? 'bg-slate-100 font-bold' : ''}>
                          <td className="border-b border-r border-slate-300 px-2.5 py-1">{sr.label}</td>
                          {sr.values.map((v, i) => (
                            <td
                              key={i}
                              className="border-b border-r last:border-r-0 border-slate-300 px-2.5 py-1 text-center font-mono tabular-nums"
                            >
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* Signatories */}
          <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs">
            <div className="space-y-2">
              <p className="text-slate-600">{docModel.signatories.preparedByLabel}</p>
              {readOnly ? (
                <div className="border-b border-slate-500 w-64 pb-1 font-bold uppercase text-slate-900 min-h-[22px]">
                  {docModel.signatories.preparedByName}
                </div>
              ) : (
                <input
                  data-deped-key={docModel.signatories.preparedByKey}
                  type="text"
                  value={docModel.signatories.preparedByName}
                  onChange={(e) => onEditCell(docModel.signatories.preparedByKey, e.target.value)}
                  placeholder="Enter signatory name..."
                  className={`border-b border-slate-500 w-64 pb-1 font-bold uppercase text-slate-900 focus:outline-none focus:border-[#5b46f6] placeholder:normal-case placeholder:font-normal placeholder:text-rose-500 ${
                    !docModel.signatories.preparedByName ? 'bg-rose-50/70 px-1.5' : 'bg-transparent'
                  }`}
                />
              )}
              <p className="text-[11px] text-slate-500">{docModel.signatories.preparedByTitle}</p>
            </div>

            <div className="space-y-2">
              <p className="text-slate-600">{docModel.signatories.certifiedByLabel}</p>
              {readOnly ? (
                <div className="border-b border-slate-500 w-64 pb-1 font-bold uppercase text-slate-900 min-h-[22px]">
                  {docModel.signatories.certifiedByName}
                </div>
              ) : (
                <input
                  data-deped-key={docModel.signatories.certifiedByKey}
                  type="text"
                  value={docModel.signatories.certifiedByName}
                  onChange={(e) => onEditCell(docModel.signatories.certifiedByKey, e.target.value)}
                  placeholder="Enter School Head / Principal..."
                  className={`border-b border-slate-500 w-64 pb-1 font-bold uppercase text-slate-900 focus:outline-none focus:border-[#5b46f6] placeholder:normal-case placeholder:font-normal placeholder:text-rose-500 ${
                    !docModel.signatories.certifiedByName ? 'bg-rose-50/70 px-1.5' : 'bg-transparent'
                  }`}
                />
              )}
              <p className="text-[11px] text-slate-500">{docModel.signatories.certifiedByTitle}</p>
            </div>
          </div>

          {/* Official Legend & Footer Notes */}
          {docModel.legendNotes.length > 0 && (
            <div className="border-t border-slate-300 pt-2.5 space-y-0.5 text-[10px] text-slate-500">
              {docModel.legendNotes.map((note, idx) => (
                <p key={idx}>{note}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
