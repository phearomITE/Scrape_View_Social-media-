import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  ExternalLink,
  History,
  LayoutGrid,
  Table2,
  Bookmark,
  Share2,
  MessageSquare,
  Heart,
  Eye,
  ArrowUpDown,
  Copy
} from 'lucide-react';
import {
  formatCompact,
  formatRelativeTime,
  getPlatformMeta,
  SOURCE_META
} from '../lib/format.js';

const PLATFORMS = [
  { id: 'all', label: 'All Platforms' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' }
];

const SORTS = [
  { id: 'newest', label: 'Newest Scraped' },
  { id: 'views_desc', label: 'Most Views' },
  { id: 'likes_desc', label: 'Most Likes' },
  { id: 'comments_desc', label: 'Most Comments' },
  { id: 'er_desc', label: 'Highest ER%' }
];

export default function PostsView({
  posts,
  loading,
  platform,
  onPlatformChange,
  search,
  onSearchChange,
  sort,
  onSortChange,
  refreshingId,
  onRefreshPost,
  onEditPost,
  onViewHistory,
  onDeletePost,
  onClearAll,
  onCopyUrl,
  density = 'comfortable',
  visibleColumns = {
    comments: true,
    shares: true,
    saves: true,
    engagementRate: true,
    source: true
  }
}) {
  const [viewMode, setViewMode] = useState('table');
  const searchRef = useRef(null);
  const cellPad = density === 'compact' ? 'py-2' : 'py-3.5';

  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08 }}
      className="rounded-2xl border border-slate-200/80 bg-white/85 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0e121d]/80"
    >
      {/* Controls Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 dark:border-white/[0.07] lg:flex-row lg:items-center lg:justify-between">
        {/* Platform Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
          {PLATFORMS.map((p) => {
            const active = platform === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onPlatformChange(p.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="platform-filter-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-white/10"
                  />
                )}
                <span className="relative z-10">{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search, Sort & View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search creator, caption... (/)"
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8.5 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
              className="rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-[#131826] dark:text-slate-200"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-100/70 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
            <button
              onClick={() => setViewMode('table')}
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-white/10 dark:text-indigo-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
              title="Table view"
            >
              <Table2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-white/10 dark:text-indigo-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
              title="Card grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>

          {posts.length > 0 && onClearAll && (
            <button
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/5 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400"
              title="Clear all tracked links from Cloudflare D1"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3 p-6">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.04]"
            />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/[0.05]">
            <Search className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
            No tracked posts found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Try clearing your search filter or paste a TikTok, YouTube, or Facebook URL above to start tracking.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-white/[0.06] dark:text-slate-500">
                <th className="px-4 py-3">Content</th>
                <th className="px-3 py-3 text-right">Views</th>
                <th className="px-3 py-3 text-right">Likes</th>
                {visibleColumns.comments && <th className="px-3 py-3 text-right">Comments</th>}
                {visibleColumns.shares && <th className="px-3 py-3 text-right">Shares</th>}
                {visibleColumns.saves && <th className="px-3 py-3 text-right">Saves</th>}
                {visibleColumns.engagementRate && <th className="px-3 py-3 text-right">ER %</th>}
                <th className="px-3 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05]">
              <AnimatePresence initial={false}>
                {posts.map((post) => {
                  const pMeta = getPlatformMeta(post.platform);
                  const sMeta = SOURCE_META[post.scrapeSource] || SOURCE_META.live;
                  const isRefreshing = refreshingId === post.id;

                  return (
                    <motion.tr
                      key={post.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group transition-colors hover:bg-slate-50/90 dark:hover:bg-white/[0.025]"
                    >
                      <td className={`max-w-[320px] px-4 ${cellPad}`}>
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${pMeta.badgeClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dotClass}`} />
                            {pMeta.label}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold text-slate-900 dark:text-white">
                                {post.creator}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                                {post.contentType}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {post.caption || post.url}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className={`px-3 ${cellPad} text-right font-mono-num`}>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {formatCompact(post.views)}
                        </div>
                        {post.lastDeltaViews > 0 && (
                          <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            +{formatCompact(post.lastDeltaViews)}
                          </div>
                        )}
                      </td>

                      <td className={`px-3 ${cellPad} text-right font-mono-num text-slate-700 dark:text-slate-300`}>
                        {formatCompact(post.likes)}
                      </td>

                      {visibleColumns.comments && (
                        <td className={`px-3 ${cellPad} text-right font-mono-num text-slate-700 dark:text-slate-300`}>
                          {formatCompact(post.comments)}
                        </td>
                      )}

                      {visibleColumns.shares && (
                        <td className={`px-3 ${cellPad} text-right font-mono-num text-slate-700 dark:text-slate-300`}>
                          {formatCompact(post.shares)}
                        </td>
                      )}

                      {visibleColumns.saves && (
                        <td className={`px-3 ${cellPad} text-right font-mono-num text-slate-700 dark:text-slate-300`}>
                          {formatCompact(post.saves)}
                        </td>
                      )}

                      {visibleColumns.engagementRate && (
                        <td className={`px-3 ${cellPad} text-right font-mono-num`}>
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {Number(post.engagementRate || 0).toFixed(2)}%
                            </span>
                            <div className="h-1 w-14 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, Number(post.engagementRate || 0) * 8)}%`,
                                  background: 'linear-gradient(90deg, var(--accent-500), #22d3ee)'
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      )}

                      <td className={`px-3 ${cellPad}`}>
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] text-slate-600 dark:text-slate-300">
                            {formatRelativeTime(post.scrapedAt)}
                          </span>
                          {visibleColumns.source && (
                            <span
                              className={`inline-flex w-fit items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${sMeta.className}`}
                            >
                              {sMeta.label}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className={`px-4 ${cellPad}`}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onRefreshPost(post)}
                            disabled={isRefreshing}
                            title="Refresh metrics"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:hover:bg-white/10 dark:hover:text-indigo-400"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin accent-text' : ''}`}
                            />
                          </button>
                          <button
                            onClick={() => onViewHistory(post)}
                            title="View scrape history"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-cyan-600 dark:hover:bg-white/10 dark:hover:text-cyan-400"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onEditPost(post)}
                            title="Edit metrics manually"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-violet-600 dark:hover:bg-white/10 dark:hover:text-violet-400"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {onCopyUrl && (
                            <button
                              onClick={() => onCopyUrl(post.url)}
                              title="Copy post URL"
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <a
                            href={post.url}
                            target="_blank"
                            rel="noreferrer"
                            title="Open original post"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <button
                            onClick={() => onDeletePost(post)}
                            title="Delete tracked post"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence>
            {posts.map((post) => {
              const pMeta = getPlatformMeta(post.platform);
              const sMeta = SOURCE_META[post.scrapeSource] || SOURCE_META.live;
              const isRefreshing = refreshingId === post.id;

              return (
                <motion.div
                  key={post.id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  whileHover={{ y: -2 }}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 transition hover:border-indigo-400/40 dark:border-white/[0.07] dark:bg-white/[0.025]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${pMeta.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dotClass}`} />
                        {pMeta.label} · {post.contentType}
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${sMeta.className}`}
                      >
                        {sMeta.label}
                      </span>
                    </div>

                    <div className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {post.creator}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {post.caption || post.url}
                    </p>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/70 bg-white/80 p-2.5 dark:border-white/[0.06] dark:bg-white/[0.03]">
                      <div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Eye className="h-3 w-3" /> Views
                        </div>
                        <div className="mt-0.5 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                          {formatCompact(post.views)}
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Heart className="h-3 w-3" /> Likes
                        </div>
                        <div className="mt-0.5 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                          {formatCompact(post.likes)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">ER %</div>
                        <div className="mt-0.5 font-mono-num text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {Number(post.engagementRate || 0).toFixed(2)}%
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-4 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" /> {formatCompact(post.comments)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Share2 className="h-3 w-3" /> {formatCompact(post.shares)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Bookmark className="h-3 w-3" /> {formatCompact(post.saves)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-white/[0.06]">
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(post.scrapedAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onRefreshPost(post)}
                        disabled={isRefreshing}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-indigo-500 dark:hover:bg-white/10"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        onClick={() => onViewHistory(post)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-cyan-500 dark:hover:bg-white/10"
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onEditPost(post)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-violet-500 dark:hover:bg-white/10"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <a
                        href={post.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        onClick={() => onDeletePost(post)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </motion.section>
  );
}
