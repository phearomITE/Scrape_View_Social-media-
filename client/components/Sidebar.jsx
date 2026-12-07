import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  BarChart3,
  Radar,
  Download,
  Sparkles,
  X,
  Database,
  SlidersHorizontal
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'scraper', label: 'Scraper Studio', icon: Radar }
];

function SidebarContent({
  activeTab,
  onSelectTab,
  health,
  totalPosts,
  onExportCsv,
  onOpenCustomize,
  onCloseMobile
}) {
  const isDbConnected = health?.database === 'd1_connected';

  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-2 pb-6 pt-1">
          <div className="flex items-center gap-3">
            <div className="accent-btn relative flex h-9 w-9 items-center justify-center rounded-xl">
              <Sparkles className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <div className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
                SocialPulse
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Engagement Studio
              </div>
            </div>
          </div>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="space-y-1">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            Workspace
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  if (onCloseMobile) onCloseMobile();
                }}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-white/[0.06]"
                  />
                )}
                <Icon className={`relative z-10 h-4 w-4 ${active ? 'accent-text' : ''}`} />
                <span className="relative z-10">{item.label}</span>
                {item.id === 'overview' && (
                  <span className="relative z-10 ml-auto rounded-full bg-slate-100 px-2 py-0.5 font-mono-num text-[11px] font-medium text-slate-600 dark:bg-white/[0.07] dark:text-slate-300">
                    {totalPosts}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4">
            <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
              Preferences
            </div>
            <button
              onClick={() => {
                onOpenCustomize();
                if (onCloseMobile) onCloseMobile();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
            >
              <SlidersHorizontal className="h-4 w-4 accent-text" />
              <span>Customize &amp; API</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Status & Quick Export */}
      <div className="space-y-3">
        <button
          onClick={onExportCsv}
          className="group flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2.5 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
        >
          <Download className="h-3.5 w-3.5 accent-text transition-transform group-hover:-translate-y-0.5" />
          Export 12-Col CSV
        </button>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <Database className="h-3.5 w-3.5 accent-text" />
              Cloudflare D1
            </div>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDbConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {isDbConnected ? 'Connected' : 'Checking'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Edge scraper synced with live D1 persistence &amp; history logs.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  health,
  totalPosts,
  onExportCsv,
  onOpenCustomize,
  mobileOpen,
  onCloseMobile
}) {
  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-slate-50/70 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#0a0d16]/85 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            health={health}
            totalPosts={totalPosts}
            onExportCsv={onExportCsv}
            onOpenCustomize={onOpenCustomize}
          />
        </div>
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0a0d16] lg:hidden"
            >
              <SidebarContent
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                health={health}
                totalPosts={totalPosts}
                onExportCsv={onExportCsv}
                onOpenCustomize={onOpenCustomize}
                onCloseMobile={onCloseMobile}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
