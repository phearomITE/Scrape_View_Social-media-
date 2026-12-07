import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Link2,
  Loader2,
  Zap,
  Globe,
  FlaskConical,
  Plug
} from 'lucide-react';
import { parseUrlsFromInput } from '../lib/format.js';

const MODES = [
  { id: 'live', label: 'Live Edge', icon: Globe },
  { id: 'demo', label: 'Simulated Demo', icon: FlaskConical },
  { id: 'custom', label: 'Custom API', icon: Plug }
];

const SAMPLE_URLS = [
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://www.tiktok.com/@techpulse.kh/video/7441892301928374',
  'https://www.facebook.com/reel/1092837465192837'
].join('\n');

export default function ScrapeBar({
  mode,
  onModeChange,
  customApiUrl,
  onCustomApiUrlChange,
  onScrape,
  isScraping,
  expanded = false
}) {
  const [rawInput, setRawInput] = useState('');
  const detectedUrls = parseUrlsFromInput(rawInput);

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
      className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0e121d]/85"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Quick Batch Scraper
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paste one or more TikTok, YouTube, or Facebook URLs (up to 15 per batch)
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-white/[0.08] dark:bg-white/[0.04]">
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
                <Icon className="relative z-10 h-3 w-3" />
                <span className="relative z-10">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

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
            placeholder="https://www.tiktok.com/@creator/video/...&#10;https://www.youtube.com/watch?v=..."
            className="w-full resize-y rounded-xl border border-slate-200/90 bg-slate-50/60 py-3 pl-10 pr-4 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 dark:border-white/10 dark:bg-[#080b12]/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-[#0a0d16]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRawInput(SAMPLE_URLS)}
              className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
            >
              Load Sample URLs
            </button>
            {detectedUrls.length > 0 && (
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-full bg-indigo-500/10 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-indigo-600 dark:text-indigo-300"
              >
                {detectedUrls.length} URL{detectedUrls.length > 1 ? 's' : ''} ready
              </motion.span>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={detectedUrls.length === 0 || isScraping}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:from-indigo-400 hover:to-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isScraping ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scraping...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Scrape &amp; Track
              </>
            )}
          </motion.button>
        </div>
      </form>
    </motion.section>
  );
}
