import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Trash2,
  Upload,
  Printer,
  FileSpreadsheet,
  Eye,
  Pencil,
  Download,
  Copy,
  ChevronUp,
  ChevronDown,
  ImagePlus,
  X,
  FolderPlus,
  Sparkles
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';
import { exportCampaignSlideExcel } from '../lib/excelExport.js';

const STORAGE_KEY = 'chipmong_campaign_slide_reports_v1';

function createDefaultReport() {
  return {
    id: `rpt_${Date.now().toString(36)}`,
    titleRed: 'CAMPAIGN GIVEAWAY',
    titleBlack: 'BTS TICKET CONCERT',
    subtitle: 'Overall campaign results | 10 KOLs',
    footerKhmer: 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស',
    rows: [
      { id: 'r1', kolName: 'Thorn Sokunthea Panha (Mami_ssi)', posts: 3, budget: 180, views: 120590, eng: 13030, remark: '' },
      { id: 'r2', kolName: 'Jonh Kyungmin Hur (KOL John khmer)', posts: 2, budget: 200, views: 75050, eng: 12410, remark: '' },
      { id: 'r3', kolName: 'Tray Songheng (Admin page popcornkh)', posts: 3, budget: 150, views: 25700, eng: 512, remark: '' },
      { id: 'r4', kolName: 'Khom Sovanariya (Yaa)', posts: 1, budget: 150, views: 23000, eng: 2550, remark: '' },
      { id: 'r5', kolName: 'Marady Kanika (aito_ryuu)', posts: 1, budget: 150, views: 14000, eng: 599, remark: '' },
      { id: 'r6', kolName: 'Keo Sreyleak (Admin Page we purple you)', posts: 2, budget: 100, views: 8000, eng: 237, remark: '' },
      { id: 'r7', kolName: 'Yeun Lyhour (yeunlyhour)', posts: 1, budget: 60, views: 4550, eng: 255, remark: '' },
      { id: 'r8', kolName: 'Kang Songnam (Pammy-Tiktoker)', posts: 1, budget: 200, views: 11900, eng: 176, remark: '' },
      { id: 'r9', kolName: 'Phal Bravid (emperor_dance)', posts: 1, budget: 300, views: 6100, eng: 680, remark: 'Group Dancer ( 3 member)' },
      { id: 'r10', kolName: 'Keo Ratana (The GOAT official Dancer)', posts: 1, budget: 450, views: 3790, eng: 206, remark: 'On-ground dancing (3 Member) x 3 videos' }
    ],
    images: []
  };
}

function loadSavedReports() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createDefaultReport()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore corrupted storage
  }
  return [createDefaultReport()];
}

function formatSlideK(num) {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(2).replace(/\.?0+$/, '')}k`;
  return n.toLocaleString('en-US');
}

function formatKpiK(num) {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(2)}K`;
  return n.toLocaleString('en-US');
}

