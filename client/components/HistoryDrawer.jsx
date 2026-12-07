import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, ExternalLink, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip
} from 'recharts';
import { fetchPostHistory } from '../lib/api.js';
import { formatCompact, formatNumber, getPlatformMeta } from '../lib/format.js';

export default function HistoryDrawer({ post, onClose, isDark }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!post) return;
    let cancelled = false;
    setLoading(true);
    fetchPostHistory(post.id)
      .then((res) => {
        if (!cancelled) setHistory(res.history || []);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [post]);

  const chartData = [...history].reverse().map((h) => ({
    time: new Date(h.scraped_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    views: Number(h.views || 0),
    likes: Number(h.likes || 0)
  }));

  const pMeta = post ? getPlatformMeta(post.platform) : null;

  return (
    <AnimatePresence>
      {post && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0c101b]"
          >
            <div className="flex items-start justify-between border-b border-slate-200/80 p-5 dark:border-white/[0.07]">
              <div className="min-w-0 pr-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${pMeta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dotClass}`} />
                  {pMeta.label} · {post.contentType}
                </span>
                <h3 className="mt-2 truncate font-display text-base font-bold text-slate-900 dark:text-white">
                  {post.creator}
                </h3>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {post.caption}
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Current Snapshot */}
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Views', value: formatCompact(post.views) },
                  { label: 'Likes', value: formatCompact(post.likes) },
                  { label: 'ER %', value: `${Number(post.engagementRate || 0).toFixed(2)}%` }
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]"
                  >
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {stat.label}
                    </div>
                    <div className="mt-1 font-mono-num text-base font-bold text-slate-900 dark:text-white">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Trend Chart */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                    Views Growth History
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {history.length} snapshot{history.length === 1 ? '' : 's'}
                  </span>
                </div>

                {loading ? (
                  <div className="flex h-40 items-center justify-center text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                ) : chartData.length > 0 ? (
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="historyViewsGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="time"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 10 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatCompact(v)}
                          tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 10 }}
                          width={42}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0e121d' : '#ffffff',
                            border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0',
                            borderRadius: '12px',
                            fontSize: '12px'
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="views"
                          stroke="#6366f1"
                          strokeWidth={2}
                          fill="url(#historyViewsGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-8 text-center text-xs text-slate-400">
                    Refresh this post to start building a historical growth curve.
                  </p>
                )}
              </div>

              {/* Snapshot Log */}
              <div>
                <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Clock className="h-3.5 w-3.5 text-indigo-500" />
                  Recorded Snapshots
                </h4>
                <div className="space-y-2">
                  {history.length === 0 && !loading && (
                    <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400 dark:border-white/10">
                      No historical snapshots logged yet.
                    </div>
                  )}
                  {history.map((snap) => (
                    <div
                      key={snap.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-xs dark:border-white/[0.06] dark:bg-white/[0.025]"
                    >
                      <div>
                        <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                          {formatNumber(snap.views)} views
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {new Date(snap.scraped_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div className="text-slate-700 dark:text-slate-300">
                          {formatCompact(snap.likes)} likes
                        </div>
                        <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          {Number(snap.engagement_rate || 0).toFixed(2)}% ER
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200/80 p-4 dark:border-white/[0.07]">
              <a
                href={post.url}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Original Post
              </a>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
