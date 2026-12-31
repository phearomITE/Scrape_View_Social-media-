/**
 * SocialPulse Edge Scraper Engine
 * Extracts public views, likes, comments, shares, saves, creator & caption
 * from TikTok, YouTube, and Facebook public URLs on Cloudflare Workers.
 */

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function calculateEngagementRate({ views = 0, likes = 0, comments = 0, shares = 0 }) {
  const v = Number(views) || 0;
  if (v <= 0) return 0;
  const totalEng = (Number(likes) || 0) + (Number(comments) || 0) + (Number(shares) || 0);
  return Number(((totalEng / v) * 100).toFixed(2));
}

export function classifyUrl(rawUrl, { includeInstagram = false } = {}) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  let normalizedUrl = trimmed;
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase();

    if (includeInstagram && ['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(host) &&
        /^\/(?:reel|reels|p|tv|share(?:\/(?:reel|reels|p))?)\/[\w-]+\/?$/.test(parsed.pathname)) {
      return { valid: true, platform: 'instagram', url: parsed.href, parsed };
    }

    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
      return { valid: true, platform: 'tiktok', url: normalizedUrl, parsed };
    }
    if (
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.watch' ||
      host.endsWith('.fb.watch') ||
      host === 'fb.com' ||
      host.endsWith('.fb.com') ||
      host === 'fb.me' ||
      host.endsWith('.fb.me')
    ) {
      return { valid: true, platform: 'facebook', url: normalizedUrl, parsed };
    }
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host.endsWith('.youtu.be') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      return { valid: true, platform: 'youtube', url: normalizedUrl, parsed };
    }
    return { valid: false, platform: 'unknown', url: normalizedUrl };
  } catch {
    return { valid: false, platform: 'invalid', url: trimmed };
  }
}

export function parseCompactNumber(raw) {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const str = String(raw).trim().replace(/,/g, '').toUpperCase();
  const match = str.match(/([\d.]+)\s*([KMB])?/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  if (Number.isNaN(num)) return 0;
  const suffix = match[2];
  if (suffix === 'B') return Math.round(num * 1_000_000_000);
  if (suffix === 'M') return Math.round(num * 1_000_000);
  if (suffix === 'K') return Math.round(num * 1_000);
  return Math.round(num);
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/\\u0026/g, '&')
    .replace(/\\n/g, ' ')
    .trim();
}

