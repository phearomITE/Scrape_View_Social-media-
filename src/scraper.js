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

export function classifyUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  let normalizedUrl = trimmed;
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('tiktok.com')) {
      return { valid: true, platform: 'tiktok', url: normalizedUrl, parsed };
    }
    if (host.includes('facebook.com') || host.includes('fb.watch') || host.includes('fb.com')) {
      return { valid: true, platform: 'facebook', url: normalizedUrl, parsed };
    }
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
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
  const idx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live');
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
  const idMatch = url.match(/(?:video|reel|videos|shorts)\/([A-Za-z0-9_-]{6,})/) || url.match(/[?&]v=([A-Za-z0-9_-]{6,})/);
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

  return {
    contentType: isShort ? 'Short' : 'Video',
    creator,
    caption,
    views,
    likes,
    comments,
    shares: 0,
    saves: 0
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
        const handle = itemStruct.author?.uniqueId || itemStruct.author?.nickname || '';
        creator = handle ? (handle.startsWith('@') ? handle : `@${handle}`) : '';
        caption = itemStruct.desc || '';
        const stats = itemStruct.stats || itemStruct.statsV2 || {};
        views = parseCompactNumber(stats.playCount);
        likes = parseCompactNumber(stats.diggCount);
        comments = parseCompactNumber(stats.commentCount);
        shares = parseCompactNumber(stats.shareCount);
        saves = parseCompactNumber(stats.collectCount);
        return { contentType, creator, caption, views, likes, comments, shares, saves, parsed: true };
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
  const uniqueIdMatch = html.match(/"uniqueId"\s*:\s*"([^"]+)"/);

  if (playMatch) views = Number(playMatch[1]) || 0;
  if (diggMatch) likes = Number(diggMatch[1]) || 0;
  if (commentMatch) comments = Number(commentMatch[1]) || 0;
  if (shareMatch) shares = Number(shareMatch[1]) || 0;
  if (collectMatch) saves = Number(collectMatch[1]) || 0;
  if (uniqueIdMatch) creator = `@${uniqueIdMatch[1]}`;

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
    const m = html.match(/"share_count"\s*:\s*\{\s*"count"\s*:\s*(\d+)/);
    if (m) shares = Number(m[1]) || 0;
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

  return {
    contentType,
    creator,
    caption: caption || ogTitle || '',
    views,
    likes,
    comments,
    shares,
    saves,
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
    scrapeSource: source,
    scrapeNote: note,
    scrapedAt: new Date().toISOString()
  };
}

