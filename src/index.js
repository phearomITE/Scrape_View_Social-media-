/**
 * SocialPulse Scraper Studio — Cloudflare Worker Entrypoint
 * Full-stack API + Dashboard UI backed by Cloudflare D1
 */

import { scrapeUrl, generateSimulatedScrapeData, classifyUrl } from './scraper.js';
import {
  listPosts,
  getPostById,
  upsertPost,
  updatePostManual,
  deletePost,
  getPostHistory,
  buildCsvExport
} from './db.js';
import { DASHBOARD_HTML } from './ui.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;
    const method = request.method.toUpperCase();

    // Handle CORS preflight
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    try {
      // 1. Serve Dashboard UI
      if ((pathname === '/' || pathname === '/index.html') && method === 'GET') {
        return new Response(DASHBOARD_HTML, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache'
          }
        });
      }

      // 2. Health Check
      if (pathname === '/api/health' && method === 'GET') {
        let dbOk = false;
        let totalPosts = 0;
        if (env.DB) {
          const row = await env.DB.prepare('SELECT COUNT(*) as total FROM tracked_posts').first();
          dbOk = true;
          totalPosts = Number(row?.total || 0);
        }
        return jsonResponse({
          status: 'ok',
          service: 'socialpulse-scraper',
          database: dbOk ? 'd1_connected' : 'missing_binding',
          totalPosts,
          timestamp: new Date().toISOString()
        });
      }

      // Guard D1 binding for API routes
      if (pathname.startsWith('/api/') && !env.DB) {
        return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 500);
      }

      // 3. List Tracked Posts
      if (pathname === '/api/posts' && method === 'GET') {
        const posts = await listPosts(env.DB, {
          platform: searchParams.get('platform') || 'all',
          q: searchParams.get('q') || '',
          sort: searchParams.get('sort') || 'newest'
        });
        return jsonResponse({ results: posts, count: posts.length });
      }

      // 4. Export CSV directly from D1
      if (pathname === '/api/export/csv' && method === 'GET') {
        const posts = await listPosts(env.DB, {
          platform: searchParams.get('platform') || 'all',
          q: searchParams.get('q') || '',
          sort: searchParams.get('sort') || 'newest'
        });
        const csv = buildCsvExport(posts);
        const dateStr = new Date().toISOString().slice(0, 10);
        return new Response(csv, {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="socialpulse_engagement_report_${dateStr}.csv"`,
            ...CORS_HEADERS
          }
        });
      }

      // 5. Batch Scrape URLs & Persist to D1
      if (pathname === '/api/scrape' && method === 'POST') {
        const body = await request.json().catch(() => null);
        const urls = Array.isArray(body?.urls) ? body.urls : [];
        const mode = body?.mode === 'demo' ? 'demo' : 'live';

        if (urls.length === 0) {
          return jsonResponse({ error: 'Provide a non-empty "urls" array.' }, 400);
        }

        // Cap per-request batch to stay well within Workers subrequest limits
        const batch = urls.slice(0, 15);
        const results = [];
        const errors = [];

        for (const rawUrl of batch) {
          const scraped = await scrapeUrl(rawUrl, { mode, env });
          if (scraped.error) {
            errors.push(scraped);
            continue;
          }
          const saved = await upsertPost(env.DB, scraped);
          results.push(saved);
        }

        return jsonResponse({
          mode,
          processed: results.length,
          failed: errors.length,
          results,
          errors
        });
      }

      // 6. Refresh All Tracked Posts
      if (pathname === '/api/posts/refresh-all' && method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const mode = body?.mode === 'demo' ? 'demo' : 'live';
        const posts = await listPosts(env.DB, { sort: 'newest' });
        const targets = posts.slice(0, 10);
        const updated = [];

        for (const post of targets) {
          const refreshed = await refreshOnePost(env.DB, post, mode, env);
          if (refreshed) updated.push(refreshed);
        }

        return jsonResponse({ refreshed: updated.length, results: updated });
      }

      // 7. Single Post Routes: /api/posts/:id[/refresh|/history]
      const postMatch = pathname.match(/^\/api\/posts\/([^/]+?)(?:\/(refresh|history))?$/);
      if (postMatch) {
        const postId = decodeURIComponent(postMatch[1]);
        const subAction = postMatch[2];

        if (subAction === 'refresh' && method === 'POST') {
          const post = await getPostById(env.DB, postId);
          if (!post) return jsonResponse({ error: 'Post not found.' }, 404);
          const body = await request.json().catch(() => ({}));
          const mode = body?.mode === 'demo' ? 'demo' : 'live';
          const saved = await refreshOnePost(env.DB, post, mode, env);
          return jsonResponse({ result: saved });
        }

        if (subAction === 'history' && method === 'GET') {
          const history = await getPostHistory(env.DB, postId);
          return jsonResponse({ postId, history });
        }

        if (!subAction && method === 'PATCH') {
          const body = await request.json().catch(() => null);
          if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
          const saved = await updatePostManual(env.DB, postId, body);
          if (!saved) return jsonResponse({ error: 'Post not found.' }, 404);
          return jsonResponse({ result: saved });
        }

        if (!subAction && method === 'DELETE') {
          const deleted = await deletePost(env.DB, postId);
          if (!deleted) return jsonResponse({ error: 'Post not found.' }, 404);
          return jsonResponse({ deleted: true, id: postId });
        }

        if (!subAction && method === 'GET') {
          const post = await getPostById(env.DB, postId);
          if (!post) return jsonResponse({ error: 'Post not found.' }, 404);
          return jsonResponse({ result: post });
        }
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      return jsonResponse(
        {
          error: 'Internal Server Error',
          message: err?.message || String(err)
        },
        500
      );
    }
  }
};

async function refreshOnePost(db, post, mode, env) {
  if (mode === 'demo' || post.scrapeSource === 'seed' || post.scrapeSource === 'demo') {
    const viewBump = Math.floor(post.views * (0.015 + Math.random() * 0.04)) + 120;
    const likeBump = Math.floor(viewBump * 0.065);
    const commentBump = Math.floor(viewBump * 0.004);
    const shareBump = post.platform === 'youtube' ? 0 : Math.floor(viewBump * 0.009);
    const saveBump = post.platform === 'youtube' ? 0 : Math.floor(likeBump * 0.12);

    return upsertPost(db, {
      ...post,
      views: post.views + viewBump,
      likes: post.likes + likeBump,
      comments: post.comments + commentBump,
      shares: post.shares + shareBump,
      saves: post.saves + saveBump,
      scrapeSource: post.scrapeSource === 'seed' ? 'seed' : 'demo',
      scrapedAt: new Date().toISOString()
    });
  }

  const scraped = await scrapeUrl(post.url, { mode: 'live', env });
  if (scraped.error) {
    const classified = classifyUrl(post.url);
    if (classified?.valid) {
      return upsertPost(db, generateSimulatedScrapeData(classified));
    }
    return post;
  }

  // Keep previous non-zero metrics if platform temporarily returned 0 due to partial oEmbed
  const merged = {
    ...scraped,
    id: post.id,
    views: scraped.views > 0 ? scraped.views : post.views,
    likes: scraped.likes > 0 ? scraped.likes : post.likes,
    comments: scraped.comments > 0 ? scraped.comments : post.comments,
    shares: scraped.shares > 0 ? scraped.shares : post.shares,
    saves: scraped.saves > 0 ? scraped.saves : post.saves
  };
  return upsertPost(db, merged);
}