function normalizePostedAt(raw) {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw > 1e9 ? raw * 1000 : 0;
    if (!ms) return '';
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d{9,13}$/.test(str)) {
    const n = Number(str);
    const ms = n > 1e12 ? n : n * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function extractMetaContent(html, propertyOrName) {
  const escaped = propertyOrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function extractYouTubeVideoId(parsedUrl) {
  const host = parsedUrl.hostname.toLowerCase();
  const parts = parsedUrl.pathname.split('/').filter(Boolean);
  if (host.includes('youtu.be') && parts[0]) return parts[0];
  if (parsedUrl.searchParams.get('v')) return parsedUrl.searchParams.get('v');
  const idx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live' || p === 'v');
  if (idx !== -1 && parts[idx + 1]) return parts[idx + 1];
  return null;
}

function deterministicHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function makeStableId(platform, url) {
  const prefix = platform === 'tiktok' ? 'tt' : platform === 'facebook' ? 'fb' : 'yt';
  const idMatch =
    url.match(/(?:video|photo|reel|reels|videos|posts|shorts|live|embed|share\/[vrp])\/([A-Za-z0-9_-]{6,})/i) ||
    url.match(/[?&](?:v|fbid|story_fbid)=([A-Za-z0-9_-]{6,})/i);
  if (idMatch) {
    return `${prefix}_${idMatch[1].slice(0, 16)}`;
  }
  return `${prefix}_${deterministicHash(url)}`;
}

async function safeFetch(url, options = {}, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: 'follow',
      ...options,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// YOUTUBE SCRAPER (Public HTML + Optional Data API v3 + oEmbed Fallback)
// ============================================================================
export function parseYouTubeHtml(html, url) {
  const isShort = url.toLowerCase().includes('/shorts/');
  let creator = '';
  let caption = '';
  let views = 0;
  let likes = 0;
  let comments = 0;

  // 1. Parse ytInitialPlayerResponse fields via targeted regexes (fast & memory-safe on Workers)
  const viewMatch =
    html.match(/"viewCount"\s*:\s*"(\d+)"/) ||
    html.match(/<meta\s+itemprop="interactionCount"\s+content="(\d+)"/i);
  if (viewMatch) views = Number(viewMatch[1]) || 0;

  const authorMatch = html.match(/"author"\s*:\s*"([^"]+)"/);
  if (authorMatch) creator = decodeHtmlEntities(authorMatch[1]);

  const titleMatch = html.match(/"videoDetails"\s*:\s*\{[^]*?"title"\s*:\s*"((?:[^"\\]|\\.)+)"/);
  if (titleMatch) {
    try {
      caption = JSON.parse(`"${titleMatch[1]}"`);
    } catch {
      caption = decodeHtmlEntities(titleMatch[1]);
    }
  }
  if (!caption) {
    caption = extractMetaContent(html, 'og:title') || extractMetaContent(html, 'title');
  }

  // 2. Likes from ytInitialData (factoidRenderer / likeCount / accessibilityLabel)
  const likeNumericMatch =
    html.match(/"likeCount"\s*:\s*(\d+)/) ||
    html.match(/"likeCountWithLike"\s*:\s*"([\d,.KMB]+)"/i) ||
    html.match(/"toggledText"\s*:\s*\{\s*"accessibility"\s*:\s*\{\s*"accessibilityData"\s*:\s*\{\s*"label"\s*:\s*"([\d,.KMB]+)\s*likes/i) ||
    html.match(/like this video along with ([\d,]+) other/i) ||
    html.match(/"label"\s*:\s*"([\d,]+)\s+likes"/i);
  if (likeNumericMatch) {
    likes = parseCompactNumber(likeNumericMatch[1]);
  }

  // 3. Comments from engagementPanels / commentCount
  const commentMatch =
    html.match(/"commentCount"\s*:\s*\{\s*"simpleText"\s*:\s*"([\d,.KMB]+)"/i) ||
    html.match(/"commentsHeaderRenderer"[^]*?"countText"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([\d,.KMB]+)"/i) ||
    html.match(/"contextualInfo"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([\d,.KMB]+)"/i);
  if (commentMatch) {
    comments = parseCompactNumber(commentMatch[1]);
  }

  const dateMatch =
    html.match(/"publishDate"\s*:\s*"([^"]+)"/i) ||
    html.match(/"uploadDate"\s*:\s*"([^"]+)"/i) ||
    html.match(/<meta\s+itemprop="datePublished"\s+content="([^"]+)"/i) ||
    html.match(/<meta\s+itemprop="uploadDate"\s+content="([^"]+)"/i);
  const postedAt = dateMatch ? normalizePostedAt(dateMatch[1]) : '';

  return {
    contentType: isShort ? 'Short' : 'Video',
    creator,
    caption,
    views,
    likes,
    comments,
    shares: 0,
    saves: 0,
    postedAt
  };
}

async function scrapeYouTube(classified, env = {}) {
  const { url, parsed } = classified;
  const videoId = extractYouTubeVideoId(parsed);
  const isShort = url.toLowerCase().includes('/shorts/');
  const canonicalUrl = videoId
    ? isShort
      ? `https://www.youtube.com/shorts/${videoId}`
      : `https://www.youtube.com/watch?v=${videoId}`
    : url;

  // Optional: If user configured YOUTUBE_API_KEY secret in Cloudflare Workers, use official API first
  if (env.YOUTUBE_API_KEY && videoId) {
    try {
      const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
        videoId
      )}&key=${encodeURIComponent(env.YOUTUBE_API_KEY)}`;
      const res = await safeFetch(apiUrl);
      if (res.ok) {
        const data = await res.json();
        const item = data?.items?.[0];
        if (item) {
          const views = Number(item.statistics?.viewCount || 0);
          const likes = Number(item.statistics?.likeCount || 0);
          const comments = Number(item.statistics?.commentCount || 0);
          return {
            id: `yt_${videoId}`,
            platform: 'youtube',
            contentType: isShort ? 'Short' : 'Video',
            creator: item.snippet?.channelTitle || 'YouTube Channel',
            url: canonicalUrl,
            caption: item.snippet?.title || '',
            views,
            likes,
            comments,
            shares: 0,
            saves: 0,
            engagementRate: calculateEngagementRate({ views, likes, comments, shares: 0 }),
            postedAt: normalizePostedAt(item.snippet?.publishedAt),
            scrapeSource: 'youtube_api_v3',
            scrapeNote: 'Extracted via official YouTube Data API v3',
            scrapedAt: new Date().toISOString()
          };
        }
      }
    } catch {
      // Fall through to public HTML extraction
    }
  }

  let parsedData = {
    contentType: isShort ? 'Short' : 'Video',
    creator: '',
    caption: '',
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0
  };
  let source = 'live_html';
  let note = 'Extracted from public YouTube page';

  // Fetch watch page HTML (even for Shorts, watch?v= has reliable ytInitialPlayerResponse)
  const fetchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}&hl=en` : canonicalUrl;
  try {
    const res = await safeFetch(fetchUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml'
      }
    });
    if (res.ok) {
      const html = await res.text();
      parsedData = parseYouTubeHtml(html, canonicalUrl);
    }
  } catch (err) {
    note = `HTML fetch warning: ${err.message}`;
  }

  // Enrich missing creator/caption with YouTube oEmbed
  if (!parsedData.creator || !parsedData.caption) {
    try {
      const oembedRes = await safeFetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`
      );
      if (oembedRes.ok) {
        const oembed = await oembedRes.json();
        if (!parsedData.creator && oembed.author_name) parsedData.creator = oembed.author_name;
        if (!parsedData.caption && oembed.title) parsedData.caption = oembed.title;
        if (parsedData.views === 0) {
          source = 'oembed_partial';
          note = 'Metadata extracted via oEmbed; view counts unavailable or private';
        }
      }
    } catch {
      // ignore oEmbed failure
    }
  }

  return {
    id: videoId ? `yt_${videoId}` : makeStableId('youtube', canonicalUrl),
    platform: 'youtube',
    contentType: parsedData.contentType,
    creator: parsedData.creator || 'YouTube Creator',
    url: canonicalUrl,
    caption: parsedData.caption || 'YouTube Video',
    views: parsedData.views,
    likes: parsedData.likes,
    comments: parsedData.comments,
    shares: 0,
    saves: 0,
    engagementRate: calculateEngagementRate(parsedData),
    postedAt: parsedData.postedAt || '',
    scrapeSource: source,
    scrapeNote: note,
    scrapedAt: new Date().toISOString()
  };
}

// ============================================================================
// TIKTOK SCRAPER (Canonical Redirect + Rehydration JSON + oEmbed Fallback)
// ============================================================================
export function parseTikTokHtml(html, url) {
  let creator = '';
  let caption = '';
  let views = 0;
  let likes = 0;
  let comments = 0;
  let shares = 0;
  let saves = 0;
  const contentType = url.includes('/photo/') ? 'Photo Carousel' : 'Video';

  // 1. Try __UNIVERSAL_DATA_FOR_REHYDRATION__ script JSON
  const rehydrationMatch = html.match(
    /<script[^>]+id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (rehydrationMatch) {
    try {
      const json = JSON.parse(rehydrationMatch[1]);
      const itemStruct =
        json?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct ||
        json?.__DEFAULT_SCOPE__?.['webapp.reflow.video.detail']?.itemInfo?.itemStruct;
      if (itemStruct) {
        const nick = itemStruct.author?.nickname ? String(itemStruct.author.nickname).trim() : '';
        const handle = itemStruct.author?.uniqueId ? String(itemStruct.author.uniqueId).trim() : '';
        creator = nick || (handle ? (handle.startsWith('@') ? handle : `@${handle}`) : '');
        caption = itemStruct.desc || '';
        const stats = itemStruct.stats || itemStruct.statsV2 || {};
        views = parseCompactNumber(stats.playCount);
        likes = parseCompactNumber(stats.diggCount);
        comments = parseCompactNumber(stats.commentCount);
        shares = parseCompactNumber(stats.shareCount);
        saves = parseCompactNumber(stats.collectCount);
        const postedAt = normalizePostedAt(itemStruct.createTime);
        return { contentType, creator, caption, views, likes, comments, shares, saves, postedAt, parsed: true };
      }
    } catch {
      // Fallback to regex below
    }
  }

  // 2. Fallback regex extraction on embedded JSON snippets
  const playMatch = html.match(/"playCount"\s*:\s*"?(\d+)"?/);
  const diggMatch = html.match(/"diggCount"\s*:\s*"?(\d+)"?/);
  const commentMatch = html.match(/"commentCount"\s*:\s*"?(\d+)"?/);
  const shareMatch = html.match(/"shareCount"\s*:\s*"?(\d+)"?/);
  const collectMatch = html.match(/"collectCount"\s*:\s*"?(\d+)"?/);
  const nickMatch = html.match(/"nickname"\s*:\s*"((?:[^"\\]|\\.)+)"/);
  const uniqueIdMatch = html.match(/"uniqueId"\s*:\s*"([^"]+)"/);
  const createTimeMatch = html.match(/"createTime"\s*:\s*"?(\d{9,13})"?/);
  const postedAt = createTimeMatch ? normalizePostedAt(createTimeMatch[1]) : '';

  if (playMatch) views = Number(playMatch[1]) || 0;
  if (diggMatch) likes = Number(diggMatch[1]) || 0;
  if (commentMatch) comments = Number(commentMatch[1]) || 0;
  if (shareMatch) shares = Number(shareMatch[1]) || 0;
  if (collectMatch) saves = Number(collectMatch[1]) || 0;
  if (nickMatch) {
    try {
      creator = JSON.parse(`"${nickMatch[1]}"`);
    } catch {
      creator = decodeHtmlEntities(nickMatch[1]);
    }
  } else if (uniqueIdMatch) {
    creator = `@${uniqueIdMatch[1]}`;
  }

  if (!caption) {
    caption = extractMetaContent(html, 'og:description') || extractMetaContent(html, 'description');
  }

  return {
    contentType,
    creator,
    caption,
    views,
    likes,
    comments,
    shares,
    saves,
    postedAt,
    parsed: views > 0 || likes > 0
  };
}

async function scrapeTikTok(classified) {
  let finalUrl = classified.url;
  let parsedData = {
    contentType: finalUrl.includes('/photo/') ? 'Photo Carousel' : 'Video',
    creator: '',
    caption: '',
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    parsed: false
  };
  let source = 'live_html';
  let note = 'Extracted from public TikTok page';

  try {
    const res = await safeFetch(finalUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml'
      }
    });
    if (res.url) finalUrl = res.url.split('?')[0];
    if (res.ok) {
      const html = await res.text();
      parsedData = parseTikTokHtml(html, finalUrl);
    }
  } catch (err) {
    note = `Fetch warning: ${err.message}`;
  }

  // Free TikWM public metadata fallback when TikTok edge HTML withholds view counters (0 paid credits)
  if (!parsedData.parsed) {
    try {
      const tikwmRes = await safeFetch(
        `https://www.tikwm.com/api/?url=${encodeURIComponent(finalUrl)}`,
        { headers: { Accept: 'application/json', 'User-Agent': BROWSER_UA } },
        10000
      );
      if (tikwmRes.ok) {
        const tikwm = await tikwmRes.json().catch(() => null);
        const d = tikwm?.data;
        if (d && Number.isFinite(Number(d.play_count)) && Number(d.play_count) >= 0) {
          parsedData.views = Number(d.play_count) || 0;
          parsedData.likes = Number(d.digg_count) || 0;
          parsedData.comments = Number(d.comment_count) || 0;
          parsedData.shares = Number(d.share_count) || 0;
          parsedData.saves = Number(d.collect_count) || 0;
          if (!parsedData.creator) {
            parsedData.creator = String(d.author?.nickname || d.author?.unique_id || '').trim();
          }
          if (!parsedData.caption) {
            parsedData.caption = String(d.title || '').slice(0, 260);
          }
          if (!parsedData.postedAt && d.create_time) {
            parsedData.postedAt = normalizePostedAt(d.create_time);
          }
          parsedData.parsed = true;
          source = 'free_tiktok';
          note = 'Extracted free via public TikTok metadata (0 paid credits)';
        }
      }
    } catch {
      // ignore and continue to oEmbed / fallback
    }
  }

  // Enrich with official TikTok oEmbed API (always reliable for creator & title/caption)
  if (!parsedData.creator || !parsedData.caption) {
    try {
      const oembedRes = await safeFetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(finalUrl)}`
      );
      if (oembedRes.ok) {
        const oembed = await oembedRes.json();
        if (!parsedData.creator && oembed.author_unique_id) {
          parsedData.creator = `@${oembed.author_unique_id}`;
        } else if (!parsedData.creator && oembed.author_name) {
          parsedData.creator = oembed.author_name;
        }
        if (!parsedData.caption && oembed.title) {
          parsedData.caption = oembed.title;
        }
      }
    } catch {
      // ignore
    }
  }

  if (!parsedData.creator) {
    const handleMatch = finalUrl.match(/\/(@[^/?]+)/);
    parsedData.creator = handleMatch ? handleMatch[1] : '@tiktok_creator';
  }

  if (!parsedData.parsed) {
    source = 'oembed_partial';
    note =
      'Public metadata extracted via oEmbed; TikTok withheld live view counters from edge IP (edit manually or connect Apify/RapidAPI in Settings).';
  }

  return {
    id: makeStableId('tiktok', finalUrl),
    platform: 'tiktok',
    contentType: parsedData.contentType,
    creator: parsedData.creator,
    url: finalUrl,
    caption: parsedData.caption || 'TikTok Video',
    views: parsedData.views,
    likes: parsedData.likes,
    comments: parsedData.comments,
    shares: parsedData.shares,
    saves: parsedData.saves,
    engagementRate: calculateEngagementRate(parsedData),
    postedAt: parsedData.postedAt || '',
    scrapeSource: source,
    scrapeNote: note,
    scrapedAt: new Date().toISOString()
  };
}

// ============================================================================
// FACEBOOK SCRAPER (Canonical Redirect + JSON-LD / OpenGraph / Embedded Metrics)
// ============================================================================
export function parseFacebookHtml(html, url) {
  const isReel = url.toLowerCase().includes('/reel') || url.toLowerCase().includes('fb.watch');
  const contentType = isReel ? 'Reel' : 'Video Post';

  let creator = '';
  let caption = extractMetaContent(html, 'og:description') || extractMetaContent(html, 'description');
  const ogTitle = extractMetaContent(html, 'og:title');

  // Parse og:title pattern e.g. "12K views · 850 reactions | Caption text | Page Name"
  let views = 0;
  let likes = 0;
  let comments = 0;
  let shares = 0;
  let saves = 0;

  const titleAndDesc = `${ogTitle} ${caption}`;
  const ogViewsMatch = titleAndDesc.match(/([\d.,]+\s*[KMB]?)\s+views/i);
  const ogLikesMatch = titleAndDesc.match(/([\d.,]+\s*[KMB]?)\s+(?:reactions|likes)/i);
  const ogCommentsMatch = titleAndDesc.match(/([\d.,]+\s*[KMB]?)\s+comments/i);
  const ogSharesMatch = titleAndDesc.match(/([\d.,]+\s*[KMB]?)\s+shares/i);

  if (ogViewsMatch) views = parseCompactNumber(ogViewsMatch[1]);
  if (ogLikesMatch) likes = parseCompactNumber(ogLikesMatch[1]);
  if (ogCommentsMatch) comments = parseCompactNumber(ogCommentsMatch[1]);
  if (ogSharesMatch) shares = parseCompactNumber(ogSharesMatch[1]);

  // Embedded JSON metrics from public Facebook HTML
  if (!views) {
    const m =
      html.match(/"play_count"\s*:\s*(\d+)/) ||
      html.match(/"video_view_count"\s*:\s*(\d+)/) ||
      html.match(/"watch_count"\s*:\s*(\d+)/);
    if (m) views = Number(m[1]) || 0;
  }
  if (!likes) {
    const m =
      html.match(/"reaction_count"\s*:\s*\{\s*"count"\s*:\s*(\d+)/) ||
      html.match(/"likers"\s*:\s*\{\s*"count"\s*:\s*(\d+)/);
    if (m) likes = Number(m[1]) || 0;
  }
  if (!comments) {
    const m =
      html.match(/"total_comment_count"\s*:\s*(\d+)/) ||
      html.match(/"comment_count"\s*:\s*\{\s*"total_count"\s*:\s*(\d+)/);
    if (m) comments = Number(m[1]) || 0;
  }
  if (!shares) {
    const m =
      html.match(/"share_count"\s*:\s*\{\s*"count"\s*:\s*(\d+)/) ||
      html.match(/"reshares"\s*:\s*\{\s*"count"\s*:\s*(\d+)/) ||
      html.match(/"i18n_share_count"\s*:\s*"([\d.,]+\s*[KMB]?)"/i) ||
      html.match(/"share_count_reduced"\s*:\s*"([\d.,]+\s*[KMB]?)"/i) ||
      html.match(/"share_count"\s*:\s*(\d+)/) ||
      html.match(/"num_shares"\s*:\s*(\d+)/);
    if (m) shares = parseCompactNumber(m[1]);
  }
  if (!saves) {
    const m =
      html.match(/"save_count"\s*:\s*\{\s*"count"\s*:\s*(\d+)/) ||
      html.match(/"save_count"\s*:\s*(\d+)/) ||
      html.match(/"bookmark_count"\s*:\s*(\d+)/);
    if (m) saves = parseCompactNumber(m[1]);
  }

  // Extract creator from og:title segments ("... | Page Name") or owner JSON
  const ownerMatch = html.match(/"owner"\s*:\s*\{[^}]*"name"\s*:\s*"([^"]+)"/);
  if (ownerMatch) {
    creator = decodeHtmlEntities(ownerMatch[1]);
  } else if (ogTitle && ogTitle.includes('|')) {
    const parts = ogTitle.split('|').map((p) => p.trim()).filter(Boolean);
    creator = parts[parts.length - 1].replace(/\s*-\s*Facebook$/i, '').trim();
    if (!caption && parts.length >= 2) caption = parts[parts.length - 2];
  }

  const fbDateMatch =
    html.match(/"creation_time"\s*:\s*(\d{9,13})/) ||
    html.match(/"publish_time"\s*:\s*(\d{9,13})/) ||
    html.match(/"created_time"\s*:\s*"?([^",}]+)"?/i) ||
    html.match(/"datePublished"\s*:\s*"([^"]+)"/i) ||
    html.match(/"uploadDate"\s*:\s*"([^"]+)"/i) ||
    html.match(/"dateCreated"\s*:\s*"([^"]+)"/i);
  const postedAt = fbDateMatch
    ? normalizePostedAt(fbDateMatch[1])
    : normalizePostedAt(
        extractMetaContent(html, 'article:published_time') ||
          extractMetaContent(html, 'og:updated_time')
      );

  return {
    contentType,
    creator,
    caption: caption || ogTitle || '',
    views,
    likes,
    comments,
    shares,
    saves,
    postedAt,
    parsed: views > 0 || likes > 0 || comments > 0 || shares > 0
  };
}

async function scrapeFacebook(classified) {
  let finalUrl = classified.url;
  let parsedData = {
    contentType: finalUrl.toLowerCase().includes('/reel') ? 'Reel' : 'Video Post',
    creator: '',
    caption: '',
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    parsed: false
  };
  let source = 'live_html';
  let note = 'Extracted from public Facebook page';

  try {
    const res = await safeFetch(finalUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml'
      }
    });
    if (res.url && !res.url.includes('/login')) {
      finalUrl = res.url.split('?')[0];
    }
    if (res.ok) {
      const html = await res.text();
      parsedData = parseFacebookHtml(html, finalUrl);
    }
  } catch (err) {
    note = `Fetch warning: ${err.message}`;
  }

  if (!parsedData.creator) {
    try {
      const p = new URL(finalUrl).pathname.split('/').filter(Boolean);
      const first = p[0] && !['reel', 'watch', 'share', 'photo', 'video.php'].includes(p[0].toLowerCase())
        ? p[0].replace(/[.-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : 'Facebook Page';
      parsedData.creator = first.slice(0, 40);
    } catch {
      parsedData.creator = 'Facebook Page';
    }
  }

  if (!parsedData.parsed) {
    source = 'opengraph_partial';
    note =
      'Public OpenGraph extracted; Facebook restricts full view/reaction counts without login (edit manually or connect Apify/RapidAPI in Settings).';
  }

  return {
    id: makeStableId('facebook', finalUrl),
    platform: 'facebook',
    contentType: parsedData.contentType,
    creator: parsedData.creator,
    url: finalUrl,
    caption: parsedData.caption || 'Facebook Video / Reel',
    views: parsedData.views,
    likes: parsedData.likes,
    comments: parsedData.comments,
    shares: parsedData.shares,
    saves: parsedData.saves,
    engagementRate: calculateEngagementRate(parsedData),
    postedAt: parsedData.postedAt || '',
    scrapeSource: source,
    scrapeNote: note,
    scrapedAt: new Date().toISOString()
  };
}

// ============================================================================
// BRIGHT DATA WEB SCRAPER API PROVIDER (TikTok, Facebook Posts/Reels, YouTube)
// ============================================================================
export const BRIGHTDATA_DEFAULTS = {
  tiktok: 'gd_lu702nij2f790tmv9h',
  facebook_post: 'gd_lyclm1571iy3mv57zw',
  facebook_reel: 'gd_lyclm1571iy3mv57zw',
  facebook_profile_reels: 'gd_lyclm3ey2q6rww027t',
  youtube: 'gd_lk56epmy2i5g7lzu0k'
};

export function resolveBrightDataDatasetId(classified, overrides = {}) {
  const { platform, url, parsed } = classified;
  if (platform === 'tiktok') {
    return overrides.tiktok || BRIGHTDATA_DEFAULTS.tiktok;
  }
  if (platform === 'youtube') {
    return overrides.youtube || BRIGHTDATA_DEFAULTS.youtube;
  }

  // On Bright Data:
  // - gd_lyclm1571iy3mv57zw accepts ALL individual Facebook URLs (posts, videos, reels, watch, share)
  // - gd_lyclm3ey2q6rww027t ONLY accepts Facebook Profile/Page URLs (e.g. facebook.com/PageName)
  const lower = url.toLowerCase();
  const pathParts = (parsed?.pathname || '').split('/').filter(Boolean);
  const isIndividualContent =
    lower.includes('/reel') ||
    lower.includes('/videos') ||
    lower.includes('/video.php') ||
    lower.includes('/posts') ||
    lower.includes('/watch') ||
    lower.includes('/share/') ||
    lower.includes('/permalink') ||
    lower.includes('/story.php') ||
    lower.includes('/photo') ||
    lower.includes('fb.watch');

  if (!isIndividualContent && pathParts.length === 1) {
    return overrides.facebook_reel || BRIGHTDATA_DEFAULTS.facebook_profile_reels;
  }
  return overrides.facebook_post || BRIGHTDATA_DEFAULTS.facebook_post;
}

export function normalizeBrightDataRecord(raw, classified) {
  const rec = Array.isArray(raw) ? raw[0] : raw;
  if (!rec || typeof rec !== 'object') return null;
  if (rec.error || rec.error_code) {
    return {
      error: true,
      url: classified.url,
      message: `Bright Data could not extract this URL: ${rec.error || rec.error_code}`
    };
  }

  const { platform, url } = classified;
  const finalUrl = rec.url || rec.post_url || rec.video_url || url;

  if (platform === 'tiktok') {
    const handleFromUrl =
      (rec.profile_url || finalUrl || '').match(/\/(@[^/?]+)/)?.[1] || '';
    const displayName =
      rec.profile_nickname ||
      rec.author_nickname ||
      rec.nickname ||
      rec.author?.nickname ||
      rec.author_name ||
      rec.profile_name ||
      '';
    const rawHandle =
      rec.author_unique_id ||
      handleFromUrl ||
      rec.profile_username ||
      rec.account_id ||
      rec.author?.uniqueId ||
      '';
    const creator = displayName
      ? String(displayName).trim()
      : rawHandle
        ? rawHandle.startsWith('@') || rawHandle.includes(' ')
          ? rawHandle
          : `@${rawHandle}`
        : '@tiktok_creator';
    const views = parseCompactNumber(rec.play_count ?? rec.views ?? rec.video_play_count ?? 0);
    const likes = parseCompactNumber(rec.digg_count ?? rec.likes ?? rec.like_count ?? 0);
    const comments = parseCompactNumber(rec.comment_count ?? rec.comments ?? rec.num_comments ?? 0);
    const shares = parseCompactNumber(rec.share_count ?? rec.shares ?? rec.num_shares ?? 0);
    const saves = parseCompactNumber(rec.collect_count ?? rec.saves ?? rec.bookmark_count ?? 0);
    const caption = rec.description || rec.desc || rec.title || 'TikTok Video';

    return {
      id: makeStableId('tiktok', finalUrl),
      platform: 'tiktok',
      contentType: finalUrl.includes('/photo/') ? 'Photo Carousel' : 'Video',
      creator,
      url: finalUrl,
      caption,
      views,
      likes,
      comments,
      shares,
      saves,
      engagementRate: calculateEngagementRate({ views, likes, comments, shares }),
      postedAt: normalizePostedAt(
        rec.create_time ??
          rec.createTime ??
          rec.timestamp ??
          rec.date_posted ??
          rec.posted_at ??
          rec.published_at ??
          ''
      ),
      scrapeSource: 'brightdata',
      scrapeNote: 'Extracted via Bright Data Web Scraper API',
      scrapedAt: new Date().toISOString()
    };
  }

  if (platform === 'youtube') {
    const isShort = finalUrl.toLowerCase().includes('/shorts/');
    const creator =
      rec.channel_name ||
      rec.channel_title ||
      rec.youtuber_name ||
      rec.author_name ||
      rec.author ||
      rec.youtuber ||
      'YouTube Creator';
    const caption = rec.title || rec.video_title || rec.description || 'YouTube Video';
    const views = parseCompactNumber(rec.views ?? rec.view_count ?? 0);
    const likes = parseCompactNumber(rec.likes ?? rec.like_count ?? 0);
    const comments = parseCompactNumber(rec.num_comments ?? rec.comment_count ?? rec.comments ?? 0);

    return {
      id: makeStableId('youtube', finalUrl),
      platform: 'youtube',
      contentType: isShort ? 'Short' : 'Video',
      creator,
      url: finalUrl,
      caption,
      views,
      likes,
      comments,
      shares: 0,
      saves: 0,
      engagementRate: calculateEngagementRate({ views, likes, comments, shares: 0 }),
      postedAt: normalizePostedAt(
        rec.date_posted ??
          rec.publish_date ??
          rec.upload_date ??
          rec.published_at ??
          rec.timestamp ??
          ''
      ),
      scrapeSource: 'brightdata',
      scrapeNote: 'Extracted via Bright Data Web Scraper API',
      scrapedAt: new Date().toISOString()
    };
  }

  // Facebook (Reel, Video, Photo Post, or Post)
  const lowerUrl = finalUrl.toLowerCase();
  const isReel = lowerUrl.includes('/reel') || lowerUrl.includes('fb.watch');
  const creator =
    rec.user_username_raw ||
    rec.page_name ||
    rec.profile_name ||
    rec.author_name ||
    rec.user_handle ||
    'Facebook Page';
  const caption =
    rec.content || rec.description || rec.post_text || rec.text || rec.title || 'Facebook Post';
  const readMetricCount = (v) => {
    if (v == null) return 0;
    if (typeof v === 'object') {
      return parseCompactNumber(v.count ?? v.total_count ?? v.value ?? v.num ?? 0);
    }
    return parseCompactNumber(v);
  };
  const views = Math.max(
    readMetricCount(rec.video_view_count),
    readMetricCount(rec.play_count),
    readMetricCount(rec.views),
    readMetricCount(rec.video_plays),
    readMetricCount(rec.num_views),
    readMetricCount(rec.watch_count),
    readMetricCount(rec.view_count)
  );
  // Compute total Facebook Reactions (All reactions: Like + Love + Care + Haha + Wow + Sad + Angry + ...)
  const sumReactionCollection = (col) => {
    if (!col) return 0;
    if (Array.isArray(col)) {
      let sum = 0;
      for (const entry of col) {
        if (entry && typeof entry === 'object') {
          sum += parseCompactNumber(
            entry.reaction_count ?? entry.num ?? entry.count ?? entry.value ?? 0
          );
        } else {
          sum += parseCompactNumber(entry);
        }
      }
      return sum;
    }
    if (typeof col === 'object') {
      if ('reaction_count' in col || 'num' in col || 'count' in col || 'value' in col) {
        return parseCompactNumber(col.reaction_count ?? col.num ?? col.count ?? col.value ?? 0);
      }
      let sum = 0;
      for (const val of Object.values(col)) {
        sum += parseCompactNumber(val);
      }
      return sum;
    }
    return parseCompactNumber(col);
  };

  const reactionsFromBreakdown = Math.max(
    sumReactionCollection(rec.count_reactions_type),
    sumReactionCollection(rec.num_likes_type),
    sumReactionCollection(rec.reactions_by_type),
    sumReactionCollection(rec.top_reactions),
    sumReactionCollection(rec.reactions_breakdown)
  );
  const directReactions = Math.max(
    parseCompactNumber(rec.reaction_count ?? 0),
    parseCompactNumber(rec.reactions_count ?? 0),
    parseCompactNumber(rec.total_reactions ?? 0),
    parseCompactNumber(rec.reactions ?? 0),
    parseCompactNumber(rec.num_likes ?? 0),
    parseCompactNumber(rec.likes ?? 0)
  );
  const likes = Math.max(reactionsFromBreakdown, directReactions);
  const comments = Math.max(
    readMetricCount(rec.num_comments),
    readMetricCount(rec.comment_count),
    readMetricCount(rec.comments_count),
    readMetricCount(rec.total_comments),
    readMetricCount(rec.comments)
  );
  const shares = Math.max(
    readMetricCount(rec.num_shares),
    readMetricCount(rec.share_count),
    readMetricCount(rec.shares_count),
    readMetricCount(rec.total_shares),
    readMetricCount(rec.reshares),
    readMetricCount(rec.i18n_share_count),
    readMetricCount(rec.shares)
  );
  const saves = Math.max(
    readMetricCount(rec.saves),
    readMetricCount(rec.num_saves),
    readMetricCount(rec.save_count),
    readMetricCount(rec.bookmark_count),
    readMetricCount(rec.collect_count)
  );

  const rawPostType = String(rec.post_type || '').toLowerCase();
  const hasVideo =
    lowerUrl.includes('/videos') ||
    lowerUrl.includes('/watch') ||
    lowerUrl.includes('/video.php') ||
    rawPostType.includes('video') ||
    views > 0 ||
    Boolean(rec.video_length || rec.video_url);
  const hasPhoto =
    lowerUrl.includes('/photo') ||
    rawPostType.includes('photo') ||
    rawPostType.includes('image') ||
    Boolean(rec.post_image) ||
    (Array.isArray(rec.images) && rec.images.length > 0) ||
    (Array.isArray(rec.attachments) &&
      rec.attachments.some((a) => /photo|image/i.test(String(a?.type || ''))));

  const contentType = isReel
    ? 'Reel'
    : hasVideo
      ? 'Video'
      : hasPhoto
        ? 'Photo Post'
        : 'Post';

  return {
    id: makeStableId('facebook', finalUrl),
    platform: 'facebook',
    contentType,
    creator,
    url: finalUrl,
    caption,
    views,
    likes,
    comments,
    shares,
    saves,
    engagementRate: calculateEngagementRate({ views, likes, comments, shares }),
    postedAt: normalizePostedAt(
      rec.date_posted ??
        rec.timestamp ??
        rec.created_time ??
        rec.creation_time ??
        rec.time ??
        rec.posted_at ??
        ''
    ),
    scrapeSource: 'brightdata',
    scrapeNote: 'Extracted via Bright Data Web Scraper API',
    scrapedAt: new Date().toISOString()
  };
}

async function resolveCanonicalUrl(classified, redirectBudgetMs = 21_000) {
  const host = classified.parsed?.hostname?.toLowerCase() || '';
  const pathname = classified.parsed?.pathname?.toLowerCase() || '';

  // Normalize YouTube links (youtu.be, m.youtube.com, music.youtube.com, embed, live, shorts)
  if (classified.platform === 'youtube') {
    const vid = extractYouTubeVideoId(classified.parsed);
    if (vid) {
      const canonical = pathname.includes('/shorts/')
        ? `https://www.youtube.com/shorts/${vid}`
        : `https://www.youtube.com/watch?v=${vid}`;
      const reclass = classifyUrl(canonical);
      if (reclass?.valid) return reclass;
    }
    return classified;
  }

  // Normalize mobile Facebook hosts (m.facebook.com, mbasic.facebook.com, web.facebook.com)
  if (
    classified.platform === 'facebook' &&
    (host.startsWith('m.') || host.startsWith('mbasic.') || host.startsWith('web.'))
  ) {
    const normalized = classified.url.replace(
      /^https?:\/\/(m|mbasic|web)\.facebook\.com/i,
      'https://www.facebook.com'
    );
    const reclass = classifyUrl(normalized);
    if (reclass?.valid) classified = reclass;
  }

  let current = classified;
  const deadline = Date.now() + redirectBudgetMs;
  for (let hop = 0; hop < 3; hop++) {
    const h = current.parsed?.hostname?.toLowerCase() || '';
    const p = current.parsed?.pathname?.toLowerCase() || '';
    const needsHop =
      h.startsWith('vt.tiktok.com') ||
      h.startsWith('vm.tiktok.com') ||
      h.startsWith('m.tiktok.com') ||
      p.startsWith('/t/') ||
      h.includes('fb.watch') ||
      h === 'fb.me' || h.endsWith('.fb.me') ||
      h === 'fb.com' || h.endsWith('.fb.com') ||
      p.startsWith('/share/');

    const remainingMs = deadline - Date.now();
    if (!needsHop || remainingMs <= 0) break;

    try {
      const res = await safeFetch(
        current.url,
        {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': BROWSER_UA,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Site': 'none'
          }
        },
        Math.min(7000, remainingMs)
      );
      const loc = res.headers.get('location');
      if (!loc) break;
      const resolvedRaw = new URL(loc, current.url).toString();
      if (!resolvedRaw || resolvedRaw.includes('/login')) break;

      let cleanUrl = resolvedRaw;
      if (current.platform === 'tiktok') {
        cleanUrl = resolvedRaw.split('?')[0];
      } else if (current.platform === 'facebook') {
        const u = new URL(resolvedRaw);
        u.searchParams.delete('rdid');
        u.searchParams.delete('share_url');
        u.searchParams.delete('mibextid');
        cleanUrl = u.toString();
      }
      const reclass = classifyUrl(cleanUrl, { includeInstagram: current.platform === 'instagram' });
      if (reclass?.valid && reclass.platform === current.platform &&
          ['http:', 'https:'].includes(reclass.parsed.protocol) &&
          !reclass.parsed.username && !reclass.parsed.password && !reclass.parsed.port &&
          reclass.url !== current.url) {
        current = reclass;
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  return current;
}

async function scrapeViaBrightData(classified, { apiKey, datasets = {} } = {}) {
  try {
    const resolved = await resolveCanonicalUrl(classified);
    const datasetId = resolveBrightDataDatasetId(resolved, datasets);
    const endpoint = `https://api.brightdata.com/datasets/v3/scrape?dataset_id=${encodeURIComponent(
      datasetId
    )}&format=json`;

    const res = await safeFetch(
      endpoint,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify([{ url: resolved.url }])
      },
      70000
    );

    if (res.status === 202) {
      // Bright Data switched to async snapshot; poll until ready
      const pending = await res.json().catch(() => ({}));
      if (pending?.snapshot_id) {
        const snapUrl = `https://api.brightdata.com/datasets/v3/snapshot/${encodeURIComponent(
          pending.snapshot_id
        )}?format=json`;
        for (let attempt = 0; attempt < 8; attempt++) {
          await new Promise((r) => setTimeout(r, 4000));
          const pollRes = await safeFetch(
            snapUrl,
            { headers: { Authorization: `Bearer ${apiKey}` } },
            15000
          );
          if (pollRes.status === 200) {
            const data = await pollRes.json().catch(() => null);
            const normalized = normalizeBrightDataRecord(data, resolved);
            if (normalized) return normalized;
            break;
          }
        }
        return {
          error: true,
          url: resolved.url,
          message: `Bright Data snapshot ${pending.snapshot_id} is still processing. Please click Scrape again in a few seconds.`
        };
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        error: true,
        url: resolved.url,
        message: `Bright Data API error (${res.status}): ${errText.slice(0, 220) || res.statusText}`
      };
    }

    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      const firstLine = text.split('\n').find((l) => l.trim().startsWith('{'));
      if (firstLine) parsed = JSON.parse(firstLine);
    }

    const normalized = normalizeBrightDataRecord(parsed, resolved);
    if (!normalized) {
      return {
        error: true,
        url: resolved.url,
        message: 'Bright Data returned an empty record for this URL.'
      };
    }
    return normalized;
  } catch (err) {
    return {
      error: true,
      url: classified.url,
      message:
        err?.name === 'AbortError'
          ? 'Bright Data request timed out while scraping this link. Please try again.'
          : `Bright Data request failed: ${err?.message || String(err)}`
    };
  }
}

