import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Trash2,
  Upload,
  Printer,
  FileSpreadsheet,
  Eye,
  Pencil,
  Copy,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  X,
  FolderPlus,
  Sparkles,
  CloudCheck,
  Loader2,
  RefreshCw,
  FilePlus2,
  Camera,
  Image as ImageIcon
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';
import {
  fetchCampaignReports,
  createCampaignReportApi,
  updateCampaignReportApi,
  deleteCampaignReportApi
} from '../lib/api.js';
import { exportCampaignSlideExcel, exportKolPaymentExcel } from '../lib/excelExport.js';
import KolPaymentReportView, { buildBreakdownFromPosts, DEFAULT_SIGNOFFS } from './KolPaymentReportView.jsx';

const DEFAULT_CONFIG = {
  kpiPostsLabel: 'TOTAL POSTS',
  kpiBudgetLabel: 'TOTAL BUDGET',
  kpiViewsLabel: 'TOTAL VIEWS',
  kpiEngLabel: 'TOTAL ENGAGEMENT',
  kpiErLabel: 'ENGAGEMENT RATE',
  kpiCpmLabel: 'COST / 1K VIEWS',
  colNo: 'NO',
  colKol: 'KOL Name',
  colPlatform: 'Platform',
  colPosts: 'Total Post',
  colBudget: 'Total Budget',
  colViews: 'Total View',
  colEng: 'Total Eng',
  colEr: 'Eng Rate',
  colCpm: 'Cost / 1K View',
  colRemark: 'Remark',
  grandTotalLabel: 'Grand Total',
  currency: '$',
  brandTop: 'CHIP MONG',
  brandSub: 'FoodBev',
  customLogo: '',
  kpiPostsVal: '',
  kpiBudgetVal: '',
  kpiViewsVal: '',
  kpiEngVal: '',
  kpiErVal: '',
  kpiCpmVal: '',
  totPostsVal: '',
  totBudgetVal: '',
  totViewsVal: '',
  totEngVal: '',
  totErVal: '',
  totCpmVal: '',
  totRemarkVal: ''
};

function mergeConfig(cfg = {}) {
  return { ...DEFAULT_CONFIG, ...(cfg || {}) };
}

const PLATFORM_LABELS = {
  tiktok: 'TikTok',
  facebook: 'Facebook',
  youtube: 'YouTube'
};

function formatPlatformLabel(raw) {
  const k = String(raw || '').trim().toLowerCase();
  return PLATFORM_LABELS[k] || (raw ? String(raw).trim() : '');
}

