import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Palette,
  Sun,
  Moon,
  Sliders,
  Columns3,
  Clock,
  ShieldCheck,
  KeyRound,
  RotateCcw
} from 'lucide-react';

const ACCENTS = [
  { id: 'chipmong', label: 'Chip Mong', swatch: '#008037' },
  { id: 'foodbev', label: 'FoodBev Red', swatch: '#c8102e' },
  { id: 'emerald', label: 'Emerald', swatch: '#10b981' },
  { id: 'indigo', label: 'Indigo', swatch: '#6366f1' },
  { id: 'cyan', label: 'Cyan', swatch: '#06b6d4' },
  { id: 'amber', label: 'Amber', swatch: '#d97706' }
];

const REFRESH_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' }
];

const COLUMN_OPTIONS = [
  { key: 'comments', label: 'Comments' },
  { key: 'shares', label: 'Shares' },
  { key: 'saves', label: 'Saves' },
  { key: 'engagementRate', label: 'ER %' },
  { key: 'source', label: 'Source Badge' }
];

export default function CustomizeDrawer({
  open,
  onClose,
  theme,
  onThemeChange,
  prefs,
  onPrefsChange,
  onResetPrefs,
  brightDataConfig,
  onBrightDataConfigChange,
  serverHasBrightData
}) {
  const toggleColumn = (key) => {
    onPrefsChange({
      ...prefs,
      columns: {
        ...prefs.columns,
        [key]: !prefs.columns[key]
      }
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0b0f1a]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl accent-soft border">
                  <Sliders className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Customize Workspace
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Personalize appearance, table layout &amp; API settings
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* Theme Mode */}
              <div>
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Sun className="h-3.5 w-3.5 accent-text" />
                  Appearance Mode
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'dark', label: 'Obsidian Dark', icon: Moon },
                    { id: 'light', label: 'Alabaster Light', icon: Sun }
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onThemeChange(item.id)}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          active
                            ? 'accent-soft'
                            : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Color */}
              <div>
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Palette className="h-3.5 w-3.5 accent-text" />
                  Accent Theme
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ACCENTS.map((acc) => {
                    const active = prefs.accent === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onPrefsChange({ ...prefs, accent: acc.id })}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          active
                            ? 'border-slate-900 bg-slate-900/5 text-slate-900 dark:border-white/40 dark:bg-white/10 dark:text-white'
                            : 'border-slate-200/80 bg-slate-50/60 text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-slate-300 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full shadow-xs"
                          style={{ backgroundColor: acc.swatch }}
                        />
                        {acc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Table Density */}
              <div>
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Columns3 className="h-3.5 w-3.5 accent-text" />
                  Table Density &amp; Visible Columns
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {['comfortable', 'compact'].map((density) => (
                    <button
                      key={density}
                      type="button"
                      onClick={() => onPrefsChange({ ...prefs, density })}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                        prefs.density === density
                          ? 'accent-soft'
                          : 'border-slate-200 bg-slate-50/70 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300'
                      }`}
                    >
                      {density}
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {COLUMN_OPTIONS.map((col) => {
                    const on = prefs.columns[col.key];
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => toggleColumn(col.key)}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          on
                            ? 'accent-soft'
                            : 'border-slate-200/80 bg-transparent text-slate-400 dark:border-white/10 dark:text-slate-500'
                        }`}
                      >
                        {on ? '✓ ' : '+ '}
                        {col.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto-Refresh Interval */}
              <div>
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Clock className="h-3.5 w-3.5 accent-text" />
                  Auto-Sync D1 Table
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {REFRESH_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onPrefsChange({ ...prefs, autoRefreshSec: opt.value })
                      }
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        prefs.autoRefreshSec === opt.value
                          ? 'accent-soft'
                          : 'border-slate-200 bg-slate-50/70 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bright Data API Configuration */}
              <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.04] p-4 dark:bg-cyan-500/[0.06]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <ShieldCheck className="h-4 w-4 text-cyan-500" />
                    Bright Data API
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {serverHasBrightData ? '● Server Secret Active' : 'Browser Token'}
                  </span>
                </div>

                <label className="mt-3 block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    API Bearer Token (Optional Override)
                  </span>
                  <div className="relative mt-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      value={brightDataConfig?.apiKey || ''}
                      onChange={(e) =>
                        onBrightDataConfigChange({
                          ...brightDataConfig,
                          apiKey: e.target.value
                        })
                      }
                      placeholder={
                        serverHasBrightData
                          ? 'Using Cloudflare Worker BRIGHTDATA_API_KEY'
                          : 'Paste Bright Data API token...'
                      }
                      className="w-full rounded-xl border border-slate-200/90 bg-white py-2 pl-9 pr-3 font-mono text-xs text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-white/10 dark:bg-[#080b12] dark:text-slate-100"
                    />
                  </div>
                </label>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[
                    { key: 'tiktok', label: 'TikTok Posts', placeholder: 'gd_lu702nij2f790tmv9h' },
                    { key: 'facebook_post', label: 'FB Posts/Reels/Videos', placeholder: 'gd_lyclm1571iy3mv57zw' },
                    { key: 'facebook_reel', label: 'FB Profile Reels', placeholder: 'gd_lyclm3ey2q6rww027t' },
                    { key: 'youtube', label: 'YouTube Videos', placeholder: 'gd_lk56epmy2i5g7lzu0k' }
                  ].map((ds) => (
                    <label key={ds.key} className="block">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {ds.label}
                      </span>
                      <input
                        type="text"
                        value={brightDataConfig?.datasets?.[ds.key] || ''}
                        onChange={(e) =>
                          onBrightDataConfigChange({
                            ...brightDataConfig,
                            datasets: {
                              ...(brightDataConfig?.datasets || {}),
                              [ds.key]: e.target.value
                            }
                          })
                        }
                        placeholder={ds.placeholder}
                        className="mt-1 w-full rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-white/10 dark:bg-[#080b12] dark:text-slate-200"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-3.5 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onResetPrefs}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={onClose}
                className="accent-btn rounded-xl px-4 py-2 text-xs font-semibold text-white transition"
              >
                Done
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