export async function triggerBrightDataBatch(rawUrls, { env = {}, brightData = {} } = {}) {
  const apiKey = (brightData?.apiKey || env.BRIGHTDATA_API_KEY || '').trim();
  if (!apiKey) {
    return {
      jobs: [],
      errors: [
        {
          error: true,
          message:
            'Bright Data API key is not configured. Enter your Bright Data API token or set BRIGHTDATA_API_KEY on Cloudflare Workers.'
        }
      ]
    };
  }

  const datasets = brightData?.datasets || {};
  const groups = new Map();
  const errors = [];

  for (const rawUrl of rawUrls.slice(0, 15)) {
    const classified = classifyUrl(rawUrl);
    if (!classified || !classified.valid) {
      errors.push({
        error: true,
        url: rawUrl,
        message: 'Unsupported URL. Only TikTok, Facebook, and YouTube links are supported.'
      });
      continue;
    }
    const resolved = await resolveCanonicalUrl(classified);
    const datasetId = resolveBrightDataDatasetId(resolved, datasets);
    const key = `${datasetId}::${resolved.platform}`;
    if (!groups.has(key)) {
      groups.set(key, { datasetId, platform: resolved.platform, urls: [] });
    }
    groups.get(key).urls.push(resolved.url);
  }

  const jobs = [];
  for (const group of groups.values()) {
    try {
      const endpoint = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=${encodeURIComponent(
        group.datasetId
      )}&format=json`;
      const res = await safeFetch(
        endpoint,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(group.urls.map((u) => ({ url: u })))
        },
        15000
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        errors.push({
          error: true,
          url: group.urls[0],
          message: `Bright Data API error (${res.status}): ${errText.slice(0, 220) || res.statusText}`
        });
        continue;
      }

      const data = await res.json().catch(() => ({}));
      if (data?.snapshot_id) {
        jobs.push({
          snapshotId: data.snapshot_id,
          datasetId: group.datasetId,
          platform: group.platform,
          count: group.urls.length,
          urls: group.urls
        });
      } else {
        errors.push({
          error: true,
          url: group.urls[0],
          message: 'Bright Data did not return a snapshot_id.'
        });
      }
    } catch (err) {
      errors.push({
        error: true,
        url: group.urls[0],
        message: `Bright Data trigger failed: ${err?.message || String(err)}`
      });
    }
  }

  return { jobs, errors };
}

export async function enrichCreatorDisplayName(record) {
  if (!record || record.error) return record;
  // If Bright Data only returned a @handle for YouTube or TikTok, fetch official display name
  const needsEnrich =
    (record.platform === 'youtube' || record.platform === 'tiktok') &&
    (!record.creator || String(record.creator).trim().startsWith('@'));
  if (!needsEnrich || !record.url) return record;

  let cleanUrl = String(record.url).trim();
  if (record.platform === 'tiktok') {
    cleanUrl = cleanUrl.split('?')[0];
  } else if (record.platform === 'youtube') {
    try {
      const parsedYt = new URL(cleanUrl);
      const vid = extractYouTubeVideoId(parsedYt);
      if (vid) {
        cleanUrl = cleanUrl.toLowerCase().includes('/shorts/')
          ? `https://www.youtube.com/shorts/${vid}`
          : `https://www.youtube.com/watch?v=${vid}`;
      }
    } catch {
      // keep raw URL
    }
  }

  // 1. Try official oEmbed (default Worker headers — matches scrapeYouTube)
  try {
    const targetUrl =
      record.platform === 'tiktok' && cleanUrl.includes('/photo/')
        ? cleanUrl.replace('/photo/', '/video/')
        : cleanUrl;
    const endpoint =
      record.platform === 'youtube'
        ? `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`
        : `https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`;
    const res = await safeFetch(endpoint, {}, 5000);
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.author_name && String(data.author_name).trim()) {
        record.creator = String(data.author_name).trim();
        return record;
      }
    }
  } catch {
    // fall through to HTML fallback
  }

  // 2. For TikTok, fall back to public page HTML nickname extraction
  if (record.platform === 'tiktok') {
    try {
      const res = await safeFetch(
        cleanUrl,
        {
          headers: {
            'User-Agent': BROWSER_UA,
            'Accept-Language': 'en-US,en;q=0.9',
            Accept: 'text/html,application/xhtml+xml'
          }
        },
        6000
      );
      if (res.ok) {
        const html = await res.text();
        const parsed = parseTikTokHtml(html, cleanUrl);
        if (parsed.creator && !parsed.creator.startsWith('@')) {
          record.creator = parsed.creator;
        }
      }
    } catch {
      // keep existing handle
    }
  }

  return record;
}