function getPlatformBadgeClass(platformStr) {
  const s = String(platformStr || '').toLowerCase();
  if (s.includes('tiktok') && !s.includes(',')) return 'bg-teal-50 text-teal-700 border-teal-200';
  if (s.includes('facebook') && !s.includes(',')) return 'bg-blue-50 text-blue-700 border-blue-200';
  if (s.includes('youtube') && !s.includes(',')) return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function buildRowsFromPosts(posts = []) {
  const map = new Map();
  for (const p of posts) {
    const name = String(p.creator || 'Unknown').trim() || 'Unknown';
    if (!map.has(name)) {
      map.set(name, {
        kolName: name,
        platformSet: new Set(),
        posts: 0,
        budget: 0,
        views: 0,
        eng: 0,
        remark: ''
      });
    }
    const g = map.get(name);
    const platLabel = formatPlatformLabel(p.platform);
    if (platLabel) g.platformSet.add(platLabel);
    g.posts += 1;
    g.views += Number(p.views || 0);
    g.eng += Number(p.likes || 0) + Number(p.comments || 0) + Number(p.shares || 0);
  }
  return Array.from(map.values())
    .sort((a, b) => b.views - a.views)
    .map((item, idx) => ({
      id: `row_${Date.now().toString(36)}_${idx}`,
      kolName: item.kolName,
      platform: Array.from(item.platformSet).join(', ') || 'TikTok',
      posts: item.posts,
      budget: item.budget,
      views: item.views,
      eng: item.eng,
      remark: item.remark
    }));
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

function compressImageFile(file, maxHeight = 480, quality = 0.72) {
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
  const [reports, setReports] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [previewMode, setPreviewMode] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sourcePlatform, setSourcePlatform] = useState('all');
  const [selectedPages, setSelectedPages] = useState([]); // [] = All Name Pages
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [templateView, setTemplateView] = useState('payment'); // 'payment' (2-Table + Signature) | 'slide'
  const pageMenuRef = useRef(null);

  const slideCanvasRef = useRef(null);
  const exportStageRef = useRef(null);
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);
  const logoInputRef = useRef(null);
  const [replacingImageId, setReplacingImageId] = useState(null);
  const saveTimerRef = useRef(null);
  const autoBootstrappedRef = useRef(false);
  const lastSyncedKeyRef = useRef('');

  const filteredSourcePosts = useMemo(() => {
    if (sourcePlatform === 'all') return posts;
    return posts.filter((p) => String(p.platform || '').toLowerCase() === sourcePlatform);
  }, [posts, sourcePlatform]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchCampaignReports();
      const list = res.results || [];
      setReports(list);
      setActiveId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id || ''));
    } catch (err) {
      onNotify?.(err?.message || 'Failed to load campaign reports from D1.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadReports();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [loadReports]);

  useEffect(() => {
    if (!pageMenuOpen) return;
    const handleOutside = (e) => {
      if (pageMenuRef.current && !pageMenuRef.current.contains(e.target)) {
        setPageMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [pageMenuOpen]);

  const report = useMemo(
    () => reports.find((r) => r.id === activeId) || reports[0] || null,
    [reports, activeId]
  );

  const cfg = useMemo(() => mergeConfig(report?.config), [report]);

  // Schedule auto-save to Cloudflare D1 (declared before effects so no TDZ ReferenceError)
  const scheduleSave = useCallback(
    (nextReport) => {
      if (!nextReport?.id) return;
      setSaveState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          await updateCampaignReportApi(nextReport.id, {
            titleRed: nextReport.titleRed,
            titleBlack: nextReport.titleBlack,
            subtitle: nextReport.subtitle,
            footerKhmer: nextReport.footerKhmer,
            rows: nextReport.rows,
            config: nextReport.config,
            images: nextReport.images
          });
          setSaveState('saved');
        } catch (err) {
          setSaveState('error');
          onNotify?.(err?.message || 'Failed to save report to D1.', 'error');
        }
      }, 650);
    },
    [onNotify]
  );

  // Auto-fill from Social Link Extractor on first load if no report exists or active report is still empty
  useEffect(() => {
    if (loading || creating || autoBootstrappedRef.current) return;
    if (!posts || posts.length === 0) return;

    if (reports.length === 0) {
      autoBootstrappedRef.current = true;
      (async () => {
        setCreating(true);
        try {
          const monthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
          const rows = buildRowsFromPosts(posts);
          const res = await createCampaignReportApi({
            titleRed: 'CAMPAIGN REPORT',
            titleBlack: `${monthYear.toUpperCase()} PERFORMANCE`,
            subtitle: `Overall campaign results | ${rows.length} KOL${rows.length === 1 ? '' : 's'}`,
            footerKhmer: 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស',
            rows,
            config: { ...DEFAULT_CONFIG },
            images: []
          });
          if (res?.result) {
            setReports([res.result]);
            setActiveId(res.result.id);
            onNotify?.(`Auto-filled ${rows.length} KOL pages from Social Link Extractor.`, 'success');
          }
        } catch {
          // fallback to empty state if create fails
        } finally {
          setCreating(false);
        }
      })();
      return;
    }

    const active = reports.find((r) => r.id === activeId) || reports[0];
    const activeRows = active?.rows || [];
    const isBlankDefault =
      activeRows.length === 0 ||
      (activeRows.length === 1 &&
        !String(activeRows[0].kolName || '').trim() &&
        Number(activeRows[0].views || 0) === 0 &&
        Number(activeRows[0].budget || 0) === 0);

    if (active && isBlankDefault) {
      autoBootstrappedRef.current = true;
      const rows = buildRowsFromPosts(posts);
      const monthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const nextReport = {
        ...active,
        titleBlack:
          !active.titleBlack || active.titleBlack === 'NEW CAMPAIGN TITLE'
            ? `${monthYear.toUpperCase()} PERFORMANCE`
            : active.titleBlack,
        subtitle: `Overall campaign results | ${rows.length} KOL${rows.length === 1 ? '' : 's'}`,
        rows
      };
      setReports((prev) => prev.map((r) => (r.id === active.id ? nextReport : r)));
      updateCampaignReportApi(active.id, {
        titleRed: nextReport.titleRed,
        titleBlack: nextReport.titleBlack,
        subtitle: nextReport.subtitle,
        footerKhmer: nextReport.footerKhmer,
        rows: nextReport.rows,
        config: nextReport.config,
        images: nextReport.images
      }).catch(() => {});
      onNotify?.(`Auto-filled ${rows.length} KOL pages from Social Link Extractor.`, 'success');
    } else if (active && activeRows.length > 0) {
      autoBootstrappedRef.current = true;
    }
  }, [loading, creating, reports, activeId, posts, onNotify]);

  // Keep KOL rows automatically synced when Campaign Report opens OR when Social Link Extractor posts change
  const postsSig = useMemo(
    () =>
      (posts || [])
        .map(
          (p) =>
            `${p.id}:${p.creator}:${p.views}:${p.likes}:${p.comments}:${p.shares}`
        )
        .join('|'),
    [posts]
  );

  useEffect(() => {
    if (loading || !report) return;
    const syncKey = `${report.id}::${postsSig}`;
    if (lastSyncedKeyRef.current === syncKey) return;
    lastSyncedKeyRef.current = syncKey;

    const freshList = buildRowsFromPosts(posts || []);
    const freshByName = new Map(freshList.map((item) => [item.kolName.toLowerCase(), item]));
    const existingRows = report.rows || [];

    let changed = false;
    const syncedRows = [];

    for (const row of existingRows) {
      const key = String(row.kolName || '').trim().toLowerCase();
      const match = freshByName.get(key);
      if (match) {
        if (
          Number(row.posts) !== Number(match.posts) ||
          Number(row.views) !== Number(match.views) ||
          Number(row.eng) !== Number(match.eng) ||
          (!row.platform && match.platform)
        ) {
          changed = true;
          syncedRows.push({
            ...row,
            platform: row.platform || match.platform,
            posts: match.posts,
            views: match.views,
            eng: match.eng
          });
        } else {
          syncedRows.push(row);
        }
      } else if (row.manual) {
        // Keep manually added KOL rows
        syncedRows.push(row);
      } else {
        // Page was removed from Social Link Extractor -> remove from Campaign Report too
        changed = true;
      }
    }

    const syncedNames = new Set(
      syncedRows.map((r) => String(r.kolName || '').trim().toLowerCase()).filter(Boolean)
    );

    // Also append any brand-new pages scraped in Social Link Extractor
    for (const item of freshList) {
      if (!syncedNames.has(item.kolName.toLowerCase())) {
        syncedRows.push(item);
        changed = true;
      }
    }

    if (changed) {
      const nextReport = {
        ...report,
        subtitle: `Overall campaign results | ${syncedRows.length} KOL${syncedRows.length === 1 ? '' : 's'}`,
        rows: syncedRows
      };
      setReports((prev) => prev.map((r) => (r.id === report.id ? nextReport : r)));
      scheduleSave(nextReport);
    }
  }, [loading, report?.id, postsSig, posts, scheduleSave]);

  const updateReport = (updater) => {
    if (!report) return;
    let updatedRef = null;
    setReports((prev) =>
      prev.map((r) => {
        if (r.id !== report.id) return r;
        updatedRef = typeof updater === 'function' ? updater(r) : { ...r, ...updater };
        return updatedRef;
      })
    );
    if (updatedRef) scheduleSave(updatedRef);
  };

  const updateConfig = (field, value) => {
    updateReport((r) => ({
      ...r,
      config: { ...mergeConfig(r.config), [field]: value }
    }));
  };

  // Available Name Pages for filtering Campaign Report
  const availablePages = useMemo(() => {
    const set = new Set();
    for (const r of report?.rows || []) {
      const name = String(r.kolName || '').trim();
      if (name) set.add(name);
    }
    for (const p of posts || []) {
      const name = String(p.creator || '').trim();
      if (name) set.add(name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [report?.rows, posts]);

  const selectedPageSet = useMemo(
    () => new Set(selectedPages.map((p) => p.toLowerCase())),
    [selectedPages]
  );

  const togglePageFilter = (page) => {
    setSelectedPages((prev) =>
      prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]
    );
  };

  const visibleRows = useMemo(() => {
    const all = report?.rows || [];
    if (selectedPageSet.size === 0) return all;
    return all.filter((r) => selectedPageSet.has(String(r.kolName || '').trim().toLowerCase()));
  }, [report?.rows, selectedPageSet]);

  const visibleBreakdownRows = useMemo(() => {
    const all = Array.isArray(cfg.breakdownRows) ? cfg.breakdownRows : [];
    if (selectedPageSet.size === 0) return all;
    return all.filter(
      (r) =>
        selectedPageSet.has(String(r.kolName || '').trim().toLowerCase()) ||
        selectedPageSet.has(String(r.remark || '').trim().toLowerCase())
    );
  }, [cfg.breakdownRows, selectedPageSet]);

  // Auto-calculated totals (respects Name Page filter)
  const totals = useMemo(() => {
    const rows = visibleRows;
    const totalPosts = rows.reduce((s, r) => s + (Number(r.posts) || 0), 0);
    const totalBudget = rows.reduce((s, r) => s + (Number(r.budget) || 0), 0);
    const totalViews = rows.reduce((s, r) => s + (Number(r.views) || 0), 0);
    const totalEng = rows.reduce((s, r) => s + (Number(r.eng) || 0), 0);
    const engRate = totalViews > 0 ? (totalEng / totalViews) * 100 : 0;
    const costPer1k = totalViews > 0 ? totalBudget / (totalViews / 1000) : 0;
    return { totalPosts, totalBudget, totalViews, totalEng, engRate, costPer1k };
  }, [visibleRows]);

  // Create new report (auto-filled from Social Link Extractor by default, or blank)
  const handleCreateReport = async (fromPosts = true) => {
    if (creating) return;
    setCreating(true);
    try {
      const monthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const sourceList = filteredSourcePosts.length > 0 ? filteredSourcePosts : posts;
      const rows =
        fromPosts && sourceList.length > 0
          ? buildRowsFromPosts(sourceList)
          : [{ id: `row_${Date.now().toString(36)}`, kolName: '', posts: 1, budget: 0, views: 0, eng: 0, remark: '' }];

      const payload = {
        titleRed: 'CAMPAIGN REPORT',
        titleBlack: fromPosts ? `${monthYear.toUpperCase()} PERFORMANCE` : 'NEW CAMPAIGN TITLE',
        subtitle: `Overall campaign results | ${rows.length} KOL${rows.length === 1 ? '' : 's'}`,
        footerKhmer: 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស',
        rows,
        config: { ...DEFAULT_CONFIG },
        images: []
      };

      const res = await createCampaignReportApi(payload);
      if (res?.result) {
        setReports((prev) => [res.result, ...prev]);
        setActiveId(res.result.id);
        setPreviewMode(false);
        onNotify?.(
          fromPosts
            ? `Created report from ${rows.length} tracked KOL pages (saved to D1).`
            : 'Created new blank campaign report (saved to D1).',
          'success'
        );
      }
    } catch (err) {
      onNotify?.(err?.message || 'Failed to create campaign report.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicateReport = async () => {
    if (!report || creating) return;
    setCreating(true);
    try {
      const res = await createCampaignReportApi({
        titleRed: report.titleRed,
        titleBlack: `${report.titleBlack} (Copy)`,
        subtitle: report.subtitle,
        footerKhmer: report.footerKhmer,
        rows: (report.rows || []).map((r, i) => ({ ...r, id: `row_${Date.now()}_${i}` })),
        config: mergeConfig(report.config),
        images: (report.images || []).map((img, i) => ({ ...img, id: `img_${Date.now()}_${i}` }))
      });
      if (res?.result) {
        setReports((prev) => [res.result, ...prev]);
        setActiveId(res.result.id);
        onNotify?.('Duplicated campaign report in Cloudflare D1.', 'success');
      }
    } catch (err) {
      onNotify?.(err?.message || 'Failed to duplicate report.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteReport = async () => {
    if (!report) return;
    const label = `${report.titleRed} ${report.titleBlack}`.trim() || 'Untitled Report';
    if (!window.confirm(`Permanently delete "${label}" from Cloudflare D1?`)) return;
    try {
      await deleteCampaignReportApi(report.id);
      const remaining = reports.filter((r) => r.id !== report.id);
      setReports(remaining);
      setActiveId(remaining[0]?.id || '');
      onNotify?.('Campaign report deleted from D1.', 'info');
    } catch (err) {
      onNotify?.(err?.message || 'Failed to delete report.', 'error');
    }
  };

  // Sync live scraped metrics into existing rows (preserving budgets & remarks!) or import new pages
  const handleSyncTrackedPosts = (platformOverride = sourcePlatform) => {
    const src =
      platformOverride === 'all'
        ? posts
        : posts.filter((p) => String(p.platform || '').toLowerCase() === platformOverride);
    if (!src || src.length === 0) {
      onNotify?.('No tracked posts found for this platform. Scrape links in Link Extractor first.', 'info');
      return;
    }
    const freshList = buildRowsFromPosts(src);
    const freshByName = new Map(freshList.map((r) => [r.kolName.toLowerCase(), r]));
    const existingRows = report.rows || [];

    const existingNames = new Set(existingRows.map((r) => String(r.kolName || '').trim().toLowerCase()));
    const merged = existingRows
      .filter((r) => String(r.kolName || '').trim() !== '' || r.views > 0 || r.budget > 0)
      .map((r) => {
        const key = String(r.kolName || '').trim().toLowerCase();
        const match = freshByName.get(key);
        if (!match) return r;
        return { ...r, posts: match.posts, views: match.views, eng: match.eng };
      });

    for (const item of freshList) {
      if (!existingNames.has(item.kolName.toLowerCase())) {
        merged.push(item);
      }
    }

    updateReport((r) => ({
      ...r,
      subtitle: `Overall campaign results | ${merged.length} KOLs`,
      rows: merged
    }));
    onNotify?.(`Synced live metrics for ${merged.length} KOL pages (budgets & remarks kept).`, 'success');
  };

  // Row mutations
  const handleRowChange = (rowId, field, value) => {
    updateReport((r) => ({
      ...r,
      rows: (r.rows || []).map((row) => {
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
      id: `row_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      kolName: '',
      platform: 'TikTok',
      posts: 1,
      budget: 0,
      views: 0,
      eng: 0,
      remark: '',
      manual: true
    };
    updateReport((r) => ({ ...r, rows: [...(r.rows || []), newRow] }));
  };

  const handleDeleteRow = (rowId) => {
    updateReport((r) => ({
      ...r,
      rows: (r.rows || []).filter((row) => row.id !== rowId)
    }));
  };

  const handleMoveRow = (idx, dir) => {
    updateReport((r) => {
      const next = [...(r.rows || [])];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return r;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...r, rows: next };
    });
  };

  // Image upload / replace / reorder / delete
  const handleUploadImages = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const uploaded = [];
      for (const f of files.slice(0, 16)) {
        const dataUrl = await compressImageFile(f);
        uploaded.push({
          id: `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          src: dataUrl,
          caption: f.name.replace(/\.[^.]+$/, '').slice(0, 30)
        });
      }
      updateReport((r) => ({ ...r, images: [...(r.images || []), ...uploaded].slice(0, 24) }));
      onNotify?.(`Uploaded ${uploaded.length} image${uploaded.length === 1 ? '' : 's'} to report.`, 'success');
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
      onNotify?.('Image replaced.', 'success');
    } catch (err) {
      onNotify?.(err?.message || 'Failed to replace image.', 'error');
    } finally {
      setReplacingImageId(null);
      e.target.value = '';
    }
  };

  const handleMoveImage = (idx, dir) => {
    updateReport((r) => {
      const next = [...(r.images || [])];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return r;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...r, images: next };
    });
  };

  const handleDeleteImage = (imgId) => {
    updateReport((r) => ({
      ...r,
      images: (r.images || []).filter((img) => img.id !== imgId)
    }));
  };

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 200, 0.85);
      updateConfig('customLogo', dataUrl);
      onNotify?.('Updated report logo.', 'success');
    } catch (err) {
      onNotify?.(err?.message || 'Failed to upload logo.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportExcel = async () => {
    if (!report || isExporting) return;
    setIsExporting(true);
    try {
      const exportReport =
        selectedPages.length === 0
          ? report
          : {
              ...report,
              rows: visibleRows,
              config: { ...cfg, breakdownRows: visibleBreakdownRows }
            };
      if (templateView === 'payment') {
        await exportKolPaymentExcel(exportReport);
        onNotify?.('Exported KOL Payment & Contract Excel (.xlsx).', 'success');
      } else {
        await exportCampaignSlideExcel(exportReport, totals);
        onNotify?.('Exported styled Campaign Report Excel (.xlsx).', 'success');
      }
    } catch (err) {
      onNotify?.(err?.message || 'Excel export failed.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPng = async () => {
    if (!report || isExportingPng) return;
    setIsExportingPng(true);
    try {
      // Wait for off-screen fixed 1600x900 16:9 export stage to mount & settle images
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 160));

      const node = exportStageRef.current;
      if (!node) throw new Error('Export canvas not ready.');

      const { toPng } = await import('html-to-image');
      let pngDataUrl = '';
      try {
        // 1600 x 900 at pixelRatio 2.8 = exact 4480 x 2520 px (16:9 Widescreen PowerPoint & Telegram HD)
        pngDataUrl = await toPng(node, {
          width: 1600,
          height: 900,
          pixelRatio: 2.8,
          backgroundColor: '#ffffff',
          cacheBust: true
        });
      } catch {
        // Mobile Safari / lower-memory fallback: render at 2x and scale cleanly onto 4480 x 2520
        const fallbackUrl = await toPng(node, {
          width: 1600,
          height: 900,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true
        });
        pngDataUrl = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onerror = () => reject(new Error('Failed to scale PNG'));
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = 4480;
            c.height = 2520;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 4480, 2520);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, 4480, 2520);
            resolve(c.toDataURL('image/png'));
          };
          img.src = fallbackUrl;
        });
      }

      const safeTitle =
        `${report.titleRed || ''} ${report.titleBlack || ''}`
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .slice(0, 45) || 'Campaign_Report';
      const a = document.createElement('a');
      a.href = pngDataUrl;
      a.download = `ChipMong_${safeTitle}_4480x2520.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify?.('Exported 4480×2520 (16:9 Widescreen) Slide PNG.', 'success');
    } catch (err) {
      onNotify?.(err?.message || 'PNG export failed.', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handlePrintSlide = () => {
    if (!previewMode) setPreviewMode(true);
    setTimeout(() => window.print(), 120);
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-20 text-xs font-semibold text-slate-500 dark:border-white/10 dark:bg-[#0d1411]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#008037]" />
        Loading your saved campaign reports from Cloudflare D1…
      </div>
    );
  }

  // Production Empty State (Zero fake data!)
  if (!report) {
    const uniquePages = new Set(posts.map((p) => String(p.creator || 'Unknown').trim())).size;
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-slate-200/85 bg-white p-10 text-center shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-[#008037]">
          <FilePlus2 className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-lg font-extrabold text-slate-900 dark:text-white">
          Create Your First Campaign Slide Report
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Every report is saved directly to your Cloudflare D1 database. You can edit all titles, KPI labels, table headers, KOL metrics, budgets, remarks, logos, and upload campaign screenshots — then export to styled Excel or PDF.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {posts.length > 0 && (
            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreateReport(true)}
              className="accent-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              Generate from My Tracked Posts ({uniquePages} Pages)
            </button>
          )}
          <button
            type="button"
            disabled={creating}
            onClick={() => handleCreateReport(false)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
          >
            <FolderPlus className="h-4 w-4 text-[#008037]" />
            Create Blank Report
          </button>
        </div>
      </motion.div>
    );
  }

  const activeLogo = cfg.customLogo || brandLogo;
  const curr = cfg.currency || '$';

  return (
    <div className="space-y-4">
      {/* Hidden file inputs */}
      <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleUploadImages} className="hidden" />
      <input ref={replaceInputRef} type="file" accept="image/*" onChange={handleReplaceImage} className="hidden" />
      <input ref={logoInputRef} type="file" accept="image/*" onChange={handleUploadLogo} className="hidden" />
      <datalist id="campaign-platform-options">
        <option value="TikTok" />
        <option value="Facebook" />
        <option value="YouTube" />
        <option value="TikTok, Facebook" />
        <option value="Facebook, YouTube" />
        <option value="TikTok, YouTube" />
        <option value="All" />
      </datalist>

      {/* Top Production Control Bar (Hidden on Print) */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="no-print flex flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-3.5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90 xl:flex-row xl:items-center xl:justify-between"
      >
        {/* Left: Template Switcher + Saved D1 Reports Switcher + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-100/80 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setTemplateView('slide')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                templateView === 'slide'
                  ? 'bg-white text-[#008037] shadow-xs dark:bg-white/10 dark:text-emerald-300'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Campaign Slide
            </button>
            <button
              type="button"
              onClick={() => {
                setTemplateView('payment');
                if ((!cfg.breakdownRows || cfg.breakdownRows.length === 0) && posts.length > 0) {
                  updateConfig('breakdownRows', buildBreakdownFromPosts(posts));
                }
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                templateView === 'payment'
                  ? 'bg-white text-[#0A2463] shadow-xs dark:bg-white/10 dark:text-blue-300'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              KOL Payment &amp; Contract
            </button>
          </div>

          <select
            value={report.id}
            onChange={(e) => setActiveId(e.target.value)}
            className="max-w-[240px] rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id} className="bg-white text-slate-900">
                {`${r.titleRed} ${r.titleBlack}`.trim() || 'Untitled Report'}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={creating}
            onClick={() => handleCreateReport(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            title="Create new report auto-filled from Social Link Extractor"
          >
            <FolderPlus className="h-3.5 w-3.5 text-[#008037]" />
            New
          </button>

          <button
            type="button"
            disabled={creating}
            onClick={handleDuplicateReport}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <Copy className="h-3.5 w-3.5 text-slate-500" />
            Duplicate
          </button>

          <button
            type="button"
            onClick={handleDeleteReport}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100/70 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>

          {/* Multi-Select Name Page Filter */}
          <div ref={pageMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setPageMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                selectedPages.length > 0
                  ? 'border-[#008037]/50 bg-emerald-50/90 text-[#008037] dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-slate-200/90 bg-slate-50/80 text-slate-700 hover:bg-slate-100/80 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200'
              }`}
              title="Multi-select Name Pages to filter"
            >
              <span className="max-w-[170px] truncate">
                {selectedPages.length === 0
                  ? `All Name Pages (${availablePages.length})`
                  : selectedPages.length === 1
                    ? selectedPages[0]
                    : `${selectedPages.length} Pages Selected`}
              </span>
              {selectedPages.length > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPages([]);
                  }}
                  className="rounded-full bg-[#008037]/15 p-0.5 text-[#008037] hover:bg-[#008037]/25"
                  title="Clear page filter"
                >
                  <X className="h-3 w-3" />
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>

            {pageMenuOpen && (
              <div className="absolute left-0 z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/15 dark:bg-[#111916]">
                <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-[11px] font-bold dark:border-white/10">
                  <span className="text-slate-600 dark:text-slate-300">
                    Filter Name Pages ({selectedPages.length || 'All'})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPages([...availablePages])}
                      className="text-[#008037] hover:underline"
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPages([])}
                      className="text-rose-500 hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto p-1.5">
                  {availablePages.map((page) => {
                    const checked = selectedPages.includes(page);
                    return (
                      <label
                        key={page}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                          checked
                            ? 'bg-emerald-50/80 font-semibold text-[#008037] dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePageFilter(page)}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-[#008037]"
                        />
                        <span className="truncate">{page}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="inline-flex items-center overflow-hidden rounded-xl border border-emerald-600/25 bg-emerald-50/80 dark:border-emerald-400/25 dark:bg-emerald-500/10">
            <select
              value={sourcePlatform}
              onChange={(e) => setSourcePlatform(e.target.value)}
              className="bg-transparent py-1.5 pl-2.5 pr-1 text-xs font-semibold text-[#008037] focus:outline-none dark:text-emerald-300"
              title="Filter platform from Link Extractor"
            >
              <option value="all" className="bg-white text-slate-900">All</option>
              <option value="tiktok" className="bg-white text-slate-900">TikTok</option>
              <option value="facebook" className="bg-white text-slate-900">Facebook</option>
              <option value="youtube" className="bg-white text-slate-900">YouTube</option>
            </select>
            <button
              type="button"
              onClick={() => handleSyncTrackedPosts(sourcePlatform)}
              className="inline-flex items-center gap-1.5 border-l border-emerald-600/20 px-2.5 py-1.5 text-xs font-semibold text-[#008037] hover:bg-emerald-100/70 dark:border-emerald-400/20 dark:text-emerald-300"
              title="Auto-fill & sync live Views, Engagement & Post Count from Social Link Extractor (keeps your budgets & remarks)"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Auto-Fill ({filteredSourcePosts.length})
            </button>
          </div>
        </div>

        {/* Right: Cloud D1 Save Status + Mode + Upload + Export */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              saveState === 'saving'
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                : saveState === 'error'
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'bg-emerald-50 text-[#008037] dark:bg-emerald-500/15 dark:text-emerald-300'
            }`}
          >
            {saveState === 'saving' ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <CloudCheck className="h-3.5 w-3.5" />
            )}
            {saveState === 'saving' ? 'Saving to D1…' : saveState === 'error' ? 'Save Error' : 'Saved to D1'}
          </span>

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
            {previewMode ? 'Edit All' : 'Slide Preview'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5 text-[#008037]" />
            Images ({(report.images || []).length})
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
            onClick={handleExportPng}
            disabled={isExportingPng}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600/25 bg-blue-50/80 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100/70 disabled:opacity-60 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            {isExportingPng ? 'Rendering…' : 'Export PNG'}
          </button>

          <button
            type="button"
            onClick={handlePrintSlide}
            className="accent-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </motion.div>

      {/* =================================================================== */}
      {/* FULLY EDITABLE CAMPAIGN SLIDE CANVAS (Production D1-Backed)         */}
      {/* =================================================================== */}
      {templateView === 'payment' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md">
          <KolPaymentReportView
            report={report}
            cfg={cfg}
            posts={posts}
            selectedPages={selectedPages}
            visibleRows={visibleRows}
            visibleBreakdownRows={visibleBreakdownRows}
            previewMode={previewMode}
            onUpdateReport={updateReport}
            onUpdateConfig={updateConfig}
            onUploadImagesClick={() => fileInputRef.current?.click()}
            onReplaceImageClick={(imgId) => {
              setReplacingImageId(imgId);
              replaceInputRef.current?.click();
            }}
            onMoveImage={handleMoveImage}
            onDeleteImage={handleDeleteImage}
            onNotify={onNotify}
          />
        </div>
      ) : (
      <div
        ref={slideCanvasRef}
        id="campaign-slide-canvas"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md"
        style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
      >
        <div className="p-5 sm:p-7">
          {/* 1. Slide Header: Editable Red + Black Title, Subtitle & Clickable Logo */}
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
                  placeholder="Subtitle (e.g. Overall campaign results | 14 KOLs)"
                  className="mt-1.5 w-full max-w-md rounded-md border border-dashed border-slate-300 bg-slate-50/50 px-2 py-0.5 text-xs font-medium text-slate-600 focus:border-[#008037] focus:bg-white focus:outline-none sm:text-sm"
                />
              )}
            </div>

            {/* Editable Logo (click in edit mode to upload custom brand logo) */}
            <div className="relative flex shrink-0 flex-col items-center">
              <img
                src={activeLogo}
                alt="Brand Logo"
                className="h-14 w-auto object-contain sm:h-16"
              />
              {!previewMode && (
                <div className="no-print mt-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                    title="Upload custom logo"
                  >
                    <Camera className="h-2.5 w-2.5" />
                    Logo
                  </button>
                  {cfg.customLogo && (
                    <button
                      type="button"
                      onClick={() => updateConfig('customLogo', '')}
                      className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-100"
                      title="Reset to Chip Mong logo"
                    >
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 2. Five Executive KPI Cards (All Labels Editable + Auto-Calculated Values) */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {/* TOTAL POSTS */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #1E5AA8' }}
            >
              {previewMode ? (
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {cfg.kpiPostsLabel}
                </div>
              ) : (
                <input
                  type="text"
                  value={cfg.kpiPostsLabel}
                  onChange={(e) => updateConfig('kpiPostsLabel', e.target.value)}
                  className="w-full bg-transparent text-[10px] font-bold uppercase tracking-wider text-slate-500 focus:bg-white focus:outline-none"
                />
              )}
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {previewMode ? (
                  cfg.kpiPostsVal || totals.totalPosts.toLocaleString()
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiPostsVal}
                    onChange={(e) => updateConfig('kpiPostsVal', e.target.value)}
                    placeholder={totals.totalPosts.toLocaleString()}
                    className="w-full bg-transparent font-display text-2xl font-extrabold text-slate-900 placeholder:text-slate-900 focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* TOTAL BUDGET */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #008037' }}
            >
              {previewMode ? (
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {cfg.kpiBudgetLabel}
                </div>
              ) : (
                <input
                  type="text"
                  value={cfg.kpiBudgetLabel}
                  onChange={(e) => updateConfig('kpiBudgetLabel', e.target.value)}
                  className="w-full bg-transparent text-[10px] font-bold uppercase tracking-wider text-slate-500 focus:bg-white focus:outline-none"
                />
              )}
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {previewMode ? (
                  cfg.kpiBudgetVal || `${curr}${formatMoney(totals.totalBudget, 0)}`
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiBudgetVal}
                    onChange={(e) => updateConfig('kpiBudgetVal', e.target.value)}
                    placeholder={`${curr}${formatMoney(totals.totalBudget, 0)}`}
                    className="w-full bg-transparent font-display text-2xl font-extrabold text-slate-900 placeholder:text-slate-900 focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* TOTAL VIEWS */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #1E5AA8' }}
            >
              {previewMode ? (
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {cfg.kpiViewsLabel}
                </div>
              ) : (
                <input
                  type="text"
                  value={cfg.kpiViewsLabel}
                  onChange={(e) => updateConfig('kpiViewsLabel', e.target.value)}
                  className="w-full bg-transparent text-[10px] font-bold uppercase tracking-wider text-slate-500 focus:bg-white focus:outline-none"
                />
              )}
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {previewMode ? (
                  cfg.kpiViewsVal || formatKpiK(totals.totalViews)
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiViewsVal}
                    onChange={(e) => updateConfig('kpiViewsVal', e.target.value)}
                    placeholder={formatKpiK(totals.totalViews)}
                    className="w-full bg-transparent font-display text-2xl font-extrabold text-slate-900 placeholder:text-slate-900 focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* TOTAL ENGAGEMENT */}
            <div
              className="rounded-lg bg-[#F1F5F9] px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              style={{ borderLeft: '4px solid #008037' }}
            >
              {previewMode ? (
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {cfg.kpiEngLabel}
                </div>
              ) : (
                <input
                  type="text"
                  value={cfg.kpiEngLabel}
                  onChange={(e) => updateConfig('kpiEngLabel', e.target.value)}
                  className="w-full bg-transparent text-[10px] font-bold uppercase tracking-wider text-slate-500 focus:bg-white focus:outline-none"
                />
              )}
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {previewMode ? (
                  cfg.kpiEngVal || formatKpiK(totals.totalEng)
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiEngVal}
                    onChange={(e) => updateConfig('kpiEngVal', e.target.value)}
                    placeholder={formatKpiK(totals.totalEng)}
                    className="w-full bg-transparent font-display text-2xl font-extrabold text-slate-900 placeholder:text-slate-900 focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* ENGAGEMENT RATE + COST / 1K VIEWS */}
            <div
              className="col-span-2 flex flex-col justify-center gap-1.5 rounded-lg bg-[#F1F5F9] px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)] sm:col-span-1"
              style={{ borderLeft: '4px solid #1E5AA8' }}
            >
              <div className="flex items-baseline justify-between gap-2">
                {previewMode ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {cfg.kpiErLabel}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiErLabel}
                    onChange={(e) => updateConfig('kpiErLabel', e.target.value)}
                    className="w-28 bg-transparent text-[10px] font-bold uppercase tracking-wider text-slate-500 focus:bg-white focus:outline-none"
                  />
                )}
                {previewMode ? (
                  <span className="font-display text-base font-extrabold text-slate-900">
                    {cfg.kpiErVal || `${totals.engRate.toFixed(2)}%`}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiErVal}
                    onChange={(e) => updateConfig('kpiErVal', e.target.value)}
                    placeholder={`${totals.engRate.toFixed(2)}%`}
                    className="w-20 bg-transparent text-right font-display text-base font-extrabold text-slate-900 placeholder:text-slate-900 focus:bg-white focus:outline-none"
                  />
                )}
              </div>
              <div className="flex items-baseline justify-between gap-2">
                {previewMode ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {cfg.kpiCpmLabel}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiCpmLabel}
                    onChange={(e) => updateConfig('kpiCpmLabel', e.target.value)}
                    className="w-28 bg-transparent text-[10px] font-bold uppercase tracking-wider text-slate-500 focus:bg-white focus:outline-none"
                  />
                )}
                {previewMode ? (
                  <span className="font-display text-base font-extrabold text-slate-900">
                    {cfg.kpiCpmVal || `${curr}${formatMoney(totals.costPer1k, 2)}`}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={cfg.kpiCpmVal}
                    onChange={(e) => updateConfig('kpiCpmVal', e.target.value)}
                    placeholder={`${curr}${formatMoney(totals.costPer1k, 2)}`}
                    className="w-20 bg-transparent text-right font-display text-base font-extrabold text-slate-900 placeholder:text-slate-900 focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            </div>
          </div>

          {/* 3. Campaign KOL Data Table (Every Header & Cell Editable) */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="text-[11px] font-bold text-white">
                  {[
                    { key: 'colNo', bg: '#2B5EA7', cls: 'w-10 text-center' },
                    { key: 'colKol', bg: '#2B5EA7', cls: 'min-w-[200px] text-left' },
                    { key: 'colPlatform', bg: '#2B5EA7', cls: 'w-28 text-center' },
                    { key: 'colPosts', bg: '#2B5EA7', cls: 'w-20 text-center' },
                    { key: 'colBudget', bg: '#2B5EA7', cls: 'w-28 text-center' },
                    { key: 'colViews', bg: '#2B5EA7', cls: 'w-28 text-center' },
                    { key: 'colEng', bg: '#2B5EA7', cls: 'w-24 text-center' },
                    { key: 'colEr', bg: '#E11D2E', cls: 'w-24 text-center' },
                    { key: 'colCpm', bg: '#E11D2E', cls: 'w-28 text-center' },
                    { key: 'colRemark', bg: '#2B5EA7', cls: 'min-w-[160px] text-center' }
                  ].map((col) => (
                    <th
                      key={col.key}
                      className={`border border-white/20 px-2 py-2 ${col.cls}`}
                      style={{ backgroundColor: col.bg }}
                    >
                      {previewMode ? (
                        cfg[col.key]
                      ) : (
                        <input
                          type="text"
                          value={cfg[col.key]}
                          onChange={(e) => updateConfig(col.key, e.target.value)}
                          className={`w-full bg-transparent text-[11px] font-bold text-white focus:bg-white/15 focus:outline-none ${
                            col.key === 'colKol' ? 'text-left' : 'text-center'
                          }`}
                        />
                      )}
                    </th>
                  ))}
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
                {visibleRows.map((row, idx) => {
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
                            placeholder="Enter KOL / Page Name..."
                            className="w-full rounded bg-transparent px-1 py-0.5 font-medium text-slate-900 placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
                          />
                        )}
                      </td>

                      {/* Platform (TikTok / Facebook / YouTube — fully editable text + suggestions) */}
                      <td className="border border-slate-200 px-2 py-1 text-center">
                        {previewMode ? (
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${getPlatformBadgeClass(
                              row.platform
                            )}`}
                          >
                            {row.platform || '—'}
                          </span>
                        ) : (
                          <input
                            type="text"
                            list="campaign-platform-options"
                            value={row.platform || ''}
                            onChange={(e) => handleRowChange(row.id, 'platform', e.target.value)}
                            placeholder="TikTok"
                            className="w-full rounded bg-transparent px-1 py-0.5 text-center text-[11px] font-semibold text-slate-700 placeholder:text-slate-300 focus:bg-blue-50/70 focus:outline-none"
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
                            <span className="text-slate-500">{curr}</span>
                            <span>{formatMoney(budget, 0)}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="text-slate-400">{curr}</span>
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
                            title={`Slide display: ${formatSlideK(views)}`}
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
                            title={`Slide display: ${formatSlideK(eng)}`}
                          />
                        )}
                      </td>

                      {/* Eng Rate (auto-calc or manual override) */}
                      <td className="border border-slate-200 px-2 py-1 text-center font-mono-num font-semibold text-slate-800">
                        {previewMode ? (
                          row.erOverride || `${er.toFixed(2)}%`
                        ) : (
                          <input
                            type="text"
                            value={row.erOverride || ''}
                            onChange={(e) => handleRowChange(row.id, 'erOverride', e.target.value)}
                            placeholder={`${er.toFixed(2)}%`}
                            className="w-16 rounded bg-transparent text-center font-mono-num font-semibold text-slate-800 placeholder:text-slate-800 focus:bg-blue-50/70 focus:outline-none"
                          />
                        )}
                      </td>

                      {/* Cost / 1K View (auto-calc or manual override) */}
                      <td className="border border-slate-200 px-2 py-1 font-mono-num font-semibold text-slate-800">
                        {previewMode ? (
                          <div className="flex items-center justify-between px-1">
                            <span className="text-slate-500">{curr}</span>
                            <span>{row.cpmOverride || formatMoney(cpm, 2)}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="text-slate-400">{curr}</span>
                            <input
                              type="text"
                              value={row.cpmOverride || ''}
                              onChange={(e) => handleRowChange(row.id, 'cpmOverride', e.target.value)}
                              placeholder={formatMoney(cpm, 2)}
                              className="w-full rounded bg-transparent text-right font-mono-num font-semibold text-slate-800 placeholder:text-slate-800 focus:bg-blue-50/70 focus:outline-none"
                            />
                          </div>
                        )}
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

                      {/* Row Actions */}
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
                              disabled={idx === (report.rows || []).length - 1}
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
                    colSpan={3}
                    className="border border-white/20 px-3 py-2 text-center"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {previewMode ? (
                      cfg.grandTotalLabel
                    ) : (
                      <input
                        type="text"
                        value={cfg.grandTotalLabel}
                        onChange={(e) => updateConfig('grandTotalLabel', e.target.value)}
                        className="w-full bg-transparent text-center text-xs font-extrabold text-white focus:bg-white/15 focus:outline-none"
                      />
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {previewMode ? (
                      cfg.totPostsVal || totals.totalPosts.toLocaleString()
                    ) : (
                      <input
                        type="text"
                        value={cfg.totPostsVal}
                        onChange={(e) => updateConfig('totPostsVal', e.target.value)}
                        placeholder={totals.totalPosts.toLocaleString()}
                        className="w-14 bg-transparent text-center font-mono-num font-extrabold text-white placeholder:text-white focus:bg-white/15 focus:outline-none"
                      />
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {previewMode ? (
                      <div className="flex items-center justify-between px-1">
                        <span>{curr}</span>
                        <span>{cfg.totBudgetVal || formatMoney(totals.totalBudget, 0)}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <span>{curr}</span>
                        <input
                          type="text"
                          value={cfg.totBudgetVal}
                          onChange={(e) => updateConfig('totBudgetVal', e.target.value)}
                          placeholder={formatMoney(totals.totalBudget, 0)}
                          className="w-full bg-transparent text-right font-mono-num font-extrabold text-white placeholder:text-white focus:bg-white/15 focus:outline-none"
                        />
                      </div>
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {previewMode ? (
                      cfg.totViewsVal || formatSlideK(totals.totalViews)
                    ) : (
                      <input
                        type="text"
                        value={cfg.totViewsVal}
                        onChange={(e) => updateConfig('totViewsVal', e.target.value)}
                        placeholder={formatSlideK(totals.totalViews)}
                        className="w-full bg-transparent text-center font-mono-num font-extrabold text-white placeholder:text-white focus:bg-white/15 focus:outline-none"
                      />
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {previewMode ? (
                      cfg.totEngVal || formatSlideK(totals.totalEng)
                    ) : (
                      <input
                        type="text"
                        value={cfg.totEngVal}
                        onChange={(e) => updateConfig('totEngVal', e.target.value)}
                        placeholder={formatSlideK(totals.totalEng)}
                        className="w-full bg-transparent text-center font-mono-num font-extrabold text-white placeholder:text-white focus:bg-white/15 focus:outline-none"
                      />
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 text-center font-mono-num"
                    style={{ backgroundColor: '#E11D2E' }}
                  >
                    {previewMode ? (
                      cfg.totErVal || `${totals.engRate.toFixed(2)}%`
                    ) : (
                      <input
                        type="text"
                        value={cfg.totErVal}
                        onChange={(e) => updateConfig('totErVal', e.target.value)}
                        placeholder={`${totals.engRate.toFixed(2)}%`}
                        className="w-16 bg-transparent text-center font-mono-num font-extrabold text-white placeholder:text-white focus:bg-white/15 focus:outline-none"
                      />
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-2 py-2 font-mono-num"
                    style={{ backgroundColor: '#E11D2E' }}
                  >
                    {previewMode ? (
                      <div className="flex items-center justify-between px-1">
                        <span>{curr}</span>
                        <span>{cfg.totCpmVal || formatMoney(totals.costPer1k, 2)}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <span>{curr}</span>
                        <input
                          type="text"
                          value={cfg.totCpmVal}
                          onChange={(e) => updateConfig('totCpmVal', e.target.value)}
                          placeholder={formatMoney(totals.costPer1k, 2)}
                          className="w-full bg-transparent text-right font-mono-num font-extrabold text-white placeholder:text-white focus:bg-white/15 focus:outline-none"
                        />
                      </div>
                    )}
                  </td>
                  <td
                    className="border border-white/20 px-3 py-2"
                    style={{ backgroundColor: '#2B5EA7' }}
                  >
                    {previewMode ? (
                      <span>{cfg.totRemarkVal}</span>
                    ) : (
                      <input
                        type="text"
                        value={cfg.totRemarkVal}
                        onChange={(e) => updateConfig('totRemarkVal', e.target.value)}
                        placeholder=""
                        className="w-full bg-transparent text-xs font-semibold text-white placeholder:text-white/50 focus:bg-white/15 focus:outline-none"
                      />
                    )}
                  </td>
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
              <div className="no-print mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-blue-400 bg-blue-50/60 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100/70"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add KOL Row
                  </button>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    Currency:
                    <input
                      type="text"
                      value={cfg.currency}
                      onChange={(e) => updateConfig('currency', e.target.value.slice(0, 4))}
                      className="w-8 bg-transparent text-center font-bold text-slate-900 focus:outline-none"
                    />
                  </label>
                </div>
                <span className="text-[11px] text-slate-400">
                  Click any title, KPI label, header, cell, logo, or footer text to edit · Auto-saves to Cloudflare D1
                </span>
              </div>
            )}
          </div>

          {/* 4. Bottom KOL Screenshot / Media Strip (Dynamically sized so fewer images appear larger!) */}
          <div className="mt-5">
            {(report.images || []).length === 0 && previewMode ? null : (() => {
              const imgCount = (report.images || []).length + (previewMode ? 0 : 1);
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
                <div className={`grid gap-3 ${gridColsClass}`}>
                  {(report.images || []).map((img, iIdx) => (
                    <div
                      key={img.id}
                      className={`group relative ${aspectClass} overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-xs`}
                    >
                      <img
                        src={img.src}
                        alt={img.caption || 'Campaign media'}
                        className="h-full w-full object-cover"
                      />
                      {!previewMode && (
                        <div className="no-print absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/65 opacity-0 transition group-hover:opacity-100">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={iIdx === 0}
                              onClick={() => handleMoveImage(iIdx, -1)}
                              className="rounded bg-white/90 p-1 text-slate-900 disabled:opacity-30"
                              title="Move left"
                            >
                              <ChevronLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={iIdx === (report.images || []).length - 1}
                              onClick={() => handleMoveImage(iIdx, 1)}
                              className="rounded bg-white/90 p-1 text-slate-900 disabled:opacity-30"
                              title="Move right"
                            >
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          </div>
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

                  {/* Upload Tile */}
                  {!previewMode && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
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
              );
            })()}
          </div>
        </div>

        {/* 5. Editable Brand Footer Ribbon */}
        <div
          className="relative flex h-14 items-center justify-between overflow-hidden"
          style={{ backgroundColor: '#008037' }}
        >
          {/* Left: Logo + Editable Brand Name (single-line nowrap, zero overlap) */}
          <div className="z-10 flex shrink-0 items-center gap-3 pl-5">
            <img
              src={activeLogo}
              alt="Brand Logo"
              className="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5 shadow-xs"
            />
            <div className="flex flex-col justify-center gap-0.5 whitespace-nowrap text-white">
              {previewMode ? (
                <>
                  <div className="font-display text-sm font-black leading-none tracking-wide whitespace-nowrap">{cfg.brandTop}</div>
                  <div className="text-[11px] font-bold leading-none tracking-wider opacity-95 whitespace-nowrap">{cfg.brandSub}</div>
                </>
              ) : (
                <>
                  <input
                    type="text"
                    value={cfg.brandTop}
                    onChange={(e) => updateConfig('brandTop', e.target.value)}
                    className="w-40 bg-transparent font-display text-sm font-black leading-none tracking-wide text-white focus:bg-white/15 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={cfg.brandSub}
                    onChange={(e) => updateConfig('brandSub', e.target.value)}
                    className="w-40 bg-transparent text-[11px] font-bold leading-none tracking-wider text-white/95 focus:bg-white/15 focus:outline-none"
                  />
                </>
              )}
            </div>
          </div>

          {/* Right: Angled Red Ribbon with Editable Khmer / Right Text */}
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
                className="w-full bg-transparent text-right text-base font-bold tracking-wide text-white placeholder:text-white/60 focus:bg-white/10 focus:outline-none sm:text-lg"
              />
            )}
          </div>
        </div>
      </div>
      )}

      {/* =================================================================== */}
      {/* OFF-SCREEN FIXED 16:9 EXPORT STAGE (1600x900 @ 2.8x = 4480x2520 px) */}
      {/* Supports BOTH "Campaign Slide" and "KOL Payment & Contract" (2      */}
      {/* tables + 4-column signature block) on Desktop, Tablet & Mobile!     */}
      {/* =================================================================== */}
      {isExportingPng && templateView === 'payment' && (() => {
        const t1Rows = visibleRows;
        const sigs = Array.isArray(cfg.signoffs) && cfg.signoffs.length > 0 ? cfg.signoffs : DEFAULT_SIGNOFFS;
        const t2Rows = visibleBreakdownRows;
        const payImgs = (report.images || []).slice(0, 10);
        const hasPayImgs = payImgs.length > 0;
        const compact = t1Rows.length + t2Rows.length > 8 || hasPayImgs;
        const fz1 = compact ? '9.5px' : '11px';
        const fz2 = compact ? '8.5px' : '10px';
        const py1 = compact ? '4px' : '8px';
        const py2 = compact ? '3px' : '6px';

        return (
          <div style={{ position: 'fixed', left: '-10000px', top: 0, zIndex: -1, pointerEvents: 'none' }}>
            <div
              ref={exportStageRef}
              style={{
                width: '1600px',
                height: '900px',
                backgroundColor: '#ffffff',
                padding: '26px 28px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                fontFamily: 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif',
                color: '#0f172a'
              }}
            >
              {/* TABLE 1: KOL CONTRACT SUMMARY */}
              <div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fz1 }}>
                  <thead>
                    <tr style={{ color: '#ffffff', fontWeight: 700 }}>
                      <th style={{ width: '50px', backgroundColor: '#0A2463', border: '1px solid #334155', padding: '6px 4px', textAlign: 'center' }}>KOL ID</th>
                      <th style={{ width: '165px', backgroundColor: '#0A2463', border: '1px solid #334155', padding: '6px 8px', textAlign: 'left' }}>KOL Name</th>
                      <th style={{ backgroundColor: '#0A2463', border: '1px solid #334155', padding: '6px 8px', textAlign: 'left' }}>Scope of work</th>
                      <th style={{ width: '92px', backgroundColor: '#0A2463', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Contract Start</th>
                      <th style={{ width: '92px', backgroundColor: '#0A2463', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Contract End</th>
                      <th style={{ width: '110px', backgroundColor: '#0A2463', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Contract Unit Cost</th>
                      <th style={{ width: '102px', backgroundColor: '#E11D2E', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Total Budget</th>
                      <th style={{ width: '92px', backgroundColor: '#E11D2E', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Total View</th>
                      <th style={{ width: '105px', backgroundColor: '#E11D2E', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Total Engagement</th>
                      <th style={{ width: '96px', backgroundColor: '#E11D2E', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Engagement Rate</th>
                      <th style={{ width: '96px', backgroundColor: '#E11D2E', border: '1px solid #334155', padding: '6px 6px', textAlign: 'center' }}>Cost / 1K view</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t1Rows.slice(0, 12).map((row, idx) => {
                      const views = Number(row.views || 0);
                      const eng = Number(row.eng || 0);
                      const budget = Number(row.budget || 0);
                      const unitCost = Number(row.unitCost || 0);
                      const er = views > 0 ? (eng / views) * 100 : 0;
                      const cpm = views > 0 ? budget / (views / 1000) : 0;
                      const isNa = views === 0 && eng === 0 && budget > 0;
                      return (
                        <tr key={`p1-${row.id}`} style={{ backgroundColor: '#ffffff' }}>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 4px`, textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 8px`, fontWeight: 600 }}>{row.kolName}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 8px`, whiteSpace: 'pre-line', lineHeight: 1.3 }}>{row.scopeOfWork || row.remark || ''}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 6px`, textAlign: 'center' }}>{row.contractStart || ''}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 6px`, textAlign: 'center' }}>{row.contractEnd || ''}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 8px` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{curr}</span><span>{formatMoney(unitCost, 2)}</span></div>
                          </td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 8px`, fontWeight: 700 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{curr}</span><span>{formatMoney(budget, 2)}</span></div>
                          </td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 6px`, textAlign: 'center', fontWeight: 700 }}>{isNa ? 'N/A' : formatSlideK(views)}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 6px`, textAlign: 'center', fontWeight: 700 }}>{isNa ? 'N/A' : formatSlideK(eng)}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 6px`, textAlign: 'center', fontWeight: 700 }}>{row.erOverride || (isNa ? 'N/A' : `${er.toFixed(2)}%`)}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py1} 8px`, fontWeight: 700 }}>
                            {isNa && !row.cpmOverride ? <div style={{ textAlign: 'center' }}>N/A</div> : <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{curr}</span><span>{row.cpmOverride || formatMoney(cpm, 2)}</span></div>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 4-COLUMN SIGNATURE BLOCK */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '24px', padding: '16px 40px', textAlign: 'center' }}>
                {sigs.slice(0, 4).map((s, idx) => (
                  <div key={`psig-${idx}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>{s.heading}</div>
                    <div style={{ height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '6px 0' }}>
                      {s.signatureImg ? (
                        <img src={s.signatureImg} alt="Signature" style={{ maxHeight: '46px', width: 'auto', objectFit: 'contain' }} />
                      ) : null}
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{s.name || ''}</div>
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>{s.role}</div>
                  </div>
                ))}
              </div>

              {/* TABLE 2: 19-COLUMN VIDEO / POST PERFORMANCE BREAKDOWN */}
              <div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fz2 }}>
                  <thead>
                    <tr style={{ color: '#ffffff', fontWeight: 700 }}>
                      {['No', 'VDO Post Date', 'Content Topic', 'BUs', 'Brand', 'Unit cost', 'Facebook Views', 'FB Engagement', 'Engagement Rate', 'FB Link', 'TikTok Views', 'TikTok Engagement', 'Engagement Rate', 'TT Link', 'Total view as 1K view', 'Payment Due Date', 'Monthly QTY', 'Remark', 'Travel Fee'].map((lbl, i) => (
                        <th
                          key={`t2h-${i}`}
                          style={{
                            backgroundColor: i === 14 ? '#E11D2E' : '#0A2463',
                            border: '1px solid #334155',
                            padding: '5px 4px',
                            textAlign: i === 2 ? 'left' : 'center'
                          }}
                        >
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t2Rows.slice(0, 12).map((r, idx) => {
                      const fbV = Number(r.fbViews || 0);
                      const fbE = Number(r.fbEng || 0);
                      const fbEr = fbV > 0 ? (fbE / fbV) * 100 : 0;
                      const ttV = Number(r.ttViews || 0);
                      const ttE = Number(r.ttEng || 0);
                      const ttEr = ttV > 0 ? (ttE / ttV) * 100 : 0;
                      const total1k = Math.round((fbV + ttV) / 1000);
                      return (
                        <tr key={`p2-${r.id}`} style={{ backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center', fontWeight: 600 }}>{idx + 1}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{r.postDate}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 6px`, maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.topic}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{r.bu}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{r.brand}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'right' }}>{curr} {formatMoney(r.unitCost, 2)}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'right' }}>{fbV > 0 ? formatSlideK(fbV) : '0'}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'right' }}>{fbE.toLocaleString()}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{fbEr.toFixed(1)}%</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center', color: '#1D4ED8', textDecoration: 'underline' }}>{r.fbLink ? 'Link' : ''}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'right' }}>{ttV > 0 ? formatSlideK(ttV) : '0'}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'right' }}>{ttE.toLocaleString()}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{ttEr.toFixed(2)}%</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center', color: '#1D4ED8', textDecoration: 'underline' }}>{r.ttLink ? 'Link' : ''}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center', fontWeight: 800 }}>{total1k.toLocaleString()}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{r.paymentDue}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'center' }}>{r.monthlyQty}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px` }}>{r.remark}</td>
                          <td style={{ border: '1px solid #64748b', padding: `${py2} 4px`, textAlign: 'right' }}>{curr} {formatMoney(r.travelFee, 2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* UPLOADED IMAGES STRIP (Included in 4480x2520 PNG export too) */}
              {hasPayImgs && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.min(payImgs.length, 10)}, minmax(0, 1fr))`,
                    gap: '10px',
                    marginTop: '10px',
                    height: '135px',
                    width: '100%'
                  }}
                >
                  {payImgs.map((img) => (
                    <div
                      key={`pimg-${img.id}`}
                      style={{
                        height: '100%',
                        width: '100%',
                        borderRadius: '6px',
                        overflow: 'hidden',
                        border: '1px solid #CBD5E1',
                        backgroundColor: '#F1F5F9'
                      }}
                    >
                      <img
                        src={img.src}
                        alt={img.caption || 'Campaign media'}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {isExportingPng && templateView !== 'payment' && (() => {
        const expRows = visibleRows;
        const expImgs = (report.images || []).slice(0, 10);
        const hasImgs = expImgs.length > 0;
        const dense = expRows.length >= 12 || (expRows.length >= 9 && hasImgs);
        const ultraDense = expRows.length >= 15 && hasImgs;
        const rowPadY = ultraDense ? '2px' : dense ? '3px' : '5px';
        const rowFont = ultraDense ? '11px' : dense ? '11.5px' : '12.5px';
        const imgHeight = ultraDense ? 165 : expRows.length >= 11 ? 205 : 240;

        return (
          <div
            style={{
              position: 'fixed',
              left: '-10000px',
              top: 0,
              zIndex: -1,
              pointerEvents: 'none'
            }}
          >
            <div
              ref={exportStageRef}
              style={{
                width: '1600px',
                height: '900px',
                backgroundColor: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
                fontFamily: 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif',
                color: '#0f172a'
              }}
            >
              {/* Main Slide Body */}
              <div
                style={{
                  flex: 1,
                  padding: '24px 40px 14px 40px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: 0
                }}
              >
                {/* 1. Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '24px' }}>
                  <div>
                    <div style={{ fontSize: '34px', fontWeight: 900, lineHeight: 1.1, letterSpacing: '-0.02em', textTransform: 'uppercase' }}>
                      <span style={{ color: '#D91E18' }}>{report.titleRed}</span>{' '}
                      <span style={{ color: '#0f172a' }}>{report.titleBlack}</span>
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '14px', fontWeight: 500, color: '#64748b' }}>
                      {report.subtitle}
                    </div>
                  </div>
                  <img
                    src={activeLogo}
                    alt="Brand Logo"
                    style={{ height: '66px', width: 'auto', objectFit: 'contain' }}
                  />
                </div>

                {/* 2. Five Executive KPI Cards (Always 5 columns side-by-side) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '14px', marginTop: '12px' }}>
                  <div style={{ backgroundColor: '#F1F5F9', borderLeft: '5px solid #1E5AA8', borderRadius: '8px', padding: '10px 16px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#64748b', textTransform: 'uppercase' }}>
                      {cfg.kpiPostsLabel}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>
                      {cfg.kpiPostsVal || totals.totalPosts.toLocaleString()}
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#F1F5F9', borderLeft: '5px solid #008037', borderRadius: '8px', padding: '10px 16px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#64748b', textTransform: 'uppercase' }}>
                      {cfg.kpiBudgetLabel}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>
                      {cfg.kpiBudgetVal || `${curr}${formatMoney(totals.totalBudget, 0)}`}
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#F1F5F9', borderLeft: '5px solid #1E5AA8', borderRadius: '8px', padding: '10px 16px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#64748b', textTransform: 'uppercase' }}>
                      {cfg.kpiViewsLabel}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>
                      {cfg.kpiViewsVal || formatKpiK(totals.totalViews)}
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#F1F5F9', borderLeft: '5px solid #008037', borderRadius: '8px', padding: '10px 16px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#64748b', textTransform: 'uppercase' }}>
                      {cfg.kpiEngLabel}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>
                      {cfg.kpiEngVal || formatKpiK(totals.totalEng)}
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#F1F5F9', borderLeft: '5px solid #1E5AA8', borderRadius: '8px', padding: '10px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.05em', color: '#64748b', textTransform: 'uppercase' }}>
                        {cfg.kpiErLabel}
                      </span>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                        {cfg.kpiErVal || `${totals.engRate.toFixed(2)}%`}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.05em', color: '#64748b', textTransform: 'uppercase' }}>
                        {cfg.kpiCpmLabel}
                      </span>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                        {cfg.kpiCpmVal || `${curr}${formatMoney(totals.costPer1k, 2)}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Full-Width 10-Column KOL Table (Zero scrollbars, Zero cut-off!) */}
                <div style={{ marginTop: '12px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: rowFont }}>
                    <thead>
                      <tr style={{ color: '#ffffff', fontWeight: 700, fontSize: dense ? '11.5px' : '12.5px' }}>
                        <th style={{ width: '44px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 6px', textAlign: 'center' }}>{cfg.colNo}</th>
                        <th style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 10px', textAlign: 'left' }}>{cfg.colKol}</th>
                        <th style={{ width: '108px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colPlatform}</th>
                        <th style={{ width: '82px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colPosts}</th>
                        <th style={{ width: '108px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colBudget}</th>
                        <th style={{ width: '106px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colViews}</th>
                        <th style={{ width: '98px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colEng}</th>
                        <th style={{ width: '94px', backgroundColor: '#E11D2E', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colEr}</th>
                        <th style={{ width: '112px', backgroundColor: '#E11D2E', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 8px', textAlign: 'center' }}>{cfg.colCpm}</th>
                        <th style={{ width: '220px', backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '6px 10px', textAlign: 'center' }}>{cfg.colRemark}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expRows.map((row, idx) => {
                        const views = Number(row.views || 0);
                        const eng = Number(row.eng || 0);
                        const budget = Number(row.budget || 0);
                        const er = views > 0 ? (eng / views) * 100 : 0;
                        const cpm = views > 0 ? budget / (views / 1000) : 0;
                        const plStr = String(row.platform || '').toLowerCase();
                        const plStyle =
                          plStr === 'tiktok'
                            ? { bg: '#CCFBF1', fg: '#0F766E' }
                            : plStr === 'facebook'
                              ? { bg: '#DBEAFE', fg: '#1D4ED8' }
                              : plStr === 'youtube'
                                ? { bg: '#FEE2E2', fg: '#B91C1C' }
                                : { bg: '#F1F5F9', fg: '#334155' };

                        return (
                          <tr key={`exp-${row.id}`} style={{ backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 6px`, textAlign: 'center', fontWeight: 600, color: '#64748b' }}>{idx + 1}</td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 10px`, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '340px' }}>{row.kolName}</td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 6px`, textAlign: 'center' }}>
                              <span style={{ display: 'inline-block', padding: '1px 8px', borderRadius: '9999px', fontSize: '10.5px', fontWeight: 700, backgroundColor: plStyle.bg, color: plStyle.fg }}>
                                {row.platform || '—'}
                              </span>
                            </td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 6px`, textAlign: 'center' }}>{row.posts}</td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 8px` }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#64748b' }}>{curr}</span>
                                <span>{formatMoney(budget, 0)}</span>
                              </div>
                            </td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 8px`, textAlign: 'center' }}>{formatSlideK(views)}</td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 8px`, textAlign: 'center' }}>{formatSlideK(eng)}</td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 8px`, textAlign: 'center', fontWeight: 700 }}>{row.erOverride || `${er.toFixed(2)}%`}</td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 8px`, fontWeight: 700 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#64748b' }}>{curr}</span>
                                <span>{row.cpmOverride || formatMoney(cpm, 2)}</span>
                              </div>
                            </td>
                            <td style={{ border: '1px solid #E2E8F0', padding: `${rowPadY} 10px`, color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '220px' }}>{row.remark}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ color: '#ffffff', fontWeight: 800, fontSize: dense ? '12px' : '13px' }}>
                        <td colSpan={3} style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 10px', textAlign: 'center' }}>
                          {cfg.grandTotalLabel}
                        </td>
                        <td style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 8px', textAlign: 'center' }}>
                          {cfg.totPostsVal || totals.totalPosts.toLocaleString()}
                        </td>
                        <td style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{curr}</span>
                            <span>{cfg.totBudgetVal || formatMoney(totals.totalBudget, 0)}</span>
                          </div>
                        </td>
                        <td style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 8px', textAlign: 'center' }}>
                          {cfg.totViewsVal || formatSlideK(totals.totalViews)}
                        </td>
                        <td style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 8px', textAlign: 'center' }}>
                          {cfg.totEngVal || formatSlideK(totals.totalEng)}
                        </td>
                        <td style={{ backgroundColor: '#E11D2E', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 8px', textAlign: 'center' }}>
                          {cfg.totErVal || `${totals.engRate.toFixed(2)}%`}
                        </td>
                        <td style={{ backgroundColor: '#E11D2E', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{curr}</span>
                            <span>{cfg.totCpmVal || formatMoney(totals.costPer1k, 2)}</span>
                          </div>
                        </td>
                        <td style={{ backgroundColor: '#2B5EA7', border: '1px solid rgba(255,255,255,0.2)', padding: '7px 10px' }}>
                          {cfg.totRemarkVal}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* 4. Bottom Media Strip (Larger, balanced across the slide!) */}
                {hasImgs && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${Math.min(expImgs.length, 10)}, minmax(0, 1fr))`,
                      gap: '12px',
                      marginTop: '12px',
                      height: `${imgHeight}px`,
                      width: '100%'
                    }}
                  >
                    {expImgs.map((img) => (
                      <div
                        key={`exp-img-${img.id}`}
                        style={{
                          height: '100%',
                          width: '100%',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid #CBD5E1',
                          backgroundColor: '#F1F5F9'
                        }}
                      >
                        <img
                          src={img.src}
                          alt={img.caption || 'Campaign media'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Full-Bleed Edge-to-Edge Chip Mong Footer Ribbon (Clean nowrap brand text) */}
              <div
                style={{
                  height: '58px',
                  width: '100%',
                  backgroundColor: '#008037',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexShrink: 0
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', paddingLeft: '36px', flexShrink: 0 }}>
                  <div
                    style={{
                      height: '42px',
                      width: '42px',
                      borderRadius: '9999px',
                      backgroundColor: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      flexShrink: 0,
                      padding: '3px'
                    }}
                  >
                    <img
                      src={activeLogo}
                      alt="Brand Logo"
                      style={{ height: '100%', width: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '3px', color: '#ffffff', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: '18px', fontWeight: 900, lineHeight: 1, letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>{cfg.brandTop}</div>
                    <div style={{ fontSize: '12px', fontWeight: 700, lineHeight: 1, letterSpacing: '0.06em', whiteSpace: 'nowrap', opacity: 0.95 }}>{cfg.brandSub}</div>
                  </div>
                </div>
                <div
                  style={{
                    height: '100%',
                    minWidth: '40%',
                    backgroundColor: '#C8102E',
                    clipPath: 'polygon(34px 0, 100% 0, 100% 100%, 0 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    paddingLeft: '54px',
                    paddingRight: '36px',
                    color: '#ffffff',
                    fontSize: '20px',
                    fontWeight: 800
                  }}
                >
                  {report.footerKhmer}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
