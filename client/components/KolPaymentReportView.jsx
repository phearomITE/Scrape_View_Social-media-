import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  RefreshCw,
  ExternalLink,
  Upload,
  X,
  ImagePlus,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const DEFAULT_SIGNOFFS = [
  { id: 's1', heading: 'Prepared By', name: '', role: 'Specialist, Brand', signatureImg: '' },
  { id: 's2', heading: 'Reviewed by', name: '', role: 'Sr, Specialist Marketing', signatureImg: '' },
  { id: 's3', heading: 'Verified By', name: '', role: 'Sr. Brand Manager', signatureImg: '' },
  { id: 's4', heading: 'Acknowledged by', name: '', role: 'Sr.Manager, BP&R', signatureImg: '' }
];

function compressSigFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read signature'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid signature image'));
      img.onload = () => {
        const maxH = 120;
        const scale = img.height > maxH ? maxH / img.height : 1;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function formatDateDmy(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function formatK(num) {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(2).replace(/\.?0+$/, '')}k`;
  return n.toLocaleString('en-US');
}

function formatMoney(num, dec = 2) {
  return Number(num || 0).toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
}

export function buildBreakdownFromPosts(posts = []) {
  const monthName = new Date().toLocaleDateString('en-US', { month: 'long' });
  return posts.map((p, idx) => {
    const plat = String(p.platform || '').toLowerCase();
    const views = Number(p.views || 0);
    const eng = Number(p.likes || 0) + Number(p.comments || 0) + Number(p.shares || 0);
    const isFb = plat === 'facebook';
    const isTt = plat === 'tiktok';
    const isYt = plat === 'youtube';
    return {
      id: `bd_${Date.now().toString(36)}_${idx}`,
      postId: p.id || '',
      kolName: p.creator || '',
      postDate: formatDateDmy(p.postedAt || p.scrapedAt),
      topic: String(p.caption || '').replace(/\s+/g, ' ').slice(0, 120),
      bu: 'CMFB',
      brand: '',
      unitCost: 0,
      fbViews: isFb ? views : 0,
      fbEng: isFb ? eng : 0,
      fbLink: isFb ? p.url || '' : '',
      ttViews: isTt || isYt ? views : 0,
      ttEng: isTt || isYt ? eng : 0,
      ttLink: isTt || isYt ? p.url || '' : '',
      paymentDue: monthName,
      monthlyQty: '',
      remark: p.creator || '',
      travelFee: 0
    };
  });
}

export default function KolPaymentReportView({
  report,
  cfg,
  posts = [],
  selectedPages = [],
  visibleRows,
  visibleBreakdownRows,
  previewMode = false,
  onUpdateReport,
  onUpdateConfig,
  onUploadImagesClick,
  onReplaceImageClick,
  onMoveImage,
  onDeleteImage,
  onNotify
}) {
  const curr = cfg.currency || '$';
  const rows = Array.isArray(visibleRows) ? visibleRows : report.rows || [];
  const images = report.images || [];
  const signoffs =
    Array.isArray(cfg.signoffs) && cfg.signoffs.length > 0 ? cfg.signoffs : DEFAULT_SIGNOFFS;
  const allBreakdownRows = Array.isArray(cfg.breakdownRows) ? cfg.breakdownRows : [];
  const breakdownRows = Array.isArray(visibleBreakdownRows)
    ? visibleBreakdownRows
    : allBreakdownRows;
  const sigInputRef = useRef(null);
  const autoFilledBdRef = useRef('');
  const [uploadingSigIdx, setUploadingSigIdx] = useState(null);
  const [editingLinkCell, setEditingLinkCell] = useState(null); // e.g. `${id}:fbLink`

  // Auto-populate Table 2 from Social Link Extractor on first open if empty
  useEffect(() => {
    if (!report?.id || !posts || posts.length === 0) return;
    if (allBreakdownRows.length > 0) return;
    if (autoFilledBdRef.current === report.id) return;
    autoFilledBdRef.current = report.id;
    onUpdateConfig('breakdownRows', buildBreakdownFromPosts(posts));
  }, [report?.id, posts, allBreakdownRows.length, onUpdateConfig]);

  const handleUploadSignature = async (e) => {
    const file = e.target.files?.[0];
    if (!file || uploadingSigIdx === null) return;
    try {
      const dataUrl = await compressSigFile(file);
      handleSignoffEdit(uploadingSigIdx, 'signatureImg', dataUrl);
      onNotify?.('Signature uploaded.', 'success');
    } catch (err) {
      onNotify?.(err?.message || 'Failed to upload signature.', 'error');
    } finally {
      setUploadingSigIdx(null);
      e.target.value = '';
    }
  };

  // Table 1 row handlers
  const handleRowEdit = (rowId, field, value) => {
    onUpdateReport((r) => ({
      ...r,
      rows: (r.rows || []).map((row) => {
        if (row.id !== rowId) return row;
        if (['unitCost', 'budget', 'views', 'eng', 'posts'].includes(field)) {
          return { ...row, [field]: value === '' ? 0 : Math.max(0, Number(value) || 0) };
        }
        return { ...row, [field]: value };
      })
    }));
  };

  const handleAddContractRow = () => {
    const newRow = {
      id: `row_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      kolName: '',
      platform: 'Facebook',
      scopeOfWork: '',
      contractStart: '',
      contractEnd: '',
      unitCost: 0,
      posts: 1,
      budget: 0,
      views: 0,
      eng: 0,
      remark: '',
      manual: true
    };
    onUpdateReport((r) => ({ ...r, rows: [...(r.rows || []), newRow] }));
  };

  const handleDeleteContractRow = (rowId) => {
    onUpdateReport((r) => ({
      ...r,
      rows: (r.rows || []).filter((row) => row.id !== rowId)
    }));
  };

  // Sign-off handlers
  const handleSignoffEdit = (idx, field, value) => {
    const next = signoffs.map((s, i) => (i === idx ? { ...s, [field]: value } : s));
    onUpdateConfig('signoffs', next);
  };

  // Table 2 (Post Breakdown) handlers
  const handleBreakdownEdit = (id, field, value) => {
    const next = allBreakdownRows.map((row) => {
      if (row.id !== id) return row;
      if (['unitCost', 'fbViews', 'fbEng', 'ttViews', 'ttEng', 'travelFee'].includes(field)) {
        return { ...row, [field]: value === '' ? 0 : Math.max(0, Number(value) || 0) };
      }
      return { ...row, [field]: value };
    });
    onUpdateConfig('breakdownRows', next);
  };

  const handleAddBreakdownRow = () => {
    const monthName = new Date().toLocaleDateString('en-US', { month: 'long' });
    const next = [
      ...allBreakdownRows,
      {
        id: `bd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        kolName: selectedPages.length === 1 ? selectedPages[0] : '',
        postDate: '',
        topic: '',
        bu: 'CMFB',
        brand: '',
        unitCost: 0,
        fbViews: 0,
        fbEng: 0,
        fbLink: '',
        ttViews: 0,
        ttEng: 0,
        ttLink: '',
        paymentDue: monthName,
        monthlyQty: '',
        remark: selectedPages.length === 1 ? selectedPages[0] : '',
        travelFee: 0
      }
    ];
    onUpdateConfig('breakdownRows', next);
  };

  const handleDeleteBreakdownRow = (id) => {
    onUpdateConfig(
      'breakdownRows',
      allBreakdownRows.filter((r) => r.id !== id)
    );
  };

  const handleAutoFillBreakdown = () => {
    if (!posts || posts.length === 0) {
      onNotify?.('No tracked posts in Social Link Extractor yet.', 'info');
      return;
    }
    const built = buildBreakdownFromPosts(posts);
    onUpdateConfig('breakdownRows', built);
    onNotify?.(`Auto-filled ${built.length} video/post breakdown rows from Social Link Extractor.`, 'success');
  };

  return (
    <div className="space-y-5 bg-white p-3.5 sm:p-5">
      <input
        ref={sigInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadSignature}
        className="hidden"
      />
      {/* ================================================================= */}
      {/* TABLE 1: KOL CONTRACT & BUDGET SUMMARY (Navy Blue + Red Header)   */}
      {/* ================================================================= */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#0A2463]">
            1. KOL Contract &amp; Campaign Summary
          </div>
          {!previewMode && (
            <button
              type="button"
              onClick={handleAddContractRow}
              className="no-print inline-flex items-center gap-1 rounded-lg border border-dashed border-blue-400 bg-blue-50/70 px-2.5 py-1 text-[11px] font-bold text-[#0A2463] hover:bg-blue-100/70"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Contract Row
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="font-bold text-white">
                <th className="w-12 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#0A2463' }}>
                  KOL ID
                </th>
                <th className="min-w-[155px] border border-slate-300 px-2.5 py-2 text-left" style={{ backgroundColor: '#0A2463' }}>
                  KOL Name
                </th>
                <th className="min-w-[230px] border border-slate-300 px-2.5 py-2 text-left" style={{ backgroundColor: '#0A2463' }}>
                  Scope of work
                </th>
                <th className="w-24 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#0A2463' }}>
                  Contract Start
                </th>
                <th className="w-24 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#0A2463' }}>
                  Contract End
                </th>
                <th className="w-28 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#0A2463' }}>
                  Contract Unit Cost
                </th>
                <th className="w-28 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#E11D2E' }}>
                  Total Budget
                </th>
                <th className="w-24 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#E11D2E' }}>
                  Total View
                </th>
                <th className="w-24 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#E11D2E' }}>
                  Total Engagement
                </th>
                <th className="w-24 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#E11D2E' }}>
                  Engagement Rate
                </th>
                <th className="w-24 border border-slate-300 px-2 py-2 text-center" style={{ backgroundColor: '#E11D2E' }}>
                  Cost / 1K view
                </th>
                {!previewMode && (
                  <th className="no-print w-10 border border-slate-300 px-1 py-2 text-center" style={{ backgroundColor: '#1E293B' }}>
                    Del
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const views = Number(row.views || 0);
                const eng = Number(row.eng || 0);
                const budget = Number(row.budget || 0);
                const unitCost = Number(row.unitCost || 0);
                const er = views > 0 ? (eng / views) * 100 : 0;
                const cpm = views > 0 ? budget / (views / 1000) : 0;
                const isNaRow = views === 0 && eng === 0 && budget > 0;

                return (
                  <tr key={row.id} className="bg-white text-slate-900">
                    <td className="border border-slate-300 px-2 py-2 text-center font-mono-num font-semibold">
                      {idx + 1}
                    </td>

                    {/* KOL Name */}
                    <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                      {previewMode ? (
                        row.kolName
                      ) : (
                        <input
                          type="text"
                          value={row.kolName || ''}
                          onChange={(e) => handleRowEdit(row.id, 'kolName', e.target.value)}
                          placeholder="KOL Name..."
                          className="w-full bg-transparent px-1 py-0.5 font-semibold focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Scope of work (multi-line) */}
                    <td className="border border-slate-300 px-2 py-1.5 align-top">
                      {previewMode ? (
                        <div className="whitespace-pre-line text-[11px] leading-snug text-slate-800">
                          {row.scopeOfWork || row.remark || ''}
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={row.scopeOfWork ?? row.remark ?? ''}
                          onChange={(e) => handleRowEdit(row.id, 'scopeOfWork', e.target.value)}
                          placeholder="- Post on Facebook & TikTok&#10;- Event / Campaign details..."
                          className="w-full resize-y bg-transparent px-1 py-0.5 text-[11px] leading-snug text-slate-800 placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Contract Start */}
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono-num">
                      {previewMode ? (
                        row.contractStart || ''
                      ) : (
                        <input
                          type="text"
                          value={row.contractStart || ''}
                          onChange={(e) => handleRowEdit(row.id, 'contractStart', e.target.value)}
                          placeholder="DD.MM.YYYY"
                          className="w-full bg-transparent text-center font-mono-num placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Contract End */}
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono-num">
                      {previewMode ? (
                        row.contractEnd || ''
                      ) : (
                        <input
                          type="text"
                          value={row.contractEnd || ''}
                          onChange={(e) => handleRowEdit(row.id, 'contractEnd', e.target.value)}
                          placeholder="DD.MM.YYYY"
                          className="w-full bg-transparent text-center font-mono-num placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Contract Unit Cost */}
                    <td className="border border-slate-300 px-2 py-1.5 font-mono-num">
                      {previewMode ? (
                        <div className="flex justify-between">
                          <span>{curr}</span>
                          <span>{formatMoney(unitCost, 2)}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">{curr}</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={unitCost}
                            onChange={(e) => handleRowEdit(row.id, 'unitCost', e.target.value)}
                            className="w-full bg-transparent text-right font-mono-num focus:bg-blue-50/70 focus:outline-none"
                          />
                        </div>
                      )}
                    </td>

                    {/* Total Budget */}
                    <td className="border border-slate-300 px-2 py-1.5 font-mono-num font-bold">
                      {previewMode ? (
                        <div className="flex justify-between">
                          <span>{curr}</span>
                          <span>{formatMoney(budget, 2)}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-slate-500">{curr}</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={budget}
                            onChange={(e) => handleRowEdit(row.id, 'budget', e.target.value)}
                            className="w-full bg-transparent text-right font-mono-num font-bold focus:bg-blue-50/70 focus:outline-none"
                          />
                        </div>
                      )}
                    </td>

                    {/* Total View */}
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-mono-num font-bold">
                      {previewMode ? (
                        isNaRow ? 'N/A' : formatK(views)
                      ) : (
                        <input
                          type="number"
                          min="0"
                          value={views}
                          onChange={(e) => handleRowEdit(row.id, 'views', e.target.value)}
                          className="w-full bg-transparent text-right font-mono-num font-bold focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Total Engagement */}
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-mono-num font-bold">
                      {previewMode ? (
                        isNaRow ? 'N/A' : formatK(eng)
                      ) : (
                        <input
                          type="number"
                          min="0"
                          value={eng}
                          onChange={(e) => handleRowEdit(row.id, 'eng', e.target.value)}
                          className="w-full bg-transparent text-right font-mono-num font-bold focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Engagement Rate */}
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-mono-num font-bold">
                      {previewMode ? (
                        row.erOverride || (isNaRow ? 'N/A' : `${er.toFixed(2)}%`)
                      ) : (
                        <input
                          type="text"
                          value={row.erOverride || ''}
                          onChange={(e) => handleRowEdit(row.id, 'erOverride', e.target.value)}
                          placeholder={isNaRow ? 'N/A' : `${er.toFixed(2)}%`}
                          className="w-16 bg-transparent text-center font-mono-num font-bold placeholder:text-slate-900 focus:bg-blue-50/70 focus:outline-none"
                        />
                      )}
                    </td>

                    {/* Cost / 1K view */}
                    <td className="border border-slate-300 px-2 py-1.5 font-mono-num font-bold">
                      {previewMode ? (
                        isNaRow && !row.cpmOverride ? (
                          <div className="text-center">N/A</div>
                        ) : (
                          <div className="flex justify-between">
                            <span>{curr}</span>
                            <span>{row.cpmOverride || formatMoney(cpm, 2)}</span>
                          </div>
                        )
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-slate-500">{curr}</span>
                          <input
                            type="text"
                            value={row.cpmOverride || ''}
                            onChange={(e) => handleRowEdit(row.id, 'cpmOverride', e.target.value)}
                            placeholder={isNaRow ? 'N/A' : formatMoney(cpm, 2)}
                            className="w-full bg-transparent text-right font-mono-num font-bold placeholder:text-slate-900 focus:bg-blue-50/70 focus:outline-none"
                          />
                        </div>
                      )}
                    </td>

                    {!previewMode && (
                      <td className="no-print border border-slate-300 px-1 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteContractRow(row.id)}
                          className="rounded p-1 text-rose-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SIGN-OFF APPROVAL & SIGNATURE BLOCK (4 Editable Columns)          */}
      {/* ================================================================= */}
      <div className="grid grid-cols-2 gap-6 py-4 text-center sm:grid-cols-4">
        {signoffs.map((s, idx) => (
          <div key={s.id || idx} className="flex flex-col items-center gap-0.5">
            {previewMode ? (
              <>
                <div className="text-xs font-medium text-slate-700">{s.heading}</div>
                <div className="my-2 flex h-12 items-center justify-center">
                  {s.signatureImg ? (
                    <img
                      src={s.signatureImg}
                      alt={`${s.heading} signature`}
                      className="max-h-12 w-auto object-contain"
                    />
                  ) : null}
                </div>
                <div className="text-xs font-bold text-slate-900">{s.name || ''}</div>
                <div className="text-[11px] text-slate-700">{s.role}</div>
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={s.heading}
                  onChange={(e) => handleSignoffEdit(idx, 'heading', e.target.value)}
                  className="w-full bg-transparent text-center text-xs font-medium text-slate-700 focus:bg-blue-50/70 focus:outline-none"
                />

                {/* Optional Signature Image Upload / Preview */}
                <div className="my-1.5 flex h-12 items-center justify-center gap-1">
                  {s.signatureImg ? (
                    <div className="group relative flex items-center">
                      <img
                        src={s.signatureImg}
                        alt="Signature"
                        className="max-h-11 w-auto object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => handleSignoffEdit(idx, 'signatureImg', '')}
                        className="no-print ml-1 rounded-full bg-rose-500 p-0.5 text-white opacity-80 hover:opacity-100"
                        title="Remove signature"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setUploadingSigIdx(idx);
                        sigInputRef.current?.click();
                      }}
                      className="no-print inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2 py-1 text-[10px] font-semibold text-slate-400 hover:border-[#0A2463] hover:text-[#0A2463]"
                    >
                      <Upload className="h-3 w-3" />
                      Signature
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={s.name}
                  onChange={(e) => handleSignoffEdit(idx, 'name', e.target.value)}
                  placeholder="Approver Name..."
                  className="w-full border-b border-dashed border-slate-300 bg-transparent pb-0.5 text-center text-xs font-bold text-slate-900 placeholder:text-slate-300 focus:border-[#0A2463] focus:bg-blue-50/50 focus:outline-none"
                />
                <input
                  type="text"
                  value={s.role}
                  onChange={(e) => handleSignoffEdit(idx, 'role', e.target.value)}
                  placeholder="Title / Position"
                  className="w-full bg-transparent text-center text-[11px] text-slate-600 placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
                />
              </>
            )}
          </div>
        ))}
      </div>

      {/* ================================================================= */}
      {/* TABLE 2: VIDEO / POST PERFORMANCE BREAKDOWN (19 Columns)          */}
      {/* ================================================================= */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#0A2463]">
            2. Video / Post Performance &amp; Payment Breakdown
          </div>
          {!previewMode && (
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={handleAutoFillBreakdown}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/25 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-bold text-[#008037] hover:bg-emerald-100/70"
              >
                <RefreshCw className="h-3 w-3" />
                Auto-Fill from Link Extractor ({posts.length})
              </button>
              <button
                type="button"
                onClick={handleAddBreakdownRow}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-blue-400 bg-blue-50/70 px-2.5 py-1 text-[11px] font-bold text-[#0A2463] hover:bg-blue-100/70"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Post Row
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200/90">
          <table className="w-full table-fixed border-collapse text-[9.5px]">
            <thead>
              <tr className="font-bold leading-tight text-white">
                <th className="w-[24px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>No</th>
                <th className="w-[62px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Post<br />Date</th>
                <th className="w-[14%] border border-slate-300/60 px-1 py-1.5 text-left" style={{ backgroundColor: '#0A2463' }}>Content Topic</th>
                <th className="w-[38px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>BUs</th>
                <th className="w-[52px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Brand</th>
                <th className="w-[44px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Unit<br />Cost</th>
                <th className="w-[48px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>FB<br />Views</th>
                <th className="w-[42px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>FB<br />Eng</th>
                <th className="w-[38px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>FB<br />ER%</th>
                <th className="w-[42px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>FB<br />Link</th>
                <th className="w-[52px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>TT<br />Views</th>
                <th className="w-[44px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>TT<br />Eng</th>
                <th className="w-[40px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>TT<br />ER%</th>
                <th className="w-[42px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>TT<br />Link</th>
                <th className="w-[48px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#E11D2E' }}>Total<br />1K View</th>
                <th className="w-[58px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Payment<br />Due</th>
                <th className="w-[34px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Qty</th>
                <th className="w-[64px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Remark</th>
                <th className="w-[46px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#0A2463' }}>Travel<br />Fee</th>
                {!previewMode && (
                  <th className="no-print w-[24px] border border-slate-300/60 px-0.5 py-1.5 text-center" style={{ backgroundColor: '#1E293B' }}>×</th>
                )}
              </tr>
            </thead>
            <tbody>
              {breakdownRows.length === 0 ? (
                <tr>
                  <td colSpan={previewMode ? 19 : 20} className="border border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                    {selectedPages.length > 0
                      ? `No video/post rows found for the selected page(s).`
                      : <>Click <strong>Auto-Fill from Link Extractor</strong> above to populate all posts automatically, or click <strong>Add Post Row</strong>.</>}
                  </td>
                </tr>
              ) : (
                breakdownRows.map((r, idx) => {
                  const fbV = Number(r.fbViews || 0);
                  const fbE = Number(r.fbEng || 0);
                  const fbEr = fbV > 0 ? (fbE / fbV) * 100 : 0;
                  const ttV = Number(r.ttViews || 0);
                  const ttE = Number(r.ttEng || 0);
                  const ttEr = ttV > 0 ? (ttE / ttV) * 100 : 0;
                  const total1k = Math.round((fbV + ttV) / 1000);
                  const fbKey = `${r.id}:fbLink`;
                  const ttKey = `${r.id}:ttLink`;

                  return (
                    <tr key={r.id} className={idx % 2 === 1 ? 'bg-slate-50/70 text-slate-900' : 'bg-white text-slate-900'}>
                      <td className="border border-slate-200 px-1 py-1 text-center font-mono-num font-semibold text-slate-500">{idx + 1}</td>
                      <td className="border border-slate-200 px-1 py-1 text-center font-mono-num">
                        {previewMode ? r.postDate : (
                          <input type="text" value={r.postDate || ''} onChange={(e) => handleBreakdownEdit(r.id, 'postDate', e.target.value)} placeholder="DD.MM.YYYY" className="w-full bg-transparent text-center focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="max-w-[200px] border border-slate-200 px-1.5 py-1">
                        {previewMode ? <span className="line-clamp-1">{r.topic}</span> : (
                          <input type="text" value={r.topic || ''} onChange={(e) => handleBreakdownEdit(r.id, 'topic', e.target.value)} placeholder="Content topic..." title={r.topic || ''} className="w-full truncate bg-transparent focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center">
                        {previewMode ? r.bu : (
                          <input type="text" value={r.bu || ''} onChange={(e) => handleBreakdownEdit(r.id, 'bu', e.target.value)} className="w-full bg-transparent text-center focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center">
                        {previewMode ? r.brand : (
                          <input type="text" value={r.brand || ''} onChange={(e) => handleBreakdownEdit(r.id, 'brand', e.target.value)} placeholder="Brand" className="w-full bg-transparent text-center focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-right font-mono-num">
                        {previewMode ? `${curr}${formatMoney(r.unitCost, 0)}` : (
                          <input type="number" min="0" step="0.01" value={r.unitCost || 0} onChange={(e) => handleBreakdownEdit(r.id, 'unitCost', e.target.value)} className="w-full bg-transparent text-right focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-right font-mono-num">
                        {previewMode ? (fbV > 0 ? formatK(fbV) : '0') : (
                          <input type="number" min="0" value={fbV} onChange={(e) => handleBreakdownEdit(r.id, 'fbViews', e.target.value)} className="w-full bg-transparent text-right focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-right font-mono-num">
                        {previewMode ? fbE.toLocaleString() : (
                          <input type="number" min="0" value={fbE} onChange={(e) => handleBreakdownEdit(r.id, 'fbEng', e.target.value)} className="w-full bg-transparent text-right focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center font-mono-num font-semibold text-slate-700">
                        {fbEr.toFixed(1)}%
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center">
                        {previewMode ? (
                          r.fbLink ? (
                            <a href={r.fbLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline">
                              Link<ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ) : <span className="text-slate-300">—</span>
                        ) : editingLinkCell === fbKey ? (
                          <input
                            autoFocus
                            type="text"
                            value={r.fbLink || ''}
                            onChange={(e) => handleBreakdownEdit(r.id, 'fbLink', e.target.value)}
                            onBlur={() => setEditingLinkCell(null)}
                            onKeyDown={(e) => e.key === 'Enter' && setEditingLinkCell(null)}
                            placeholder="https://..."
                            className="w-24 rounded bg-blue-50 px-1 py-0.5 text-[10px] text-blue-700 focus:outline-none"
                          />
                        ) : r.fbLink ? (
                          <div className="inline-flex items-center gap-1">
                            <a href={r.fbLink} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 hover:underline" title={r.fbLink}>
                              Link
                            </a>
                            <button type="button" onClick={() => setEditingLinkCell(fbKey)} className="text-[9px] text-slate-400 hover:text-blue-600" title="Edit URL">✎</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setEditingLinkCell(fbKey)} className="text-[10px] text-slate-300 hover:text-blue-600">
                            + URL
                          </button>
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-right font-mono-num">
                        {previewMode ? (ttV > 0 ? formatK(ttV) : '0') : (
                          <input type="number" min="0" value={ttV} onChange={(e) => handleBreakdownEdit(r.id, 'ttViews', e.target.value)} className="w-full bg-transparent text-right focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-right font-mono-num">
                        {previewMode ? ttE.toLocaleString() : (
                          <input type="number" min="0" value={ttE} onChange={(e) => handleBreakdownEdit(r.id, 'ttEng', e.target.value)} className="w-full bg-transparent text-right focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center font-mono-num font-semibold text-slate-700">
                        {ttEr.toFixed(1)}%
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center">
                        {previewMode ? (
                          r.ttLink ? (
                            <a href={r.ttLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline">
                              Link<ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ) : <span className="text-slate-300">—</span>
                        ) : editingLinkCell === ttKey ? (
                          <input
                            autoFocus
                            type="text"
                            value={r.ttLink || ''}
                            onChange={(e) => handleBreakdownEdit(r.id, 'ttLink', e.target.value)}
                            onBlur={() => setEditingLinkCell(null)}
                            onKeyDown={(e) => e.key === 'Enter' && setEditingLinkCell(null)}
                            placeholder="https://..."
                            className="w-24 rounded bg-blue-50 px-1 py-0.5 text-[10px] text-blue-700 focus:outline-none"
                          />
                        ) : r.ttLink ? (
                          <div className="inline-flex items-center gap-1">
                            <a href={r.ttLink} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 hover:underline" title={r.ttLink}>
                              Link
                            </a>
                            <button type="button" onClick={() => setEditingLinkCell(ttKey)} className="text-[9px] text-slate-400 hover:text-blue-600" title="Edit URL">✎</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setEditingLinkCell(ttKey)} className="text-[10px] text-slate-300 hover:text-blue-600">
                            + URL
                          </button>
                        )}
                      </td>
                      <td className="border border-slate-200 bg-rose-50/50 px-1 py-1 text-center font-mono-num font-extrabold text-slate-900">
                        {total1k.toLocaleString()}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center">
                        {previewMode ? r.paymentDue : (
                          <input type="text" value={r.paymentDue || ''} onChange={(e) => handleBreakdownEdit(r.id, 'paymentDue', e.target.value)} placeholder="Month" className="w-full bg-transparent text-center focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center">
                        {previewMode ? r.monthlyQty : (
                          <input type="text" value={r.monthlyQty || ''} onChange={(e) => handleBreakdownEdit(r.id, 'monthlyQty', e.target.value)} className="w-full bg-transparent text-center focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1">
                        {previewMode ? <span className="line-clamp-1">{r.remark}</span> : (
                          <input type="text" value={r.remark || ''} onChange={(e) => handleBreakdownEdit(r.id, 'remark', e.target.value)} placeholder="Remark" className="w-full truncate bg-transparent focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-right font-mono-num">
                        {previewMode ? `${curr}${formatMoney(r.travelFee, 0)}` : (
                          <input type="number" min="0" step="0.01" value={r.travelFee || 0} onChange={(e) => handleBreakdownEdit(r.id, 'travelFee', e.target.value)} className="w-full bg-transparent text-right focus:bg-blue-50/70 focus:outline-none" />
                        )}
                      </td>
                      {!previewMode && (
                        <td className="no-print border border-slate-200 px-0.5 py-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteBreakdownRow(r.id)}
                            className="rounded p-0.5 text-rose-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete row"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 3. UPLOADED IMAGES / CAMPAIGN SCREENSHOTS STRIP (Preserved!)      */}
      {/* ================================================================= */}
      <div>
        {images.length === 0 && previewMode ? null : (() => {
          const imgCount = images.length + (previewMode ? 0 : 1);
          const gridColsClass =
            imgCount <= 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : imgCount <= 6
                ? 'grid-cols-3 sm:grid-cols-6'
                : imgCount <= 8
                  ? 'grid-cols-4 sm:grid-cols-8'
                  : 'grid-cols-3 sm:grid-cols-5 md:grid-cols-8 lg:grid-cols-10';
          const aspectClass = imgCount <= 4 ? 'aspect-[4/5]' : 'aspect-[9/16]';
          return (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#0A2463]">
                  3. Campaign Media / Screenshots ({images.length})
                </div>
                {!previewMode && (
                  <button
                    type="button"
                    onClick={onUploadImagesClick}
                    className="no-print inline-flex items-center gap-1 rounded-lg border border-dashed border-emerald-500/60 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-bold text-[#008037] hover:bg-emerald-100/70"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Upload Image(s)
                  </button>
                )}
              </div>
              <div className={`grid gap-3 ${gridColsClass}`}>
                {images.map((img, iIdx) => (
                  <div
                    key={img.id}
                    className={`group relative ${aspectClass} overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-xs`}
                  >
                      <img
                        src={img.src}
                        alt={img.caption || 'Campaign media'}
                        className="h-full w-full bg-slate-50 object-contain p-0.5"
                      />
                    {!previewMode && (
                      <div className="no-print absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/65 opacity-0 transition group-hover:opacity-100">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={iIdx === 0}
                            onClick={() => onMoveImage?.(iIdx, -1)}
                            className="rounded bg-white/90 p-1 text-slate-900 disabled:opacity-30"
                            title="Move left"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={iIdx === images.length - 1}
                            onClick={() => onMoveImage?.(iIdx, 1)}
                            className="rounded bg-white/90 p-1 text-slate-900 disabled:opacity-30"
                            title="Move right"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReplaceImageClick?.(img.id)}
                          className="rounded-md bg-white px-2 py-1 text-[10px] font-bold text-slate-900 shadow hover:bg-slate-100"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteImage?.(img.id)}
                          className="inline-flex items-center gap-0.5 rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white shadow hover:bg-rose-700"
                        >
                          <X className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {!previewMode && (
                  <button
                    type="button"
                    onClick={onUploadImagesClick}
                    className={`no-print flex ${aspectClass} flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/70 p-2 text-center text-slate-500 transition hover:border-[#008037] hover:bg-emerald-50/50 hover:text-[#008037]`}
                  >
                    <ImagePlus className="h-6 w-6" />
                    <span className="text-xs font-bold leading-tight">
                      Upload
                      <br />
                      Image(s)
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
