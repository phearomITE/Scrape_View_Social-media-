import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function model(own, competitors) {
  const context = vm.createContext({
    CHANNELS: [{ key: 'brandPage', label: 'Brand Page' }, { key: 'kolPage', label: 'Artist / KOL' }],
    getChannelStats: (videos, key) => ({ list: videos?.[key] || [] }),
    publicVideoUrl: value => value || '', own, competitors
  });
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  return JSON.parse(vm.runInContext('JSON.stringify(buildAnalysisModel(own, competitors))', context));
}
test('analysis counts shared-brand event videos once and keeps competitor attribution', () => {
  const result = model([{ event: 'Concert', brands: ['A', 'B'], weekKey: '2026-52', videos: { brandPage: [{ name: 'Page', views: 100 }] } }],
    [{ campaign: 'Launch', brand: 'C', weekKey: '2026-52', videos: { kolPage: [{ name: 'Creator', views: 50 }] } }]);
  assert.equal(result.views, 150);
  assert.equal(result.ownViews, 100);
  assert.equal(result.competitorViews, 50);
  assert.equal(result.videos.length, 2);
  assert.equal(result.videos[0].brand, 'A + B');
  assert.equal(result.videos[1].source, 'competitor');
});
test('analysis retains genuine zero views and handles empty datasets', () => {
  assert.equal(model([], []).views, 0);
  const result = model([{ brands: [], videos: { brandPage: [{ views: 0 }] } }], []);
  assert.equal(result.videos.length, 1);
  assert.equal(result.views, 0);
});

test('video performance uses V2 production rules, view floors, ER guard, and tiered benchmarks', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  const classify = (views, count = 5, baseViews = 10000) => {
    context.target = { views, hasViews: true, weekKey: '2026-52', platform: 'Facebook', channel: 'Brand Page', name:'Page', url:'target', postedAt:'2026-12-20', scrapedAt:'2026-12-21' };
    context.peers = Array.from({ length: count }, (_,i) => ({ ...context.target, url:String(i), views: baseViews }));
    return JSON.parse(vm.runInContext('JSON.stringify(classifyVideoPerformance(target, [target, ...peers]))', context));
  };
  assert.equal(classify(20000).code, 'hot');
  assert.equal(classify(20000).benchmarkSource, 'Same account · same age');
  assert.equal(classify(19999).code, 'high');
  assert.equal(classify(200, 5, 100).code, 'high'); // below 10K Hot floor -> High Performing
  assert.equal(classify(5000).code, 'low');
  assert.equal(classify(4999).code, 'under');
  assert.equal(classify(0).code, 'under');
  assert.equal(classify(20000, 3).benchmarkSource, 'Same account · platform');
  assert.equal(classify(100000, 2).code, 'insufficient');
  context.target.hasViews = false;
  assert.equal(vm.runInContext('classifyVideoPerformance(target, peers).code', context), 'missing');
});

test('performance expands benchmark tiers transparently and handles zero benchmarks', () => {
  const context = vm.createContext({ target: { views: 200, hasViews: true, platform: 'Facebook', channel: 'Brand Page', weekKey: '2026-52', name:'Page',url:'target',postedAt:'2026-12-20',scrapedAt:'2026-12-21' } });
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:3},(_,i)=>({...target,url:String(i), name:'Other'+i, views:100}))).benchmarkSource", context), 'Same platform · same age');
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:3},(_,i)=>({...target,url:String(i), name:'Other'+i, postedAt:'', views:100}))).benchmarkSource", context), 'Same platform');
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:3},(_,i)=>({...target,url:String(i), platform:'TikTok', views:100}))).benchmarkSource", context), 'Campaign cohort');
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:5},(_,i)=>({...target,url:String(i), views:0}))).label", context), 'Not enough data');
});

