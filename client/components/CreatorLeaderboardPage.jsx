import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Trophy,
  Share2,
  TrendingUp,
  Search,
  Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell
} from 'recharts';
import { formatCompact, getPlatformMeta } from '../lib/format.js';

function getTierBadge(weightedEr, totalViews) {
  if (weightedEr >= 5 || totalViews >= 50000) {
    return {
      label: 'S-Tier Viral',
      cls: 'bg-emerald-500/15 text-[#008037] border-emerald-500/25 dark:text-emerald-300'
    };
  }
  if (weightedEr >= 2.5 || totalViews >= 15000) {
    return {
      label: 'A-Tier Strong',
      cls: 'bg-blue-500/15 text-blue-700 border-blue-500/25 dark:text-blue-300'
    };
  }
  if (weightedEr >= 1 || totalViews >= 3000) {
    return {
      label: 'B-Tier Steady',
      cls: 'bg-amber-500/15 text-amber-700 border-amber-500/25 dark:text-amber-300'
    };
  }
  return {
    label: 'Watchlist',
    cls: 'bg-slate-500/10 text-slate-600 border-slate-400/25 dark:text-slate-400'
  };
}

export default function CreatorLeaderboardPage({ posts, isDark }) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('views');

  const creators = useMemo(() => {
    const map = new Map();
    for (const p of posts) {
      const key = (p.creator || 'Unknown').trim();
      if (!map.has(key)) {
        map.set(key, {
          creator: key,
          platforms: new Set(),
          primaryPlatform: p.platform || 'tiktok',
          posts: 0,
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0,
          saves: 0
        });
      }
      const entry = map.get(key);
      entry.platforms.add(p.platform);
      entry.posts += 1;
      entry.views += Number(p.views) || 0;
      entry.likes += Number(p.likes) || 0;
      entry.comments += Number(p.comments) || 0;
      entry.shares += Number(p.shares) || 0;
      entry.saves += Number(p.saves) || 0;
    }

    return Array.from(map.values()).map((c) => {
      const engagements = c.likes + c.comments + c.shares + c.saves;
      const weightedEr = c.views > 0 ? Number(((engagements / c.views) * 100).toFixed(2)) : 0;
      const viralityPer1k = c.views > 0 ? Number(((c.shares / c.views) * 1000).toFixed(2)) : 0;
      return {
        ...c,
        platformList: Array.from(c.platforms),
        engagements,
        avgViews: c.posts > 0 ? Math.round(c.views / c.posts) : 0,
        weightedEr,
        viralityPer1k,
        tier: getTierBadge(weightedEr, c.views),
        color: getPlatformMeta(c.primaryPlatform).color
      };
    });
  }, [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? creators.filter(
          (c) =>
            c.creator.toLowerCase().includes(q) ||
            c.platformList.some((pl) => pl.toLowerCase().includes(q))
        )
      : creators;

    const sorters = {
      views: (a, b) => b.views - a.views,
      er: (a, b) => b.weightedEr - a.weightedEr,
      engagements: (a, b) => b.engagements - a.engagements,
      shares: (a, b) => b.shares - a.shares
    };
    return [...list].sort(sorters[sortBy] || sorters.views);
  }, [creators, query, sortBy]);

  const topReach = creators.length
    ? [...creators].sort((a, b) => b.views - a.views)[0]
    : null;
  const topEr = creators.length
    ? [...creators].sort((a, b) => b.weightedEr - a.weightedEr)[0]
    : null;
  const topViral = creators.length
    ? [...creators].sort((a, b) => b.shares - a.shares)[0]
    : null;

  const chartData = filtered.slice(0, 8).map((c) => ({
    name: c.creator.length > 15 ? `${c.creator.slice(0, 14)}…` : c.creator,
    views: c.views,
    weightedEr: c.weightedEr,
    color: c.color
  }));

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  return (
    <div className="space-y-5">
      {/* Top KOL Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tracked Creators / KOLs</span>
            <Users className="h-4 w-4 text-[#008037]" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {creators.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Across {posts.length} tracked campaign posts
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>#1 Reach KOL</span>
            <Trophy className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 truncate font-display text-xl font-extrabold text-slate-900 dark:text-white">
            {topReach ? topReach.creator : '—'}
          </div>
          <div className="mt-1 font-mono-num text-[11px] font-semibold text-[#008037] dark:text-emerald-400">
            {topReach ? `${formatCompact(topReach.views)} total views` : 'No data yet'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Highest Weighted ER</span>
            <TrendingUp className="h-4 w-4 text-teal-500" />
          </div>
          <div className="mt-2 truncate font-display text-xl font-extrabold text-slate-900 dark:text-white">
            {topEr ? topEr.creator : '—'}
          </div>
          <div className="mt-1 font-mono-num text-[11px] font-semibold text-teal-600 dark:text-teal-400">
            {topEr ? `${topEr.weightedEr.toFixed(2)}% engagement rate` : 'No data yet'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Most Shared / Viral</span>
            <Share2 className="h-4 w-4 text-[#c8102e]" />
          </div>
          <div className="mt-2 truncate font-display text-xl font-extrabold text-slate-900 dark:text-white">
            {topViral ? topViral.creator : '—'}
          </div>
          <div className="mt-1 font-mono-num text-[11px] font-semibold text-[#c8102e] dark:text-rose-400">
            {topViral ? `${formatCompact(topViral.shares)} total shares` : 'No data yet'}
          </div>
        </div>
      </div>

      {/* Top Creators Chart */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Creator Reach Comparison (Top 8 KOLs)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combined views per creator across all tracked posts
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-[#008037] dark:text-emerald-300">
            <Sparkles className="h-3 w-3" />
            KOL Benchmark
          </span>
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barCategoryGap="24%">
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: tickColor, fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCompact(v)}
                tick={{ fill: tickColor, fontSize: 11 }}
                width={48}
              />
              <Tooltip
                formatter={(val) => [formatCompact(val), 'Total Views']}
                contentStyle={{
                  backgroundColor: isDark ? '#0e121d' : '#ffffff',
                  borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0',
                  borderRadius: 12,
                  fontSize: 12
                }}
              />
              <Bar dataKey="views" radius={[8, 8, 2, 2]}>
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Creator Scorecard Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 p-4 dark:border-white/[0.08]">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Senior Analyst KOL Scorecard
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Weighted engagement rate = Total Engagements ÷ Total Views
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter creator..."
                className="rounded-xl border border-slate-200/90 bg-slate-50 py-1.5 pl-8 pr-3 text-xs font-medium text-slate-800 outline-none focus:border-[#008037] dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200"
            >
              <option value="views">Sort: Total Views</option>
              <option value="er">Sort: Weighted ER %</option>
              <option value="engagements">Sort: Engagements</option>
              <option value="shares">Sort: Most Shared</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Creator / Page</th>
                <th className="px-4 py-3">Channels</th>
                <th className="px-4 py-3 text-right">Posts</th>
                <th className="px-4 py-3 text-right">Total Views</th>
                <th className="px-4 py-3 text-right">Avg Views</th>
                <th className="px-4 py-3 text-right">Engagements</th>
                <th className="px-4 py-3 text-right">Weighted ER</th>
                <th className="px-4 py-3 text-right">Shares / 1K</th>
                <th className="px-4 py-3">Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                    No creators tracked yet. Scrape TikTok, Facebook, or YouTube links to populate the KOL Leaderboard.
                  </td>
                </tr>
              ) : (
                filtered.map((c, idx) => (
                  <tr
                    key={c.creator}
                    className="transition hover:bg-emerald-50/35 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3 font-mono-num font-bold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-display font-bold text-slate-900 dark:text-white">
                      {c.creator}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {c.platformList.map((pl) => {
                          const meta = getPlatformMeta(pl);
                          return (
                            <span
                              key={pl}
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor: `${meta.color}1a`,
                                color: meta.color
                              }}
                            >
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                      {c.posts}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900 dark:text-white">
                      {formatCompact(c.views)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-600 dark:text-slate-400">
                      {formatCompact(c.avgViews)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                      {formatCompact(c.engagements)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#008037] dark:text-emerald-400">
                      {c.weightedEr.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-600 dark:text-slate-400">
                      {c.viralityPer1k.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${c.tier.cls}`}
                      >
                        {c.tier.label}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
