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
  KeyRound,
  ChevronDown,
  ExternalLink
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
  onBrightDataConfigChange,
  serverHasBrightData,
  onScrape,
  isScraping,
  expanded = false
}) {
  const [rawInput, setRawInput] = useState('');
  const [showAdvancedIds, setShowAdvancedIds] = useState(false);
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
      className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0e121d]/85"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Extract Metrics from Links
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paste public TikTok, YouTube, or Facebook URLs (one per line). Saved directly to Cloudflare D1.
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
                <Icon className="relative z-10 h-3 w-3" />
                <span className="relative z-10">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bright Data Config Panel */}
      <AnimatePresence initial={false}>
        {mode === 'brightdata' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3.5 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-3.5 dark:bg-cyan-500/[0.06]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <ShieldCheck className="h-4 w-4 text-cyan-500" />
                  Bright Data Web Scraper API
                  <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">
                    5,000 free/mo · Proxies &amp; Unblocking
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {hasBrightDataKey ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {serverHasBrightData && !brightDataConfig?.apiKey
                        ? 'Server Secret Active'
                        : 'API Token Ready'}
                    </span>
                  ) : (
                    <a
                      href="https://brightdata.com/products/web-scraper/social-media-scrape"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
                    >
                      Get Free API Key
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    value={brightDataConfig?.apiKey || ''}
                    onChange={(e) =>
                      onBrightDataConfigChange({
                        ...brightDataConfig,
                        apiKey: e.target.value
                      })
                    }
                    placeholder={
                      serverHasBrightData
                        ? 'Using Cloudflare Worker BRIGHTDATA_API_KEY secret (or paste override token)'
                        : 'Paste your Bright Data API Bearer Token here...'
                    }
                    className="w-full rounded-xl border border-slate-200/90 bg-white/90 py-2 pl-9 pr-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-white/10 dark:bg-[#080b12]/90 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedIds((v) => !v)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                >
                  Dataset IDs
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showAdvancedIds ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showAdvancedIds && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        { key: 'tiktok', label: 'TikTok Posts', placeholder: 'gd_lu702nij2f790tmv9h' },
                        { key: 'facebook_reel', label: 'Facebook Reels', placeholder: 'gd_lyclm3ey2q6rww027t' },
                        { key: 'facebook_post', label: 'Facebook Posts', placeholder: 'gd_lyclm1571iy3mv57zw' },
                        { key: 'youtube', label: 'YouTube Videos', placeholder: 'gd_lk56epmy2i5g7lzu0k' }
                      ].map((ds) => (
                        <label key={ds.key} className="block">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {ds.label}
                          </span>
                          <input
                            type="text"
                            value={brightDataConfig?.datasets?.[ds.key] || ''}
                            onChange={(e) =>
                              onBrightDataConfigChange({
                                ...brightDataConfig,
                                datasets: {
                                  ...(brightDataConfig?.datasets || {}),
                                  [ds.key]: e.target.value
                                }
                              })
                            }
                            placeholder={ds.placeholder}
                            className="mt-1 w-full rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-white/10 dark:bg-[#080b12] dark:text-slate-200"
                          />
                        </label>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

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
            placeholder="Paste public TikTok, YouTube, or Facebook URLs (one per line)..."
            className="w-full resize-y rounded-xl border border-slate-200/90 bg-slate-50/60 py-3 pl-10 pr-4 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 dark:border-white/10 dark:bg-[#080b12]/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-[#0a0d16]"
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
                Supports tiktok.com, facebook.com, fb.watch, youtube.com, youtu.be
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
                Scrape Views &amp; Engagement
              </>
            )}
          </motion.button>
        </div>
      </form>
    </motion.section>
  );
}
