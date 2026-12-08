import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyUrl,
  calculateEngagementRate,
  parseCompactNumber,
  parseYouTubeHtml,
  parseTikTokHtml,
  parseFacebookHtml,
  normalizeBrightDataRecord,
  resolveBrightDataDatasetId
} from '../src/scraper.js';
import { buildCsvExport } from '../src/db.js';
import { isValidEmail, deriveDisplayName, generateSixDigitCode } from '../src/auth.js';

test('classifyUrl detects all TikTok, Facebook, and YouTube link formats', () => {
  // TikTok variants
  assert.equal(classifyUrl('https://www.tiktok.com/@techpulse.kh/video/7441892301928374').platform, 'tiktok');
  assert.equal(classifyUrl('https://vt.tiktok.com/ZSsTW2sK1/').platform, 'tiktok');
  assert.equal(classifyUrl('https://vm.tiktok.com/ZM8abc123/').platform, 'tiktok');
  assert.equal(classifyUrl('https://www.tiktok.com/t/ZT8abc123/').platform, 'tiktok');
  assert.equal(classifyUrl('https://m.tiktok.com/v/7441892301928374.html').platform, 'tiktok');
  assert.equal(classifyUrl('https://www.tiktok.com/@user/photo/7441892301928374').platform, 'tiktok');

  // YouTube variants
  assert.equal(classifyUrl('https://www.youtube.com/watch?v=9a8b7c6d5e4').platform, 'youtube');
  assert.equal(classifyUrl('https://youtu.be/dQw4w9WgXcQ').platform, 'youtube');
  assert.equal(classifyUrl('https://www.youtube.com/shorts/abc123def45').platform, 'youtube');
  assert.equal(classifyUrl('https://www.youtube.com/live/abc123def45').platform, 'youtube');
  assert.equal(classifyUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ').platform, 'youtube');
  assert.equal(classifyUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ').platform, 'youtube');
  assert.equal(classifyUrl('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ').platform, 'youtube');

  // Facebook variants
  assert.equal(classifyUrl('https://www.facebook.com/reel/1092837465192837').platform, 'facebook');
  assert.equal(classifyUrl('https://www.facebook.com/share/v/16vHxjMhnZ/').platform, 'facebook');
  assert.equal(classifyUrl('https://www.facebook.com/share/r/16vHxjMhnZ/').platform, 'facebook');
  assert.equal(classifyUrl('https://www.facebook.com/share/p/16vHxjMhnZ/').platform, 'facebook');
  assert.equal(classifyUrl('https://fb.watch/vX92kLmP1/').platform, 'facebook');
  assert.equal(classifyUrl('https://fb.me/e/123456').platform, 'facebook');
  assert.equal(classifyUrl('https://m.facebook.com/story.php?story_fbid=123456&id=789').platform, 'facebook');
  assert.equal(classifyUrl('https://web.facebook.com/watch/?v=123456789').platform, 'facebook');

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
    'Platform,Content Type,Creator,URL,Caption,Views,Reactions,Comments,Shares,Saves,Engagement Rate (%),Scraped At (ISO)'
  );
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith('TIKTOK,Video,@techpulse.kh,'));
});

