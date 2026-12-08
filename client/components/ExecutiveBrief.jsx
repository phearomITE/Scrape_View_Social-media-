import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Flame,
  Award,
  PieChart,
  AlertCircle,
  ArrowUpRight
} from 'lucide-react';
import { formatCompact, getPlatformMeta } from '../lib/format.js';

export default function ExecutiveBrief({ posts, onNavigate }) {
  const insights = useMemo(() => {
    if (!posts.length) return null;

    const totalViews = posts.reduce((s, p) => s + (Number(p.views) || 0), 0);
    const byViews = [...posts].sort((a, b) => (b.views || 0) - (a.views || 0));
    const byEr = [...posts]
      .filter((p) => (p.views || 0) > 0)
      .sort((a, b) => (b.engagementRate || 0) - (a.engagementRate || 0));

    const platformViews = { tiktok: 0, youtube: 0, facebook: 0 };
    for (const p of posts) {
      const k = (p.platform || '').toLowerCase();
      if (platformViews[k] !== undefined) platformViews[k] += Number(p.views) || 0;
    }
    const topPlatformEntry = Object.entries(platformViews).sort((a, b) => b[1] - a[1])[0];
    const topPlatformShare =
      totalViews > 0 ? Math.round((topPlatformEntry[1] / totalViews) * 100) : 0;

    const totalShares = posts.reduce((s, p) => s + (Number(p.shares) || 0), 0);
    const zeroViewCount = posts.filter((p) => (Number(p.views) || 0) === 0).length;

    return {
      topViral: byViews[0],
      topEfficient: byEr[0] || byViews[0],
      topPlatform: getPlatformMeta(topPlatformEntry[0]).label,
      topPlatformShare,
      totalShares,
      zeroViewCount
    };
  }, [posts]);

  if (!insights) return null;

  const cards = [
    {
      label: 'Top Reach Driver',
      value: insights.topViral.creator,
      detail: `${formatCompact(insights.topViral.views)} views · ${getPlatformMeta(insights.topViral.platform).label}`,
      icon: Flame,
      tone: 'text-[#c8102e] bg-rose-500/10',
      action: () => onNavigate('creators')
    },
    {
      label: 'Peak Engagement Efficiency',
      value: `${Number(insights.topEfficient.engagementRate || 0).toFixed(2)}% ER`,
      detail: `${insights.topEfficient.creator} · ${insights.topEfficient.contentType || 'Post'}`,
      icon: Award,
      tone: 'text-[#008037] bg-emerald-500/10 dark:text-emerald-400',
      action: () => onNavigate('analytics')
    },
    {
      label: 'Share of Voice Leader',
      value: `${insights.topPlatform} (${insights.topPlatformShare}%)`,
      detail: `${formatCompact(insights.totalShares)} total campaign shares`,
      icon: PieChart,
      tone: 'text-blue-600 bg-blue-500/10 dark:text-blue-400',
      action: () => onNavigate('intelligence')
    },
    {
      label: 'Analyst Data Hygiene',
      value:
        insights.zeroViewCount > 0
          ? `${insights.zeroViewCount} Non-Video / 0-View`
          : '100% View Coverage',
      detail:
        insights.zeroViewCount > 0
          ? 'Photo/text posts tracked via Likes, Comments & Shares'
          : 'All tracked posts have verified view telemetry',
      icon: AlertCircle,
      tone: 'text-amber-600 bg-amber-500/10 dark:text-amber-400',
      action: () => onNavigate('reports')
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.label}
            type="button"
            onClick={card.action}
            className="group flex items-start gap-3 rounded-2xl border border-slate-200/85 bg-white/90 p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-600/30 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1411]/90"
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {card.label}
                </span>
                <ArrowUpRight className="h-3 w-3 text-slate-300 transition group-hover:text-[#008037] dark:text-slate-600" />
              </div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-slate-900 dark:text-white">
                {card.value}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {card.detail}
              </div>
            </div>
          </button>
        );
      })}
    </motion.div>
  );
}
