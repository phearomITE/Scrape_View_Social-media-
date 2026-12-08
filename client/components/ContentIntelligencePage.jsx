import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Heart,
  MessageSquare,
  Share2,
  Bookmark,
  Hash,
  Layers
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
import { formatCompact } from '../lib/format.js';

const FORMAT_COLORS = ['#008037', '#3b82f6', '#c8102e', '#f59e0b', '#8b5cf6', '#14b8a6'];

export default function ContentIntelligencePage({ posts, isDark }) {
  const funnel = useMemo(() => {
    const totals = posts.reduce(
      (acc, p) => {
        acc.views += Number(p.views) || 0;
        acc.likes += Number(p.likes) || 0;
        acc.comments += Number(p.comments) || 0;
        acc.shares += Number(p.shares) || 0;
        acc.saves += Number(p.saves) || 0;
        return acc;
      },
      { views: 0, likes: 0, comments: 0, shares: 0, saves: 0 }
    );
    return {
      likeToView: totals.views > 0 ? ((totals.likes / totals.views) * 100).toFixed(2) : '0.00',
      commentPer100Likes:
        totals.likes > 0 ? ((totals.comments / totals.likes) * 100).toFixed(1) : '0.0',
      sharesPer1kViews:
        totals.views > 0 ? ((totals.shares / totals.views) * 1000).toFixed(2) : '0.00',
      savesPer1kViews:
        totals.views > 0 ? ((totals.saves / totals.views) * 1000).toFixed(2) : '0.00'
    };
  }, [posts]);

  const formats = useMemo(() => {
    const map = new Map();
    for (const p of posts) {
      const fmt = (p.contentType || 'Video').trim();
      if (!map.has(fmt)) {
        map.set(fmt, {
          format: fmt,
          count: 0,
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0,
          saves: 0
        });
      }
      const item = map.get(fmt);
      item.count += 1;
      item.views += Number(p.views) || 0;
      item.likes += Number(p.likes) || 0;
      item.comments += Number(p.comments) || 0;
      item.shares += Number(p.shares) || 0;
      item.saves += Number(p.saves) || 0;
    }
    const totalPosts = Math.max(1, posts.length);
    return Array.from(map.values())
      .map((item, idx) => {
        const eng = item.likes + item.comments + item.shares + item.saves;
        return {
          ...item,
          sharePct: Math.round((item.count / totalPosts) * 100),
          avgViews: Math.round(item.views / Math.max(1, item.count)),
          avgEng: Math.round(eng / Math.max(1, item.count)),
          weightedEr: item.views > 0 ? Number(((eng / item.views) * 100).toFixed(2)) : 0,
          color: FORMAT_COLORS[idx % FORMAT_COLORS.length]
        };
      })
      .sort((a, b) => b.views - a.views);
  }, [posts]);

  const hashtags = useMemo(() => {
    const map = new Map();
    const tagRe = /#([\p{L}\p{N}_]+)/gu;
    for (const p of posts) {
      const text = String(p.caption || '');
      const seen = new Set();
      let m;
      while ((m = tagRe.exec(text)) !== null) {
        const tag = `#${m[1]}`.toLowerCase();
        if (seen.has(tag)) continue;
        seen.add(tag);
        if (!map.has(tag)) {
          map.set(tag, { tag, posts: 0, views: 0, erSum: 0 });
        }
        const entry = map.get(tag);
        entry.posts += 1;
        entry.views += Number(p.views) || 0;
        entry.erSum += Number(p.engagementRate) || 0;
      }
    }
    return Array.from(map.values())
      .map((h) => ({
        ...h,
        avgEr: Number((h.erSum / Math.max(1, h.posts)).toFixed(2))
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 14);
  }, [posts]);

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  const diagnosticCards = [
    {
      title: 'Like-to-View Ratio',
      value: `${funnel.likeToView}%`,
      note: 'Benchmark: >3.5% indicates strong creative hook',
      icon: Heart,
      color: 'text-[#c8102e] bg-rose-500/10'
    },
    {
      title: 'Conversation Depth',
      value: `${funnel.commentPer100Likes}`,
      note: 'Comments per 100 Likes (community resonance)',
      icon: MessageSquare,
      color: 'text-blue-600 bg-blue-500/10 dark:text-blue-400'
    },
    {
      title: 'Virality Amplification',
      value: `${funnel.sharesPer1kViews}`,
      note: 'Shares per 1,000 Views (organic word-of-mouth)',
      icon: Share2,
      color: 'text-[#008037] bg-emerald-500/10 dark:text-emerald-400'
    },
    {
      title: 'Revisit / Save Intent',
      value: `${funnel.savesPer1kViews}`,
      note: 'Saves per 1,000 Views (high-intent utility)',
      icon: Bookmark,
      color: 'text-amber-600 bg-amber-500/10 dark:text-amber-400'
    }
  ];

  return (
    <div className="space-y-5">
      {/* Engagement Quality Diagnostics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {diagnosticCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {c.title}
                </span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${c.color}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {c.value}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{c.note}</p>
            </div>
          );
        })}
      </div>

      {/* Format Benchmark Chart + Table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90 lg:col-span-2"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Avg Views by Content Format
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Video vs Reel vs Photo Post efficiency
              </p>
            </div>
            <Layers className="h-4 w-4 text-[#008037]" />
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formats} barCategoryGap="28%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="format"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  width={46}
                />
                <Tooltip
                  formatter={(v) => [formatCompact(v), 'Avg Views / Post']}
                  contentStyle={{
                    backgroundColor: isDark ? '#0e121d' : '#ffffff',
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0',
                    borderRadius: 12,
                    fontSize: 12
                  }}
                />
                <Bar dataKey="avgViews" radius={[8, 8, 2, 2]}>
                  {formats.map((f, idx) => (
                    <Cell key={idx} fill={f.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90 lg:col-span-3">
          <div className="border-b border-slate-200/80 p-4 dark:border-white/[0.08]">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Content Format Benchmark Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compare reach, average engagement, and format share across all tracked assets
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/70 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-slate-400">
                  <th className="px-4 py-3">Format</th>
                  <th className="px-4 py-3 text-right">Posts</th>
                  <th className="px-4 py-3 text-right">Mix %</th>
                  <th className="px-4 py-3 text-right">Total Views</th>
                  <th className="px-4 py-3 text-right">Avg Views</th>
                  <th className="px-4 py-3 text-right">Avg Eng.</th>
                  <th className="px-4 py-3 text-right">Weighted ER</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {formats.map((f) => (
                  <tr key={f.format} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-display font-bold text-slate-900 dark:text-white">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: f.color }}
                        />
                        {f.format}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">{f.count}</td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-500">
                      {f.sharePct}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900 dark:text-white">
                      {formatCompact(f.views)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">
                      {formatCompact(f.avgViews)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">
                      {formatCompact(f.avgEng)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#008037] dark:text-emerald-400">
                      {f.weightedEr.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Hashtag & Topic Signal Miner */}
      <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Hashtag &amp; Topic Signal Miner (Khmer + English)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically extracted hashtags ranked by combined reach and engagement rate
            </p>
          </div>
          <Hash className="h-4 w-4 text-[#008037]" />
        </div>

        {hashtags.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-white/10">
            No hashtags detected in currently tracked captions. As you scrape posts with `#tags`, top performing topics will appear here.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {hashtags.map((h) => (
              <div
                key={h.tag}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <div className="truncate font-display text-xs font-bold text-[#008037] dark:text-emerald-400">
                    {h.tag}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {h.posts} post{h.posts > 1 ? 's' : ''}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {formatCompact(h.views)} views
                  </div>
                  <div className="text-[10px] font-semibold text-teal-600 dark:text-teal-400">
                    {h.avgEr.toFixed(2)}% avg ER
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
