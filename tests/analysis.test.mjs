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

test('video performance uses five other comparable peers and exact threshold boundaries', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  const classify = (views, count = 5) => {
    context.target = { views, hasViews: true, weekKey: '2026-52', platform: 'Facebook', channel: 'Brand Page' };
    context.peers = Array.from({ length: count }, () => ({ ...context.target, views: 100 }));
    return JSON.parse(vm.runInContext('JSON.stringify(classifyVideoPerformance(target, [target, ...peers]))', context));
  };
  assert.equal(classify(200).code, 'high');
  assert.equal(classify(199).code, 'typical');
  assert.equal(classify(50).code, 'typical');
  assert.equal(classify(49).code, 'low');
  assert.equal(classify(0).code, 'low');
  assert.equal(classify(1000, 4).code, 'insufficient');
  context.target.hasViews = false;
  assert.equal(vm.runInContext('classifyVideoPerformance(target, peers).code', context), 'missing');
});

test('performance ignores other platforms, page types, and weeks, and handles zero benchmarks', () => {
  const context = vm.createContext({ target: { views: 100, hasViews: true, platform: 'Facebook', channel: 'Brand Page', weekKey: '2026-52' } });
  vm.runInContext(fs.readFileSync(new URL('../client/content-pulse/analysis.js', import.meta.url), 'utf8'), context);
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:5},()=>({...target, weekKey:'2026-51'}))).code", context), 'insufficient');
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:5},()=>({...target, platform:'TikTok'}))).code", context), 'insufficient');
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:5},()=>({...target, channel:'Artist / KOL'}))).code", context), 'insufficient');
  assert.equal(vm.runInContext("classifyVideoPerformance(target, Array.from({length:5},()=>({...target, views:0}))).label", context), 'No positive benchmark');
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
    assert.match(node(`view-${view}`).innerHTML, /cumulative snapshots/);
    assert.ok(node(`view-${view}`).innerHTML.includes(`an-template-${template}`));
    assert.match(node(`view-${view}`).innerHTML, /Dashboard template/);
    assert.match(node(`view-${view}`).innerHTML, /Current opportunity analysis/);
    assert.match(node(`view-${view}`).innerHTML, /Own vs competitor · page type comparison/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /Audience & sentiment/);
    assert.doesNotMatch(node(`view-${view}`).innerHTML, /<th>Activity status<\/th>/);
  }
  }
});