// ============================================================================
// SIMULATED DEMO GENERATOR (When user explicitly chooses Demo Mode)
// ============================================================================
export function generateSimulatedScrapeData(classified) {
  const { platform, url, parsed } = classified;
  const pathParts = parsed.pathname.split('/').filter(Boolean);
  const seed = deterministicHash(url);

  if (platform === 'tiktok') {
    const handlePart = pathParts.find((p) => p.startsWith('@'));
    const creator = handlePart || `@creator_${(seed % 899) + 100}`;
    const views = ((seed % 750) + 45) * 1000 + (seed % 999);
    const erTarget = 0.032 + (seed % 65) / 1000;
    const totalEng = Math.floor(views * erTarget);
    const likes = Math.floor(totalEng * 0.84);
    const comments = Math.floor(totalEng * 0.06);
    const shares = Math.max(12, totalEng - likes - comments);
    const saves = Math.floor(likes * 0.14);
    const captions = [
      'Behind the scenes of our latest product shoot! Let us know what you think #FYP #Trending',
      'Full breakdown of how this viral workflow saves 6 hours every week.',
      'Day in the life creating content in Southeast Asia — gear list in bio!',
      'Wait until the end for the final before & after comparison!'
    ];
    return {
      id: makeStableId('tiktok', url),
      platform: 'tiktok',
      contentType: url.includes('/photo/') ? 'Photo Carousel' : 'Video',
      creator,
      url,
      caption: captions[seed % captions.length],
      views,
      likes,
      comments,
      shares,
      saves,
      engagementRate: calculateEngagementRate({ views, likes, comments, shares }),
      scrapeSource: 'demo',
      scrapeNote: 'Simulated demo telemetry',
      scrapedAt: new Date().toISOString()
    };
  }

  if (platform === 'facebook') {
    const pagePart =
      pathParts[0] && !['reel', 'watch', 'share', 'photo'].includes(pathParts[0].toLowerCase())
        ? pathParts[0].replace(/[.-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : `Page Insights #${(seed % 89) + 10}`;
    const isReel = url.toLowerCase().includes('reel') || url.toLowerCase().includes('fb.watch');
    const views = ((seed % 420) + 28) * 1000 + (seed % 850);
    const erTarget = 0.018 + (seed % 48) / 1000;
    const totalEng = Math.floor(views * erTarget);
    const likes = Math.floor(totalEng * 0.72);
    const comments = Math.floor(totalEng * 0.11);
    const shares = Math.max(8, totalEng - likes - comments);
    const saves = Math.floor(shares * 0.45);
    const captions = [
      'Watch the full story on how local brands are doubling video retention this quarter.',
      'Highlights from yesterday’s live community Q&A session. Drop your questions below!',
      'Quick step-by-step guide you can save and share with your team.',
      'New episode out now! Thanks to everyone who tuned in and shared feedback.'
    ];
    return {
      id: makeStableId('facebook', url),
      platform: 'facebook',
      contentType: isReel ? 'Reel' : 'Video Post',
      creator: pagePart.slice(0, 28),
      url,
      caption: captions[seed % captions.length],
      views,
      likes,
      comments,
      shares,
      saves,
      engagementRate: calculateEngagementRate({ views, likes, comments, shares }),
      scrapeSource: 'demo',
      scrapeNote: 'Simulated demo telemetry',
      scrapedAt: new Date().toISOString()
    };
  }

  const isShort = url.toLowerCase().includes('/shorts/');
  const channelPart = pathParts.find((p) => p.startsWith('@')) || `Channel Studio #${(seed % 89) + 10}`;
  const views = ((seed % 890) + 35) * 1000 + (seed % 920);
  const erTarget = 0.025 + (seed % 52) / 1000;
  const totalEng = Math.floor(views * erTarget);
  const likes = Math.floor(totalEng * 0.91);
  const comments = Math.max(5, totalEng - likes);
  const titles = [
    'Complete Deep-Dive Review & Benchmark Comparison (2026 Edition)',
    'How We Scaled From 0 to 100K Subscribers Using Automated Workflows',
    '60-Second Studio Setup Tour — Lighting, Mic & Camera Gear!',
    'Why Everyone Is Switching to This New Developer Stack'
  ];
  return {
    id: makeStableId('youtube', url),
    platform: 'youtube',
    contentType: isShort ? 'Short' : 'Video',
    creator: channelPart.slice(0, 28),
    url,
    caption: titles[seed % titles.length],
    views,
    likes,
    comments,
    shares: 0,
    saves: 0,
    engagementRate: calculateEngagementRate({ views, likes, comments, shares: 0 }),
    scrapeSource: 'demo',
    scrapeNote: 'Simulated demo telemetry',
    scrapedAt: new Date().toISOString()
  };
}

export async function scrapeUrl(rawUrl, { mode = 'live', env = {} } = {}) {
  const classified = classifyUrl(rawUrl);
  if (!classified || !classified.valid) {
    return {
      error: true,
      url: rawUrl,
      message: 'Unsupported URL. Only TikTok, Facebook, and YouTube links are supported.'
    };
  }

  if (mode === 'demo') {
    return generateSimulatedScrapeData(classified);
  }

  if (classified.platform === 'youtube') {
    return scrapeYouTube(classified, env);
  }
  if (classified.platform === 'tiktok') {
    return scrapeTikTok(classified, env);
  }
  return scrapeFacebook(classified, env);
}
