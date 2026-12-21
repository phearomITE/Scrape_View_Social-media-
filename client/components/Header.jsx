import React from 'react';
import { motion } from 'framer-motion';
import {
  Menu,
  RefreshCw,
  Download,
  SlidersHorizontal,
  Copy,
  Clock,
  Sun,
  Moon
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';

const TAB_TITLES = {
  overview: {
    title: 'Executive Overview',
    subtitle: 'Chip Mong FoodBev · Real-time TikTok, YouTube & Facebook campaign intelligence'
  },
  analytics: {
    title: 'Brand Performance Analytics',
    subtitle: 'Channel reach, engagement composition, and reach-vs-efficiency quadrant matrix'
  },
  creators: {
    title: 'Creator & KOL Ranking',
    subtitle: 'Senior analyst creator scorecards, weighted ER %, and virality tiers'
  },
  intelligence: {
    title: 'Content Intelligence & Benchmarks',
    subtitle: 'Format efficiency, engagement quality ratios, and Khmer + English hashtag signals'
  },
  scraper: {
    title: 'Social Link Extractor',
    subtitle: 'Batch-extract public metrics from any link and store snapshots in Cloudflare D1'
  },
  monthly: {
    title: 'Monthly Daily Tracker',
    subtitle: 'MTD + Days 1–31 performance matrix by Page Name across FB, TikTok & YouTube'
  },
  campaignReport: {
    title: 'Campaign Slide Report',
    subtitle: 'Edit KOL metrics, budgets, remarks & upload campaign screenshots for board-ready slides'
  },
  reports: {
    title: 'Executive Reports & Briefs',
    subtitle: 'Board-ready PDF reports, share-of-voice tables, and strategic recommendations'
  },
  contentPulse: {
    title: 'ContentPulse',
    subtitle: 'Weekly content and competitor analytics'
  }
};

export default function Header({
  activeTab,
  theme,
  onToggleTheme,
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
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#070c0a]/85">
      <div className="brand-ribbon h-[3px] w-full" />
      <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="rounded-xl border border-slate-200/90 bg-white p-2 text-slate-600 shadow-xs hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>

          <img
            src={brandLogo}
            alt="Chip Mong FoodBev"
            className="h-9 w-9 shrink-0 rounded-lg border border-slate-200/80 bg-white object-contain p-0.5 lg:hidden"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
                {meta.title}
              </h1>
              {activeTab !== 'contentPulse' && autoRefreshSec > 0 && (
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
          {activeTab !== 'contentPulse' && (
            <>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onRefreshAll}
            disabled={isRefreshingAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-emerald-600/30 hover:bg-emerald-50/40 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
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
            <span className="hidden sm:inline">Export Excel</span>
          </motion.button>
            </>
          )}

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={onToggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
            aria-label="Toggle theme"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#008037]" />
            )}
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
