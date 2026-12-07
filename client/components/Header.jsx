import React from 'react';
import { motion } from 'framer-motion';
import {
  Menu,
  RefreshCw,
  Download,
  Sun,
  Moon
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
    subtitle: 'Batch-scrape public URLs at the edge and persist snapshots to Cloudflare D1'
  }
};

export default function Header({
  activeTab,
  theme,
  onToggleTheme,
  onRefreshAll,
  isRefreshingAll,
  onExportCsv,
  onOpenMobileMenu
}) {
  const meta = TAB_TITLES[activeTab] || TAB_TITLES.overview;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/75 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#07090f]/75">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 shadow-xs hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl">
              {meta.title}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onRefreshAll}
            disabled={isRefreshingAll}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 ${
                isRefreshingAll ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden sm:inline">
              {isRefreshingAll ? 'Refreshing...' : 'Refresh All'}
            </span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={onToggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
            aria-label="Toggle color theme"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-500" />
            )}
          </motion.button>
        </div>
      </div>
    </header>
  );
}