test('consolidated marketing analysis renders all templates without duplicated pages or unavailable panels', () => {
  for (const template of ['studio', 'editorial', 'signal']) {
  for (const view of ['executive']) {
    const nodes = new Map();
    const node = id => {
      if (!nodes.has(id)) nodes.set(id, { innerHTML: '' });
      return nodes.get(id);
    };
    const context = vm.createContext({
      currentView: view, window: {}, document: { getElementById: node },
      appState: { selectedWeek: '2026-52', analysisTemplate: template, events: [], competitors: [] },
      CHANNELS: [{ key: 'brandPage', label: 'Brand Page' }],
      getFilteredEvents: () => [], getFilteredCompetitors: () => [],
      getWeekMetadata: () => ({ key: '2026-52', fullTitle: 'Week 52 · 2026', shortRange: 'Dec 20–26', startDate: '2026-12-20' }),
      getDateWeekKey: () => '2026-52', WEEK_MS: 604800000,
      formatViews: String, formatExact: String, escapeVideoText: String,
      publicVideoUrl: value => value || ''
    });
    vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
    vm.runInContext('renderAnalysisPages()', context);
    assert.match(node(`view-${view}`).innerHTML, /Week 52/);
    assert.match(node(`view-${view}`).innerHTML, /Export CSV/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Video status analysis/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Coverage: browser-saved ContentPulse activities/);
    assert.ok(node(`view-${view}`).innerHTML.includes(`an-template-${template}`));
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Dashboard template/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Current opportunity analysis/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Own vs competitor · page type comparison/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /View weekly comparison data/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Audience &amp; Sentiment/);
    assert.match(node(`view-${view}`).innerHTML, /Content Formats/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /<th>Activity status<\/th>/);
  }
  }
});
test('hourly readings calculate velocity, growth, acceleration, and V2 Viral guards', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  const result = vm.runInContext(`(() => {
    const video = {hasViews:true, name:'Page', url:'main', platform:'TikTok', channel:'Brand Page', postedAt:'2026-12-20T07:00:00Z'};
    [40000,55000,76000,110000].forEach((views,i)=>recordPerformance(video,{views,scrapedAt:'2026-12-20T'+String(8+i).padStart(2,'0')+':00:00Z',likes:11000}));
    const peers = Array.from({length:5},(_,i)=>({...video,url:String(i),views:20000,history:[{views:15000,at:'2026-12-20T10:00:00Z'},{views:20000,at:'2026-12-20T11:00:00Z'}]}));
    return classifyVideoPerformance(video,peers);
  })()`, context);
  assert.equal(result.speed,34000);
  assert.equal(result.growth.toFixed(2),'44.74');
  assert.equal(result.rate,10);
  assert.equal(result.label,'Viral');
  assert.equal(result.momentum,'Accelerating');

  const lowErBoosted = vm.runInContext(`(() => {
    const video = {hasViews:true, name:'Page', url:'boosted', platform:'TikTok', channel:'Brand Page', postedAt:'2026-12-20T07:00:00Z'};
    [40000,55000,76000,110000].forEach((views,i)=>recordPerformance(video,{views,scrapedAt:'2026-12-20T'+String(8+i).padStart(2,'0')+':00:00Z',likes:500}));
    const peers = Array.from({length:5},(_,i)=>({...video,url:String(i),views:20000,history:[{views:15000,at:'2026-12-20T10:00:00Z'},{views:20000,at:'2026-12-20T11:00:00Z'}]}));
    return classifyVideoPerformance(video,peers);
  })()`, context);
  assert.equal(lowErBoosted.label,'Trending'); // blocked from Viral because ER < 2%
});

test('two-layer content formats auto-detect platform formats and preserve creative formats', () => {
  const context = vm.createContext({
    CHANNELS: [{ key: 'brandPage', label: 'Brand Page' }],
    getChannelStats: (videos, key) => ({ list: videos?.[key] || [] }),
    publicVideoUrl: value => value || ''
  });
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  assert.equal(vm.runInContext("detectPlatformFormat('https://vt.tiktok.com/abc/', 'TikTok')", context), 'Short-Form Video / Reel');
  assert.equal(vm.runInContext("detectPlatformFormat('https://www.tiktok.com/@a/photo/123', 'TikTok')", context), 'Photo Carousel / Album');
  assert.equal(vm.runInContext("detectPlatformFormat('https://youtu.be/abc', 'YouTube')", context), 'Long-Form Video');
  assert.equal(vm.runInContext("detectPlatformFormat('https://youtube.com/shorts/abc', 'YouTube')", context), 'Short-Form Video / Reel');
  assert.equal(vm.runInContext("normalizePlatformFormat('Reel', '', 'Facebook')", context), 'Short-Form Video / Reel');
  assert.equal(vm.runInContext('PLATFORM_FORMATS.length', context), 6);
  assert.equal(vm.runInContext('CREATIVE_FORMATS.length', context), 8);
});
