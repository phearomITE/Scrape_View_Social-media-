import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';

const db = {
  prepare(sql) {
    const statement = {
      bind: () => statement,
      run: async () => ({}),
      first: async () => ({
        email: 'analyst@example.com',
        expires_at: '2099-01-01T00:00:00.000Z'
      })
    };
    assert.match(sql, /^(CREATE|SELECT|INSERT INTO dashboard_usage)/);
    return statement;
  }
};

function request(url, authenticated = true) {
  return new Request('https://dashboard.example/api/content-pulse/video-metrics', {
    method: 'POST',
    headers: authenticated ? { Authorization: `Bearer ${'a'.repeat(32)}` } : {},
    body: JSON.stringify({ url })
  });
}

test('ContentPulse reads authenticated video metrics and preserves a real zero', async (t) => {
  const cases = [
    ['https://vt.tiktok.com/example/', '/v2/tiktok/video', 'tiktok', {
      aweme_detail: { statistics: { play_count: 0 }, author: { nickname: 'Test creator' } }
    }, 0],
    ['https://www.facebook.com/share/r/1EHUSRwQmh/', '/v1/facebook/post', 'facebook', {
      view_count: 200, author: { name: 'Test creator' }
    }, 200, 'https://www.facebook.com/reel/4524710794449506/'],
    ['https://youtu.be/example', '/v1/youtube/video', 'youtube', {
      viewCountInt: 300, channel: { title: 'Test creator' }
    }, 300, 'https://www.youtube.com/watch?v=example'],
    ['https://www.instagram.com/reel/example/', '/v1/instagram/post', 'instagram', {
      data: { xdt_shortcode_media: { video_play_count: 400, owner: { full_name: 'Test creator' } } }
    }, 400]
  ];
  for (const [url, path, platform, data, views, providerUrl = url] of cases) {
    await t.test(platform, async (scenario) => {
      scenario.mock.method(globalThis, 'fetch', async (target, options) => {
        const api = new URL(target);
        if (target === url && platform === 'facebook') {
          assert.equal(options.redirect, 'manual');
          return Response.redirect(`${providerUrl}?rdid=tracking`, 302);
        }
        if (target === url && platform === 'tiktok') {
          return new Response(null, { status: 404 });
        }
        assert.equal(api.origin, 'https://api.scrapecreators.com');
        assert.equal(api.pathname, path);
        assert.equal(api.searchParams.get('url'), providerUrl);
        assert.equal(options.headers['x-api-key'], 'fixture-key');
        return Response.json({ success: true, ...data });
      });
      const response = await worker.fetch(request(url), { DB: db, SCRAPECREATORS_API_KEY: 'fixture-key' });
      assert.equal(response.status, 200);
      const metrics = await response.json();
      assert.equal(metrics.views, views);
      assert.equal(metrics.platform, platform);
      assert.equal(metrics.creator, 'Test creator');
      assert.ok(metrics.scrapedAt);
    });
  }
});

test('ContentPulse rejects unauthorized, invalid, and unavailable metrics lookups', async (t) => {
  const env = { DB: db, SCRAPECREATORS_API_KEY: 'fixture-key' };
  const url = 'https://www.facebook.com/reel/123';
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({ view_count: null }));
  assert.equal((await worker.fetch(request(url, false), env)).status, 401);
  assert.equal((await worker.fetch(request('https://facebook.com.example/reel/123'), env)).status, 400);
  assert.equal((await worker.fetch(request(url), { DB: db })).status, 503);
  assert.equal(upstream.mock.callCount(), 0);

  const response = await worker.fetch(request(url), env);
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /did not return a public view count/);
});

test('Competitor marketing analysis uses SEA-LION and Khmer instructions', async () => {
  const call = authenticated => new Request('https://dashboard.example/api/content-pulse/competitor-summary', {
    method: 'POST',
    headers: authenticated ? { Authorization: `Bearer ${'a'.repeat(32)}` } : {},
    body: JSON.stringify({
      brand: 'Test brand', campaign: 'Test campaign',
      videos: [{ name: 'Test video', views: 12929, channel: 'Artist / KOL', platform: 'Facebook' }]
    })
  });
  let inferenceCalls = 0;
  const env = { DB: db, AI: { async run(model, options) {
    inferenceCalls++;
    assert.equal(model, '@cf/aisingapore/gemma-sea-lion-v4-27b-it');
    assert.match(options.messages[0].content, /Khmer.*Hook.*A\/B test/);
    assert.equal(JSON.parse(options.messages[1].content).videos[0].views, 12929);
    return { choices: [{ message: { content: 'លទ្ធផល៖ វីដេអូមាន 12,929 views។' } }] };
  } } };
  assert.equal((await worker.fetch(call(false), env)).status, 401);
  assert.equal((await worker.fetch(call(true), { DB: db })).status, 503);
  const response = await worker.fetch(call(true), env);
  assert.equal(response.status, 200);
  assert.match((await response.json()).summary, /លទ្ធផល/);
  assert.equal(inferenceCalls, 1);
});

test('FREE_YT_TT_SCRAPE scrapes YouTube and TikTok free (0 ScrapeCreators calls) and pays only for Facebook', async (t) => {
  let scCalls = 0;
  t.mock.method(globalThis, 'fetch', async (target) => {
    const u = String(target);
    if (u.startsWith('https://api.scrapecreators.com')) {
      scCalls++;
      return Response.json({ success: true, view_count: 999, author: { name: 'FB Page' } });
    }
    if (u.includes('youtube.com/watch')) {
      return new Response('<html><script>var ytInitialPlayerResponse={"videoDetails":{"viewCount":"12345","author":"YT Free","title":"Test YT"}};</script></html>', { status: 200 });
    }
    if (u.includes('tikwm.com/api')) {
      return Response.json({ data: { play_count: 54321, digg_count: 100, comment_count: 10, share_count: 5, collect_count: 2, author: { nickname: 'TT Free' }, title: 'Test TT', create_time: 1735500000 } });
    }
    return new Response('<html></html>', { status: 200 });
  });
  const env = { DB: db, SCRAPECREATORS_API_KEY: 'fixture-key', FREE_YT_TT_SCRAPE: 'true' };

  const ytRes = await worker.fetch(request('https://youtu.be/dQw4w9WgXcQ'), env);
  assert.equal(ytRes.status, 200);
  const yt = await ytRes.json();
  assert.equal(yt.views, 12345);
  assert.equal(yt.scrapeSource, 'free_youtube');
  assert.equal(scCalls, 0);

  const ttRes = await worker.fetch(request('https://vt.tiktok.com/ZSthaP1FT/'), env);
  assert.equal(ttRes.status, 200);
  const tt = await ttRes.json();
  assert.equal(tt.views, 54321);
  assert.equal(tt.scrapeSource, 'free_tiktok');
  assert.equal(scCalls, 0);

  const fbRes = await worker.fetch(request('https://www.facebook.com/reel/4524710794449506/'), env);
  assert.equal(fbRes.status, 200);
  assert.equal(scCalls, 1);
});
