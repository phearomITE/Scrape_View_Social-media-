import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Plus,
  Play,
  Trash2,
  Power,
  Loader2,
  CalendarClock,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { formatRelativeTime } from '../lib/format.js';

const PLATFORM_OPTIONS = [
  { id: 'all', label: 'All Platforms' },
  { id: 'tiktok', label: 'TikTok (Fast 1s)' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' }
];

const INTERVAL_OPTIONS = [
  { value: 30, label: 'Every 30 minutes' },
  { value: 60, label: 'Every 1 hour' },
  { value: 180, label: 'Every 3 hours' },
  { value: 360, label: 'Every 6 hours' },
  { value: 720, label: 'Every 12 hours' },
  { value: 1440, label: 'Every 24 hours' }
];

const QUICK_PRESETS = [
  { name: 'Morning 08:00 Check', scheduleType: 'daily', timeOfDay: '08:00', platform: 'all' },
  { name: 'Midday 12:00 Pulse', scheduleType: 'daily', timeOfDay: '12:00', platform: 'tiktok' },
  { name: 'Evening 18:00 Report', scheduleType: 'daily', timeOfDay: '18:00', platform: 'all' },
  { name: 'Every 6 Hours (TikTok)', scheduleType: 'interval', intervalMinutes: 360, platform: 'tiktok' }
];

function formatNextRun(iso) {
  if (!iso) return 'Not scheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function describeSchedule(s) {
  if (s.scheduleType === 'interval') {
    const mins = Number(s.intervalMinutes || 360);
    if (mins < 60) return `Every ${mins} min`;
    const hrs = mins / 60;
    return `Every ${hrs} hour${hrs === 1 ? '' : 's'}`;
  }
  return `Daily at ${s.timeOfDay || '08:00'}`;
}

export default function AutoSchedulesPage({
  schedules = [],
  loading = false,
  runningId = null,
  onCreateSchedule,
  onToggleSchedule,
  onRunNow,
  onDeleteSchedule
}) {
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('all');
  const [scheduleType, setScheduleType] = useState('daily');
  const [timeOfDay, setTimeOfDay] = useState('08:00');
  const [intervalMinutes, setIntervalMinutes] = useState(360);
  const [creating, setCreating] = useState(false);

  const tzOffsetMinutes = -new Date().getTimezoneOffset();

  const handleAdd = async (e) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const label =
        name.trim() ||
        (scheduleType === 'daily'
          ? `Daily ${timeOfDay} (${platform === 'all' ? 'All' : platform})`
          : `Every ${intervalMinutes >= 60 ? `${intervalMinutes / 60}h` : `${intervalMinutes}m`}`);
      const ok = await onCreateSchedule({
        name: label,
        platform,
        scheduleType,
        timeOfDay,
        intervalMinutes: Number(intervalMinutes),
        tzOffsetMinutes,
        enabled: true
      });
      if (ok) {
        setName('');
      }
    } finally {
      setCreating(false);
    }
  };

  const handlePreset = async (preset) => {
    if (creating) return;
    setCreating(true);
    try {
      await onCreateSchedule({
        ...preset,
        intervalMinutes: preset.intervalMinutes || 360,
        timeOfDay: preset.timeOfDay || '08:00',
        tzOffsetMinutes,
        enabled: true
      });
    } finally {
      setCreating(false);
    }
  };

  const activeCount = schedules.filter((s) => s.enabled).length;

  return (
    <div className="space-y-5">
      {/* Create New Schedule Card */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border accent-soft">
              <CalendarClock className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Add Auto-Refresh Schedule
                </h2>
                <span className="rounded-full bg-emerald-600/10 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#008037] dark:text-emerald-300">
                  {activeCount} Active
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Set multiple automatic refresh times (saved in Cloudflare D1 + runs automatically on schedule).
              </p>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                disabled={creating}
                onClick={() => handlePreset(p)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-slate-50/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-600/30 hover:bg-emerald-50 hover:text-[#008037] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-emerald-500/10"
              >
                <Sparkles className="h-3 w-3 text-[#008037] dark:text-emerald-400" />
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleAdd} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Schedule Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morning 08:00 Refresh"
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#008037] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Platform Scope
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-[#131826] dark:text-slate-100"
            >
              {PLATFORM_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Frequency Type
            </label>
            <select
              value={scheduleType}
              onChange={(e) => setScheduleType(e.target.value)}
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-[#131826] dark:text-slate-100"
            >
              <option value="daily">Daily at Time</option>
              <option value="interval">Repeat Interval</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {scheduleType === 'daily' ? 'Time (Local)' : 'Repeat Every'}
            </label>
            {scheduleType === 'daily' ? (
              <input
                type="time"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 font-mono-num text-xs font-semibold text-slate-800 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
              />
            ) : (
              <select
                value={intervalMinutes}
                onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#008037] focus:outline-none dark:border-white/10 dark:bg-[#131826] dark:text-slate-100"
              >
                {INTERVAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="accent-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Add Schedule
            </button>
          </div>
        </form>
      </motion.section>

      {/* Active & Saved Schedules List */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-card rounded-2xl border border-slate-200/85 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0d1411]/90"
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-white/[0.07]">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Your Configured Schedules ({schedules.length})
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Smart Fast Mode: TikTok 1s (0 credits) · YouTube &amp; Facebook via Bright Data
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2].map((n) => (
              <div key={n} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.04]" />
            ))}
          </div>
        ) : schedules.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/[0.05]">
              <Clock className="h-5 w-5" />
            </div>
            <h4 className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
              No auto-refresh schedules yet
            </h4>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Add one or more schedules above (for example: 08:00 Morning, 12:00 Midday, and 18:00 Evening) to automatically refresh your tracked posts.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            <AnimatePresence initial={false}>
              {schedules.map((sch) => {
                const isRunning = runningId === sch.id;
                const platLabel =
                  PLATFORM_OPTIONS.find((p) => p.id === sch.platform)?.label || 'All Platforms';

                return (
                  <motion.div
                    key={sch.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/70 dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            sch.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {sch.name}
                        </span>
                        <span className="rounded-lg border border-slate-200 bg-slate-100/80 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200">
                          {describeSchedule(sch)}
                        </span>
                        <span className="rounded-lg border border-emerald-600/20 bg-emerald-600/10 px-2 py-0.5 text-[11px] font-semibold text-[#008037] dark:text-emerald-300">
                          {platLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          Next run:{' '}
                          <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                            {sch.enabled ? formatNextRun(sch.nextRunAt) : 'Paused'}
                          </strong>
                        </span>
                        {sch.lastRunAt && (
                          <span>
                            Last run:{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {formatRelativeTime(sch.lastRunAt)}
                            </strong>
                          </span>
                        )}
                        {sch.lastStatus && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            {sch.lastStatus}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => onRunNow(sch)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/25 bg-emerald-600/10 px-3 py-1.5 text-xs font-semibold text-[#008037] transition hover:bg-emerald-600/20 disabled:opacity-50 dark:text-emerald-300"
                      >
                        {isRunning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        Run Now
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSchedule(sch)}
                        title={sch.enabled ? 'Pause schedule' : 'Enable schedule'}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          sch.enabled
                            ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {sch.enabled ? 'Active' : 'Paused'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(sch)}
                        title="Delete schedule"
                        className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-1.5 text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </motion.section>
    </div>
  );
}
