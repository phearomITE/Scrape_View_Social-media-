import React from 'react';
import { motion } from 'framer-motion';
import {
  Menu,
  RefreshCw,
  Download,
  SlidersHorizontal,
  Copy,
  Clock
} from 'lucide-react';

const TAB_TITLES = {
  overview: {
    title: 'Engagement Overview',
    subtitle: 'Track TikTok, YouTube & Facebook views and engagement in real time'
  },
  analytics: {
    title: 'Performance Analytics',
    subtitle: 'Compare platform reach, engagement velocity, and top-performing content'
  },
  scraper: {
    title: 'Scraper Studio',
    subtitle: 'Batch-scrape public URLs and persist snapshots directly to Cloudflare D1'
  }
};

export default function Header({
  activeTab,
  autoRefreshSec,
  onRefreshAll,
  isRefreshingAll,
  onExportCsv,
  onCopyJson,
  onOpenCustomize,
  onOpenMobileMenu
}) {
  const meta = TAB_TITLES[activeTab] || TAB_TITLES.overview;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/75 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#06080f]/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 shadow-xs hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl">
                {meta.title}
              </h1>
              {autoRefreshSec > 0 && (
                <span className="hidden items-center gap-1 rounded-full border accent-soft px-2 py-0.5 font-mono-num text-[10px] font-semibold sm:inline-flex">
                  <Clock className="h-2.5 w-2.5" />
                  Auto {autoRefreshSec >= 60 ? `${autoRefreshSec / 60}m` : `${autoRefreshSec}s`}
                </span>
              )}
            </div>
            <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onRefreshAll}
            disabled={isRefreshingAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 accent-text ${isRefreshingAll ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">
              {isRefreshingAll ? 'Refreshing...' : 'Refresh All'}
            </span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onCopyJson}
            title="Copy tracked posts as JSON"
            className="hidden items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08] md:inline-flex"
          >
            <Copy className="h-3.5 w-3.5 text-slate-400" />
            JSON
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onExportCsv}
            className="accent-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={onOpenCustomize}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
            title="Customize dashboard theme, columns & API"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 accent-text" />
            <span className="hidden lg:inline">Customize</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
}
