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
      'SELECT id, views, likes, comments, shares, saves, posted_at FROM tracked_posts WHERE owner_email = ? AND (url = ? OR id = ?) LIMIT 1'
    )
    .bind(owner, item.url, scopedDefaultId)
    .first();

  const postId = existing ? existing.id : scopedDefaultId;
  const isManual = item.scrapeSource === 'manual';
  const finalViews =
    existing && !isManual
      ? Math.max(Number(item.views || 0), Number(existing.views || 0))
      : Number(item.views || 0);
  const finalLikes =
    existing && !isManual
      ? Math.max(Number(item.likes || 0), Number(existing.likes || 0))
      : Number(item.likes || 0);
  const finalComments =
    existing && !isManual
      ? Math.max(Number(item.comments || 0), Number(existing.comments || 0))
      : Number(item.comments || 0);
  const finalShares =
    existing && !isManual
      ? Math.max(Number(item.shares || 0), Number(existing.shares || 0))
      : Number(item.shares || 0);
  const finalSaves =
    existing && !isManual
      ? Math.max(Number(item.saves || 0), Number(existing.saves || 0))
      : Number(item.saves || 0);

  const prevViews = existing ? Number(existing.views || 0) : 0;
  const deltaViews = existing ? Math.max(0, finalViews - prevViews) : 0;
  const er = calculateEngagementRate({
    views: finalViews,
    likes: finalLikes,
    comments: finalComments,
    shares: finalShares
  });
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
        finalViews,
        finalLikes,
        finalComments,
        finalShares,
        finalSaves,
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

// ============================================================================
// MULTIPLE AUTO-REFRESH SCHEDULES (Cloudflare D1)
// ============================================================================
export function computeNextRunIso({
  scheduleType = 'daily',
  runDate = '',
  timeOfDay = '08:00',
  intervalMinutes = 360,
  tzOffsetMinutes = 420,
  fromMs = Date.now()
} = {}) {
  const match = String(timeOfDay || '08:00').match(/^(\d{1,2}):(\d{2})$/);
  const hh = match ? Math.min(23, Math.max(0, Number(match[1]))) : 8;
  const mm = match ? Math.min(59, Math.max(0, Number(match[2]))) : 0;
  const tz = Number.isFinite(Number(tzOffsetMinutes)) ? Number(tzOffsetMinutes) : 420;

  if (scheduleType === 'once') {
    const dm = String(runDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dm) {
      const targetUtcMs =
        Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), hh, mm, 0) - tz * 60000;
      return new Date(targetUtcMs).toISOString();
    }
  }

  if (scheduleType === 'interval') {
    const dm = String(runDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dm) {
      const startUtcMs =
        Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), hh, mm, 0) - tz * 60000;
      if (startUtcMs > fromMs + 5000) {
        return new Date(startUtcMs).toISOString();
      }
    }
    const mins = Math.max(15, Math.min(10080, Number(intervalMinutes) || 360));
    return new Date(fromMs + mins * 60000).toISOString();
  }

  // Daily at timeOfDay (respecting optional future start runDate)
  const dm = String(runDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dm) {
    const startUtcMs =
      Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), hh, mm, 0) - tz * 60000;
    if (startUtcMs > fromMs + 5000) {
      return new Date(startUtcMs).toISOString();
    }
  }
  const localNow = new Date(fromMs + tz * 60000);
  let targetUtcMs =
    Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate(), hh, mm, 0) -
    tz * 60000;
  if (targetUtcMs <= fromMs + 5000) {
    targetUtcMs += 86400000;
  }
  return new Date(targetUtcMs).toISOString();
}

function parseTargetPages(raw) {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((s) => String(s || '').trim()).filter(Boolean))).slice(0, 100);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return Array.from(new Set(arr.map((s) => String(s || '').trim()).filter(Boolean))).slice(0, 100);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function mapScheduleRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerEmail: row.owner_email || '',
    name: row.name || 'Auto Refresh',
    platform: row.platform || 'all',
    scheduleType: row.schedule_type || 'daily',
    runDate: row.run_date || '',
    timeOfDay: row.time_of_day || '08:00',
    intervalMinutes: Number(row.interval_minutes || 360),
    tzOffsetMinutes: Number(row.tz_offset_minutes ?? 420),
    targetPages: parseTargetPages(row.target_pages),
    enabled: Boolean(row.enabled),
    lastRunAt: row.last_run_at || '',
    nextRunAt: row.next_run_at || '',
    lastStatus: row.last_status || '',
    createdAt: row.created_at || ''
  };
}

