import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Copy,
  CheckSquare,
  X,
  Filter,
  User
} from 'lucide-react';
import {
  formatCompact,
  formatRelativeTime,
  formatDurationSec,
  formatPostDate,
  getPlatformMeta,
  SOURCE_META
} from '../lib/format.js';

const PLATFORMS = [
  { id: 'all', label: 'All Platforms' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' }
];

const CONTENT_TYPES = [
  'Reel',
  'Video',
  'Photo Post',
  'Post',
  'Photo Carousel',
  'Short'
];

const SORTS = [
  { id: 'newest', label: 'Newest Scraped' },
  { id: 'posted_desc', label: 'Newest Posted' },
  { id: 'views_desc', label: 'Most Views' },
  { id: 'likes_desc', label: 'Most Reactions' },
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
  isBulkRefreshing = false,
  onRefreshPost,
  onBulkRefreshPosts,
  onBulkDeletePosts,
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
  const [selectedIds, setSelectedIds] = useState([]);
  const [contentTypeFilter, setContentTypeFilter] = useState('all');
  const [pageFilter, setPageFilter] = useState('all');
  const searchRef = useRef(null);
  const cellPad = density === 'compact' ? 'py-2' : 'py-3.5';

  // Dynamic list of content types (standard types + any extra types in data)
  const contentTypeOptions = useMemo(() => {
    const set = new Set(CONTENT_TYPES);
    for (const p of posts) {
      if (p.contentType) set.add(p.contentType);
    }
    return Array.from(set);
  }, [posts]);

  // Dynamic list of unique Name Pages / Creators with counts
  const pageOptions = useMemo(() => {
    const counts = new Map();
    for (const p of posts) {
      const name = (p.creator || 'Unknown').trim();
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [posts]);

  // Apply Content Type & Name Page filters
  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (
        contentTypeFilter !== 'all' &&
        (p.contentType || '').toLowerCase() !== contentTypeFilter.toLowerCase()
      ) {
        return false;
      }
      if (pageFilter !== 'all' && (p.creator || 'Unknown').trim() !== pageFilter) {
        return false;
      }
      return true;
    });
  }, [posts, contentTypeFilter, pageFilter]);

  // Keep selection synced when filtered posts change
  useEffect(() => {
    const valid = new Set(filteredPosts.map((p) => p.id));
    setSelectedIds((prev) => prev.filter((id) => valid.has(id)));
  }, [filteredPosts]);

  const allSelected = filteredPosts.length > 0 && selectedIds.length === filteredPosts.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < filteredPosts.length;
  const selectedPosts = filteredPosts.filter((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPosts.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkRefreshClick = async () => {
    if (!selectedPosts.length || !onBulkRefreshPosts) return;
    await onBulkRefreshPosts(selectedPosts);
    setSelectedIds([]);
  };

  const handleBulkDeleteClick = async () => {
    if (!selectedPosts.length || !onBulkDeletePosts) return;
    const deleted = await onBulkDeletePosts(selectedPosts);
    if (deleted) setSelectedIds([]);
  };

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
      className="glass-card rounded-2xl border border-slate-200/85 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
    >
      {/* Controls Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 dark:border-white/[0.07] lg:flex-row lg:items-center lg:justify-between">
        {/* Platform Tabs */}
        <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
          {PLATFORMS.map((p) => {
            const active = platform === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onPlatformChange(p.id)}
                className={`relative whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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

          {/* Content Type Filter */}
          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={contentTypeFilter}
              onChange={(e) => setContentTypeFilter(e.target.value)}
              aria-label="Filter by Content Type"
              className="rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-6 text-xs font-medium text-slate-700 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-[#131826] dark:text-slate-200"
            >
              <option value="all">All Types</option>
              {contentTypeOptions.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>

          {/* Name Page Filter */}
          <div className="relative flex items-center">
            <User className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={pageFilter}
              onChange={(e) => setPageFilter(e.target.value)}
              aria-label="Filter by Name Page"
              className="max-w-[180px] rounded-xl border border-slate-200/90 bg-slate-50/70 py-1.5 pl-8 pr-6 text-xs font-medium text-slate-700 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-[#131826] dark:text-slate-200"
            >
              <option value="all">All Name Pages</option>
              {pageOptions.map((pg) => (
                <option key={pg.name} value={pg.name}>
                  {pg.name} ({pg.count})
                </option>
              ))}
            </select>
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

      {/* Bulk Multi-Select Action Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-emerald-500/20 bg-emerald-50/80 dark:border-emerald-400/20 dark:bg-emerald-500/10"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#008037] dark:text-emerald-300">
                <CheckSquare className="h-4 w-4" />
                <span>
                  {selectedIds.length} post{selectedIds.length > 1 ? 's' : ''} selected
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onBulkRefreshPosts && (
                  <button
                    type="button"
                    disabled={isBulkRefreshing}
                    onClick={handleBulkRefreshClick}
                    className="accent-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isBulkRefreshing ? 'animate-spin' : ''}`}
                    />
                    {isBulkRefreshing
                      ? `Refreshing ${selectedIds.length}…`
                      : `Refresh Selected (${selectedIds.length})`}
                  </button>
                )}
                {onBulkDeletePosts && (
                  <button
                    type="button"
                    disabled={isBulkRefreshing}
                    onClick={handleBulkDeleteClick}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Selected
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
      ) : filteredPosts.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/[0.05]">
            <Search className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
            No tracked posts found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Try clearing your filters or paste a TikTok, YouTube, or Facebook URL above to start tracking.
          </p>
          {(contentTypeFilter !== 'all' || pageFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setContentTypeFilter('all');
                setPageFilter('all');
              }}
              className="mt-3 rounded-xl border border-emerald-600/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-[#008037] hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              Reset Type &amp; Name Page Filters
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-white/[0.06] dark:text-slate-500">
                <th className="w-10 py-3 pl-4 pr-1">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={toggleSelectAll}
                    aria-label="Select all posts"
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#008037]"
                  />
                </th>
                <th className="px-3 py-3">Content</th>
                <th className="px-3 py-3">Name Page</th>
                <th className="px-3 py-3 whitespace-nowrap">Date Post</th>
                <th className="px-3 py-3 text-right">Views</th>
                <th className="px-3 py-3 text-right">Reactions</th>
                {visibleColumns.comments && <th className="px-3 py-3 text-right">Comments</th>}
                {visibleColumns.shares && <th className="px-3 py-3 text-right">Shares</th>}
                {visibleColumns.saves && <th className="px-3 py-3 text-right">Saves</th>}
                {visibleColumns.engagementRate && <th className="px-3 py-3 text-right">ER %</th>}
                <th className="px-3 py-3">Updated</th>
                <th className="px-3 py-3">Time Scrape</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05]">
              <AnimatePresence initial={false}>
                {filteredPosts.map((post) => {
                  const pMeta = getPlatformMeta(post.platform);
                  const sMeta = SOURCE_META[post.scrapeSource] || SOURCE_META.live;
                  const isRefreshing = refreshingId === post.id;
                  const isSelected = selectedIds.includes(post.id);

                  return (
                    <motion.tr
                      key={post.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={`group transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/60 dark:bg-emerald-500/[0.08]'
                          : 'hover:bg-slate-50/90 dark:hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className={`py-3 pl-4 pr-1 align-middle`}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(post.id)}
                          aria-label={`Select ${post.creator}`}
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#008037]"
                        />
                      </td>
                      <td className={`max-w-[300px] px-3 ${cellPad}`}>
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${pMeta.badgeClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dotClass}`} />
                            {pMeta.label}
                          </span>
                          <div className="min-w-0">
                            <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/[0.07] dark:text-slate-300">
                              {post.contentType}
                            </span>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-600 dark:text-slate-300">
                              {post.caption || post.url}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className={`max-w-[160px] px-3 ${cellPad}`}>
                        <button
                          type="button"
                          onClick={() =>
                            setPageFilter((prev) =>
                              prev === (post.creator || 'Unknown').trim()
                                ? 'all'
                                : (post.creator || 'Unknown').trim()
                            )
                          }
                          title="Click to filter by this Name Page"
                          className="block max-w-full truncate text-left font-display font-bold text-slate-900 transition hover:text-[#008037] dark:text-white dark:hover:text-emerald-400"
                        >
                          {post.creator}
                        </button>
                      </td>

                      <td
                        className={`px-3 ${cellPad} whitespace-nowrap font-mono-num text-[11px] text-slate-600 dark:text-slate-300`}
                        title={post.postedAt ? new Date(post.postedAt).toLocaleString() : 'Post date unavailable'}
                      >
                        {formatPostDate(post.postedAt)}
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

                      <td className={`px-3 ${cellPad} whitespace-nowrap font-mono-num`}>
                        <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200">
                          {formatDurationSec(post.scrapeDurationMs)}
                        </span>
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
            {filteredPosts.map((post) => {
              const pMeta = getPlatformMeta(post.platform);
              const sMeta = SOURCE_META[post.scrapeSource] || SOURCE_META.live;
              const isRefreshing = refreshingId === post.id;
              const isSelected = selectedIds.includes(post.id);

              return (
                <motion.div
                  key={post.id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  whileHover={{ y: -2 }}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                    isSelected
                      ? 'border-[#008037]/50 bg-emerald-50/50 dark:border-emerald-400/40 dark:bg-emerald-500/10'
                      : 'border-slate-200/80 bg-slate-50/50 hover:border-indigo-400/40 dark:border-white/[0.07] dark:bg-white/[0.025]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(post.id)}
                          aria-label={`Select ${post.creator}`}
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#008037]"
                        />
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${pMeta.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dotClass}`} />
                          {pMeta.label} · {post.contentType}
                        </span>
                      </div>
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
                          <Heart className="h-3 w-3" /> Reactions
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
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(post.scrapedAt)}
                      </span>
                      {post.scrapeDurationMs > 0 && (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                          {formatDurationSec(post.scrapeDurationMs)}
                        </span>
                      )}
                    </div>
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
