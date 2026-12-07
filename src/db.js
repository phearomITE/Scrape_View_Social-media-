/**
 * Cloudflare D1 Database Repository for SocialPulse Scraper Dashboard
 */

import { calculateEngagementRate } from './scraper.js';

export function mapRowToPost(row) {
  if (!row) return null;
  const views = Number(row.views || 0);
  const likes = Number(row.likes || 0);
  const comments = Number(row.comments || 0);
  const shares = Number(row.shares || 0);
  const saves = Number(row.saves || 0);
  return {
    id: row.id,
    platform: row.platform,
    contentType: row.content_type,
    creator: row.creator,
    url: row.url,
    caption: row.caption,
    views,
    likes,
    comments,
    shares,
    saves,
    engagementRate:
      row.engagement_rate !== undefined && row.engagement_rate !== null
        ? Number(row.engagement_rate)
        : calculateEngagementRate({ views, likes, comments, shares }),
    lastDeltaViews: Number(row.last_delta_views || 0),
    scrapeSource: row.scrape_source || 'live',
    scrapeNote: row.scrape_note || '',
    scrapedAt: row.scraped_at
  };
}

export async function listPosts(db, { platform = 'all', q = '', sort = 'newest' } = {}) {
  const conditions = [];
  const params = [];

  if (platform && platform !== 'all') {
    conditions.push('platform = ?');
    params.push(platform.toLowerCase());
  }

  if (q && q.trim()) {
    const like = `%${q.trim().toLowerCase()}%`;
    conditions.push('(LOWER(creator) LIKE ? OR LOWER(caption) LIKE ? OR LOWER(url) LIKE ?)');
    params.push(like, like, like);
  }

  const orderMap = {
    newest: 'scraped_at DESC',
    views_desc: 'views DESC',
    likes_desc: 'likes DESC',
    comments_desc: 'comments DESC',
    er_desc: 'engagement_rate DESC'
  };
  const orderBy = orderMap[sort] || 'scraped_at DESC';
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const stmt = db.prepare(`SELECT * FROM tracked_posts ${whereClause} ORDER BY ${orderBy} LIMIT 500`);
  const { results } = await (params.length ? stmt.bind(...params) : stmt).all();
  return (results || []).map(mapRowToPost);
}

export async function getPostById(db, id) {
  const row = await db.prepare('SELECT * FROM tracked_posts WHERE id = ?').bind(id).first();
  return mapRowToPost(row);
}

