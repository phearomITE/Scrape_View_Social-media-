import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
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

export default function AnalyticsCharts({ posts, isDark }) {
  const platformSummary = useMemo(() => {
    const map = {
      tiktok: { platform: 'TikTok', key: 'tiktok', views: 0, likes: 0, count: 0, erSum: 0 },
      youtube: { platform: 'YouTube', key: 'youtube', views: 0, likes: 0, count: 0, erSum: 0 },
      facebook: { platform: 'Facebook', key: 'facebook', views: 0, likes: 0, count: 0, erSum: 0 }
    };
    for (const p of posts) {
      const k = (p.platform || '').toLowerCase();
      if (!map[k]) continue;
      map[k].views += Number(p.views) || 0;
      map[k].likes += Number(p.likes) || 0;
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
      .slice(0, 5)
      .map((p) => ({
        name: p.creator.length > 16 ? `${p.creator.slice(0, 15)}…` : p.creator,
        avgEr: Number(p.engagementRate || 0),
        views: Number(p.views || 0),
        color: getPlatformMeta(p.platform).color
      }));
  }, [posts]);

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Platform Reach */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.05 }}
        className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0e121d]/80"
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
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)' }} />
              <Bar dataKey="views" name="Views" radius={[8, 8, 2, 2]}>
                {platformSummary.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Top Engagement Rate */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.12 }}
        className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0e121d]/80"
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
          <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
            Top 5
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
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)' }} />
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
  );
}
