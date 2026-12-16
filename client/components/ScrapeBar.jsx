import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Link2,
  Loader2,
  Zap,
  Globe,
  Eraser,
  SlidersHorizontal
} from 'lucide-react';
import { detectPlatform, parseUrlsFromInput } from '../lib/format.js';

const PLATFORM_MODES = [
  { id: 'all', label: 'All Platforms', dot: null },
  { id: 'tiktok', label: 'TikTok', dot: 'bg-teal-500' },
  { id: 'youtube', label: 'YouTube', dot: 'bg-[#c8102e]' },
  { id: 'facebook', label: 'Facebook', dot: 'bg-blue-500' }
];

const PLACEHOLDERS = {
  all: 'https://vt.tiktok.com/...  •  https://www.facebook.com/share/v/...  •  https://youtu.be/...',
  tiktok: 'Paste TikTok video or photo links (1–2s Fast Scrape) — https://vt.tiktok.com/...',
  youtube: 'Paste YouTube video or Shorts links — https://youtu.be/...  •  https://www.youtube.com/watch?v=...',
  facebook: 'Paste Facebook Reel, Video, or Photo Post links — https://www.facebook.com/share/...'
};

const HINTS = {
  all: 'Smart Fast Mode: TikTok scrapes in 1–2s (0 credits) · YouTube & Facebook in 1–3s via ScrapeCreators',
  tiktok: 'Fast TikTok Mode: 1–2s direct extraction (auto-fallback to ScrapeCreators / Bright Data if restricted)',
  youtube: 'YouTube Mode: 1–2s extraction of Views, Reactions, Comments & Channel Name for Videos and Shorts',
  facebook: 'Facebook Mode: 1–3s extraction of Reactions, Views, Comments & Shares via ScrapeCreators'
};

export default function ScrapeBar({
  mode,
  onModeChange,
  brightDataConfig,
  serverHasBrightData,
  onOpenCustomize,
  onScrape,
  isScraping,
  expanded = false
}) {
  const [rawInput, setRawInput] = useState('');
  const detectedUrls = useMemo(() => parseUrlsFromInput(rawInput), [rawInput]);

  const activeMode = PLATFORM_MODES.some((m) => m.id === mode) ? mode : 'all';

  const counts = useMemo(() => {
    const c = { tiktok: 0, youtube: 0, facebook: 0, unknown: 0 };
    for (const u of detectedUrls) {
      c[detectPlatform(u)] += 1;
    }
    return c;
  }, [detectedUrls]);

  const targetUrls = useMemo(() => {
    if (activeMode === 'all') return detectedUrls;
    return detectedUrls.filter((u) => detectPlatform(u) === activeMode);
  }, [detectedUrls, activeMode]);

  const skippedCount = detectedUrls.length - targetUrls.length;
  const hasBrightDataKey = Boolean(brightDataConfig?.apiKey?.trim()) || serverHasBrightData;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (targetUrls.length === 0 || isScraping) return;
    const ok = await onScrape(targetUrls);
    if (ok) {
      setRawInput('');
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass-card relative overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border accent-soft">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Extract Campaign Metrics
              </h2>
              <button
                type="button"
                onClick={onOpenCustomize}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                  hasBrightDataKey
                    ? 'border-emerald-600/25 bg-emerald-600/10 text-[#008037] hover:bg-emerald-600/15 dark:text-emerald-400'
                    : 'border-amber-500/25 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasBrightDataKey ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
                {hasBrightDataKey ? 'Smart Fast Active' : 'Live Edge Active'}
                <SlidersHorizontal className="h-2.5 w-2.5 opacity-75" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {HINTS[activeMode]}
            </p>
          </div>
        </div>

        {/* Platform Selector */}
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
          {PLATFORM_MODES.map((m) => {
            const active = activeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onModeChange(m.id)}
                className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="scrape-mode-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-white/10"
                  />
                )}
                {m.dot ? (
                  <span className={`relative z-10 h-2 w-2 rounded-full ${m.dot}`} />
                ) : (
                  <Globe className={`relative z-10 h-3 w-3 ${active ? 'accent-text' : ''}`} />
                )}
                <span className="relative z-10">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
        <div className="relative">
          <Link2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <textarea
            rows={expanded ? 3 : 2}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={PLACEHOLDERS[activeMode]}
            className="w-full resize-y rounded-xl border border-slate-200/90 bg-slate-50/70 py-3 pl-10 pr-4 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 transition focus:border-[#008037] focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/15 dark:border-white/10 dark:bg-[#070c0a]/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500/50 dark:focus:bg-[#09110d]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {rawInput.trim() ? (
              <button
                type="button"
                onClick={() => setRawInput('')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
              >
                <Eraser className="h-3 w-3" />
                Clear input
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Supports all TikTok, Facebook (Reels/Share/Watch/Posts) &amp; YouTube (Videos/Shorts/Live) links
              </span>
            )}

            {counts.tiktok > 0 && (
              <span className="rounded-full bg-teal-500/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {counts.tiktok} TikTok
              </span>
            )}
            {counts.youtube > 0 && (
              <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-[#c8102e] dark:text-rose-300">
                {counts.youtube} YouTube
              </span>
            )}
            {counts.facebook > 0 && (
              <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-blue-600 dark:text-blue-300">
                {counts.facebook} Facebook
              </span>
            )}

            {skippedCount > 0 && (
              <button
                type="button"
                onClick={() => onModeChange('all')}
                className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
              >
                {skippedCount} other platform link{skippedCount > 1 ? 's' : ''} — Switch to All Platforms
              </button>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={targetUrls.length === 0 || isScraping}
            className="accent-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isScraping ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Extracting...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                {activeMode === 'all'
                  ? 'Scrape Views & Engagement'
                  : `Scrape ${PLATFORM_MODES.find((m) => m.id === activeMode)?.label || ''}`}
              </>
            )}
          </motion.button>
        </div>
      </form>
    </motion.section>
  );
}