test('normalizeBrightDataRecord normalizes TikTok, Facebook Reel, and YouTube payloads', () => {
  const tt = normalizeBrightDataRecord(
    {
      author_unique_id: 'techpulse.kh',
      description: 'Foldable camera test',
      play_count: 500000,
      digg_count: 40000,
      comment_count: 1000,
      share_count: 2000,
      collect_count: 3500
    },
    classifyUrl('https://www.tiktok.com/@techpulse.kh/video/7441892301928374')
  );
  assert.equal(tt.creator, '@techpulse.kh');
  assert.equal(tt.views, 500000);
  assert.equal(tt.saves, 3500);
  assert.equal(tt.scrapeSource, 'brightdata');
  assert.equal(tt.engagementRate, 8.6);

  const fbClass = classifyUrl('https://www.facebook.com/reel/1092837465192837');
  assert.equal(resolveBrightDataDatasetId(fbClass), 'gd_lyclm1571iy3mv57zw');
  const fbProfileClass = classifyUrl('https://www.facebook.com/ChipMongFoodBev');
  assert.equal(resolveBrightDataDatasetId(fbProfileClass), 'gd_lyclm3ey2q6rww027t');
  const fb = normalizeBrightDataRecord(
    {
      page_name: 'Khmer Street Eats',
      content: 'Crispy recipe',
      video_view_count: 100000,
      likes: 5000,
      num_comments: 200,
      num_shares: 800
    },
    fbClass
  );
  assert.equal(fb.creator, 'Khmer Street Eats');
  assert.equal(fb.contentType, 'Reel');
  assert.equal(fb.engagementRate, 6);

  // Verify Facebook sums all reaction types (Like + Love + Care + Angry = 922)
  const fbReactions = normalizeBrightDataRecord(
    {
      page_name: 'Cambodia Beer',
      content: 'Wedding campaign',
      likes: 846,
      num_likes_type: [
        { type: 'Like', num: 846 },
        { type: 'Love', num: 70 },
        { type: 'Care', num: 5 },
        { type: 'Angry', num: 1 }
      ],
      num_comments: 6,
      num_shares: 40
    },
    classifyUrl('https://www.facebook.com/cambodiabeer/posts/123456')
  );
  assert.equal(fbReactions.likes, 922);

  // Verify Facebook count_reactions_type array with reaction_count field (Cambodia Beer 967 case)
  const fbCountReactions = normalizeBrightDataRecord(
    {
      user_username_raw: 'Cambodia Beer',
      content: 'Wedding campaign #CAMBODIABEER',
      likes: 859,
      count_reactions_type: [
        { type: 'Like', reaction_count: 859 },
        { type: 'Love', reaction_count: 95 },
        { type: 'Care', reaction_count: 10 },
        { type: 'Haha', reaction_count: 2 },
        { type: 'Angry', reaction_count: 1 }
      ],
      num_comments: 6,
      num_shares: 40,
      post_image: 'https://scontent.xx.fbcdn.net/photo.jpg'
    },
    classifyUrl('https://www.facebook.com/cambodiabeer/posts/pfbid0xyz123456')
  );
  assert.equal(fbCountReactions.likes, 967);
  assert.equal(fbCountReactions.contentType, 'Photo Post');
  assert.equal(fbCountReactions.views, 0);
  assert.equal(fbCountReactions.engagementRate, 0);

  // Verify Facebook text-only Post (no video, no photo)
  const fbTextPost = normalizeBrightDataRecord(
    {
      user_username_raw: 'Cha Nun',
      content: 'Looking for sports and IT fans',
      likes: 153,
      num_comments: 46,
      num_shares: 10
    },
    classifyUrl('https://www.facebook.com/chanun/posts/pfbid0abc123456')
  );
  assert.equal(fbTextPost.contentType, 'Post');
  assert.equal(fbTextPost.likes, 153);

  // Verify YouTube Shorts & standard video prefer real Channel Display Name over @handle
  const ytShort = normalizeBrightDataRecord(
    {
      youtuber: '@noobiegmk',
      channel_name: 'Noobie GMK',
      title: 'Jensen Huang video',
      views: 25000,
      likes: 1200,
      num_comments: 50
    },
    classifyUrl('https://www.youtube.com/shorts/abcDEF12345')
  );
  assert.equal(ytShort.creator, 'Noobie GMK');
  assert.equal(ytShort.contentType, 'Short');
  assert.equal(ytShort.views, 25000);
  assert.equal(ytShort.likes, 1200);
  assert.equal(ytShort.comments, 50);
  assert.equal(ytShort.engagementRate, 5);

  // Verify TikTok prefers display nickname over @handle
  const ttDisplay = normalizeBrightDataRecord(
    {
      author_unique_id: 'onlylivevibes',
      profile_nickname: 'ONLY LIVE VIBES BR',
      description: 'French Montana, Swae Lee',
      play_count: 319000,
      digg_count: 38900,
      comment_count: 97,
      share_count: 836,
      collect_count: 3200
    },
    classifyUrl('https://www.tiktok.com/@onlylivevibes/video/7441892301928374')
  );
  assert.equal(ttDisplay.creator, 'ONLY LIVE VIBES BR');
});

test('auth helpers validate all email domains and generate 6-digit OTPs', () => {
  assert.equal(isValidEmail('analyst@gmail.com'), true);
  assert.equal(isValidEmail('user.name@chipmong.com.kh'), true);
  assert.equal(isValidEmail('team@outlook.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('missing@tld'), false);

  assert.equal(deriveDisplayName('phearom.khra@chipmong.com'), 'Phearom Khra');
  const code = generateSixDigitCode();
  assert.match(code, /^\d{6}$/);
});
