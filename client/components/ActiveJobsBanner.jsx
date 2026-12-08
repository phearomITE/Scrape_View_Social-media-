import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Radio, X } from 'lucide-react';
import { getPlatformMeta } from '../lib/format.js';

export default function ActiveJobsBanner({ jobs, onCancelJob }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!jobs || jobs.length === 0) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [jobs]);

  return (
    <AnimatePresence>
      {jobs && jobs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -8, height: 0 }}
          className="overflow-hidden"
        >
          <div className="glass-card flex flex-col gap-2.5 rounded-2xl border border-cyan-500/25 bg-cyan-500/[0.06] px-4 py-3.5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-500">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Radio className="h-3.5 w-3.5 text-cyan-500 animate-pulse" />
                  Live Collection in Progress
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Polling automatically every 4s — rows will appear in your table as soon as ready.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {jobs.map((job) => {
                const meta = getPlatformMeta(job.platform);
                const elapsed = Math.max(0, Math.floor((now - job.startedAt) / 1000));
                return (
                  <span
                    key={job.snapshotId}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono-num text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full animate-pulse ${meta.dotClass}`} />
                    {meta.label} ({job.count}) · {elapsed}s
                    {onCancelJob && (
                      <button
                        type="button"
                        onClick={() => onCancelJob(job.snapshotId)}
                        title="Cancel polling this job"
                        className="ml-1 rounded-full p-0.5 opacity-70 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
