import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  BarChart3,
  Users,
  Sparkles,
  Radar,
  FileText,
  Download,
  X,
  Database,
  SlidersHorizontal,
  LogOut
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';

const NAV_GROUPS = [
  {
    label: 'Intelligence Suite',
    items: [
      { id: 'overview', label: 'Executive Overview', icon: LayoutDashboard },
      { id: 'analytics', label: 'Brand Analytics', icon: BarChart3 },
      { id: 'creators', label: 'Creator & KOL Ranking', icon: Users },
      { id: 'intelligence', label: 'Content Intelligence', icon: Sparkles }
    ]
  },
  {
    label: 'Operations & Reports',
    items: [
      { id: 'scraper', label: 'Link Extractor', icon: Radar },
      { id: 'reports', label: 'Executive Reports', icon: FileText }
    ]
  }
];

function SidebarContent({
  activeTab,
  onSelectTab,
  health,
  posts,
  user,
  onLogout,
  onExportCsv,
  onOpenCustomize,
  onCloseMobile
}) {
  const isDbConnected = health?.database === 'd1_connected';
  const totalPosts = posts.length;
  const ttCount = posts.filter((p) => p.platform === 'tiktok').length;
  const ytCount = posts.filter((p) => p.platform === 'youtube').length;
  const fbCount = posts.filter((p) => p.platform === 'facebook').length;
  const denom = Math.max(1, totalPosts);
  const initials = (user?.displayName || user?.email || 'SA')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Chip Mong FoodBev Brand Card */}
        <div className="relative mb-4 overflow-hidden rounded-2xl border border-emerald-900/10 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div className="brand-ribbon absolute inset-x-0 top-0 h-1" />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-3">
              <img
                src={brandLogo}
                alt="Chip Mong FoodBev"
                className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-0.5"
              />
              <div className="min-w-0">
                <div className="font-display text-[13px] font-extrabold tracking-tight text-[#008037]">
                  CHIP MONG
                </div>
                <div className="font-display text-xs font-bold text-[#c8102e]">
                  FoodBev
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Social Intelligence
                </div>
              </div>
            </div>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      if (onCloseMobile) onCloseMobile();
                    }}
                    className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl border border-emerald-600/20 bg-white shadow-xs dark:border-emerald-400/25 dark:bg-emerald-500/10"
                      />
                    )}
                    <Icon className={`relative z-10 h-4 w-4 ${active ? 'accent-text' : ''}`} />
                    <span className="relative z-10 truncate">{item.label}</span>
                    {item.id === 'overview' && (
                      <span className="relative z-10 ml-auto rounded-full bg-emerald-600/10 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#008037] dark:bg-emerald-500/20 dark:text-emerald-300">
                        {totalPosts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          <div>
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
              Studio Settings
            </div>
            <button
              onClick={() => {
                onOpenCustomize();
                if (onCloseMobile) onCloseMobile();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
            >
              <SlidersHorizontal className="h-4 w-4 accent-text" />
              <span>Customize &amp; API</span>
            </button>
          </div>
        </div>

        {/* Channel Mix Mini-Card */}
        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/80 p-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <span>Channel Mix</span>
            <span className="font-mono-num text-slate-400">{totalPosts} total</span>
          </div>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
            <div
              className="bg-teal-500 transition-all duration-500"
              style={{ width: `${(ttCount / denom) * 100}%` }}
            />
            <div
              className="bg-[#c8102e] transition-all duration-500"
              style={{ width: `${(ytCount / denom) * 100}%` }}
            />
            <div
              className="bg-blue-500 transition-all duration-500"
              style={{ width: `${(fbCount / denom) * 100}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono-num text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500" /> TT {ttCount}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c8102e]" /> YT {ytCount}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> FB {fbCount}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom User Session, Export & DB Status */}
      <div className="space-y-2.5 pt-4">
        {user && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/85 bg-white/90 p-2.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#008037]/15 font-display text-xs font-extrabold text-[#008037] dark:bg-emerald-500/20 dark:text-emerald-300">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-800 dark:text-white">
                  {user.displayName || 'Senior Analyst'}
                </div>
                <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                  {user.email}
                </div>
              </div>
            </div>
            <button
              onClick={onLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-[#c8102e]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          onClick={onExportCsv}
          className="accent-btn group flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white transition"
        >
          <Download className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5" />
          Export 12-Col Excel CSV
        </button>

        <div className="rounded-xl border border-slate-200/80 bg-white/80 p-2.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Database className="h-3.5 w-3.5 accent-text" />
              Cloudflare D1
            </div>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#008037] dark:text-emerald-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDbConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {isDbConnected ? 'Live' : 'Syncing'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  health,
  posts,
  user,
  onLogout,
  onExportCsv,
  onOpenCustomize,
  mobileOpen,
  onCloseMobile
}) {
  return (
    <>
      <aside className="no-print hidden w-68 shrink-0 border-r border-slate-200/80 bg-[#f8faf8]/90 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0a100d]/90 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            health={health}
            posts={posts}
            user={user}
            onLogout={onLogout}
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
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-200 bg-[#f8faf8] shadow-2xl dark:border-white/10 dark:bg-[#0a100d] lg:hidden"
            >
              <SidebarContent
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                health={health}
                posts={posts}
                user={user}
                onLogout={onLogout}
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