export async function enrichPostDate(record) {
  if (!record || record.error || record.postedAt || !record.url) return record;

  const rawUrl = String(record.url).trim();
  const headers = {
    'User-Agent': BROWSER_UA,
    'Accept-Language': 'en-US,en;q=0.9',
    Accept: 'text/html,application/xhtml+xml'
  };

  if (record.platform === 'tiktok') {
    const cleanUrl = rawUrl.split('?')[0];
    try {
      const res = await safeFetch(cleanUrl, { headers }, 5500);
      if (res.ok) {
        const html = await res.text();
        const parsed = parseTikTokHtml(html, cleanUrl);
        if (parsed.postedAt) {
          record.postedAt = parsed.postedAt;
          return record;
        }
      }
    } catch {
      // fall through to Snowflake ID decode
    }
    // Zero-network fallback: TikTok 64-bit Snowflake ID top 32 bits = Unix seconds
    try {
      const idMatch = cleanUrl.match(/\/(?:video|photo)\/(\d{17,20})/);
      if (idMatch) {
        const unixSec = Number(BigInt(idMatch[1]) >> 32n);
        const iso = normalizePostedAt(unixSec);
        if (iso) record.postedAt = iso;
      }
    } catch {
      // ignore
    }
    return record;
  }

  if (record.platform === 'youtube') {
    try {
      const parsedYt = new URL(rawUrl);
      const vid = extractYouTubeVideoId(parsedYt);
      const fetchUrl = vid ? `https://www.youtube.com/watch?v=${vid}&hl=en` : rawUrl;
      const res = await safeFetch(fetchUrl, { headers }, 5500);
      if (res.ok) {
        const html = await res.text();
        const parsed = parseYouTubeHtml(html, rawUrl);
        if (parsed.postedAt) {
          record.postedAt = parsed.postedAt;
        }
      }
    } catch {
      // ignore
    }
    return record;
  }

  if (record.platform === 'facebook') {
    try {
      const res = await safeFetch(rawUrl, { headers }, 5500);
      if (res.ok) {
        const html = await res.text();
        const parsed = parseFacebookHtml(html, rawUrl);
        if (parsed.postedAt) {
          record.postedAt = parsed.postedAt;
        }
      }
    } catch {
      // ignore
    }
  }

  return record;
}

