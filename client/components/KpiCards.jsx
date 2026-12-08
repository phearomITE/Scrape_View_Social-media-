import React, { useEffect, useState } from 'react';
import { motion, animate } from 'framer-motion';
import { Eye, Heart, MessageCircle, TrendingUp, ArrowUpRight } from 'lucide-react';
import { formatCompact } from '../lib/format.js';

function AnimatedValue({ value, format = 'compact', suffix = '' }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(display, value, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest)
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  if (format === 'percent') {
    return (
      <>
        {Number(display || 0).toFixed(2)}
        {suffix}
      </>
    );
  }
  return (
    <>
      {formatCompact(Math.round(display || 0))}
      {suffix}
    </>
  );
}

export default function KpiCards({ posts }) {
  const totalViews = posts.reduce((acc, p) => acc + (Number(p.views) || 0), 0);
  const totalDeltaViews = posts.reduce((acc, p) => acc + (Number(p.lastDeltaViews) || 0), 0);
  const totalLikes = posts.reduce((acc, p) => acc + (Number(p.likes) || 0), 0);
  const totalInteractions = posts.reduce(
    (acc, p) => acc + (Number(p.comments) || 0) + (Number(p.shares) || 0) + (Number(p.saves) || 0),
    0
  );
  const avgEngagement =
    posts.length > 0
      ? posts.reduce((acc, p) => acc + (Number(p.engagementRate) || 0), 0) / posts.length
      : 0;

  const ttCount = posts.filter((p) => p.platform === 'tiktok').length;
  const ytCount = posts.filter((p) => p.platform === 'youtube').length;
  const fbCount = posts.filter((p) => p.platform === 'facebook').length;
  const avgViews = posts.length > 0 ? Math.round(totalViews / posts.length) : 0;

  const cards = [
    {
      label: 'Combined Views',
      value: totalViews,
      format: 'compact',
      icon: Eye,
      badge: totalDeltaViews > 0 ? `+${formatCompact(totalDeltaViews)} recent` : `${posts.length} tracked`,
      sub: posts.length > 0 ? `Avg ${formatCompact(avgViews)} / post` : 'Ready to track',
      topBar: 'bg-[#008037]',
      iconBg: 'bg-emerald-600/10 text-[#008037] dark:bg-emerald-500/15 dark:text-emerald-400',
      badgeBg: 'bg-emerald-600/10 text-[#008037] dark:bg-emerald-500/15 dark:text-emerald-400'
    },
    {
      label: 'Total Likes',
      value: totalLikes,
      format: 'compact',
      icon: Heart,
      badge: totalViews > 0 ? `${((totalLikes / totalViews) * 100).toFixed(1)}% like rate` : '0% like rate',
      sub: `${ttCount} TT · ${ytCount} YT · ${fbCount} FB`,
      topBar: 'bg-[#c8102e]',
      iconBg: 'bg-rose-600/10 text-[#c8102e] dark:bg-rose-500/15 dark:text-rose-400',
      badgeBg: 'bg-rose-600/10 text-[#c8102e] dark:bg-rose-500/15 dark:text-rose-400'
    },
    {
      label: 'Comments, Shares & Saves',
      value: totalInteractions,
      format: 'compact',
      icon: MessageCircle,
      badge: 'Deep engagement',
      sub: 'Across all tracked links',
      topBar: 'bg-amber-500',
      iconBg: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
      badgeBg: 'bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
    },
    {
      label: 'Avg. Engagement Rate',
      value: avgEngagement,
      format: 'percent',
      suffix: '%',
      icon: TrendingUp,
      badge: avgEngagement >= 5 ? 'High performing' : 'Steady reach',
      sub: '(Likes + Comments + Shares) / Views',
      topBar: 'bg-teal-500',
      iconBg: 'bg-teal-500/10 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400',
      badgeBg: 'bg-teal-500/10 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
    }
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.42,
              delay: idx * 0.05,
              ease: [0.22, 1, 0.36, 1]
            }}
            whileHover={{ y: -2 }}
            className="glass-card group relative overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs transition-all hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1411]/90"
          >
            <div className={`absolute inset-x-0 top-0 h-[3px] ${card.topBar} opacity-85`} />

            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                <div className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
                  <AnimatedValue
                    value={card.value}
                    format={card.format}
                    suffix={card.suffix}
                  />
                </div>
              </div>
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}
              >
                <Icon className="h-4.5 w-4.5" />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${card.badgeBg}`}>
                <ArrowUpRight className="h-3 w-3" />
                {card.badge}
              </span>
              <span className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                {card.sub}
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
