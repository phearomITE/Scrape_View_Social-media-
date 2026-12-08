import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  ZAxis,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend
} from 'recharts';
import { formatCompact, getPlatformMeta } from '../lib/format.js';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-[#0e121d]/95">
      <div className="mb-1.5 font-display font-bold text-slate-900 dark:text-white">
        {label}
      </div>
      {payload.map((entry) => (
        <div
          key={entry.dataKey}
          className="flex items-center justify-between gap-4 py-0.5 text-slate-600 dark:text-slate-300"
        >
          <span className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
            {entry.dataKey === 'avgEr'
              ? `${Number(entry.value).toFixed(2)}%`
              : formatCompact(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-[#0e121d]/95">
      <div className="font-display font-bold text-slate-900 dark:text-white">
        {pt.creator}
      </div>
      <div className="mb-1 text-[10px] font-semibold text-slate-500">
        {getPlatformMeta(pt.platform).label} · {pt.contentType || 'Post'}
      </div>
      <div className="space-y-0.5 font-mono-num text-[11px] text-slate-700 dark:text-slate-300">
        <div>Views: <strong>{formatCompact(pt.views)}</strong></div>
        <div>Engagement Rate: <strong>{pt.er.toFixed(2)}%</strong></div>
        <div>Interactions: <strong>{formatCompact(pt.interactions)}</strong></div>
      </div>
    </div>
  );
}

export default function AnalyticsCharts({ posts, isDark }) {
  const platformSummary = useMemo(() => {
    const map = {
      tiktok: {
        platform: 'TikTok',
        key: 'tiktok',
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        count: 0,
        erSum: 0
      },
      youtube: {
        platform: 'YouTube',
        key: 'youtube',
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        count: 0,
        erSum: 0
      },
      facebook: {
        platform: 'Facebook',
        key: 'facebook',
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        count: 0,
        erSum: 0
      }
    };
    for (const p of posts) {
      const k = (p.platform || '').toLowerCase();
      if (!map[k]) continue;
      map[k].views += Number(p.views) || 0;
      map[k].likes += Number(p.likes) || 0;
      map[k].comments += Number(p.comments) || 0;
      map[k].shares += Number(p.shares) || 0;
      map[k].saves += Number(p.saves) || 0;
      map[k].count += 1;
      map[k].erSum += Number(p.engagementRate) || 0;
    }
    return Object.values(map).map((item) => ({
      ...item,
      avgEr: item.count > 0 ? Number((item.erSum / item.count).toFixed(2)) : 0,
      color: getPlatformMeta(item.key).color
    }));
  }, [posts]);

  const topPosts = useMemo(() => {
    return [...posts]
      .sort((a, b) => (b.engagementRate || 0) - (a.engagementRate || 0))
      .slice(0, 6)
      .map((p) => ({
        name: p.creator.length > 16 ? `${p.creator.slice(0, 15)}…` : p.creator,
        avgEr: Number(p.engagementRate || 0),
        views: Number(p.views || 0),
        color: getPlatformMeta(p.platform).color
      }));
  }, [posts]);

  const scatterPoints = useMemo(() => {
    return posts
      .filter((p) => (Number(p.views) || 0) > 0)
      .map((p) => ({
        creator: p.creator,
        platform: p.platform,
        contentType: p.contentType,
        views: Number(p.views) || 0,
        er: Number(p.engagementRate) || 0,
        interactions:
          (Number(p.likes) || 0) +
          (Number(p.comments) || 0) +
          (Number(p.shares) || 0) +
          (Number(p.saves) || 0),
        color: getPlatformMeta(p.platform).color
      }));
  }, [posts]);

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  return (
    <div className="space-y-4">
      {/* Row 1: Platform Reach + Top Engagement Rate */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.04 }}
          className="glass-card rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Views by Platform
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Combined audience reach across tracked channels
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {platformSummary.map((p) => (
                <span key={p.key} className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.platform}
                </span>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformSummary} barCategoryGap="28%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="platform"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  width={48}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)' }}
                />
                <Bar dataKey="views" name="Views" radius={[8, 8, 2, 2]}>
                  {platformSummary.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="glass-card rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Top Engagement Rate (%)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Highest-converting creators by engagement ratio
              </p>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-[#008037] dark:text-emerald-300">
              Top 6
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topPosts} layout="vertical" barCategoryGap="24%">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: tickColor, fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  width={108}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)' }}
                />
                <Bar dataKey="avgEr" name="Engagement Rate" radius={[0, 8, 8, 0]}>
                  {topPosts.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Row 2: Engagement Mix Stacked Chart + Reach vs ER Quadrant Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.16 }}
          className="glass-card rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
        >
          <div className="mb-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Engagement Composition by Channel
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Likes, Comments, Shares, and Saves depth per platform
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformSummary} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="platform"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  width={44}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="likes" name="Likes" stackId="a" fill="#008037" radius={[0, 0, 0, 0]} />
                <Bar dataKey="comments" name="Comments" stackId="a" fill="#3b82f6" />
                <Bar dataKey="shares" name="Shares" stackId="a" fill="#c8102e" />
                <Bar dataKey="saves" name="Saves" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.22 }}
          className="glass-card rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Reach vs. Engagement Efficiency Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Top-right = Viral Stars · Top-left = Boost Candidates
              </p>
            </div>
            <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold text-[#c8102e] dark:text-rose-300">
              Quadrant
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 14, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  type="number"
                  dataKey="views"
                  name="Views"
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="number"
                  dataKey="er"
                  name="ER %"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <ZAxis type="number" dataKey="interactions" range={[70, 320]} />
                <Tooltip content={<ScatterTooltip />} />
                <Scatter data={scatterPoints}>
                  {scatterPoints.map((pt, idx) => (
                    <Cell key={idx} fill={pt.color} fillOpacity={0.85} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
