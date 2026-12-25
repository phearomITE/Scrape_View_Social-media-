import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Radar,
  ChartNoAxesCombined,
  FileText,
  Users,
  X,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';
import { CONTENT_PULSE_VIEWS } from '../content-pulse/views.js';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'scraper', label: 'Link Extractor', icon: Radar },
      { id: 'reports', label: 'Executive Reports', icon: FileText },
      { id: 'users', label: 'User Management', icon: Users }
    ]
  }
];

function SidebarContent({
  activeTab,
  onSelectTab,
  contentPulseView,
  onSelectContentPulse,
  posts,
  user,
  onLogout,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse
}) {
  const totalPosts = posts.length;
  const ttCount = posts.filter((p) => p.platform === 'tiktok').length;
  const ytCount = posts.filter((p) => p.platform === 'youtube').length;
  const fbCount = posts.filter((p) => p.platform === 'facebook').length;
  const denom = Math.max(1, totalPosts);
  const contentPulseActive = activeTab === 'contentPulse';
  const reduceMotion = useReducedMotion();

  function openContentPulse(view) {
    onSelectContentPulse(view);
    onCloseMobile?.();
  }
  const initials = (user?.displayName || user?.email || 'SA')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={`flex h-full flex-col justify-between ${collapsed ? 'p-2' : 'p-2.5'}`}>
      <div>
        {/* Compact Chip Mong FoodBev Brand Card */}
        <div className={`relative mb-3 overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-xs dark:border-white/10 dark:bg-white/[0.04] ${collapsed ? 'p-1.5' : 'p-2.5'}`}>
          <div className="brand-ribbon absolute inset-x-0 top-0 h-0.5" />
          <div className={`flex items-center ${collapsed ? 'flex-col gap-1.5' : 'justify-between gap-1.5'} pt-0.5`}>
            <div className="flex min-w-0 items-center gap-2">
              <img
                src={brandLogo}
                alt="Chip Mong FoodBev"
                className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5"
              />
              {!collapsed && (
                <div className="min-w-0 leading-tight">
                  <div className="truncate font-display text-[11px] font-extrabold tracking-tight text-[#008037]">
                    CHIP MONG
                  </div>
                  <div className="truncate font-display text-[10px] font-bold text-[#c8102e]">
                    FoodBev
                  </div>
                  <div className="truncate text-[9px] font-medium text-slate-400 dark:text-slate-400">
                    Social Intelligence
                  </div>
                </div>
              )}
            </div>
            {onToggleCollapse && !onCloseMobile && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200 lg:inline-flex"
              >
                {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
              </button>
            )}
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
                aria-label="Close navigation"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="space-y-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              {!collapsed && (
                <div className="px-2 pb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
              )}
              {group.items.filter(item => item.id !== 'users' || user?.isAdmin).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      if (onCloseMobile) onCloseMobile();
                    }}
                    title={collapsed ? item.label : undefined}
                    className={`relative flex w-full items-center ${collapsed ? 'justify-center px-1.5 py-2' : 'gap-2 px-2.5 py-1.5'} rounded-lg text-[11.5px] font-semibold transition-colors ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg border border-emerald-600/20 bg-white shadow-xs dark:border-emerald-400/25 dark:bg-emerald-500/10"
                      />
                    )}
                    <Icon className={`relative z-10 h-3.5 w-3.5 shrink-0 ${active ? 'accent-text' : ''}`} />
                    {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                    {!collapsed && item.id === 'scraper' && (
                      <span
                        title="Link Extractor tracked posts only; ContentPulse videos are counted separately"
                        aria-label={`${totalPosts} Link Extractor posts; ContentPulse is counted separately`}
                        className="relative z-10 ml-auto rounded-full bg-emerald-600/10 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#008037] dark:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        {totalPosts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Compact Channel Mix Mini-Card */}
        {!collapsed && (
          <div className="mt-3 rounded-xl border border-slate-200/80 bg-white/80 p-2.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 dark:text-slate-200">
              <span>Channel Mix</span>
              <span className="font-mono-num text-slate-400">{totalPosts}</span>
            </div>
            <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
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
            <div className="mt-1.5 flex items-center justify-between font-mono-num text-[9.5px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" /> TT {ttCount}
              </span>
              <span className="flex items-center gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c8102e]" /> YT {ytCount}
              </span>
              <span className="flex items-center gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> FB {fbCount}
              </span>
            </div>
          </div>
        )}
        <nav aria-label="ContentPulse" className="mt-3 space-y-1">
          {collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Show ContentPulse pages"
              aria-label="Show ContentPulse pages"
              className="flex w-full justify-center rounded-lg py-2 text-emerald-800 hover:bg-emerald-600/10 dark:text-emerald-300"
            >
              <ChartNoAxesCombined className="h-3.5 w-3.5" />
            </button>
          ) : (
            <>
              <h2 className="flex items-center gap-2 px-2.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
                <ChartNoAxesCombined className="h-3.5 w-3.5 shrink-0" />
                ContentPulse
              </h2>
              <div className="ml-4 space-y-0.5 border-l border-slate-200 pl-2 dark:border-white/10">
                {CONTENT_PULSE_VIEWS.map(({ id, label }) => {
                  const selected = contentPulseActive && contentPulseView === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => openContentPulse(id)}
                      aria-current={selected ? 'page' : undefined}
                      className="relative block w-full rounded-lg px-2 py-2 text-left text-[11px] font-semibold text-slate-600 hover:bg-emerald-600/10 aria-[current=page]:text-emerald-900 dark:text-slate-300 dark:aria-[current=page]:text-emerald-300"
                    >
                      {selected && (
                        <motion.span
                          layoutId={reduceMotion ? undefined : `content-pulse-selection-${onCloseMobile ? 'mobile' : 'desktop'}`}
                          transition={{ duration: reduceMotion ? 0 : 0.2 }}
                          className="absolute inset-0 rounded-lg border border-emerald-700/15 bg-emerald-600/10"
                        />
                      )}
                      <span className="relative">{label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </nav>
      </div>

      {/* Compact Bottom User Session */}
      {user && (
        <div className="pt-2.5">
          <div className={`flex items-center ${collapsed ? 'flex-col gap-1.5 p-1.5' : 'justify-between gap-1.5 p-2'} rounded-xl border border-slate-200/85 bg-white/90 dark:border-white/[0.08] dark:bg-white/[0.04]`}>
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#008037]/15 font-display text-[10px] font-extrabold text-[#008037] dark:bg-emerald-500/20 dark:text-emerald-300">
                {initials}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-bold text-slate-800 dark:text-white">
                    {user.displayName || 'Senior Analyst'}
                  </div>
                  <div className="truncate text-[9.5px] text-slate-500 dark:text-slate-400">
                    {user.email}
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={onLogout}
              title="Sign out"
              className="rounded-md p-1 text-slate-400 transition hover:bg-rose-500/10 hover:text-[#c8102e]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  contentPulseView,
  onSelectContentPulse,
  posts,
  user,
  onLogout,
  mobileOpen,
  onCloseMobile
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <aside
        className={`no-print hidden shrink-0 border-r border-slate-200/80 bg-[#f8faf8]/90 backdrop-blur-xl transition-all duration-200 dark:border-white/[0.08] dark:bg-[#0a100d]/90 lg:block ${
          collapsed ? 'w-[4.5rem]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            contentPulseView={contentPulseView}
            onSelectContentPulse={onSelectContentPulse}
            posts={posts}
            user={user}
            onLogout={onLogout}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((v) => !v)}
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
              className="fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto border-r border-slate-200 bg-[#f8faf8] shadow-2xl dark:border-white/10 dark:bg-[#0a100d] lg:hidden"
            >
              <SidebarContent
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                contentPulseView={contentPulseView}
                onSelectContentPulse={onSelectContentPulse}
                posts={posts}
                user={user}
                onLogout={onLogout}
                onCloseMobile={onCloseMobile}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
