import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyUrl,
  calculateEngagementRate,
  parseCompactNumber,
  parseYouTubeHtml,
  parseTikTokHtml,
  parseFacebookHtml
} from '../src/scraper.js';
import { buildCsvExport } from '../src/db.js';

test('classifyUrl detects TikTok, Facebook, and YouTube URLs', () => {
  assert.equal(classifyUrl('https://www.tiktok.com/@techpulse.kh/video/7441892301928374').platform, 'tiktok');
  assert.equal(classifyUrl('https://www.youtube.com/watch?v=9a8b7c6d5e4').platform, 'youtube');
  assert.equal(classifyUrl('https://youtu.be/dQw4w9WgXcQ').platform, 'youtube');
  assert.equal(classifyUrl('https://www.facebook.com/reel/1092837465192837').platform, 'facebook');
  assert.equal(classifyUrl('https://fb.watch/vX92kLmP1/').platform, 'facebook');
  assert.equal(classifyUrl('https://example.com/post/1').valid, false);
});

test('calculateEngagementRate matches exact table math', () => {
  assert.equal(
    calculateEngagementRate({ views: 482900, likes: 34200, comments: 1180, shares: 2940 }),
    7.94
  );
  assert.equal(
    calculateEngagementRate({ views: 214500, likes: 11200, comments: 640, shares: 0 }),
    5.52
  );
  assert.equal(
    calculateEngagementRate({ views: 315400, likes: 14850, comments: 920, shares: 3410 }),
    6.08
  );
  assert.equal(calculateEngagementRate({ views: 0, likes: 100, comments: 10, shares: 5 }), 0);
});

test('parseCompactNumber parses K, M, B and commas', () => {
  assert.equal(parseCompactNumber('12.5K'), 12500);
  assert.equal(parseCompactNumber('1.4M'), 1400000);
  assert.equal(parseCompactNumber('482,900'), 482900);
});

test('parseYouTubeHtml extracts views, likes, comments, creator, and title', () => {
  const sampleHtml = `
    <html><head><meta property="og:title" content="Fallback Title"></head>
    <body><script>
      var ytInitialPlayerResponse = {"videoDetails":{"title":"Building AI Scraper","author":"Cambodia Tech Lab","viewCount":"214500"}};
      var ytInitialData = {"likeCount":11200,"commentCount":{"simpleText":"640"}};
    </script></body></html>
  `;
  const parsed = parseYouTubeHtml(sampleHtml, 'https://www.youtube.com/watch?v=9a8b7c6d5e4');
  assert.equal(parsed.creator, 'Cambodia Tech Lab');
  assert.equal(parsed.caption, 'Building AI Scraper');
  assert.equal(parsed.views, 214500);
  assert.equal(parsed.likes, 11200);
  assert.equal(parsed.comments, 640);
  assert.equal(parsed.contentType, 'Video');
});

test('parseTikTokHtml extracts __UNIVERSAL_DATA_FOR_REHYDRATION__ stats', () => {
  const payload = {
    __DEFAULT_SCOPE__: {
      'webapp.video-detail': {
        itemInfo: {
          itemStruct: {
            desc: 'Night market test #Cambodia',
            author: { uniqueId: 'techpulse.kh' },
            stats: {
              playCount: 482900,
              diggCount: 34200,
              commentCount: 1180,
              shareCount: 2940,
              collectCount: 4120
            }
          }
        }
      }
    }
  };
  const html = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify(payload)}</script>`;
  const parsed = parseTikTokHtml(html, 'https://www.tiktok.com/@techpulse.kh/video/7441892301928374');
  assert.equal(parsed.creator, '@techpulse.kh');
  assert.equal(parsed.views, 482900);
  assert.equal(parsed.likes, 34200);
  assert.equal(parsed.comments, 1180);
  assert.equal(parsed.shares, 2940);
  assert.equal(parsed.saves, 4120);
});

test('parseFacebookHtml extracts OpenGraph metrics and page name', () => {
  const html = `
    <meta property="og:title" content="315.4K views · 14.8K reactions | 3-minute crispy num banh chok | Khmer Street Eats" />
    <meta property="og:description" content="3-minute crispy num banh chok recipe" />
  `;
  const parsed = parseFacebookHtml(html, 'https://www.facebook.com/reel/1092837465192837');
  assert.equal(parsed.contentType, 'Reel');
  assert.equal(parsed.creator, 'Khmer Street Eats');
  assert.equal(parsed.views, 315400);
  assert.equal(parsed.likes, 14800);
});

test('buildCsvExport outputs exact 12 columns with UTF-8 BOM', () => {
  const item = {
    platform: 'tiktok',
    contentType: 'Video',
    creator: '@techpulse.kh',
    url: 'https://www.tiktok.com/@techpulse.kh/video/7441892301928374',
    caption: 'Night market test #Cambodia',
    views: 482900,
    likes: 34200,
    comments: 1180,
    shares: 2940,
    saves: 4120,
    scrapedAt: '2026-12-07T10:24:17.037Z'
  };
  const csv = buildCsvExport([item]);
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.equal(
    lines[0],
    'Platform,Content Type,Creator,URL,Caption,Views,Likes,Comments,Shares,Saves,Engagement Rate (%),Scraped At (ISO)'
  );
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith('TIKTOK,Video,@techpulse.kh,'));
});
