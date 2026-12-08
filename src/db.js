/**
 * Cloudflare D1 Database Repository for SocialPulse Scraper Dashboard
 * Scoped per signed-in user (owner_email) so each account sees only its own tracked links.
 */

import { calculateEngagementRate } from './scraper.js';

function shortOwnerKey(ownerEmail) {
  const clean = String(ownerEmail || '').trim().toLowerCase();
  let h = 0;
  for (let i = 0; i < clean.length; i++) {
    h = (h << 5) - h + clean.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h).toString(36);
}

export function mapRowToPost(row) {
  if (!row) return null;
  const views = Number(row.views || 0);
  const likes = Number(row.likes || 0);
  const comments = Number(row.comments || 0);
  const shares = Number(row.shares || 0);
  const saves = Number(row.saves || 0);
  return {
    id: row.id,
    ownerEmail: row.owner_email || '',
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
    scrapeDurationMs: Number(row.scrape_duration_ms || 0),
    postedAt: row.posted_at || '',
    scrapeSource: row.scrape_source || 'live',
    scrapeNote: row.scrape_note || '',
    scrapedAt: row.scraped_at
  };
}

export async function listPosts(
  db,
  { ownerEmail = '', platform = 'all', q = '', sort = 'newest' } = {}
) {
  const conditions = ['owner_email = ?'];
  const params = [String(ownerEmail || '').trim().toLowerCase()];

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
    posted_desc: 'posted_at DESC, scraped_at DESC',
    views_desc: 'views DESC',
    likes_desc: 'likes DESC',
    comments_desc: 'comments DESC',
    er_desc: 'engagement_rate DESC'
  };
  const orderBy = orderMap[sort] || 'scraped_at DESC';
  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const stmt = db.prepare(`SELECT * FROM tracked_posts ${whereClause} ORDER BY ${orderBy} LIMIT 500`);
  const { results } = await stmt.bind(...params).all();
  return (results || []).map(mapRowToPost);
}

export async function getPostById(db, id, ownerEmail = null) {
  if (ownerEmail !== null && ownerEmail !== undefined) {
    const row = await db
      .prepare('SELECT * FROM tracked_posts WHERE id = ? AND owner_email = ?')
      .bind(id, String(ownerEmail).trim().toLowerCase())
      .first();
    return mapRowToPost(row);
  }
  const row = await db.prepare('SELECT * FROM tracked_posts WHERE id = ?').bind(id).first();
  return mapRowToPost(row);
}

export async function upsertPost(db, item, ownerEmail = '') {
  const owner = String(ownerEmail || item.ownerEmail || '').trim().toLowerCase();
  const scopedDefaultId = owner
    ? item.id.startsWith(`${shortOwnerKey(owner)}_`)
      ? item.id
      : `${shortOwnerKey(owner)}_${item.id}`
    : item.id;

  const existing = await db
    .prepare(
      'SELECT id, views, posted_at FROM tracked_posts WHERE owner_email = ? AND (url = ? OR id = ?) LIMIT 1'
    )
    .bind(owner, item.url, scopedDefaultId)
    .first();

  const postId = existing ? existing.id : scopedDefaultId;
  const prevViews = existing ? Number(existing.views || 0) : 0;
  const deltaViews = existing ? Math.max(0, (Number(item.views) || 0) - prevViews) : 0;
  const er = calculateEngagementRate(item);
  const nowIso = item.scrapedAt || new Date().toISOString();
  const durationMs = Math.max(0, Math.round(Number(item.scrapeDurationMs || 0)));
  const postedAt = String(item.postedAt || existing?.posted_at || '').trim();

  if (existing) {
    await db
      .prepare(
        `UPDATE tracked_posts
         SET platform = ?, content_type = ?, creator = ?, url = ?, caption = ?,
             views = ?, likes = ?, comments = ?, shares = ?, saves = ?,
             engagement_rate = ?, last_delta_views = ?, scrape_duration_ms = ?,
             posted_at = ?, scrape_source = ?, scrape_note = ?, scraped_at = ?, updated_at = ?
         WHERE id = ? AND owner_email = ?`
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
        durationMs,
        postedAt,
        item.scrapeSource || 'live',
        item.scrapeNote || '',
        nowIso,
        nowIso,
        postId,
        owner
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO tracked_posts (
          id, owner_email, platform, content_type, creator, url, caption,
          views, likes, comments, shares, saves,
          engagement_rate, last_delta_views, scrape_duration_ms,
          posted_at, scrape_source, scrape_note, scraped_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        postId,
        owner,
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
        durationMs,
        postedAt,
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

  return getPostById(db, postId, owner);
}

export async function updatePostManual(db, id, patch, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const current = await getPostById(db, id, owner);
  if (!current) return null;

  const next = {
    ...current,
    contentType:
      patch.contentType !== undefined ? String(patch.contentType).trim() : current.contentType,
    creator: patch.creator !== undefined ? String(patch.creator).trim() : current.creator,
    caption: patch.caption !== undefined ? String(patch.caption).trim() : current.caption,
    views:
      patch.views !== undefined ? Math.max(0, Math.round(Number(patch.views) || 0)) : current.views,
    likes:
      patch.likes !== undefined ? Math.max(0, Math.round(Number(patch.likes) || 0)) : current.likes,
    comments:
      patch.comments !== undefined
        ? Math.max(0, Math.round(Number(patch.comments) || 0))
        : current.comments,
    shares:
      patch.shares !== undefined
        ? Math.max(0, Math.round(Number(patch.shares) || 0))
        : current.shares,
    saves:
      patch.saves !== undefined ? Math.max(0, Math.round(Number(patch.saves) || 0)) : current.saves,
    scrapeSource: 'manual',
    scrapeNote: 'Updated manually in dashboard',
    scrapedAt: new Date().toISOString()
  };

  return upsertPost(db, next, owner);
}

export async function deletePost(db, id, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const existing = await getPostById(db, id, owner);
  if (!existing) return false;
  await db.prepare('DELETE FROM scrape_history WHERE post_id = ?').bind(id).run();
  const res = await db
    .prepare('DELETE FROM tracked_posts WHERE id = ? AND owner_email = ?')
    .bind(id, owner)
    .run();
  return (res.meta?.changes || 0) > 0;
}

export async function deleteAllPosts(db, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  await db
    .prepare(
      'DELETE FROM scrape_history WHERE post_id IN (SELECT id FROM tracked_posts WHERE owner_email = ?)'
    )
    .bind(owner)
    .run();
  const res = await db
    .prepare('DELETE FROM tracked_posts WHERE owner_email = ?')
    .bind(owner)
    .run();
  return Number(res.meta?.changes || 0);
}

export async function getPostHistory(db, postId, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const existing = await getPostById(db, postId, owner);
  if (!existing) return [];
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
    'Reactions',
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
