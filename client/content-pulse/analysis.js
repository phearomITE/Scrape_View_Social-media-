const PLATFORM_FORMATS = [
  'Short-Form Video / Reel',
  'Long-Form Video',
  'Photo Carousel / Album',
  'Single Photo / Static Graphic',
  'Livestream / Live Replay',
  'Story'
];
const CREATIVE_FORMATS = [
  'Event / Activation Recap',
  'KOL / Artist Skits & Comedy',
  'Street Interview / Vox Pop',
  'Product Demo / Challenge / Taste Test',
  'Trend / Sound / Meme Hijack',
  'TVC / Brand Commercial',
  'Promo / Giveaway / CTA Post',
  'UGC / Fan Reaction / Behind-the-Scenes'
];

function detectPlatformFormat(url, platform) {
  const u = String(url || '').toLowerCase();
  const p = String(platform || '').toLowerCase();
  if (/\/stories?\//.test(u)) return 'Story';
  if (/\/live\b|live_video/.test(u)) return 'Livestream / Live Replay';
  if (p === 'tiktok' && /\/photo\//.test(u)) return 'Photo Carousel / Album';
  if (/\/photos?\/|\/albums?\//.test(u)) return 'Single Photo / Static Graphic';
  if (/\/shorts\/|\/reel\/|\/share\/r\//.test(u) || p === 'tiktok') return 'Short-Form Video / Reel';
  return 'Long-Form Video';
}

function normalizePlatformFormat(format, url, platform) {
  const raw = String(format || '').trim();
  if (PLATFORM_FORMATS.includes(raw)) return raw;
  const low = raw.toLowerCase();
  if (low === 'reel' || low === 'short') return 'Short-Form Video / Reel';
  if (low === 'live') return 'Livestream / Live Replay';
  if (low === 'story') return 'Story';
  if (low === 'carousel' || low === 'photo carousel') return 'Photo Carousel / Album';
  if (low === 'photo' || low === 'static') return 'Single Photo / Static Graphic';
  if (low === 'video') return url || platform ? detectPlatformFormat(url, platform) : 'Long-Form Video';
  return detectPlatformFormat(url, platform);
}

// Data model uses activity-level attribution, never invented audience metrics.
const levels = {
  viral:'Viral', trending:'Trending', hot:'Hot', high:'High Performing',
  typical:'Average', low:'Low Performing', under:'Underperforming',
  insufficient:'Not enough data', missing:'Missing metrics'
};

function recordPerformance(video, metrics) {
  const history = [...(video.history || [])];
  if (!history.length && video.scrapedAt && video.scrapedAt !== metrics.scrapedAt && Number.isFinite(video.views)) {
    history.push({ at: video.scrapedAt, views: video.views });
  }
  const at = metrics.scrapedAt || new Date().toISOString();
  const snapshot = { at, views: metrics.views };
  for (const key of ['likes','comments','shares','saves']) snapshot[key] = metrics[key] ?? null;
  if (history.at(-1)?.at === at) snapshot.classification = history.pop().classification;
  history.push(snapshot);
  return Object.assign(video, snapshot, { history, scrapedAt: at, postedAt: metrics.postedAt || video.postedAt });
}

function measureVideo(video) {
  const history = video.history || [];
  const latest = history.at(-1) || video;
  const counts = ['likes','comments','shares','saves'].filter(key => Number.isFinite(latest[key]));
  const engagement = counts.length ? counts.reduce((sum,key)=>sum+latest[key],0) : null;
  const rate = engagement !== null && video.views > 0 ? engagement / video.views * 100 : null;
  const velocity = (a,b) => {
    const hours = (Date.parse(b?.at)-Date.parse(a?.at))/3600000;
    return hours > 0 && b.views >= a.views ? (b.views-a.views)/hours : null;
  };
  const previous = history.at(-2);
  const speed = velocity(previous,latest);
  const prior = velocity(history.at(-3),previous);
  const growth = speed !== null && previous.views > 0 ? (latest.views-previous.views)/previous.views*100 : null;
  const change = prior > 0 && speed !== null ? (speed/prior-1)*100 : null;
  const momentum = change === null ? 'Pending' : change <= -30 ? 'Declining' : change >= 50 ? 'Accelerating' : change >= 10 ? 'Growing' : change >= -10 ? 'Stable' : 'Slowing';
  const age = (Date.parse(latest.at || video.scrapedAt)-Date.parse(video.postedAt))/3600000;
  const bucket = age >= 0 ? [6,24,72,168,720,Infinity].find(limit=>age<limit) : null;
  return { engagement, rate, counts, speed, growth, change, momentum, bucket };
}

function classifyVideoPerformance(video, cohort) {
  const metrics = measureVideo(video);
  const result = (code, peers=0, median=null, ratio=null, velocityRatio=null, benchmarkSource=null) =>
    ({...metrics, code, label:levels[code], peers, median, ratio, velocityRatio, benchmarkSource});
  if (!video.hasViews) return result('missing');
  const account = video.name?.trim().toLowerCase();
  const format = normalizePlatformFormat(video.format, video.url, video.platform);
  const sameVideo = other => other === video || (video.url && other.url && other.url === video.url);
  const dedupe = list => [...new Map(list.map((peer, idx) => [peer.url || `${peer.name || ''}-${peer.weekKey || ''}-${idx}`, peer])).values()];
  const basePeers = cohort.filter(other => !sameVideo(other) && other.hasViews);
  const tiers = [
    {
      label: 'Same account · same age',
      min: 5,
      list: account && metrics.bucket ? basePeers.filter(other =>
        other.platform === video.platform && other.channel === video.channel &&
        normalizePlatformFormat(other.format, other.url, other.platform) === format && other.name?.trim().toLowerCase() === account &&
        measureVideo(other).bucket === metrics.bucket
      ) : []
    },
    {
      label: 'Same account · platform',
      min: 3,
      list: account ? basePeers.filter(other =>
        other.platform === video.platform && other.name?.trim().toLowerCase() === account
      ) : []
    },
    {
      label: 'Same platform · same age',
      min: 3,
      list: metrics.bucket ? basePeers.filter(other =>
        other.platform === video.platform && measureVideo(other).bucket === metrics.bucket
      ) : []
    },
    {
      label: 'Same platform',
      min: 3,
      list: basePeers.filter(other => other.platform === video.platform)
    },
    {
      label: 'Campaign cohort',
      min: 3,
      list: basePeers
    }
  ];
  let unique = [];
  let benchmarkSource = null;
  for (const tier of tiers) {
    const candidates = dedupe(tier.list);
    if (candidates.length >= tier.min) {
      unique = candidates;
      benchmarkSource = tier.label;
      break;
    }
  }
  if (!benchmarkSource) return result('insufficient', dedupe(basePeers).length);
  const medianOf = values => {
    const sorted = values.slice().sort((a,b)=>a-b);
    return (sorted[Math.floor((sorted.length-1)/2)] + sorted[Math.floor(sorted.length/2)])/2;
  };
  const median = medianOf(unique.map(peer=>peer.views));
  if (!median) return result('insufficient', unique.length, median, null, null, benchmarkSource);
  const speeds = unique.map(peer=>measureVideo(peer).speed).filter(Number.isFinite);
  const baseline = speeds.length >= 3 ? medianOf(speeds) : null;
  const velocityRatio = baseline > 0 && metrics.speed !== null ? metrics.speed/baseline : null;
  const ratio = video.views/median;
  const isTikTok = String(video.platform || '').toLowerCase() === 'tiktok';
  const viralPi = isTikTok ? 5 : 3;
  const viralMinViews = isTikTok ? 100000 : 50000;
  const hotMinViews = 10000;
  const erOkForViral = metrics.rate === null || metrics.rate >= 2;
  const velocityOkForViral = velocityRatio !== null ? velocityRatio >= 2 : metrics.change >= 50;
  const code = ratio >= viralPi && video.views >= viralMinViews && velocityOkForViral && erOkForViral ? 'viral' :
    ratio >= 1.5 && video.views >= hotMinViews && metrics.change >= 50 ? 'trending' :
    ratio >= 2 && video.views >= hotMinViews ? 'hot' :
    ratio >= 1.5 ? 'high' : ratio >= .8 ? 'typical' : ratio >= .5 ? 'low' : 'under';
  return result(code, unique.length, median, ratio, velocityRatio, benchmarkSource);
}
function buildAnalysisModel(own, competitors, reference) {
  const activities = [
    ...own.map(item => ({ ...item, source: 'own', title: item.event, brand: (item.brands || []).join(' + ') })),
    ...competitors.map(item => ({ ...item, source: 'competitor', title: item.campaign }))
  ];
  const videos = activities.flatMap(activity => CHANNELS.flatMap(channel =>
    getChannelStats(activity.videos, channel.key).list.map(video => ({
      original: video, ...video, views: Math.max(0, Number(video.views) || 0), hasViews: typeof video.views === 'number' && Number.isFinite(video.views) && video.views >= 0, source: activity.source,
      activityStatus: activity.status || 'scheduled',
      activity: activity.title, brand: activity.brand, channel: channel.label,
      platform: String(video.platform || 'Unknown'),
      format: normalizePlatformFormat(video.format, video.url, video.platform),
      creativeFormat: String(video.creativeFormat || '').trim(),
      weekKey: activity.weekKey,
      date: activity.activityDate || activity.startDate || '', url: publicVideoUrl(video.url)
    }))));
  videos.forEach(video => { video.performance = classifyVideoPerformance(video, reference || videos); });
  const ownViews = videos.filter(v => v.source === 'own').reduce((sum, v) => sum + v.views, 0);
  const competitorViews = videos.filter(v => v.source === 'competitor').reduce((sum, v) => sum + v.views, 0);
  return { activities, videos, ownViews, competitorViews, views: ownViews + competitorViews };
}

function archivePerformance() {
  const videos = buildAnalysisModel(appState.events, appState.competitors, []).videos;
  for (const video of videos) {
    const snapshot = video.history?.at(-1);
    if (!snapshot || snapshot.classification) continue;
    const {label, momentum, ratio, median, velocityRatio, speed, growth, rate, peers, benchmarkSource} = classifyVideoPerformance(video, videos);
    snapshot.classification = {label, momentum, ratio, median, velocityRatio, speed, growth, rate, peers, benchmarkSource};
  }
}

function selectedAnalysisModel() {
  const history = buildAnalysisModel(appState.events, appState.competitors, []).videos;
  return buildAnalysisModel(getFilteredEvents(), getFilteredCompetitors(), history);
}

let analysisSource = 'all';
let analysisPerformance = 'all';
let analysisWeeks = 6;
let marketingAiPending = false;
let marketingAiReport = null;
function marketingAiInput() {
  const model=selectedAnalysisModel();
  return { week:appState.selectedWeek, source:analysisSource, videos:model.videos.filter(v=>(analysisSource==='all'||v.source===analysisSource)&&(analysisPerformance==='all'||v.performance.code===analysisPerformance)).sort((a,b)=>b.views-a.views).slice(0,80).map(v=>({name:v.name,brand:v.brand,activity:v.activity,source:v.source,channel:v.channel,platform:v.platform,format:v.format,creativeFormat:v.creativeFormat||'',views:v.hasViews?v.views:null,performanceLevel:v.performance.label,momentum:v.performance.momentum,performanceIndex:v.performance.ratio===null?null:Math.round(v.performance.ratio*100),engagementRate:v.performance.rate===null?null:Number(v.performance.rate.toFixed(2)),viewsPerHour:v.performance.speed===null?null:Math.round(v.performance.speed),benchmarkSource:v.performance.benchmarkSource||''})) };
}
async function generateMarketingAiReport() {
  if (marketingAiPending) return;
  const metrics=marketingAiInput();
  if (!metrics.videos.length) { showToast('Add measured video data before requesting AI analysis.'); return; }
  marketingAiPending=true; marketingAiReport=null; renderAnalysisPages();
  const fingerprint=JSON.stringify(metrics);
  try {
    const result=await new Promise((resolve,reject)=>{
      const channel=new MessageChannel();
      const timeout=setTimeout(()=>{channel.port1.close();reject(new Error('AI report timed out. Try again later.'));},75_000);
      channel.port1.onmessage=event=>{clearTimeout(timeout);channel.port1.close();resolve(event.data);};
      window.parent.postMessage({type:'content-pulse:marketing-ai',metrics},'*',[channel.port2]);
    });
    marketingAiReport={...result,fingerprint};
  } catch(error) { marketingAiReport={error:error.message,fingerprint}; }
  finally { marketingAiPending=false;renderAnalysisPages(); }
}
const ANALYSIS_TEMPLATES = { studio: { label: 'Studio · teal', colors: ['#10b981','#06b6d4','#f59e0b','#3b82f6','#94a3b8'], fill: '#06b6d440' }, editorial: { label: 'Editorial · warm', colors: ['#426e53','#2d7981','#c57b2a','#aa9039','#90927c'], fill: '#426e5324' }, signal: { label: 'Signal · coral', colors: ['#ff6348','#8b5cf6','#3985ea','#10b981','#94a3b8'], fill: '#ff63482a' } };
function setAnalysisTemplate(value) {
  if (!Object.hasOwn(ANALYSIS_TEMPLATES, value)) return;
  appState.analysisTemplate = value;
  analysisWeeks = value === 'editorial' ? 7 : value === 'signal' ? 10 : 6;
  saveState();
  renderAnalysisPages();
}
function setAnalysisWeeks(value) {
  analysisWeeks = [6,7,10].includes(Number(value)) ? Number(value) : 6;
  renderAnalysisPages();
}
const analysisCharts = [];
function analysisGroup(videos, key) {
  const groups = new Map();
  videos.forEach(video => {
    const label = video[key] || 'Unknown';
    const row = groups.get(label) || { label, videos: 0, measured: 0, views: 0 };
    row.videos++; row.measured += video.hasViews ? 1 : 0; row.views += video.views; groups.set(label, row);
  });
  return [...groups.values()].sort((a, b) => b.views - a.views);
}
function analysisCard(label, value, helper) {
  return `<article class="an-card an-stat"><span>${label}</span><strong>${value}</strong><small>${helper}</small></article>`;
}
let showAllPosts = false;
const refreshingPosts = new Set();
const refreshMessages = new Map();
let displayedPosts = [];

async function refreshAnalysisPost(index) {
  const video = displayedPosts[index]?.original;
  if (!video || refreshingPosts.has(video)) return;
  refreshingPosts.add(video);
  refreshMessages.delete(video);
  renderAnalysisPages();
  try {
    const metrics = await lookupVideoMetrics(video.url, true);
    if (!Number.isSafeInteger(metrics?.views) || metrics.views < 0) throw new Error('Views unavailable');
    recordPerformance(video, metrics);
    saveState();
    refreshMessages.set(video, 'Updated');
  } catch (error) {
    refreshMessages.set(video, error.message || 'Refresh failed');
  } finally {
    refreshingPosts.delete(video);
    renderAll();
  }
}

function statusDetail(video) {
  const performance = video.performance;
  if (performance.ratio !== null) {
    const src = performance.benchmarkSource ? ` · ${performance.benchmarkSource}` : '';
    return `${Math.round(performance.ratio * 100)}% PI${src} (n=${performance.peers})`;
  }
  if (!video.hasViews) return 'Refresh views';
  if (performance.median === 0) return 'Peer median is zero';
  return performance.peers + ' of 3 peers needed';
}

function analysisRows(videos) {
  const total = videos.reduce((sum, video) => sum + video.views, 0);
  displayedPosts = videos.slice().sort((a,b) => b.views - a.views).slice(0, showAllPosts ? videos.length : 5);
  return displayedPosts.map((v, i) => `<tr>
    <td>${i+1}</td><td><strong>${escapeVideoText(v.name || 'Unnamed page')}</strong><small>${escapeVideoText(v.activity || 'Untitled activity')}</small></td>
    <td>${escapeVideoText(v.brand || '—')}</td><td><span class="an-tag ${v.source}">${v.source === 'own' ? 'Own' : 'Competitor'}</span></td>
    <td>${escapeVideoText(v.platform)}</td><td>${escapeVideoText(v.channel)}<small>${escapeVideoText(v.format)}${v.creativeFormat ? ' · ' + escapeVideoText(v.creativeFormat) : ''}</small></td><td class="an-number">${v.hasViews ? formatExact(v.views) : '—'}<small>${total && v.hasViews ? (100*v.views/total).toFixed(1)+'% of views' : ''}</small></td>
    <td class="an-number">${v.performance.rate === null ? '—' : v.performance.rate.toFixed(2)+'%'}<small>${v.performance.counts.join(', ') || 'Refresh for metrics'}</small></td>
    <td><span class="an-performance ${v.performance.code}">${v.performance.label}</span><small>${statusDetail(v)}</small></td>
    <td>${v.performance.momentum === 'Pending' ? (v.history?.length >= 3 ? 'No comparable speed' : (v.history?.length || (v.scrapedAt ? 1 : 0)) + ' of 3 readings') : v.performance.momentum}<small>${v.performance.speed === null ? 'Need 2 readings' : formatExact(Math.round(v.performance.speed))+' views/h'}</small></td>
    <td>${v.history?.length ? `<details><summary>History</summary>${v.history.map(item=>`<small>${escapeVideoText(item.at)} · ${formatExact(item.views)} views · ${escapeVideoText(item.classification?.label || 'Baseline')} · ${escapeVideoText(item.classification?.momentum || '')}</small>`).join('')}</details>` : ''}${v.url ? `<a href="${escapeVideoText(v.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
      <button class="an-refresh" onclick="refreshAnalysisPost(${i})" ${refreshingPosts.has(v.original)?'disabled':''}>${refreshingPosts.has(v.original)?'Refreshing…':'Refresh'}</button>
      <small role="status">${escapeVideoText(refreshMessages.get(v.original) || '')}</small>` : '—'}</td></tr>`).join('') || '<tr><td colspan="11" class="an-empty">No tracked videos match these filters.</td></tr>';
}
function analysisTable(videos) {
  return `<div class="an-scroll"><table class="an-table"><thead><tr><th>#</th><th>Page / activity</th><th>Brand</th><th>Source</th><th>Platform</th><th>Page type</th><th>Views</th><th>Eng. rate</th><th>Status</th><th>Momentum</th><th>Link</th></tr></thead><tbody>${analysisRows(videos)}</tbody></table></div>`;
}
function analysisBars(rows) {
  const total = rows.reduce((sum, r) => sum+r.views, 0);
  return rows.map(row => `<div class="an-bar"><div><strong>${escapeVideoText(row.label)}</strong><span>${formatViews(row.views)} · ${row.videos} videos</span></div><progress max="100" value="${total ? row.views / total * 100 : 0}"></progress></div>`).join('') || '<p class="an-empty">No recorded views in this selection.</p>';
}
function setAnalysisSource(value) {
  analysisSource = ['all','own','competitor'].includes(value) ? value : 'all';
  renderAnalysisPages();
}
function setAnalysisPerformance(value) {
  analysisPerformance = value === 'all' || Object.hasOwn(levels,value) ? value : 'all';
  renderAnalysisPages();
}
function renderAnalysisPages() {
  analysisCharts.splice(0).forEach(chart => chart.destroy());
  if (currentView !== 'executive') return;
  const templateKey = Object.hasOwn(ANALYSIS_TEMPLATES, appState.analysisTemplate || '') ? appState.analysisTemplate : 'studio';
  const template = ANALYSIS_TEMPLATES[templateKey];
  const colors = template.colors;
  const model = selectedAnalysisModel();
  const videos = model.videos.filter(v => (analysisSource === 'all' || v.source === analysisSource) && (analysisPerformance === 'all' || v.performance.code === analysisPerformance));
  const activities = model.activities.filter(v => analysisSource === 'all' || v.source === analysisSource);
  const views = videos.reduce((sum,v) => sum+v.views,0);
  const measuredCount = videos.filter(v=>v.hasViews).length;
  const groups = analysisGroup(videos, 'channel');
  const platforms = analysisGroup(videos, 'platform');
  const week = getWeekMetadata(appState.selectedWeek);
  const root = document.getElementById(`view-${currentView}`);
  const toolbar = `<div class="an-toolbar"><div><span class="an-eyebrow">CONTENTPULSE / ANALYSIS</span><h2>${escapeVideoText(week.fullTitle)}</h2><p>${escapeVideoText(week.shortRange)} · tracked video metrics</p></div><div class="an-controls"><label>Template <select aria-label="Dashboard template" onchange="setAnalysisTemplate(this.value)">${Object.entries(ANALYSIS_TEMPLATES).map(([key,item])=>`<option value="${key}" ${templateKey===key?'selected':''}>${item.label}</option>`).join('')}</select></label><label>Source <select aria-label="Analysis source" onchange="setAnalysisSource(this.value)">${[['all','Own + Competitor'],['own','Own'],['competitor','Competitor']].map(([key,label])=>`<option value="${key}" ${analysisSource===key?'selected':''}>${label}</option>`).join('')}</select></label><label>Performance <select aria-label="Video performance filter" onchange="setAnalysisPerformance(this.value)">${[['all','All videos'],...Object.entries(levels)].map(([key,label])=>`<option value="${key}" ${analysisPerformance===key?'selected':''}>${label}</option>`).join('')}</select></label><button onclick="exportAnalysisCsv()">Export CSV ↓</button></div></div>`;
  const stats = `<div class="an-stats">${analysisCard('Tracked views', formatViews(views), 'Cumulative views on recorded videos')}${analysisCard('Videos', formatExact(videos.length), `${activities.length} activities in selection`)}${analysisCard('Views / video', measuredCount ? formatViews(Math.round(views/measuredCount)) : '—', `Based on ${measuredCount} measured videos`)}${analysisCard('Leading page type', escapeVideoText(groups[0]?.label || '—'), groups[0] ? `${formatViews(groups[0].views)} recorded views` : 'Add videos to compare')}</div>`;
  const note = '<p class="an-note">Coverage: browser-saved ContentPulse activities. Views are cumulative snapshots, not unique reach or views gained during the week. Missing videos and duplicate cross-posting can affect comparisons.</p>';
  const leader = videos.slice().sort((a,b)=>b.views-a.views)[0];
  const channelLeader = groups[0];
  const platformLeader = platforms[0];
  const efficiency = CHANNELS.map(channel => {
    const row=groups.find(g=>g.label===channel.label);
    return {label:channel.label, videos:row?.videos||0, measured:row?.measured||0, average:row?.measured ? Math.round(row.views/row.measured) : 0};
  }).sort((a,b)=>b.average-a.average);
  const maxAverage=Math.max(1,...efficiency.map(r=>r.average));
  const sourceVideos=model.videos.filter(v=>analysisSource==='all'||v.source===analysisSource);
  const measuredVideos=sourceVideos.filter(v=>v.hasViews);
  const sampledViews=measuredVideos.reduce((sum,v)=>sum+v.views,0);
  const highest=measuredVideos.slice().sort((a,b)=>b.views-a.views)[0];
  const concentration=sampledViews && highest ? Math.round(highest.views/sampledViews*100) : null;
  const missingMetrics=sourceVideos.filter(v=>!v.hasViews).length;
  const below=sourceVideos.filter(v=>['low','under'].includes(v.performance.code));
  const unclassified=sourceVideos.filter(v=>v.performance.code==='insufficient').length;
  const channelComparison=CHANNELS.map(ch=>{
    const own=model.videos.filter(v=>v.source==='own'&&v.channel===ch.label);
    const competitor=model.videos.filter(v=>v.source==='competitor'&&v.channel===ch.label);
    const ownViews=own.reduce((sum,v)=>sum+v.views,0);
    const competitorViews=competitor.reduce((sum,v)=>sum+v.views,0);
    return {label:ch.label, own:own.length, competitor:competitor.length, ownViews, competitorViews, gap:ownViews-competitorViews};
  });
  const uncovered=channelComparison.filter(row=>row.own===0&&row.competitor>0);
  const opportunityContent=`<div class="an-board-heading"><h2>Current opportunity analysis</h2><span class="an-report-badge">RECORDED EVIDENCE → NEXT ACTION</span></div>
    <div class="an-grid an-diagnosis-grid">
      <article class="an-card"><span class="an-eyebrow">VIEW CONCENTRATION</span><h3>${concentration===null?'No measured views yet':`${concentration}% of selected-source views from one video`}</h3><p>${highest ? `${escapeVideoText(highest.name||'The leading page')} contributes ${formatExact(highest.views)} views. A concentrated sample can make overall performance depend on one post.` : 'Add video links and measured views before drawing performance conclusions.'}</p><p><strong>Action:</strong> review the leading post manually and compare its age and distribution with others before trying a similar opening.</p></article>
      <article class="an-card"><span class="an-eyebrow">OWN VS COMPETITOR COVERAGE</span><h3>${uncovered.length} page types have competitor coverage only</h3><p>${uncovered.length ? uncovered.map(r=>escapeVideoText(r.label)).join(', ') : 'No competitor-only page types in the tracked selection.'}</p><p><strong>Action:</strong> check whether own video links are missing before treating this as a marketing opportunity. Coverage comparisons always use both sources.</p></article>
      <article class="an-card"><span class="an-eyebrow">VIDEO REVIEW PRIORITY</span><h3>${below.length} videos below comparable-peer benchmark</h3><p>${unclassified} videos lack a reliable benchmark; ${missingMetrics} have missing metrics. A small sample is not proof of weak content.</p><p><strong>Action:</strong> review comparable post ages, paid support, and the opening sequence for below-benchmark videos. Collect more peers before rating unclassified videos.</p></article>
      <article class="an-card"><span class="an-eyebrow">NEXT MEASUREMENT</span><h3>${missingMetrics ? 'Complete missing video metrics' : 'Collect comparable follow-up snapshots'}</h3><p>Record views at equal post ages, such as 24 and 72 hours. Use retention only when it is available. This report cannot establish which hook caused performance.</p><p><strong>Action:</strong> choose one variable for a controlled test after reviewing the evidence above.</p></article>
    </div><article class="an-card"><h3>Own vs competitor · page type comparison</h3><p>Full selected week · all recorded sources · independent of table filters</p><div class="an-scroll"><table class="an-table"><thead><tr><th>Page type</th><th>Own videos</th><th>Own views</th><th>Competitor videos</th><th>Competitor views</th><th>View gap</th></tr></thead><tbody>${channelComparison.map(row=>`<tr><td>${row.label}</td><td>${row.own}</td><td>${formatExact(row.ownViews)}</td><td>${row.competitor}</td><td>${formatExact(row.competitorViews)}</td><td>${row.gap>0?'+':''}${formatExact(row.gap)}</td></tr>`).join('')}</tbody></table></div></article>`;
  const ownShare=model.views ? Math.round(model.ownViews/model.views*100) : null;
  const aiInput=marketingAiInput();
  const currentAi=marketingAiReport?.fingerprint===JSON.stringify(aiInput) ? marketingAiReport : null;
  const aiPanel=`<article class="an-ai-panel" aria-live="polite"><div class="an-panel-head"><div><span class="an-eyebrow">GOOGLE GEMINI</span><h3>AI analysis · ការវិភាគដោយ AI</h3><p>Compare your top posts and competitors, then get a Khmer action plan using recorded views.</p></div><button class="an-link-button an-gemini-button" onclick="generateMarketingAiReport()" ${marketingAiPending||!aiInput.videos.length?'disabled':''}>${marketingAiPending?'Generating…':'Analyze with Gemini · ខ្មែរ'}</button></div><p class="an-footnote">On click, up to 80 highest-viewed videos matching your filters—page names, brands, activities, sources, and views—are sent to Google Gemini. Metrics only; no video footage. AI recommendations need human review.</p>${currentAi?.error?`<p role="alert" class="an-ai-error">${escapeVideoText(currentAi.error)}</p>`:''}${currentAi?.summary?`<p class="an-note">${escapeVideoText(currentAi.model||'Gemini')} · ${escapeVideoText(currentAi.generatedAt||'')} · ${aiInput.videos.length} videos analyzed</p><div class="an-ai-output">${escapeVideoText(currentAi.summary)}</div>`:''}</article>`;
  const content = `<div class="an-board-heading"><div><h2>Marketing performance · big picture</h2><p>Selected source · ${escapeVideoText(week.fullTitle)} · measured views and video coverage</p></div><span class="an-report-badge">MARKETING INTELLIGENCE</span></div>
    <div class="an-reference-grid">
      <article class="an-card an-trend-panel"><div class="an-panel-head"><div><h3>Weekly video performance trend</h3><p>Cumulative recorded views by activity week · ${analysisWeeks} weeks · source filter only</p></div><select class="an-chip" aria-label="Trend comparison window" onchange="setAnalysisWeeks(this.value)">${[6,7,10].map(n=>`<option value="${n}" ${analysisWeeks===n?'selected':''}>${n} weeks</option>`).join('')}</select></div><div class="an-chart an-chart-wide"><canvas id="an-trend-chart" aria-label="Recorded views by activity week" role="img"></canvas></div><div id="an-trend-summary" class="an-chart-footer"></div></article>
      <article class="an-card an-platform-panel"><h3>Platform share</h3><p>Distribution of recorded views · selected week</p><div class="an-donut-wrap"><div class="an-chart"><canvas id="an-platform-chart" aria-label="Platform share of views" role="img"></canvas></div><div class="an-donut-center"><strong>${formatViews(views)}</strong><span>TRACKED VIEWS</span></div></div><div class="an-platform-legend">${platforms.map((r,i)=>`<div><span><i style="background:${colors[i%colors.length]}"></i>${escapeVideoText(r.label)}</span><strong>${formatViews(r.views)}</strong><b>${views ? Math.round(r.views/views*100) : 0}%</b></div>`).join('') || '<p>No platform data for this selection.</p>'}</div></article>

      <article class="an-card an-assets-panel"><div class="an-panel-head"><div><h3>${'Top performing campaign posts'}</h3><p>Ranked by cumulative views · ${videos.length} tracked videos · Refresh uses one video lookup</p></div><button class="an-link-button" onclick="showAllPosts=!showAllPosts;renderAnalysisPages()">${showAllPosts?'Show top 5':'View all ('+videos.length+')'}</button></div>${aiPanel}${analysisTable(videos)}<div class="an-chart-footer"><span>Leading page: <strong>${escapeVideoText(leader?.name || '—')}</strong></span><span>Recorded views: <strong>${formatViews(leader?.views||0)}</strong></span></div></article>
      <article class="an-card an-format-panel"><h3>Page type &amp; content format efficiency</h3><p>Average recorded views per video</p>${efficiency.map((r,i)=>`<div class="an-efficiency-row"><div><strong>${escapeVideoText(r.label)}</strong><b>${r.videos ? formatViews(r.average) : '—'}</b></div><progress max="${maxAverage}" value="${r.average}" style="--an-bar-color:${colors[i%colors.length]}"></progress><small>${r.videos} tracked videos</small></div>`).join('')}<div class="an-format-sub"><h4>Platform formats (Layer 1)</h4>${analysisGroup(videos, 'format').map(r=>`<div class="an-efficiency-row"><div><strong>${escapeVideoText(r.label)}</strong><b>${r.measured ? formatViews(Math.round(r.views/r.measured)) : '—'}</b></div><small>${r.videos} videos · ${formatViews(r.views)} views</small></div>`).join('') || '<p class="an-footnote">No platform formats yet.</p>'}<h4>Creative formats (Layer 2)</h4>${analysisGroup(videos.filter(v=>v.creativeFormat), 'creativeFormat').map(r=>`<div class="an-efficiency-row"><div><strong>${escapeVideoText(r.label)}</strong><b>${r.measured ? formatViews(Math.round(r.views/r.measured)) : '—'}</b></div><small>${r.videos} videos · ${formatViews(r.views)} views</small></div>`).join('') || '<p class="an-footnote">Tag Creative Format in Edit video to compare creative styles.</p>'}</div></article>
    </div>
    <div class="an-summary-strip"><span>Own share of tracked views <strong>${ownShare===null?'—':ownShare+'%'}</strong></span><span>Leading platform <strong>${escapeVideoText(platformLeader?.label||'—')}</strong></span><span>Leading page type <strong>${escapeVideoText(channelLeader?.label||'—')}</strong></span></div>
    ${opportunityContent}
    <details class="an-card an-detail-table"><summary>View weekly comparison data</summary><div id="an-trend-table"></div><p class="an-footnote">Activity cohorts use current cumulative snapshots. They do not measure views gained during each week.</p></details>`;
  const statusSummary = `<article class="an-card"><h3>Video status analysis</h3>
    <div class="an-status-grid">${Object.entries(levels).map(([key,label])=>`<div><span class="an-performance ${key}">${label}</span><strong>${videos.filter(v=>v.performance.code===key).length}</strong></div>`).join('')}</div>
    <details><summary>How status is calculated</summary>
    <p>PI compares views against a tiered benchmark: (1) 5+ peers from the same account, platform, format, page type &amp; age group; if fewer exist, it expands transparently to (2) same account &amp; platform (3+), (3) same platform &amp; age group (3+), (4) same platform (3+), or (5) campaign cohort (3+) and records the benchmark source.</p>
    <p>Viral requires PI ≥ 500% &amp; Views ≥ 100K (TikTok) or PI ≥ 300% &amp; Views ≥ 50K (Facebook/YouTube), plus velocity ≥ 2× peer speed and ER ≥ 2% (when engagement is available). Trending requires PI ≥ 150%, Views ≥ 10K, and velocity acceleration ≥ +50%. Hot starts at PI ≥ 200% &amp; Views ≥ 10K, High Performing at 150%, Average at 80%, Low Performing at 50%, and lower scores are Underperforming.</p>
    <p>Two readings give views per hour. Three give momentum. Engagement rate uses available interactions divided by views. The table lists the included metrics.</p></details></article>`;
  root.innerHTML = `<div class="an-report-template an-template-${templateKey}">${toolbar+stats+content+statusSummary+note}</div>`;

  function donut(id, labels, values) {
    if (!window.Chart) return;
    const el=document.getElementById(id); if(!el)return;
    if (!values.some(v=>v>0)) { el.parentElement.innerHTML='<p class="an-empty">No recorded views to chart.</p>';return; }
    analysisCharts.push(new Chart(el,{type:'doughnut',data:{labels,datasets:[{data:values,backgroundColor:colors,borderWidth:3,borderColor:templateKey==='editorial'?'#faf7ef':'#fff'}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{display:false}}}}));
  }

  donut('an-platform-chart',platforms.map(p=>p.label),platforms.map(p=>p.views));
  {
    const weeks=Array.from({length:analysisWeeks},(_,i)=>getWeekMetadata(getDateWeekKey(new Date(Date.parse(week.startDate+'T00:00:00Z')-(analysisWeeks-1-i)*WEEK_MS).toISOString().slice(0,10))));
    const all=buildAnalysisModel(appState.events,appState.competitors,[]).videos;
    const series=weeks.map(w=>({week:w,own:all.filter(v=>v.weekKey===w.key&&v.source==='own').reduce((s,v)=>s+v.views,0),competitor:all.filter(v=>v.weekKey===w.key&&v.source==='competitor').reduce((s,v)=>s+v.views,0)}));
    const cohortValue=row=>analysisSource==='own'?row.own:analysisSource==='competitor'?row.competitor:row.own+row.competitor;
    const peak=series.reduce((best,row)=>cohortValue(row)>cohortValue(best)?row:best,series[0]);
    const peakViews=analysisSource==='own'?peak.own:analysisSource==='competitor'?peak.competitor:peak.own+peak.competitor;
    document.getElementById('an-trend-summary').innerHTML=`<span>Highest selected-source cohort <strong>${peakViews ? escapeVideoText(peak.week.fullTitle) : '—'}</strong></span><span>Selected source views at that cohort <strong>${formatViews(peakViews)}</strong></span>`;
    document.getElementById('an-trend-table').innerHTML=`<div class="an-scroll"><table class="an-table"><thead><tr><th>Activity week</th>${analysisSource!=='competitor'?'<th>Own views</th>':''}${analysisSource!=='own'?'<th>Competitor views</th>':''}</tr></thead><tbody>${series.map(r=>`<tr><td>${r.week.fullTitle}</td>${analysisSource!=='competitor'?`<td>${formatExact(r.own)}</td>`:''}${analysisSource!=='own'?`<td>${formatExact(r.competitor)}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
    if(window.Chart)analysisCharts.push(new Chart(document.getElementById('an-trend-chart'),{type:'line',data:{labels:weeks.map(w=>w.fullTitle),datasets:[...(analysisSource!=='competitor'?[{label:'Own views',data:series.map(r=>r.own),borderColor:templateKey==='studio'?colors[1]:colors[0],backgroundColor:template.fill,pointRadius:4,pointHoverRadius:6,borderWidth:2,fill:true,tension:.2}]:[]),...(analysisSource!=='own'?[{label:'Competitor views',data:series.map(r=>r.competitor),borderColor:templateKey==='studio'?colors[0]:templateKey==='editorial'?colors[2]:colors[2],borderDash:templateKey==='signal'?[5,4]:[],pointRadius:4,borderWidth:2,tension:.2}]:[])]},options:{responsive:true,maintainAspectRatio:false,scales:{y:{beginAtZero:true}},plugins:{legend:{position:'bottom'}}}}));
  }
}
function exportAnalysisCsv() {
  const model=selectedAnalysisModel();
  const rows=model.videos.filter(v=>(analysisSource==='all'||v.source===analysisSource)&&(analysisPerformance==='all'||v.performance.code===analysisPerformance));
  const cell=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'"+'$&')+'"';
  const text='\uFEFF'+[['Activity week','Source','Brand','Activity','Page','Platform','Page type','Platform format','Creative format','Views','Performance','Momentum','Engagement %','Included metrics','Views/hour','Growth %','PI %','Velocity ratio','Peer median','Comparable peers','Benchmark source','URL'],...rows.map(v=>[v.weekKey,v.source,v.brand,v.activity,v.name,v.platform,v.channel,v.format,v.creativeFormat||'',v.hasViews?v.views:'',v.performance.label,v.performance.momentum,v.performance.rate,v.performance.counts.join(", "),v.performance.speed,v.performance.growth,v.performance.ratio===null?null:v.performance.ratio*100,v.performance.velocityRatio,v.performance.median,v.performance.peers,v.performance.benchmarkSource||'',v.url])].map(row=>row.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));const link=document.createElement('a');link.href=url;link.download=`ContentPulse-analysis-${appState.selectedWeek}-${analysisSource}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