export async function enrichFacebookMissingMetrics(record) {
  if (!record || record.error || record.platform !== 'facebook' || !record.url) return record;
  if (Number(record.shares || 0) > 0 && Number(record.views || 0) > 0) return record;

  try {
    const res = await safeFetch(
      String(record.url).trim(),
      {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml'
        }
      },
      5500
    );
    if (res.ok) {
      const html = await res.text();
      const parsed = parseFacebookHtml(html, record.url);
      record.views = Math.max(Number(record.views || 0), Number(parsed.views || 0));
      record.likes = Math.max(Number(record.likes || 0), Number(parsed.likes || 0));
      record.comments = Math.max(Number(record.comments || 0), Number(parsed.comments || 0));
      record.shares = Math.max(Number(record.shares || 0), Number(parsed.shares || 0));
      record.saves = Math.max(Number(record.saves || 0), Number(parsed.saves || 0));
      if (!record.postedAt && parsed.postedAt) record.postedAt = parsed.postedAt;
      record.engagementRate = calculateEngagementRate(record);
    }
  } catch {
    // non-fatal enrichment
  }
  return record;
}

export async function pollBrightDataSnapshot(
  snapshotId,
  { env = {}, brightData = {}, platform = 'tiktok' } = {}
) {
  const apiKey = (brightData?.apiKey || env.BRIGHTDATA_API_KEY || '').trim();
  if (!apiKey) {
    return { status: 'error', message: 'Bright Data API key is not configured.' };
  }

  try {
    const snapUrl = `https://api.brightdata.com/datasets/v3/snapshot/${encodeURIComponent(
      snapshotId
    )}?format=json`;
    const res = await safeFetch(
      snapUrl,
      { headers: { Authorization: `Bearer ${apiKey}` } },
      15000
    );

    if (res.status === 202) {
      return { status: 'running', snapshotId };
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        status: 'error',
        snapshotId,
        message: `Bright Data snapshot error (${res.status}): ${errText.slice(0, 200) || res.statusText}`
      };
    }

    const text = await res.text();
    let parsed = [];
    try {
      const json = JSON.parse(text);
      parsed = Array.isArray(json) ? json : [json];
    } catch {
      parsed = text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.startsWith('{'))
        .map((l) => JSON.parse(l));
    }

    const records = [];
    const errors = [];
    for (const item of parsed) {
      const itemUrl = item?.url || item?.post_url || item?.video_url || '';
      const classified = classifyUrl(itemUrl) || { valid: true, platform, url: itemUrl };
      const normalized = normalizeBrightDataRecord(item, classified);
      if (!normalized) continue;
      if (normalized.error) {
        errors.push(normalized);
      } else {
        const enriched = await enrichCreatorDisplayName(normalized);
        await enrichPostDate(enriched);
        await enrichFacebookMissingMetrics(enriched);
        records.push(enriched);
      }
    }

    return { status: 'ready', snapshotId, records, errors };
  } catch (err) {
    return {
      status: 'error',
      snapshotId,
      message: `Bright Data poll failed: ${err?.message || String(err)}`
    };
  }
}

