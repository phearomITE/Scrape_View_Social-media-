export function formatCompact(num) {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}K`;
  return n.toLocaleString();
}

export function formatNumber(num) {
  return Number(num || 0).toLocaleString();
}

export function formatRelativeTime(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '—';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function formatDurationSec(ms) {
  const n = Number(ms || 0);
  if (!n || n <= 0) return '—';
  const sec = n / 1000;
  if (sec < 10) return `${sec.toFixed(1)}s`;
  return `${Math.round(sec)}s`;
}

export const PLATFORM_META = {
  tiktok: {
    label: 'TikTok',
    color: '#2dd4bf',
    accent: 'from-cyan-400 to-rose-500',
    badgeClass:
      'bg-teal-500/10 text-teal-600 dark:text-teal-300 border-teal-500/20',
    dotClass: 'bg-teal-400'
  },
  youtube: {
    label: 'YouTube',
    color: '#fb7185',
    accent: 'from-rose-500 to-red-600',
    badgeClass:
      'bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/20',
    dotClass: 'bg-rose-500'
  },
  facebook: {
    label: 'Facebook',
    color: '#60a5fa',
    accent: 'from-blue-500 to-indigo-500',
    badgeClass:
      'bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/20',
    dotClass: 'bg-blue-500'
  }
};

export function formatPostDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function getPlatformMeta(platform) {
  return (
    PLATFORM_META[(platform || '').toLowerCase()] || {
      label: platform || 'Unknown',
      color: '#94a3b8',
      accent: 'from-slate-400 to-slate-500',
      badgeClass:
        'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20',
      dotClass: 'bg-slate-400'
    }
  );
}

export const SOURCE_META = {
  brightdata: {
    label: 'Bright Data',
    className: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border-cyan-500/20'
  },
  live_html: {
    label: 'Live',
    className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20'
  },
  youtube_api_v3: {
    label: 'YT API',
    className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20'
  },
  live: {
    label: 'Live',
    className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20'
  },
  oembed_partial: {
    label: 'Partial',
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20'
  },
  opengraph_partial: {
    label: 'Partial',
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20'
  },
  partial: {
    label: 'Partial',
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20'
  },
  manual: {
    label: 'Manual',
    className: 'bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/20'
  }
};

export function detectPlatform(url) {
  const lower = String(url || '').toLowerCase();
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('youtube-nocookie.com')
  ) {
    return 'youtube';
  }
  if (
    lower.includes('facebook.com') ||
    lower.includes('fb.watch') ||
    lower.includes('fb.com') ||
    lower.includes('fb.me')
  ) {
    return 'facebook';
  }
  return 'unknown';
}

export function parseUrlsFromInput(text) {
  const raw = String(text || '');
  const matches =
    raw.match(
      /(?:https?:\/\/[^\s"'<>]+|(?:www\.|m\.|vt\.|vm\.|web\.|mbasic\.|music\.)?(?:tiktok\.com|facebook\.com|fb\.watch|fb\.com|fb\.me|youtube\.com|youtu\.be|youtube-nocookie\.com)\/[^\s"'<>]+)/gi
    ) || [];

  const seen = new Set();
  const out = [];
  for (let m of matches) {
    m = m.replace(/[),.;!?]+$/, '');
    if (!/^https?:\/\//i.test(m)) m = `https://${m}`;
    if (!seen.has(m)) {
      seen.add(m);
      out.push(m);
    }
  }
  return out;
}
