import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Link2,
  Loader2,
  Zap,
  Globe,
  Plug,
  Eraser,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';
import { detectPlatform, parseUrlsFromInput } from '../lib/format.js';

const MODES = [
  { id: 'brightdata', label: 'Bright Data API', icon: ShieldCheck },
  { id: 'live', label: 'Live Edge', icon: Globe },
  { id: 'custom', label: 'Custom API', icon: Plug }
];

export default function ScrapeBar({
  mode,
  onModeChange,
  customApiUrl,
  onCustomApiUrlChange,
  brightDataConfig,
  serverHasBrightData,
  onOpenCustomize,
  onScrape,
  isScraping,
  expanded = false
}) {
  const [rawInput, setRawInput] = useState('');
  const detectedUrls = useMemo(() => parseUrlsFromInput(rawInput), [rawInput]);

  const counts = useMemo(() => {
    const c = { tiktok: 0, youtube: 0, facebook: 0, unknown: 0 };
    for (const u of detectedUrls) {
      c[detectPlatform(u)] += 1;
    }
    return c;
  }, [detectedUrls]);

  const hasBrightDataKey = Boolean(brightDataConfig?.apiKey?.trim()) || serverHasBrightData;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (detectedUrls.length === 0 || isScraping) return;
    const ok = await onScrape(detectedUrls);
    if (ok) {
      setRawInput('');
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass-card relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0d111c]/85"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border accent-soft">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Extract Metrics from Links
              </h2>
              {mode === 'brightdata' && (
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                    hasBrightDataKey
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400'
                      : 'border-amber-500/25 bg-amber-500/10 text-amber-600 hover:bg-amber-500/15 dark:text-amber-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      hasBrightDataKey ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {hasBrightDataKey ? 'Bright Data Ready' : 'Set API Key'}
                  <SlidersHorizontal className="h-2.5 w-2.5 opacity-75" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paste any TikTok, Facebook, or YouTube link — mobile share text &amp; short URLs auto-detected.
            </p>
          </div>
        </div>

        {/* Engine Switcher */}
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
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
                <Icon className={`relative z-10 h-3 w-3 ${active ? 'accent-text' : ''}`} />
                <span className="relative z-10">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom API URL field */}
      <AnimatePresence initial={false}>
        {mode === 'custom' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3">
              <input
                type="url"
                value={customApiUrl}
                onChange={(e) => onCustomApiUrlChange(e.target.value)}
                placeholder="https://your-scraper-endpoint.example.com/scrape"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-100"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="relative">
          <Link2 className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <textarea
            rows={expanded ? 5 : 2}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="https://vt.tiktok.com/...  •  https://www.facebook.com/share/v/...  •  https://youtu.be/..."
            className="w-full resize-y rounded-xl border border-slate-200/90 bg-slate-50/60 py-3 pl-10 pr-4 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 dark:border-white/10 dark:bg-[#070a12]/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-white/25 dark:focus:bg-[#090d17]"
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
              <span className="rounded-full bg-teal-500/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-teal-600 dark:text-teal-300">
                {counts.tiktok} TikTok
              </span>
            )}
            {counts.youtube > 0 && (
              <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                {counts.youtube} YouTube
              </span>
            )}
            {counts.facebook > 0 && (
              <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-blue-600 dark:text-blue-300">
                {counts.facebook} Facebook
              </span>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={detectedUrls.length === 0 || isScraping}
            className="accent-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isScraping ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Dispatching...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Scrape Views &amp; Engagement
              </>
            )}
          </motion.button>
        </div>
      </form>
    </motion.section>
  );
}