export async function listSchedules(db, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const { results } = await db
    .prepare('SELECT * FROM refresh_schedules WHERE owner_email = ? ORDER BY created_at DESC LIMIT 50')
    .bind(owner)
    .all();
  return (results || []).map(mapScheduleRow);
}

export async function getScheduleById(db, id, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const row = await db
    .prepare('SELECT * FROM refresh_schedules WHERE id = ? AND owner_email = ?')
    .bind(id, owner)
    .first();
  return mapScheduleRow(row);
}

export async function createSchedule(db, ownerEmail, payload = {}) {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const id = `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const name = String(payload.name || 'Auto Refresh').trim().slice(0, 80) || 'Auto Refresh';
  const rawPlat = String(payload.platform || 'all').toLowerCase();
  const platform = ['all', 'tiktok', 'youtube', 'facebook'].includes(rawPlat) ? rawPlat : 'all';
  const rawType = String(payload.scheduleType || 'daily').toLowerCase();
  const scheduleType = ['once', 'daily', 'interval'].includes(rawType) ? rawType : 'daily';
  const runDate = /^\d{4}-\d{2}-\d{2}$/.test(String(payload.runDate || ''))
    ? String(payload.runDate)
    : '';
  const timeOfDay = /^\d{1,2}:\d{2}$/.test(String(payload.timeOfDay || ''))
    ? String(payload.timeOfDay).padStart(5, '0')
    : '08:00';
  const intervalMinutes = Math.max(15, Math.min(10080, Number(payload.intervalMinutes) || 360));
  const tzOffsetMinutes = Number.isFinite(Number(payload.tzOffsetMinutes))
    ? Number(payload.tzOffsetMinutes)
    : 420;
  const targetPages = parseTargetPages(payload.targetPages);
  const enabled = payload.enabled === false ? 0 : 1;
  const nextRunAt = computeNextRunIso({
    scheduleType,
    runDate,
    timeOfDay,
    intervalMinutes,
    tzOffsetMinutes
  });
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO refresh_schedules (
        id, owner_email, name, platform, schedule_type, run_date, time_of_day,
        interval_minutes, tz_offset_minutes, target_pages, enabled, next_run_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      owner,
      name,
      platform,
      scheduleType,
      runDate,
      timeOfDay,
      intervalMinutes,
      tzOffsetMinutes,
      JSON.stringify(targetPages),
      enabled,
      nextRunAt,
      nowIso,
      nowIso
    )
    .run();

  return getScheduleById(db, id, owner);
}

export async function updateSchedule(db, id, ownerEmail, patch = {}) {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const cur = await getScheduleById(db, id, owner);
  if (!cur) return null;

  const name =
    patch.name !== undefined ? String(patch.name).trim().slice(0, 80) || cur.name : cur.name;
  const platform =
    patch.platform !== undefined &&
    ['all', 'tiktok', 'youtube', 'facebook'].includes(String(patch.platform).toLowerCase())
      ? String(patch.platform).toLowerCase()
      : cur.platform;
  const rawType = patch.scheduleType !== undefined ? String(patch.scheduleType).toLowerCase() : cur.scheduleType;
  const scheduleType = ['once', 'daily', 'interval'].includes(rawType) ? rawType : cur.scheduleType;
  const runDate =
    patch.runDate !== undefined
      ? /^\d{4}-\d{2}-\d{2}$/.test(String(patch.runDate))
        ? String(patch.runDate)
        : ''
      : cur.runDate;
  const timeOfDay =
    patch.timeOfDay !== undefined && /^\d{1,2}:\d{2}$/.test(String(patch.timeOfDay))
      ? String(patch.timeOfDay).padStart(5, '0')
      : cur.timeOfDay;
  const intervalMinutes =
    patch.intervalMinutes !== undefined
      ? Math.max(15, Math.min(10080, Number(patch.intervalMinutes) || 360))
      : cur.intervalMinutes;
  const tzOffsetMinutes =
    patch.tzOffsetMinutes !== undefined && Number.isFinite(Number(patch.tzOffsetMinutes))
      ? Number(patch.tzOffsetMinutes)
      : cur.tzOffsetMinutes;
  const targetPages =
    patch.targetPages !== undefined ? parseTargetPages(patch.targetPages) : cur.targetPages;
  const enabled = patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : cur.enabled ? 1 : 0;
  const nextRunAt = computeNextRunIso({
    scheduleType,
    runDate,
    timeOfDay,
    intervalMinutes,
    tzOffsetMinutes
  });
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `UPDATE refresh_schedules
       SET name = ?, platform = ?, schedule_type = ?, run_date = ?, time_of_day = ?,
           interval_minutes = ?, tz_offset_minutes = ?, target_pages = ?, enabled = ?,
           next_run_at = ?, updated_at = ?
       WHERE id = ? AND owner_email = ?`
    )
    .bind(
      name,
      platform,
      scheduleType,
      runDate,
      timeOfDay,
      intervalMinutes,
      tzOffsetMinutes,
      JSON.stringify(targetPages),
      enabled,
      nextRunAt,
      nowIso,
      id,
      owner
    )
    .run();

  return getScheduleById(db, id, owner);
}

export async function markScheduleRan(db, schedule, statusText = 'Completed') {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const isOnce = schedule.scheduleType === 'once';
  const nextRunAt = isOnce
    ? ''
    : computeNextRunIso({
        scheduleType: schedule.scheduleType,
        runDate: '',
        timeOfDay: schedule.timeOfDay,
        intervalMinutes: schedule.intervalMinutes,
        tzOffsetMinutes: schedule.tzOffsetMinutes,
        fromMs: nowMs
      });
  const nextEnabled = isOnce ? 0 : schedule.enabled ? 1 : 0;
  await db
    .prepare(
      `UPDATE refresh_schedules
       SET last_run_at = ?, next_run_at = ?, enabled = ?, last_status = ?, updated_at = ?
       WHERE id = ? AND owner_email = ?`
    )
    .bind(
      nowIso,
      nextRunAt,
      nextEnabled,
      String(statusText || 'Completed').slice(0, 140),
      nowIso,
      schedule.id,
      schedule.ownerEmail
    )
    .run();
  return getScheduleById(db, schedule.id, schedule.ownerEmail);
}

export async function deleteSchedule(db, id, ownerEmail = '') {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const res = await db
    .prepare('DELETE FROM refresh_schedules WHERE id = ? AND owner_email = ?')
    .bind(id, owner)
    .run();
  return (res.meta?.changes || 0) > 0;
}

export async function listDueSchedules(db, nowIso = new Date().toISOString()) {
  const { results } = await db
    .prepare(
      `SELECT * FROM refresh_schedules
       WHERE enabled = 1 AND next_run_at != '' AND next_run_at <= ?
       ORDER BY next_run_at ASC LIMIT 20`
    )
    .bind(nowIso)
    .all();
  return (results || []).map(mapScheduleRow);
}

// ---------------------------------------------------------------------------
// Campaign Slide Reports (Production D1 persistence per user)
// ---------------------------------------------------------------------------

function safeJsonParse(raw, fallback) {
  if (raw == null) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function mapCampaignReportRow(row) {
  if (!row) return null;
  const parsedRowsField = safeJsonParse(row.rows_json, []);
  const rows = Array.isArray(parsedRowsField)
    ? parsedRowsField
    : Array.isArray(parsedRowsField?.rows)
      ? parsedRowsField.rows
      : [];
  const config = !Array.isArray(parsedRowsField) && parsedRowsField?.config
    ? parsedRowsField.config
    : {};
  const images = safeJsonParse(row.images_json, []);

  return {
    id: row.id,
    ownerEmail: row.owner_email || '',
    titleRed: row.title_red ?? '',
    titleBlack: row.title_black ?? '',
    subtitle: row.subtitle ?? '',
    footerKhmer: row.footer_khmer ?? 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស',
    rows,
    config,
    images: Array.isArray(images) ? images : [],
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || ''
  };
}

export async function listCampaignReports(db, ownerEmail = '') {
  const email = String(ownerEmail || '').trim().toLowerCase();
  const { results } = await db
    .prepare(
      'SELECT * FROM campaign_reports WHERE owner_email = ? ORDER BY updated_at DESC LIMIT 50'
    )
    .bind(email)
    .all();
  return (results || []).map(mapCampaignReportRow);
}

export async function getCampaignReportById(db, id, ownerEmail = '') {
  const email = String(ownerEmail || '').trim().toLowerCase();
  const row = await db
    .prepare('SELECT * FROM campaign_reports WHERE id = ? AND owner_email = ?')
    .bind(id, email)
    .first();
  return mapCampaignReportRow(row);
}

export async function createCampaignReport(db, ownerEmail, data = {}) {
  const email = String(ownerEmail || '').trim().toLowerCase();
  const id = `rpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const titleRed = String(data.titleRed ?? 'CAMPAIGN REPORT').slice(0, 120);
  const titleBlack = String(data.titleBlack ?? '').slice(0, 160);
  const subtitle = String(data.subtitle ?? '').slice(0, 200);
  const footerKhmer = String(data.footerKhmer ?? 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស').slice(0, 160);
  const rows = Array.isArray(data.rows) ? data.rows.slice(0, 100) : [];
  const config = data.config && typeof data.config === 'object' ? data.config : {};
  const images = Array.isArray(data.images) ? data.images.slice(0, 24) : [];
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO campaign_reports (
        id, owner_email, title_red, title_black, subtitle, footer_khmer,
        rows_json, images_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      email,
      titleRed,
      titleBlack,
      subtitle,
      footerKhmer,
      JSON.stringify({ rows, config }),
      JSON.stringify(images),
      nowIso,
      nowIso
    )
    .run();

  return getCampaignReportById(db, id, email);
}

export async function updateCampaignReport(db, id, ownerEmail, patch = {}) {
  const email = String(ownerEmail || '').trim().toLowerCase();
  const existing = await getCampaignReportById(db, id, email);
  if (!existing) return null;

  const titleRed =
    patch.titleRed !== undefined ? String(patch.titleRed).slice(0, 120) : existing.titleRed;
  const titleBlack =
    patch.titleBlack !== undefined ? String(patch.titleBlack).slice(0, 160) : existing.titleBlack;
  const subtitle =
    patch.subtitle !== undefined ? String(patch.subtitle).slice(0, 200) : existing.subtitle;
  const footerKhmer =
    patch.footerKhmer !== undefined ? String(patch.footerKhmer).slice(0, 160) : existing.footerKhmer;
  const rows = Array.isArray(patch.rows) ? patch.rows.slice(0, 100) : existing.rows;
  const config =
    patch.config && typeof patch.config === 'object'
      ? { ...existing.config, ...patch.config }
      : existing.config;
  const images = Array.isArray(patch.images) ? patch.images.slice(0, 24) : existing.images;
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `UPDATE campaign_reports
       SET title_red = ?, title_black = ?, subtitle = ?, footer_khmer = ?,
           rows_json = ?, images_json = ?, updated_at = ?
       WHERE id = ? AND owner_email = ?`
    )
    .bind(
      titleRed,
      titleBlack,
      subtitle,
      footerKhmer,
      JSON.stringify({ rows, config }),
      JSON.stringify(images),
      nowIso,
      id,
      email
    )
    .run();

  return getCampaignReportById(db, id, email);
}

export async function deleteCampaignReport(db, id, ownerEmail = '') {
  const email = String(ownerEmail || '').trim().toLowerCase();
  const res = await db
    .prepare('DELETE FROM campaign_reports WHERE id = ? AND owner_email = ?')
    .bind(id, email)
    .run();
  return (res.meta?.changes || 0) > 0;
}