export async function upsertPost(db, item) {
  const existing = await db
    .prepare('SELECT id, views FROM tracked_posts WHERE url = ? OR id = ? LIMIT 1')
    .bind(item.url, item.id)
    .first();

  const postId = existing ? existing.id : item.id;
  const prevViews = existing ? Number(existing.views || 0) : 0;
  const deltaViews = existing ? Math.max(0, (Number(item.views) || 0) - prevViews) : 0;
  const er = calculateEngagementRate(item);
  const nowIso = item.scrapedAt || new Date().toISOString();

  if (existing) {
    await db
      .prepare(
        `UPDATE tracked_posts
         SET platform = ?, content_type = ?, creator = ?, url = ?, caption = ?,
             views = ?, likes = ?, comments = ?, shares = ?, saves = ?,
             engagement_rate = ?, last_delta_views = ?, scrape_source = ?, scrape_note = ?,
             scraped_at = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        item.platform,
        item.contentType || 'Video',
        item.creator || 'Unknown',
        item.url,
        item.caption || '',
        Number(item.views || 0),
        Number(item.likes || 0),
        Number(item.comments || 0),
        Number(item.shares || 0),
        Number(item.saves || 0),
        er,
        deltaViews,
        item.scrapeSource || 'live',
        item.scrapeNote || '',
        nowIso,
        nowIso,
        postId
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO tracked_posts (
          id, platform, content_type, creator, url, caption,
          views, likes, comments, shares, saves,
          engagement_rate, last_delta_views, scrape_source, scrape_note, scraped_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        postId,
        item.platform,
        item.contentType || 'Video',
        item.creator || 'Unknown',
        item.url,
        item.caption || '',
        Number(item.views || 0),
        Number(item.likes || 0),
        Number(item.comments || 0),
        Number(item.shares || 0),
        Number(item.saves || 0),
        er,
        0,
        item.scrapeSource || 'live',
        item.scrapeNote || '',
        nowIso
      )
      .run();
  }

  // Record historical snapshot
  await db
    .prepare(
      `INSERT INTO scrape_history (post_id, views, likes, comments, shares, saves, engagement_rate, scraped_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      postId,
      Number(item.views || 0),
      Number(item.likes || 0),
      Number(item.comments || 0),
      Number(item.shares || 0),
      Number(item.saves || 0),
      er,
      nowIso
    )
    .run();

  return getPostById(db, postId);
}

export async function updatePostManual(db, id, patch) {
  const current = await getPostById(db, id);
  if (!current) return null;

  const next = {
    ...current,
    contentType: patch.contentType !== undefined ? String(patch.contentType).trim() : current.contentType,
    creator: patch.creator !== undefined ? String(patch.creator).trim() : current.creator,
    caption: patch.caption !== undefined ? String(patch.caption).trim() : current.caption,
    views: patch.views !== undefined ? Math.max(0, Math.round(Number(patch.views) || 0)) : current.views,
    likes: patch.likes !== undefined ? Math.max(0, Math.round(Number(patch.likes) || 0)) : current.likes,
    comments: patch.comments !== undefined ? Math.max(0, Math.round(Number(patch.comments) || 0)) : current.comments,
    shares: patch.shares !== undefined ? Math.max(0, Math.round(Number(patch.shares) || 0)) : current.shares,
    saves: patch.saves !== undefined ? Math.max(0, Math.round(Number(patch.saves) || 0)) : current.saves,
    scrapeSource: 'manual',
    scrapeNote: 'Updated manually in dashboard',
    scrapedAt: new Date().toISOString()
  };

  return upsertPost(db, next);
}

export async function deletePost(db, id) {
  await db.prepare('DELETE FROM scrape_history WHERE post_id = ?').bind(id).run();
  const res = await db.prepare('DELETE FROM tracked_posts WHERE id = ?').bind(id).run();
  return (res.meta?.changes || 0) > 0;
}

export async function deleteAllPosts(db) {
  await db.prepare('DELETE FROM scrape_history').run();
  const res = await db.prepare('DELETE FROM tracked_posts').run();
  return Number(res.meta?.changes || 0);
}

export async function getPostHistory(db, postId) {
  const { results } = await db
    .prepare(
      'SELECT id, post_id, views, likes, comments, shares, saves, engagement_rate, scraped_at FROM scrape_history WHERE post_id = ? ORDER BY scraped_at DESC LIMIT 50'
    )
    .bind(postId)
    .all();
  return results || [];
}

export function buildCsvExport(posts) {
  const headers = [
    'Platform',
    'Content Type',
    'Creator',
    'URL',
    'Caption',
    'Views',
    'Likes',
    'Comments',
    'Shares',
    'Saves',
    'Engagement Rate (%)',
    'Scraped At (ISO)'
  ];

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = posts.map((item) =>
    [
      String(item.platform || '').toUpperCase(),
      item.contentType || 'Video',
      item.creator || '',
      item.url || '',
      item.caption || '',
      item.views || 0,
      item.likes || 0,
      item.comments || 0,
      item.shares || 0,
      item.saves || 0,
      calculateEngagementRate(item).toFixed(2),
      item.scrapedAt || ''
    ]
      .map(escapeCsv)
      .join(',')
  );

  // UTF-8 BOM ensures Excel opens Khmer & Unicode captions cleanly
  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}