export async function scrapeViaScrapeCreators(classified, { apiKey, videoMetricsOnly = false, onCredits } = {}) {
  const key = String(apiKey || '').trim();
  if (!key) {
    return {
      error: true,
      url: classified.url,
      message: 'ScrapeCreators API key is not configured.'
    };
  }

  const endpointMap = {
    facebook: 'https://api.scrapecreators.com/v1/facebook/post',
    tiktok: videoMetricsOnly
      ? 'https://api.scrapecreators.com/v2/tiktok/video'
      : 'https://api.scrapecreators.com/v1/tiktok/video',
    youtube: 'https://api.scrapecreators.com/v1/youtube/video',
    instagram: 'https://api.scrapecreators.com/v1/instagram/post'
  };
  const baseEndpoint = endpointMap[classified.platform];
  if (!baseEndpoint) {
    return { error: true, url: classified.url, message: 'Unsupported platform for ScrapeCreators.' };
  }

  try {
    const resolved = await resolveCanonicalUrl(classified, 1800);
    const reqUrl = `${baseEndpoint}?url=${encodeURIComponent(resolved.url)}`;
    const res = await safeFetch(
      reqUrl,
      {
        method: 'GET',
        headers: {
          'x-api-key': key,
          Accept: 'application/json'
        }
      },
      30000
    );

    if (!res.ok) {
      if (videoMetricsOnly) {
        const message = res.status === 402
          ? 'ScrapeCreators is out of credits.'
          : 'ScrapeCreators could not read this video. Check that the link is public and try again.';
        return { error: true, message };
      }
      const errText = await res.text().catch(() => '');
      return {
        error: true,
        url: classified.url,
        message: `ScrapeCreators error (${res.status}): ${errText.slice(0, 180) || res.statusText}`
      };
    }

    const data = await res.json();
    if (Number.isSafeInteger(data?.credits_charged) && data.credits_charged > 0) {
      await onCredits?.(data.credits_charged);
    }
    if (!data || data.success === false || data.error) {
      return {
        error: true,
        url: classified.url,
        message: videoMetricsOnly
          ? 'ScrapeCreators returned no video metrics for this link.'
          : data?.message || data?.error || 'ScrapeCreators returned no data.'
      };
    }

    if (videoMetricsOnly) {
      const platform = classified.platform;
      let views;
      let creator;
      if (platform === 'instagram') {
        const media = data.data?.xdt_shortcode_media;
        views = media?.video_play_count ?? media?.video_view_count;
        creator = media?.owner?.full_name || media?.owner?.username;
      } else if (platform === 'facebook') {
        const post = data.post || data.data || data;
        views = post.view_count ?? post.video_view_count ?? post.play_count ?? post.views ?? data.view_count;
        creator = post.author?.name || post.user?.name || post.page?.name || post.owner?.name ||
          post.author_name || post.page_name || data.author?.name || data.page?.name;
      } else if (platform === 'youtube') {
        const video = data.video || data.data || data;
        views = video.viewCountInt ?? video.view_count ?? video.views ?? video.viewCountText;
        creator = video.channel?.title || video.channel?.name || video.channelTitle || video.channelName ||
          video.channel?.handle || video.ownerBroadcaster?.channelName || video.uploader?.author;
      } else {
        const video = data.aweme_detail || data.video || data.data || data;
        const stats = video.statistics || video.stats || video;
        views = stats.play_count ?? stats.playCount ?? video.views;
        creator = video.author?.nickname || video.author?.unique_id || video.author?.uniqueId;
      }
      const post = data.data?.xdt_shortcode_media ?? data.aweme_detail ?? data.post ?? data.video ?? data.data ?? data;
      const stats = post.statistics ?? post.stats ?? post;
      const metric = value => {
        if (value == null) return null;
        const text = String(value).trim();
        if (!text) return null;
        const num = Number(text);
        if (Number.isSafeInteger(num) && num >= 0) return num;
        if (/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?(?:\s*[KMB])?$/i.test(text)) return parseCompactNumber(text);
        return null;
      };
      const reactionObj = post.reaction_counts || post.reaction_breakdown;
      const reactionSum = reactionObj && typeof reactionObj === 'object'
        ? Object.values(reactionObj).reduce((acc, v) => acc + (metric(v) || 0), 0)
        : null;
      const engagement = {
        likes: metric(
          stats.digg_count ?? stats.diggCount ?? stats.like_count ?? stats.likeCountInt ?? stats.likeCount ??
          stats.likeCountText ?? stats.likes ?? stats.reaction_count ?? stats.reactions_count ??
          post.edge_media_preview_like?.count ?? data.like_count
        ) ?? (reactionSum > 0 ? reactionSum : null),
        comments: metric(
          stats.comment_count ?? stats.commentCountInt ?? stats.commentCount ?? stats.commentCountText ??
          stats.comments_count ?? stats.comments ?? post.edge_media_to_comment?.count ?? data.comment_count
        ),
        shares: metric(stats.share_count ?? stats.shareCount ?? stats.shares_count ?? stats.shares ?? data.share_count),
        saves: metric(stats.collect_count ?? stats.collectCount ?? stats.save_count ?? stats.saves),
        postedAt: normalizePostedAt(
          post.create_time ?? post.createTime ?? post.created_at ?? post.created_time ?? post.creation_time ??
          post.taken_at_timestamp ?? post.publishDate ?? post.uploadDate ?? post.publishedAt ?? post.published_at ??
          post.publish_time ?? post.postedAt ?? data.created_time
        )
      };
      const count = String(views ?? '').trim();
      if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?(?:\s*[KMB])?$/i.test(count)) {
        return { error: true, message: 'ScrapeCreators did not return a public view count. You can enter it manually.' };
      }
      const caption = decodeHtmlEntities(
        post.desc || post.title || post.description || post.text || post.message ||
        post.edge_media_to_caption?.edges?.[0]?.node?.text || data.description || ''
      ).slice(0, 260);
      return {
        platform,
        ...engagement,
        views: parseCompactNumber(count),
        creator: typeof creator === 'string' ? creator.trim().slice(0, 160) : '',
        caption,
        scrapedAt: new Date().toISOString()
      };
    }

    let result = null;

    if (classified.platform === 'facebook') {
      const postObj = data.post || data.data || data;
      const reactionObj = postObj.reaction_counts || postObj.reaction_breakdown;
      const reactionSum =
        reactionObj && typeof reactionObj === 'object'
          ? Object.values(reactionObj).reduce((acc, v) => acc + parseCompactNumber(v), 0)
          : 0;
      const views = parseCompactNumber(
        postObj.view_count ??
          postObj.video_view_count ??
          postObj.play_count ??
          postObj.views ??
          data.view_count ??
          0
      );
      const likes =
        parseCompactNumber(
          postObj.like_count ??
            postObj.reaction_count ??
            postObj.reactions_count ??
            postObj.likes ??
            data.like_count ??
            0
        ) || reactionSum;
      const comments = parseCompactNumber(
        postObj.comment_count ??
          postObj.comments_count ??
          postObj.comments ??
          data.comment_count ??
          0
      );
      const shares = parseCompactNumber(
        postObj.share_count ??
          postObj.shares_count ??
          postObj.shares ??
          data.share_count ??
          0
      );
      const saves = parseCompactNumber(postObj.save_count ?? postObj.saves ?? 0);
      const creator =
        postObj.author?.name ||
        postObj.user?.name ||
        postObj.page?.name ||
        postObj.owner?.name ||
        postObj.author_name ||
        postObj.page_name ||
        data.author?.name ||
        data.page?.name ||
        'Facebook Page';
      const caption = decodeHtmlEntities(
        postObj.description || postObj.text || postObj.message || postObj.title || data.description || ''
      ).slice(0, 220);
      const postedAt = normalizePostedAt(
        postObj.created_time ??
          postObj.creation_time ??
          postObj.publish_time ??
          postObj.published_at ??
          postObj.timestamp ??
          data.created_time ??
          ''
      );
      const lowerUrl = classified.url.toLowerCase();
      const contentType =
        lowerUrl.includes('/reel') || lowerUrl.includes('/share/r/')
          ? 'Reel'
          : lowerUrl.includes('/video') || lowerUrl.includes('/watch') || lowerUrl.includes('/share/v/') || views > 0
            ? 'Video'
            : lowerUrl.includes('/photo')
              ? 'Photo Post'
              : 'Post';

      result = {
        id: makeStableId('facebook', classified.url),
        platform: 'facebook',
        contentType,
        url: classified.url,
        creator: String(creator).trim() || 'Facebook Page',
        caption: caption || `Facebook ${contentType}`,
        thumbnail:
          postObj.thumbnail ||
          postObj.image ||
          postObj.attachments?.[0]?.media?.image?.src ||
          '',
        views,
        likes,
        comments,
        shares,
        saves,
        engagementRate: calculateEngagementRate({ views, likes, comments, shares }),
        scrapeSource: 'scrapecreators',
        postedAt,
        scrapedAt: new Date().toISOString()
      };

      result = await enrichCreatorDisplayName(result);
      await enrichPostDate(result);
      await enrichFacebookMissingMetrics(result);
    } else if (classified.platform === 'youtube') {
      const yt = data.video || data.data || data;
      const views = parseCompactNumber(
        yt.viewCountInt ?? yt.view_count ?? yt.views ?? yt.viewCountText ?? 0
      );
      const likes = parseCompactNumber(
        yt.likeCountInt ?? yt.like_count ?? yt.likes ?? yt.likeCountText ?? 0
      );
      const comments = parseCompactNumber(
        yt.commentCountInt ?? yt.comment_count ?? yt.comments ?? yt.commentCountText ?? 0
      );
      const creator =
        yt.channel?.title ||
        yt.channel?.name ||
        yt.channelTitle ||
        yt.channelName ||
        yt.author?.name ||
        (typeof yt.author === 'string' ? yt.author : '') ||
        'YouTube Creator';
      const caption = decodeHtmlEntities(yt.title || yt.description || '').slice(0, 220);
      const postedAt = normalizePostedAt(
        yt.publishDate ?? yt.uploadDate ?? yt.publishedAt ?? yt.published_at ?? ''
      );
      const isShort = classified.url.toLowerCase().includes('/shorts/');

      result = {
        id: makeStableId('youtube', classified.url),
        platform: 'youtube',
        contentType: isShort ? 'Short' : 'Video',
        url: classified.url,
        creator: String(creator).trim() || 'YouTube Creator',
        caption: caption || (isShort ? 'YouTube Short' : 'YouTube Video'),
        thumbnail: yt.thumbnail || yt.thumbnails?.[0]?.url || '',
        views,
        likes,
        comments,
        shares: 0,
        saves: 0,
        engagementRate: calculateEngagementRate({ views, likes, comments, shares: 0 }),
        scrapeSource: 'scrapecreators',
        postedAt,
        scrapedAt: new Date().toISOString()
      };
    } else {
      // TikTok
      const item = data.aweme_detail || data.video || data.data || data;
      const stats = item.statistics || item.stats || item;
      const views = parseCompactNumber(
        stats.play_count ?? stats.playCount ?? item.play_count ?? item.views ?? 0
      );
      const likes = parseCompactNumber(
        stats.digg_count ?? stats.diggCount ?? item.like_count ?? item.likes ?? 0
      );
      const comments = parseCompactNumber(
        stats.comment_count ?? stats.commentCount ?? item.comment_count ?? item.comments ?? 0
      );
      const shares = parseCompactNumber(
        stats.share_count ?? stats.shareCount ?? item.share_count ?? item.shares ?? 0
      );
      const saves = parseCompactNumber(
        stats.collect_count ?? stats.collectCount ?? item.save_count ?? item.saves ?? 0
      );
      const creator =
        item.author?.nickname ||
        item.author?.unique_id ||
        item.author?.uniqueId ||
        item.author_name ||
        'TikTok Creator';
      const caption = decodeHtmlEntities(item.desc || item.description || item.title || '').slice(
        0,
        220
      );
      const postedAt = normalizePostedAt(
        item.create_time ?? item.createTime ?? item.created_at ?? ''
      );
      const isPhoto = classified.url.toLowerCase().includes('/photo/');

      result = {
        id: makeStableId('tiktok', classified.url),
        platform: 'tiktok',
        contentType: isPhoto ? 'Photo' : 'Video',
        url: classified.url,
        creator: String(creator).trim() || 'TikTok Creator',
        caption: caption || 'TikTok Video',
        thumbnail:
          item.video?.cover?.url_list?.[0] ||
          item.video?.origin_cover?.url_list?.[0] ||
          item.thumbnail ||
          '',
        views,
        likes,
        comments,
        shares,
        saves,
        engagementRate: calculateEngagementRate({ views, likes, comments, shares }),
        scrapeSource: 'scrapecreators',
        postedAt,
        scrapedAt: new Date().toISOString()
      };
    }

    return result;
  } catch (err) {
    return {
      error: true,
      url: classified.url,
      message: videoMetricsOnly
        ? 'ScrapeCreators is temporarily unavailable. Try again or enter the metrics manually.'
        : `ScrapeCreators request failed: ${err?.message || String(err)}`
    };
  }
}

