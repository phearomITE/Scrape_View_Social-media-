import React, { useMemo } from 'react';
import {
  Printer,
  Download,
  Copy,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';
import { formatCompact, getPlatformMeta } from '../lib/format.js';

export default function ExecutiveReportPage({ posts, user, onExportCsv, onNotify }) {
  const report = useMemo(() => {
    const totalViews = posts.reduce((s, p) => s + (Number(p.views) || 0), 0);
    const totalLikes = posts.reduce((s, p) => s + (Number(p.likes) || 0), 0);
    const totalComments = posts.reduce((s, p) => s + (Number(p.comments) || 0), 0);
    const totalShares = posts.reduce((s, p) => s + (Number(p.shares) || 0), 0);
    const totalSaves = posts.reduce((s, p) => s + (Number(p.saves) || 0), 0);
    const totalEngagements = totalLikes + totalComments + totalShares + totalSaves;
    const weightedEr =
      totalViews > 0 ? Number(((totalEngagements / totalViews) * 100).toFixed(2)) : 0;

    const platforms = ['tiktok', 'youtube', 'facebook'].map((key) => {
      const items = posts.filter((p) => (p.platform || '').toLowerCase() === key);
      const views = items.reduce((s, p) => s + (Number(p.views) || 0), 0);
      const likes = items.reduce((s, p) => s + (Number(p.likes) || 0), 0);
      const comments = items.reduce((s, p) => s + (Number(p.comments) || 0), 0);
      const shares = items.reduce((s, p) => s + (Number(p.shares) || 0), 0);
      const saves = items.reduce((s, p) => s + (Number(p.saves) || 0), 0);
      const eng = likes + comments + shares + saves;
      return {
        key,
        label: getPlatformMeta(key).label,
        color: getPlatformMeta(key).color,
        count: items.length,
        views,
        sovPct: totalViews > 0 ? Number(((views / totalViews) * 100).toFixed(1)) : 0,
        likes,
        comments,
        shares,
        saves,
        weightedEr: views > 0 ? Number(((eng / views) * 100).toFixed(2)) : 0
      };
    });

    const topAssets = [...posts]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5);

    const bestChannelByReach = [...platforms].sort((a, b) => b.views - a.views)[0];
    const bestChannelByEr = [...platforms]
      .filter((p) => p.views > 0)
      .sort((a, b) => b.weightedEr - a.weightedEr)[0];

    const recommendations = [];
    if (bestChannelByReach && bestChannelByReach.views > 0) {
      recommendations.push(
        `Double down on ${bestChannelByReach.label}, which currently commands ${bestChannelByReach.sovPct}% of total campaign reach (${formatCompact(bestChannelByReach.views)} views).`
      );
    }
    if (bestChannelByEr && bestChannelByEr.weightedEr > 0) {
      recommendations.push(
        `${bestChannelByEr.label} delivers the strongest engagement conversion (${bestChannelByEr.weightedEr}% weighted ER) — prioritize high-engagement KOL collaborations here.`
      );
    }
    if (topAssets[0]) {
      recommendations.push(
        `Replicate creative hooks from top asset "${topAssets[0].creator}" (${formatCompact(topAssets[0].views)} views, ${Number(topAssets[0].engagementRate || 0).toFixed(2)}% ER) across secondary channels.`
      );
    }
    if (posts.some((p) => (p.views || 0) === 0 && (p.likes || 0) > 0)) {
      recommendations.push(
        `Static/Photo posts generate strong reactions without video view counts — report these separately using Total Interactions (Likes + Comments + Shares) in leadership decks.`
      );
    }

    return {
      totalViews,
      totalLikes,
      totalComments,
      totalShares,
      totalSaves,
      totalEngagements,
      weightedEr,
      platforms,
      topAssets,
      recommendations
    };
  }, [posts]);

  const handleCopyBrief = async () => {
    const today = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    const lines = [
      `CHIP MONG FOODBEV — SOCIAL INTELLIGENCE EXECUTIVE BRIEF (${today})`,
      `Prepared by: ${user?.displayName || 'Senior Analyst'} (${user?.email || ''})`,
      ``,
      `KEY METRICS (${posts.length} Tracked Assets):`,
      `• Combined Views: ${formatCompact(report.totalViews)}`,
      `• Total Engagements: ${formatCompact(report.totalEngagements)} (Likes: ${formatCompact(report.totalLikes)}, Comments: ${formatCompact(report.totalComments)}, Shares: ${formatCompact(report.totalShares)}, Saves: ${formatCompact(report.totalSaves)})`,
      `• Portfolio Weighted ER: ${report.weightedEr}%`,
      ``,
      `CHANNEL BREAKDOWN:`,
      ...report.platforms.map(
        (p) =>
          `• ${p.label}: ${p.count} posts | ${formatCompact(p.views)} views (${p.sovPct}% SOV) | ${p.weightedEr}% ER`
      ),
      ``,
      `STRATEGIC RECOMMENDATIONS:`,
      ...report.recommendations.map((r, i) => `${i + 1}. ${r}`)
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify?.('Executive Brief copied (ready for Telegram, Slack, or Email).', 'success');
    } catch {
      onNotify?.('Could not access clipboard.', 'error');
    }
  };

  const todayLabel = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="space-y-5">
      {/* Export Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Board-Ready Executive Report
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Print to PDF, copy Telegram/Email brief, or export 12-column Excel CSV
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <Copy className="h-3.5 w-3.5 text-[#008037]" />
            Copy Executive Brief
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#008037]" />
            Excel CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="accent-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1411]">
        <div className="brand-ribbon h-1.5 w-full" />
        <div className="space-y-6 p-6 sm:p-8">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5 dark:border-white/10">
            <div className="flex items-center gap-3.5">
              <img
                src={brandLogo}
                alt="Chip Mong FoodBev"
                className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
              <div>
                <div className="font-display text-lg font-extrabold text-[#008037]">
                  CHIP MONG <span className="text-[#c8102e]">FoodBev</span>
                </div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Social Media Performance &amp; KOL Intelligence Report
                </div>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500 dark:text-slate-400">
              <div className="font-bold text-slate-800 dark:text-white">{todayLabel}</div>
              <div>Prepared by: {user?.displayName || 'Senior Analyst'}</div>
              <div className="text-[11px]">{user?.email || 'Verified Session'}</div>
            </div>
          </div>

          {/* Executive KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-white/[0.04]">
              <div className="text-[11px] font-semibold text-slate-500">Tracked Assets</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {posts.length}
              </div>
            </div>
            <div className="rounded-2xl bg-emerald-50/70 p-4 dark:bg-emerald-500/10">
              <div className="text-[11px] font-semibold text-[#008037] dark:text-emerald-300">
                Combined Reach
              </div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatCompact(report.totalViews)}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-white/[0.04]">
              <div className="text-[11px] font-semibold text-slate-500">Total Engagements</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatCompact(report.totalEngagements)}
              </div>
            </div>
            <div className="rounded-2xl bg-rose-50/70 p-4 dark:bg-rose-500/10">
              <div className="text-[11px] font-semibold text-[#c8102e] dark:text-rose-300">
                Weighted ER
              </div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {report.weightedEr}%
              </div>
            </div>
          </div>

          {/* Platform Share of Voice Table */}
          <div>
            <h4 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
              1. Channel Share of Voice &amp; Efficiency
            </h4>
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/10">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03]">
                    <th className="px-4 py-2.5">Platform</th>
                    <th className="px-4 py-2.5 text-right">Posts</th>
                    <th className="px-4 py-2.5 text-right">Views</th>
                    <th className="px-4 py-2.5 text-right">SOV %</th>
                    <th className="px-4 py-2.5 text-right">Reactions</th>
                    <th className="px-4 py-2.5 text-right">Comments</th>
                    <th className="px-4 py-2.5 text-right">Shares</th>
                    <th className="px-4 py-2.5 text-right">Weighted ER</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {report.platforms.map((p) => (
                    <tr key={p.key}>
                      <td className="px-4 py-2.5 font-display font-bold text-slate-900 dark:text-white">
                        {p.label}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">{p.count}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-bold">
                        {formatCompact(p.views)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-semibold text-[#008037] dark:text-emerald-400">
                        {p.sovPct}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatCompact(p.likes)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatCompact(p.comments)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatCompact(p.shares)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-bold">
                        {p.weightedEr}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top 5 Performing Assets */}
          <div>
            <h4 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
              2. Top 5 Performing Campaign Assets
            </h4>
            <div className="space-y-2">
              {report.topAssets.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-4 py-2.5 text-xs dark:border-white/[0.08]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 font-mono-num font-bold text-slate-400">#{idx + 1}</span>
                    <span className="font-display font-bold text-slate-900 dark:text-white">
                      {item.creator}
                    </span>
                    <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {getPlatformMeta(item.platform).label} · {item.contentType || 'Video'}
                    </span>
                    <div className="mt-0.5 truncate text-[11px] text-slate-500">
                      {item.caption || item.url}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 font-mono-num">
                    <div className="text-right">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {formatCompact(item.views)}
                      </div>
                      <div className="text-[10px] text-slate-400">views</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#008037] dark:text-emerald-400">
                        {Number(item.engagementRate || 0).toFixed(2)}%
                      </div>
                      <div className="text-[10px] text-slate-400">ER</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Strategic Recommendations */}
          <div className="rounded-2xl border border-emerald-600/20 bg-emerald-50/50 p-5 dark:border-emerald-500/20 dark:bg-emerald-500/[0.07]">
            <div className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold text-[#008037] dark:text-emerald-300">
              <Sparkles className="h-4 w-4" />
              3. Senior Analyst Strategic Recommendations
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {report.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008037] dark:text-emerald-400" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