function formatMoney(num, decimals = 0) {
  const n = Number(num || 0);
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function compressImageFile(file, maxHeight = 560, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = img.height > maxHeight ? maxHeight / img.height : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function CampaignReportBuilderPage({ posts = [], onNotify }) {
  const [reports, setReports] = useState(loadSavedReports);
  const [activeId, setActiveId] = useState(() => loadSavedReports()[0]?.id || '');
  const [previewMode, setPreviewMode] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);
  const [replacingImageId, setReplacingImageId] = useState(null);

  const report = useMemo(
    () => reports.find((r) => r.id === activeId) || reports[0],
    [reports, activeId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch {
      onNotify?.('Storage full — try uploading fewer or smaller images.', 'error');
    }
  }, [reports]);

  const updateReport = (updater) => {
    setReports((prev) =>
      prev.map((r) => (r.id === report.id ? (typeof updater === 'function' ? updater(r) : { ...r, ...updater }) : r))
    );
  };

  // Auto-calculated totals
  const totals = useMemo(() => {
    const rows = report?.rows || [];
    const totalPosts = rows.reduce((s, r) => s + (Number(r.posts) || 0), 0);
    const totalBudget = rows.reduce((s, r) => s + (Number(r.budget) || 0), 0);
    const totalViews = rows.reduce((s, r) => s + (Number(r.views) || 0), 0);
    const totalEng = rows.reduce((s, r) => s + (Number(r.eng) || 0), 0);
    const engRate = totalViews > 0 ? (totalEng / totalViews) * 100 : 0;
    const costPer1k = totalViews > 0 ? totalBudget / (totalViews / 1000) : 0;
    return { totalPosts, totalBudget, totalViews, totalEng, engRate, costPer1k };
  }, [report]);

  // Row mutations
  const handleRowChange = (rowId, field, value) => {
    updateReport((r) => ({
      ...r,
      rows: r.rows.map((row) => {
        if (row.id !== rowId) return row;
        if (['posts', 'budget', 'views', 'eng'].includes(field)) {
          const clean = value === '' ? 0 : Math.max(0, Number(value) || 0);
          return { ...row, [field]: clean };
        }
        return { ...row, [field]: value };
      })
    }));
  };

  const handleAddRow = () => {
    const newRow = {
      id: `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      kolName: 'New KOL / Page Name',
      posts: 1,
      budget: 100,
      views: 0,
      eng: 0,
      remark: ''
    };
    updateReport((r) => ({ ...r, rows: [...r.rows, newRow] }));
  };

  const handleDeleteRow = (rowId) => {
    updateReport((r) => ({
      ...r,
      rows: r.rows.filter((row) => row.id !== rowId)
    }));
  };

  const handleMoveRow = (idx, dir) => {
    updateReport((r) => {
      const next = [...r.rows];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return r;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...r, rows: next };
    });
  };

  // Import from tracked posts
  const handleImportTrackedPosts = () => {
    if (!posts || posts.length === 0) {
      onNotify?.('No tracked posts available to import. Scrape some links first.', 'info');
      return;
    }
    const map = new Map();
    for (const p of posts) {
      const name = String(p.creator || 'Unknown').trim() || 'Unknown';
      if (!map.has(name)) {
        map.set(name, { kolName: name, posts: 0, budget: 0, views: 0, eng: 0, remark: '' });
      }
      const g = map.get(name);
      g.posts += 1;
      g.views += Number(p.views || 0);
      g.eng += Number(p.likes || 0) + Number(p.comments || 0) + Number(p.shares || 0);
    }
    const importedRows = Array.from(map.values())
      .sort((a, b) => b.views - a.views)
      .map((item, idx) => ({
        id: `imp_${Date.now().toString(36)}_${idx}`,
        ...item
      }));
    updateReport((r) => ({
      ...r,
      subtitle: `Overall campaign results | ${importedRows.length} KOLs`,
      rows: importedRows
    }));
    onNotify?.(`Imported ${importedRows.length} KOL pages from your tracked posts.`, 'success');
  };

  // Image upload handlers
  const handleUploadImages = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const uploaded = [];
      for (const f of files.slice(0, 20)) {
        const dataUrl = await compressImageFile(f);
        uploaded.push({
          id: `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          src: dataUrl,
          caption: f.name.replace(/\.[^.]+$/, '').slice(0, 30)
        });
      }
      updateReport((r) => ({ ...r, images: [...(r.images || []), ...uploaded] }));
      onNotify?.(`Uploaded ${uploaded.length} image${uploaded.length === 1 ? '' : 's'}.`, 'success');
    } catch (err) {
      onNotify?.(err?.message || 'Failed to upload image(s).', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleReplaceImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !replacingImageId) return;
    try {
      const dataUrl = await compressImageFile(file);
      updateReport((r) => ({
        ...r,
        images: (r.images || []).map((img) =>
          img.id === replacingImageId ? { ...img, src: dataUrl } : img
        )
      }));
      onNotify?.('Image updated.', 'success');
    } catch (err) {
      onNotify?.(err?.message || 'Failed to update image.', 'error');
    } finally {
      setReplacingImageId(null);
      e.target.value = '';
    }
  };

  const handleDeleteImage = (imgId) => {
    updateReport((r) => ({
      ...r,
      images: (r.images || []).filter((img) => img.id !== imgId)
    }));
  };

  const handleNewReport = () => {
    const fresh = {
      id: `rpt_${Date.now().toString(36)}`,
      titleRed: 'CAMPAIGN REPORT',
      titleBlack: 'NEW CAMPAIGN TITLE',
      subtitle: 'Overall campaign results | 0 KOLs',
      footerKhmer: 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស',
      rows: [
        { id: `r_${Date.now()}`, kolName: 'KOL Name 1', posts: 1, budget: 100, views: 10000, eng: 1000, remark: '' }
      ],
      images: []
    };
    setReports((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    onNotify?.('Created a new blank campaign report.', 'success');
  };

  const handleDuplicateReport = () => {
    const copy = {
      ...report,
      id: `rpt_${Date.now().toString(36)}`,
      titleBlack: `${report.titleBlack} (Copy)`,
      rows: report.rows.map((r, i) => ({ ...r, id: `r_${Date.now()}_${i}` })),
      images: (report.images || []).map((img, i) => ({ ...img, id: `img_${Date.now()}_${i}` }))
    };
    setReports((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    onNotify?.('Duplicated campaign report.', 'success');
  };

  const handleDeleteReport = () => {
    if (reports.length <= 1) {
      if (!window.confirm('Reset this report to a blank template?')) return;
      const blank = createDefaultReport();
      setReports([blank]);
      setActiveId(blank.id);
      return;
    }
    if (!window.confirm(`Delete report "${report.titleRed} ${report.titleBlack}"?`)) return;
    const remaining = reports.filter((r) => r.id !== report.id);
    setReports(remaining);
    setActiveId(remaining[0].id);
    onNotify?.('Report deleted.', 'info');
  };

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await exportCampaignSlideExcel(report, totals);
      onNotify?.('Exported Campaign Report styled Excel (.xlsx).', 'success');
    } catch (err) {
      onNotify?.(err?.message || 'Excel export failed.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintSlide = () => {
    const wasEditing = !previewMode;
    if (wasEditing) setPreviewMode(true);
    setTimeout(() => {
      window.print();
    }, 120);
  };

  if (!report) return null;

  return (
    <div className="space-y-4">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleUploadImages}
        className="hidden"
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        onChange={handleReplaceImage}
        className="hidden"
      />

      {/* Top Editor Control Toolbar (Hidden on Print) */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="no-print flex flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-3.5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90 xl:flex-row xl:items-center xl:justify-between"
      >
        {/* Left: Saved Reports Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={report.id}
            onChange={(e) => setActiveId(e.target.value)}
            className="max-w-[260px] rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id} className="bg-white text-slate-900">
                {`${r.titleRed} ${r.titleBlack}`.trim() || 'Untitled Report'}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNewReport}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            title="Create new report"
          >
            <FolderPlus className="h-3.5 w-3.5 text-[#008037]" />
            New
          </button>

          <button
            type="button"
            onClick={handleDuplicateReport}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            title="Duplicate current report"
          >
            <Copy className="h-3.5 w-3.5 text-slate-500" />
            Duplicate
          </button>

          <button
            type="button"
            onClick={handleDeleteReport}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100/70 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
            title="Delete current report"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>

          <button
            type="button"
            onClick={handleImportTrackedPosts}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/25 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-[#008037] hover:bg-emerald-100/70 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300"
            title="Auto-fill KOL table from your scraped posts"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Import Tracked Posts ({posts.length})
          </button>
        </div>

        {/* Right: Mode + Upload + Export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              previewMode
                ? 'border-blue-600/30 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200'
            }`}
          >
            {previewMode ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {previewMode ? 'Back to Edit' : 'Slide Preview'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5 text-[#008037]" />
            Upload Images ({(report.images || []).length})
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#008037]" />
            {isExporting ? 'Exporting…' : 'Export Excel'}
          </button>

          <button
            type="button"
            onClick={handlePrintSlide}
            className="accent-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </motion.div>

      {/* =================================================================== */}
      {/* CHIP MONG CAMPAIGN SLIDE CANVAS (Exact 16:9 Presentation Template)  */}
      {/* =================================================================== */}
      <div
        id="campaign-slide-canvas"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md"
        style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
      >
        <div className="p-5 sm:p-7">
          {/* 1. Slide Header: Red + Black Title & Chip Mong Logo */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              {previewMode ? (
                <h1 className="font-display text-2xl font-black uppercase tracking-tight sm:text-3xl">
                  <span style={{ color: '#D91E18' }}>{report.titleRed}</span>{' '}
                  <span className="text-slate-950">{report.titleBlack}</span>
                </h1>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={report.titleRed}
                    onChange={(e) => updateReport({ titleRed: e.target.value })}
                    placeholder="RED TITLE PREFIX"
                    className="min-w-[200px] rounded-lg border border-dashed border-red-300 bg-red-50/30 px-2.5 py-1 font-display text-xl font-black uppercase tracking-tight focus:border-red-500 focus:bg-white focus:outline-none sm:text-2xl"
                    style={{ color: '#D91E18' }}
                  />
                  <input
                    type="text"
                    value={report.titleBlack}
                    onChange={(e) => updateReport({ titleBlack: e.target.value })}
                    placeholder="CAMPAIGN MAIN TITLE"
                    className="min-w-[240px] flex-1 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-2.5 py-1 font-display text-xl font-black uppercase tracking-tight text-slate-950 focus:border-slate-500 focus:bg-white focus:outline-none sm:text-2xl"
                  />
                </div>
              )}

              {previewMode ? (
                <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
                  {report.subtitle}
                </p>
              ) : (
                <input
                  type="text"
                  value={report.subtitle}
                  onChange={(e) => updateReport({ subtitle: e.target.value })}
                  placeholder="Subtitle (e.g. Overall campaign results | 20 KOLs)"
                  className="mt-1.5 w-full max-w-md rounded-md border border-dashed border-slate-300 bg-slate-50/50 px-2 py-0.5 text-xs font-medium text-slate-600 focus:border-[#008037] focus:bg-white focus:outline-none sm:text-sm"
                />
              )}
            </div>

            {/* Top-right Chip Mong Logo */}
            <div className="flex shrink-0 flex-col items-center">
              <img
                src={brandLogo}
                alt="Chip Mong FoodBev"
                className="h-14 w-auto object-contain sm:h-16"
              />
            </div>
          </div>

          {/* 2. Five Executive KPI Cards (Blue / Green vertical accent bars) */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {/* TOTAL POSTS */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #1E5AA8' }}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                TOTAL POSTS
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {totals.totalPosts.toLocaleString()}
              </div>
            </div>

            {/* TOTAL BUDGET */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #008037' }}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                TOTAL BUDGET
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                ${formatMoney(totals.totalBudget, 0)}
              </div>
            </div>

            {/* TOTAL VIEWS */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #1E5AA8' }}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                TOTAL VIEWS
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {formatKpiK(totals.totalViews)}
              </div>
            </div>

            {/* TOTAL ENGAGEMENT */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #008037' }}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                TOTAL ENGAGEMENT
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {formatKpiK(totals.totalEng)}
              </div>
            </div>

            {/* ENGAGEMENT RATE + COST / 1K VIEWS */}
            <div
              className="col-span-2 flex flex-col justify-center gap-1.5 rounded-lg bg-[#F1F5F9] px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)] sm:col-span-1"
              style={{ borderLeft: '4px solid #1E5AA8' }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  ENGAGEMENT RATE
                </span>
                <span className="font-display text-base font-extrabold text-slate-900">
                  {totals.engRate.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  COST / 1K VIEWS
                </span>
                <span className="font-display text-base font-extrabold text-slate-900">
                  ${formatMoney(totals.costPer1k, 2)}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Campaign KOL Data Table (Blue + Red Header & Grand Total) */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="text-[11px] font-bold text-white">
                  <th
                    className="w-10 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    NO
                  </th>
                  <th
                    className="min-w-[220px] border border-white/20 px-3 py-2 text-left"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    KOL Name
                  </th>
                  <th
                    className="w-20 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    Total Post
                  </th>
                  <th
                    className="w-28 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    Total Budget
                  </th>
                  <th
                    className="w-28 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    Total View
                  </th>
                  <th
                    className="w-24 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    Total Eng
                  </th>
                  <th
                    className="w-24 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#E11D2E' }}
                  >
                    Eng Rate
                  </th>
                  <th
                    className="w-28 border border-white/20 px-2 py-2 text-center"
                    style={{ backgroundColor: '#E11D2E' }}
                  >
                    Cost / 1K View
                  </th>
                  <th
                    className="min-w-[170px] border border-white/20 px-3 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    Remark
                  </th>
                  {!previewMode && (
                    <th
                      className="no-print w-20 border border-white/20 px-2 py-2 text-center"
                      style={{ backgroundColor: '#1E3A5F' }}
                    >
                      Action
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {report.rows.map((row, idx) => {
                  const views = Number(row.views || 0);
                  const eng = Number(row.eng || 0);
                  const budget = Number(row.budget || 0);
                  const er = views > 0 ? (eng / views) * 100 : 0;
                  const cpm = views > 0 ? budget / (views / 1000) : 0;
                  const rowBg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';

                  return (
                    <tr key={row.id} style={{ backgroundColor: rowBg }} className="text-slate-800">
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono-num font-semibold text-slate-600">
                        {idx + 1}
                      </td>

                      {/* KOL Name */}
                      <td className="border border-slate-200 px-2.5 py-1">
                        {previewMode ? (
                          <span className="font-medium text-slate-900">{row.kolName}</span>
                        ) : (
                          <input
                            type="text"
                            value={row.kolName}
                            onChange={(e) => handleRowChange(row.id, 'kolName', e.target.value)}
                            className="w-full rounded bg-transparent px-1 py-0.5 font-medium text-slate-900 focus:bg-blue-50/70 focus:outline-none"
                          />
                        )}
                      </td>

                      {/* Total Post */}
                      <td className="border border-slate-200 px-2 py-1 text-center font-mono-num">
                        {previewMode ? (
                          row.posts
                        ) : (
                          <input
                            type="number"
                            min="0"
                            value={row.posts}
                            onChange={(e) => handleRowChange(row.id, 'posts', e.target.value)}
                            className="w-14 rounded bg-transparent text-center font-mono-num focus:bg-blue-50/70 focus:outline-none"
                          />
                        )}
                      </td>

                      {/* Total Budget */}
                      <td className="border border-slate-200 px-2 py-1 font-mono-num">
                        {previewMode ? (
                          <div className="flex items-center justify-between px-1">
                            <span className="text-slate-500">$</span>
                            <span>{formatMoney(budget, 0)}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="text-slate-400">$</span>
                            <input
                              type="number"
                              min="0"
                              value={row.budget}
                              onChange={(e) => handleRowChange(row.id, 'budget', e.target.value)}
                              className="w-full rounded bg-transparent text-right font-mono-num focus:bg-blue-50/70 focus:outline-none"
                            />
                          </div>
                        )}
                      </td>

                      {/* Total View */}
                      <td className="border border-slate-200 px-2 py-1 text-center font-mono-num">
                        {previewMode ? (
                          formatSlideK(views)
                        ) : (
                          <input
                            type="number"
                            min="0"
                            value={row.views}
                            onChange={(e) => handleRowChange(row.id, 'views', e.target.value)}
                            className="w-full rounded bg-transparent text-right font-mono-num focus:bg-blue-50/70 focus:outline-none"
                            title={`Display: ${formatSlideK(views)}`}
                          />
                        )}
                      </td>

                      {/* Total Eng */}
                      <td className="border border-slate-200 px-2 py-1 text-center font-mono-num">
                        {previewMode ? (
                          formatSlideK(eng)
                        ) : (
                          <input
                            type="number"
                            min="0"
                            value={row.eng}
                            onChange={(e) => handleRowChange(row.id, 'eng', e.target.value)}
                            className="w-full rounded bg-transparent text-right font-mono-num focus:bg-blue-50/70 focus:outline-none"
                            title={`Display: ${formatSlideK(eng)}`}
                          />
                        )}
                      </td>

                      {/* Eng Rate (auto) */}
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono-num font-semibold text-slate-800">
                        {er.toFixed(2)}%
                      </td>

                      {/* Cost / 1K View (auto) */}
                      <td className="border border-slate-200 px-2 py-1.5 font-mono-num font-semibold text-slate-800">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-slate-500">$</span>
                          <span>{formatMoney(cpm, 2)}</span>
                        </div>
                      </td>

                      {/* Remark */}
                      <td className="border border-slate-200 px-2.5 py-1 text-slate-700">
                        {previewMode ? (
                          <span>{row.remark}</span>
                        ) : (
                          <input
                            type="text"
                            value={row.remark}
                            onChange={(e) => handleRowChange(row.id, 'remark', e.target.value)}
                            placeholder="Add remark..."
                            className="w-full rounded bg-transparent px-1 py-0.5 text-slate-700 placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
                          />
                        )}
                      </td>

                      {/* Row Actions (Edit mode only) */}
                      {!previewMode && (
                        <td className="no-print border border-slate-200 px-1 py-1 text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleMoveRow(idx, -1)}
                              disabled={idx === 0}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                              title="Move up"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveRow(idx, 1)}
                              disabled={idx === report.rows.length - 1}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                              title="Move down"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row.id)}
                              className="rounded p-1 text-rose-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete row"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>

              {/* Grand Total Footer Row */}
              <tfoot>
                <tr className="text-xs font-extrabold text-white">
                  <td
                    colSpan={2}
                    className="border border-white/20 px-3 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    Grand Total
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {totals.totalPosts.toLocaleString()}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span>$</span>
                      <span>{formatMoney(totals.totalBudget, 0)}</span>
                    </div>
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {formatSlideK(totals.totalViews)}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {formatSlideK(totals.totalEng)}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#E11D2E' }}
                  >
                    {totals.engRate.toFixed(2)}%
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 font-mono-num"
                    style={{ backgroundColor: '#E11D2E' }}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span>$</span>
                      <span>{formatMoney(totals.costPer1k, 2)}</span>
                    </div>
                  </td>
                  <td
                    className="border border-white/20 px-3 py-2"
                    style={{ backgroundColor: '#2B5EA7' }}
                  />
                  {!previewMode && (
                    <td
                      className="no-print border border-white/20 px-2 py-2 text-center"
                      style={{ backgroundColor: '#1E3A5F' }}
                    >
                      <button
                        type="button"
                        onClick={handleAddRow}
                        className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-white/25"
                      >
                        <Plus className="h-3 w-3" />
                        Row
                      </button>
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>

            {!previewMode && (
              <div className="no-print mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-blue-400 bg-blue-50/60 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100/70"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add KOL Row
                </button>
                <span className="text-[11px] text-slate-400">
                  Eng Rate, Cost / 1K View, KPI Cards &amp; Grand Total calculate automatically
                </span>
              </div>
            )}
          </div>

          {/* 4. Bottom KOL Screenshot / Media Strip */}
          <div className="mt-5">
            {(report.images || []).length === 0 && previewMode ? null : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-8 lg:grid-cols-10">
                {(report.images || []).map((img) => (
                  <div
                    key={img.id}
                    className="group relative aspect-[9/16] overflow-hidden rounded-md border border-slate-200 bg-slate-100 shadow-xs"
                  >
                    <img
                      src={img.src}
                      alt={img.caption || 'KOL content'}
                      className="h-full w-full object-cover"
                    />
                    {!previewMode && (
                      <div className="no-print absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/60 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setReplacingImageId(img.id);
                            replaceInputRef.current?.click();
                          }}
                          className="rounded-md bg-white px-2 py-1 text-[10px] font-bold text-slate-900 shadow hover:bg-slate-100"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteImage(img.id)}
                          className="inline-flex items-center gap-0.5 rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white shadow hover:bg-rose-700"
                        >
                          <X className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {/* Upload Tile (Edit mode only) */}
                {!previewMode && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="no-print flex aspect-[9/16] flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-slate-300 bg-slate-50/70 p-2 text-center text-slate-500 transition hover:border-[#008037] hover:bg-emerald-50/50 hover:text-[#008037]"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-[10px] font-bold leading-tight">
                      Upload
                      <br />
                      Image(s)
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 5. Chip Mong FoodBev Bottom Angled Footer Banner */}
        <div
          className="relative flex h-12 items-center justify-between overflow-hidden"
          style={{ backgroundColor: '#008037' }}
        >
          {/* Left: White logo badge + CHIP MONG FoodBev */}
          <div className="z-10 flex items-center gap-2.5 pl-5">
            <img
              src={brandLogo}
              alt="Chip Mong FoodBev"
              className="h-8 w-8 rounded-full bg-white object-contain p-0.5 shadow-xs"
            />
            <div className="leading-none text-white">
              <div className="font-display text-sm font-black tracking-wide">CHIP MONG</div>
              <div className="text-[10px] font-bold tracking-wider opacity-95">FoodBev</div>
            </div>
          </div>

          {/* Right: Angled Red Ribbon with Khmer Company Name */}
          <div
            className="flex h-full items-center justify-end pl-12 pr-6 text-white"
            style={{
              backgroundColor: '#C8102E',
              clipPath: 'polygon(26px 0, 100% 0, 100% 100%, 0 100%)',
              minWidth: '38%'
            }}
          >
            {previewMode ? (
              <span className="text-base font-bold tracking-wide sm:text-lg">
                {report.footerKhmer}
              </span>
            ) : (
              <input
                type="text"
                value={report.footerKhmer}
                onChange={(e) => updateReport({ footerKhmer: e.target.value })}
                className="w-full bg-transparent text-right text-base font-bold tracking-wide text-white placeholder:text-white/60 focus:outline-none sm:text-lg"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