export async function scrapeFreeVideoMetrics(classified, env = {}) {
  if (!classified?.valid) return null;
  if (classified.platform !== 'youtube' && classified.platform !== 'tiktok') return null;
  const raw = classified.platform === 'youtube'
    ? await scrapeYouTube(classified, env)
    : await scrapeTikTok(classified, env);
  if (!raw || raw.error) return null;
  const hasRealStats = classified.platform === 'youtube'
    ? raw.views > 0 || raw.scrapeSource === 'youtube_api_v3'
    : raw.scrapeSource !== 'oembed_partial' && raw.views >= 0;
  if (!hasRealStats) return null;
  return {
    platform: raw.platform,
    views: Number(raw.views) || 0,
    likes: Number.isFinite(raw.likes) ? raw.likes : null,
    comments: Number.isFinite(raw.comments) ? raw.comments : null,
    shares: raw.platform === 'tiktok' && Number.isFinite(raw.shares) ? raw.shares : null,
    saves: raw.platform === 'tiktok' && Number.isFinite(raw.saves) ? raw.saves : null,
    postedAt: raw.postedAt || '',
    creator: String(raw.creator || '').trim().slice(0, 160),
    caption: String(raw.caption || '').trim().slice(0, 260),
    scrapeSource: raw.platform === 'youtube' ? 'free_youtube' : 'free_tiktok',
    scrapedAt: raw.scrapedAt || new Date().toISOString()
  };
}

