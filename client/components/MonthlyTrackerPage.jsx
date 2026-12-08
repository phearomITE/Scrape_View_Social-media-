import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, Download, Search, Sparkles } from 'lucide-react';
import { formatCompact } from '../lib/format.js';

const METRICS = [
  { id: 'views', label: 'Views' },
  { id: 'likes', label: 'Reactions' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'posts', label: 'Post Count' }
];

const PLATFORMS = [
  { id: 'facebook', label: 'FB' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' }
];

// Matches the user's alternating colored spreadsheet header palette
const DAY_PALETTE = [
  '#334155', // slate navy
  '#c2591a', // burnt orange
  '#4d7c2b', // olive green
  '#b58900', // amber gold
  '#1d6fa5', // ocean blue
  '#059669'  // emerald
];

function getPostDateObj(post) {
  const raw = post.postedAt || post.scrapedAt;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getDefaultMonthKey(posts) {
  const dates = posts.map(getPostDateObj).filter(Boolean);
  if (dates.length > 0) {
    dates.sort((a, b) => b.getTime() - a.getTime());
    const d = dates[0];
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getMetricValue(post, metric) {
  if (metric === 'views') return Number(post.views || 0);
  if (metric === 'likes') return Number(post.likes || 0);
  if (metric === 'engagement') {
    return Number(post.likes || 0) + Number(post.comments || 0) + Number(post.shares || 0);
  }
  return 1;
}

export default function MonthlyTrackerPage({ posts = [] }) {
  const [monthKey, setMonthKey] = useState(() => getDefaultMonthKey(posts));
  const [metric, setMetric] = useState('views');
  const [search, setSearch] = useState('');
  const [activeDaysOnly, setActiveDaysOnly] = useState(false);

  const [yearNum, monthNum] = useMemo(() => {
    const [y, m] = String(monthKey || '').split('-').map(Number);
    if (y && m) return [y, m];
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1];
  }, [monthKey]);

  const daysInMonth = useMemo(() => {
    const count = new Date(yearNum, monthNum, 0).getDate();
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [yearNum, monthNum]);

  const matrix = useMemo(() => {
    const pageMap = new Map();
    const activeDaySet = new Set();

    // Ensure every tracked Page Name appears even if 0 in selected month
    for (const p of posts) {
      const name = String(p.creator || 'Unknown').trim() || 'Unknown';
      if (!pageMap.has(name)) {
        pageMap.set(name, {
          name,
          mtd: { facebook: 0, tiktok: 0, youtube: 0 },
          days: {}
        });
      }
    }

    for (const p of posts) {
      const d = getPostDateObj(p);
      if (!d) continue;
      if (d.getFullYear() !== yearNum || d.getMonth() + 1 !== monthNum) continue;

      const day = d.getDate();
      const plat = String(p.platform || '').toLowerCase();
      if (!['facebook', 'tiktok', 'youtube'].includes(plat)) continue;

      const name = String(p.creator || 'Unknown').trim() || 'Unknown';
      const entry = pageMap.get(name);
      const val = getMetricValue(p, metric);

      entry.mtd[plat] += val;
      if (!entry.days[day]) {
        entry.days[day] = { facebook: 0, tiktok: 0, youtube: 0 };
      }
      entry.days[day][plat] += val;
      if (val > 0) activeDaySet.add(day);
    }

    const q = search.trim().toLowerCase();
    const rows = Array.from(pageMap.values())
      .filter((r) => !q || r.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const sumA = a.mtd.facebook + a.mtd.tiktok + a.mtd.youtube;
        const sumB = b.mtd.facebook + b.mtd.tiktok + b.mtd.youtube;
        if (sumB !== sumA) return sumB - sumA;
        return a.name.localeCompare(b.name);
      });

    const totals = {
      mtd: { facebook: 0, tiktok: 0, youtube: 0 },
      days: {}
    };
    for (const r of rows) {
      for (const pl of PLATFORMS) {
        totals.mtd[pl.id] += r.mtd[pl.id];
      }
      for (const dayStr of Object.keys(r.days)) {
        const day = Number(dayStr);
        if (!totals.days[day]) totals.days[day] = { facebook: 0, tiktok: 0, youtube: 0 };
        for (const pl of PLATFORMS) {
          totals.days[day][pl.id] += r.days[day][pl.id];
        }
      }
    }

    return { rows, totals, activeDaySet };
  }, [posts, yearNum, monthNum, metric, search]);

  const visibleDays = useMemo(() => {
    if (!activeDaysOnly) return daysInMonth;
    const list = daysInMonth.filter((d) => matrix.activeDaySet.has(d));
    return list.length > 0 ? list : daysInMonth;
  }, [daysInMonth, activeDaysOnly, matrix.activeDaySet]);

  const formatCell = (val) => {
    if (!val) return '';
    return metric === 'posts' ? String(val) : formatCompact(val);
  };

  const handleExportCsv = () => {
    const esc = (v) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };

    const row1 = ['', '', 'MTD', '', ''];
    const row2 = ['No', 'Page Name', 'FB', 'TikTok', 'YouTube'];
    for (const day of daysInMonth) {
      row1.push(String(day), '', '');
      row2.push('FB', 'TikTok', 'YouTube');
    }

    const dataRows = matrix.rows.map((r, idx) => {
      const cols = [idx + 1, r.name, r.mtd.facebook || 0, r.mtd.tiktok || 0, r.mtd.youtube || 0];
      for (const day of daysInMonth) {
        const dObj = r.days[day] || { facebook: 0, tiktok: 0, youtube: 0 };
        cols.push(dObj.facebook || '', dObj.tiktok || '', dObj.youtube || '');
      }
      return cols.map(esc).join(',');
    });

    const totalCols = [
      '',
      'GRAND TOTAL',
      matrix.totals.mtd.facebook || 0,
      matrix.totals.mtd.tiktok || 0,
      matrix.totals.mtd.youtube || 0
    ];
    for (const day of daysInMonth) {
      const dObj = matrix.totals.days[day] || { facebook: 0, tiktok: 0, youtube: 0 };
      totalCols.push(dObj.facebook || '', dObj.tiktok || '', dObj.youtube || '');
    }

    const csv =
      '\uFEFF' +
      [row1.map(esc).join(','), row2.map(esc).join(','), ...dataRows, totalCols.map(esc).join(',')].join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly_daily_tracker_${monthKey}_${metric}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const monthLabel = new Date(yearNum, monthNum - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-card rounded-2xl border border-slate-200/85 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
    >
      {/* Top Controls Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 dark:border-white/[0.07] xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border accent-soft">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Monthly Daily Matrix · {monthLabel}
              </h2>
              <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#008037] dark:text-emerald-300">
                {matrix.rows.length} Pages
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-grouped by Page Name × Date Post (MTD + Days 1–{daysInMonth.length} across FB, TikTok &amp; YouTube)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month Picker */}
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          />

          {/* Metric Switcher */}
          <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-100/80 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
            {METRICS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  metric === m.id
                    ? 'bg-white text-[#008037] shadow-xs dark:bg-white/10 dark:text-emerald-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Search Page */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter page name..."
              className="w-40 rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#008037] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
            />
          </div>

          {/* Active Days Filter Toggle */}
          <button
            type="button"
            onClick={() => setActiveDaysOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              activeDaysOnly
                ? 'border-emerald-600/30 bg-emerald-600/10 text-[#008037] dark:text-emerald-300'
                : 'border-slate-200/90 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {activeDaysOnly ? 'Active Days Only' : `All Days (1–${daysInMonth.length})`}
          </button>

          {/* Export Excel / CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="accent-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel / CSV
          </button>
        </div>
      </div>

      {/* Spreadsheet Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            {/* Row 1: Group Headers (No, Page Name, MTD, Day 1..31) */}
            <tr className="text-[11px] font-bold text-white">
              <th
                rowSpan={2}
                className="sticky left-0 z-30 w-10 border border-white/20 px-2 py-2 text-center"
                style={{ backgroundColor: '#2f5a27' }}
              >
                No
              </th>
              <th
                rowSpan={2}
                className="sticky left-10 z-30 min-w-[170px] border border-white/20 px-3 py-2 text-left"
                style={{ backgroundColor: '#2f5a27' }}
              >
                Page Name
              </th>
              <th
                colSpan={3}
                className="sticky left-[210px] z-30 border border-white/25 px-2 py-1.5 text-center tracking-wide"
                style={{ backgroundColor: '#24471e' }}
              >
                MTD
              </th>
              {visibleDays.map((day, idx) => (
                <th
                  key={day}
                  colSpan={3}
                  className="border border-white/25 px-2 py-1.5 text-center font-mono-num"
                  style={{ backgroundColor: DAY_PALETTE[idx % DAY_PALETTE.length] }}
                >
                  {day}
                </th>
              ))}
            </tr>

            {/* Row 2: Platform Sub-headers (FB | TikTok | YouTube) */}
            <tr className="text-[10px] font-semibold text-white/95">
              {PLATFORMS.map((pl, pIdx) => (
                <th
                  key={`mtd-${pl.id}`}
                  className="sticky z-30 w-[56px] min-w-[56px] border border-white/20 px-1.5 py-1 text-center"
                  style={{
                    left: `${210 + pIdx * 56}px`,
                    backgroundColor: '#2c5525'
                  }}
                >
                  {pl.label}
                </th>
              ))}
              {visibleDays.map((day, idx) =>
                PLATFORMS.map((pl) => (
                  <th
                    key={`d${day}-${pl.id}`}
                    className="min-w-[52px] border border-white/20 px-1.5 py-1 text-center whitespace-nowrap"
                    style={{ backgroundColor: DAY_PALETTE[idx % DAY_PALETTE.length] }}
                  >
                    {pl.label}
                  </th>
                ))
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {matrix.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={5 + visibleDays.length * 3}
                  className="px-6 py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  No pages tracked yet. Paste links in Link Extractor to populate this monthly matrix automatically.
                </td>
              </tr>
            ) : (
              matrix.rows.map((row, rIdx) => {
                const isStripe = rIdx % 2 === 1;
                const stickyBg = isStripe
                  ? 'bg-slate-50 dark:bg-[#111a16]'
                  : 'bg-white dark:bg-[#0d1411]';
                const mtdBg = isStripe
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'bg-emerald-50/40 dark:bg-emerald-950/20';

                return (
                  <tr
                    key={row.name}
                    className={`${stickyBg} hover:bg-emerald-50/50 dark:hover:bg-white/[0.04] transition-colors`}
                  >
                    <td
                      className={`sticky left-0 z-20 w-10 border border-slate-200/70 px-2 py-2 text-center font-mono-num text-[11px] font-semibold text-slate-500 dark:border-white/[0.07] ${stickyBg}`}
                    >
                      {rIdx + 1}
                    </td>
                    <td
                      className={`sticky left-10 z-20 min-w-[170px] max-w-[170px] truncate border border-slate-200/70 px-3 py-2 font-display font-bold text-slate-900 dark:border-white/[0.07] dark:text-white ${stickyBg}`}
                      title={row.name}
                    >
                      {row.name}
                    </td>

                    {/* Sticky MTD Columns */}
                    {PLATFORMS.map((pl, pIdx) => {
                      const val = row.mtd[pl.id];
                      return (
                        <td
                          key={`row-mtd-${pl.id}`}
                          className={`sticky z-20 w-[56px] min-w-[56px] border border-slate-200/70 px-1.5 py-2 text-right font-mono-num text-[11px] font-bold dark:border-white/[0.07] ${mtdBg} ${
                            val > 0 ? 'text-[#008037] dark:text-emerald-300' : 'text-slate-300 dark:text-slate-600'
                          }`}
                          style={{ left: `${210 + pIdx * 56}px` }}
                          title={`${row.name} · MTD ${pl.label}: ${val.toLocaleString()}`}
                        >
                          {val > 0 ? formatCell(val) : '—'}
                        </td>
                      );
                    })}

                    {/* Day 1..31 Cells */}
                    {visibleDays.map((day) => {
                      const dObj = row.days[day] || { facebook: 0, tiktok: 0, youtube: 0 };
                      return PLATFORMS.map((pl) => {
                        const val = dObj[pl.id];
                        return (
                          <td
                            key={`cell-${day}-${pl.id}`}
                            className={`border border-slate-200/60 px-1.5 py-2 text-right font-mono-num text-[11px] dark:border-white/[0.06] ${
                              val > 0
                                ? 'font-semibold text-slate-900 dark:text-slate-100'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                            title={
                              val > 0
                                ? `${row.name} · Day ${day} (${pl.label}): ${val.toLocaleString()}`
                                : ''
                            }
                          >
                            {val > 0 ? formatCell(val) : ''}
                          </td>
                        );
                      });
                    })}
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Grand Total Footer Row */}
          {matrix.rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 font-bold text-slate-900 dark:bg-white/[0.06] dark:text-white">
                <td className="sticky left-0 z-20 border border-slate-300/80 bg-slate-100 px-2 py-2.5 text-center dark:border-white/10 dark:bg-[#131d19]">
                  Σ
                </td>
                <td className="sticky left-10 z-20 border border-slate-300/80 bg-slate-100 px-3 py-2.5 font-display text-xs font-extrabold uppercase tracking-wide dark:border-white/10 dark:bg-[#131d19]">
                  Grand Total
                </td>
                {PLATFORMS.map((pl, pIdx) => (
                  <td
                    key={`tot-mtd-${pl.id}`}
                    className="sticky z-20 w-[56px] min-w-[56px] border border-slate-300/80 bg-emerald-100/90 px-1.5 py-2.5 text-right font-mono-num text-[11px] font-extrabold text-[#008037] dark:border-white/10 dark:bg-emerald-950/60 dark:text-emerald-300"
                    style={{ left: `${210 + pIdx * 56}px` }}
                  >
                    {formatCell(matrix.totals.mtd[pl.id]) || '0'}
                  </td>
                ))}
                {visibleDays.map((day) => {
                  const dObj = matrix.totals.days[day] || { facebook: 0, tiktok: 0, youtube: 0 };
                  return PLATFORMS.map((pl) => (
                    <td
                      key={`tot-d${day}-${pl.id}`}
                      className="border border-slate-300/70 px-1.5 py-2.5 text-right font-mono-num text-[11px] font-bold dark:border-white/10"
                    >
                      {formatCell(dObj[pl.id])}
                    </td>
                  ));
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </motion.section>
  );
}