export async function scrapeUrl(rawUrl, { env = {}, provider = 'live', brightData = {}, onCredits } = {}) {
  const classified = classifyUrl(rawUrl);
  if (!classified || !classified.valid) {
    return {
      error: true,
      url: rawUrl,
      message: 'Unsupported URL. Only TikTok, Facebook, and YouTube links are supported.'
    };
  }

  // Free-first routing for YouTube & TikTok (pay ScrapeCreators only for Facebook)
  if (
    env.FREE_YT_TT_SCRAPE === 'true' &&
    provider === 'scrapecreators' &&
    (classified.platform === 'youtube' || classified.platform === 'tiktok')
  ) {
    const freeRes = classified.platform === 'youtube'
      ? await scrapeYouTube(classified, env)
      : await scrapeTikTok(classified, env);
    const freeOk = freeRes && !freeRes.error && (
      classified.platform === 'youtube'
        ? freeRes.views > 0 || freeRes.scrapeSource === 'youtube_api_v3'
        : freeRes.scrapeSource !== 'oembed_partial'
    );
    if (freeOk) {
      return {
        ...freeRes,
        scrapeSource: classified.platform === 'youtube' ? 'free_youtube' : 'free_tiktok',
        scrapeNote: `Extracted free (0 paid credits)`
      };
    }
  }

  const scKey = String(env.SCRAPECREATORS_API_KEY || '').trim();
  if (provider === 'scrapecreators') {
    if (!scKey) {
      return {
        error: true,
        url: rawUrl,
        message: 'ScrapeCreators API key is not configured.'
      };
    }
    return scrapeViaScrapeCreators(classified, { apiKey: scKey, onCredits });
  }

  const bdKey = (brightData?.apiKey || env.BRIGHTDATA_API_KEY || '').trim();
  if (provider === 'brightdata') {
    if (!bdKey) {
      return {
        error: true,
        url: rawUrl,
        message:
          'Bright Data API key is not configured. Enter your Bright Data API token in Bright Data Settings or set BRIGHTDATA_API_KEY on Cloudflare Workers.'
      };
    }
    return scrapeViaBrightData(classified, {
      apiKey: bdKey,
      datasets: brightData?.datasets || {}
    });
  }

  if (classified.platform === 'youtube') {
    return scrapeYouTube(classified, env);
  }
  if (classified.platform === 'tiktok') {
    return scrapeTikTok(classified, env);
  }
  return scrapeFacebook(classified, env);
}
