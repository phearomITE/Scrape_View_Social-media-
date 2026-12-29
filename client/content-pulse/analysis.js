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

function detectCreativeFormat({ caption = '', activity = '', name = '', channel = '', url = '' } = {}) {
  const text = `${caption} ${activity} ${name} ${url}`.toLowerCase();
  if (/promo|giveaway|discount|lucky\s*draw|prize|បញ្ចុះតម្លៃ|រង្វាន់|ឈ្នះ|ប្រូម៉ូសិន|ក្រវិល/.test(text)) return 'Promo / Giveaway / CTA Post';
  if (/interview|vox\s*pop|street|សម្ភាសន៍|សាកសួរ/.test(text)) return 'Street Interview / Vox Pop';
  if (/challenge|unbox|review|taste|demo|recipe|ភ្លក្ស|សាកល្បង|បើកប្រអប់/.test(text)) return 'Product Demo / Challenge / Taste Test';
  if (/tvc|commercial|brand\s*film|official\s*ad|ពាណិជ្ជកម្ម/.test(text)) return 'TVC / Brand Commercial';
  if (/behind\s*the\s*scenes|\bbts\b|reaction|vlog|fan\b|ក្រោយឆាក|ប្រតិកម្ម/.test(text)) return 'UGC / Fan Reaction / Behind-the-Scenes';
  if (/capcut|template|meme|remix|transition|ai\s*template|#trend|comedy|funny|skit|កំប្លែង|រឿងខ្លី/.test(text)) {
    return /comedy|funny|skit|កំប្លែង|រឿងខ្លី/.test(text) ? 'KOL / Artist Skits & Comedy' : 'Trend / Sound / Meme Hijack';
  }
  if (/concert|kun\s*khmer|kickboxing|boxing|wedding|activation|festival|roadshow|ប្រដាល់|គុនខ្មែរ|ប្រគំតន្ត្រី|អាពាហ៍ពិពាហ៍|កម្មវិធី/.test(text)) return 'Event / Activation Recap';
  if (String(channel).toLowerCase().includes('kol') || String(channel).toLowerCase().includes('artist')) return 'KOL / Artist Skits & Comedy';
  return 'Event / Activation Recap';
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
  return Object.assign(video, snapshot, { history, scrapedAt: at, postedAt: metrics.postedAt || video.postedAt, caption: metrics.caption || video.caption });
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
      creativeFormat: String(video.creativeFormat || '').trim() || detectCreativeFormat({ caption: video.caption, activity: activity.title, name: video.name, channel: channel.label, url: video.url }),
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
let analysisFormat = 'all';
let analysisFormatLayer = 'creative';
let analysisWeeks = 6;
function setAnalysisFormat(value) {
  analysisFormat = value || 'all';
  renderAnalysisPages();
}
function setAnalysisFormatLayer(layer) {
  analysisFormatLayer = layer === 'platform' ? 'platform' : 'creative';
  renderAnalysisPages();
}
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
let showDisabledPosts = false;
let editingAudience = false;
const refreshingPosts = new Set();
const refreshMessages = new Map();
let displayedPosts = [];

function getAudienceStore() {
  if (!appState.audienceInsights || typeof appState.audienceInsights !== 'object') {
    appState.audienceInsights = {};
  }
  return appState.audienceInsights;
}

function getActiveAudienceKey() {
  const brand = typeof appState.selectedBrand === 'string' && appState.selectedBrand && appState.selectedBrand !== 'ALL'
    ? appState.selectedBrand
    : 'ALL';
  return brand;
}

function getActiveAudienceData() {
  const store = getAudienceStore();
  return store[getActiveAudienceKey()] || null;
}

function toggleAudienceEditor() {
  editingAudience = !editingAudience;
  renderAnalysisPages();
}

function saveAudienceData(event) {
  event.preventDefault();
  const form = event.target;
  const readPct = name => {
    const raw = form.elements[name]?.value;
    if (raw === '' || raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Number(n.toFixed(1)) : null;
  };
  const payload = {
    age18_24: readPct('age18_24'),
    age25_34: readPct('age25_34'),
    age35_44: readPct('age35_44'),
    age45_plus: readPct('age45_plus'),
    positive: readPct('positive'),
    neutral: readPct('neutral'),
    negative: readPct('negative'),
    sourceNote: String(form.elements.sourceNote?.value || '').trim().slice(0, 120),
    updatedAt: new Date().toISOString()
  };
  getAudienceStore()[getActiveAudienceKey()] = payload;
  editingAudience = false;
  saveState();
  if (typeof showToast === 'function') showToast('Audience & Sentiment data saved!');
  renderAnalysisPages();
}

function clearAudienceData() {
  delete getAudienceStore()[getActiveAudienceKey()];
  editingAudience = false;
  saveState();
  renderAnalysisPages();
}

function importAudienceCsv(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || '');
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsed = { age18_24: null, age25_34: null, age35_44: null, age45_plus: null, positive: null, neutral: null, negative: null, sourceNote: `Imported from ${file.name}`.slice(0, 120), updatedAt: new Date().toISOString() };
    const extractNum = line => {
      const m = line.match(/(\d+(?:\.\d+)?)\s*%?/g);
      if (!m || !m.length) return null;
      const last = Number(m[m.length - 1].replace('%', ''));
      return Number.isFinite(last) && last >= 0 && last <= 100 ? Number(last.toFixed(1)) : null;
    };
    for (const line of lines) {
      const low = line.toLowerCase();
      if (/18\s*[-–]\s*24/.test(low)) parsed.age18_24 = extractNum(line);
      else if (/25\s*[-–]\s*34/.test(low)) parsed.age25_34 = extractNum(line);
      else if (/35\s*[-–]\s*44/.test(low)) parsed.age35_44 = extractNum(line);
      else if (/45\s*\+|45\s*[-–]\s*54|55\s*\+/.test(low)) parsed.age45_plus = Number(((parsed.age45_plus || 0) + (extractNum(line) || 0)).toFixed(1));
      else if (/positive/.test(low)) parsed.positive = extractNum(line);
      else if (/neutral/.test(low)) parsed.neutral = extractNum(line);
      else if (/negative/.test(low)) parsed.negative = extractNum(line);
    }
    getAudienceStore()[getActiveAudienceKey()] = parsed;
    editingAudience = false;
    saveState();
    if (typeof showToast === 'function') showToast('Studio CSV imported!');
    renderAnalysisPages();
  };
  reader.readAsText(file);
  input.value = '';
}

function renderAudienceSentimentCard() {
  const key = getActiveAudienceKey();
  const data = getActiveAudienceData();
  const label = key === 'ALL' ? 'All CMFB Brands' : key;
  const ageRows = [
    { label: '18–24 (Gen Z)', val: data?.age18_24, color: '#10b981' },
    { label: '25–34 (Millennial)', val: data?.age25_34, color: '#06b6d4' },
    { label: '35–44', val: data?.age35_44, color: '#3b82f6' },
    { label: '45+', val: data?.age45_plus, color: '#94a3b8' }
  ];
  const hasAge = ageRows.some(r => Number.isFinite(r.val));
  const hasSentiment = Number.isFinite(data?.positive) || Number.isFinite(data?.neutral) || Number.isFinite(data?.negative);
  const posPct = Number.isFinite(data?.positive) ? data.positive : 0;
  const dashLen = 125.66;
  const dashOffset = dashLen - (dashLen * Math.min(100, Math.max(0, posPct)) / 100);

  if (editingAudience) {
    return `<article class="an-card an-audience-card">
      <div class="an-panel-head">
        <div><h3>Audience &amp; Sentiment</h3><p>Enter real Studio % for ${escapeVideoText(label)}</p></div>
        <button type="button" class="an-toggle-btn" onclick="toggleAudienceEditor()">Cancel</button>
      </div>
      <form class="an-aud-form" onsubmit="saveAudienceData(event)">
        <span class="an-sub-label">AGE DEMOGRAPHICS (%)</span>
        <div class="an-aud-inputs">
          <label>18–24 (Gen Z)<input name="age18_24" type="number" step="0.1" min="0" max="100" value="${data?.age18_24 ?? ''}" placeholder="e.g. 52" /></label>
          <label>25–34 (Millennial)<input name="age25_34" type="number" step="0.1" min="0" max="100" value="${data?.age25_34 ?? ''}" placeholder="e.g. 34" /></label>
          <label>35–44<input name="age35_44" type="number" step="0.1" min="0" max="100" value="${data?.age35_44 ?? ''}" placeholder="e.g. 10" /></label>
          <label>45+<input name="age45_plus" type="number" step="0.1" min="0" max="100" value="${data?.age45_plus ?? ''}" placeholder="e.g. 4" /></label>
        </div>
        <span class="an-sub-label">BRAND SENTIMENT INDEX (%)</span>
        <div class="an-aud-inputs an-aud-inputs-3">
          <label>Positive<input name="positive" type="number" step="0.1" min="0" max="100" value="${data?.positive ?? ''}" placeholder="e.g. 91" /></label>
          <label>Neutral<input name="neutral" type="number" step="0.1" min="0" max="100" value="${data?.neutral ?? ''}" placeholder="e.g. 6" /></label>
          <label>Negative<input name="negative" type="number" step="0.1" min="0" max="100" value="${data?.negative ?? ''}" placeholder="e.g. 3" /></label>
        </div>
        <label class="an-aud-note-field">Source note<input name="sourceNote" type="text" value="${escapeVideoText(data?.sourceNote || 'Meta Business Suite / TikTok Studio')}" placeholder="e.g. Meta Business Suite · Dec 2026" /></label>
        <div class="an-aud-actions">
          <button type="submit" class="an-btn-primary">Save Studio Data</button>
          ${data ? '<button type="button" class="an-toggle-btn" onclick="clearAudienceData()">Clear</button>' : ''}
        </div>
      </form>
    </article>`;
  }

  return `<article class="an-card an-audience-card">
    <div class="an-panel-head">
      <div><h3>Audience &amp; Sentiment</h3><p>Demographic Breakdown &amp; Brand Perception · ${escapeVideoText(label)}</p></div>
      <div class="an-aud-head-btns">
        <label class="an-refresh an-csv-label">Import CSV<input type="file" accept=".csv,.txt" hidden onchange="importAudienceCsv(this)" /></label>
        <button type="button" class="an-refresh" onclick="toggleAudienceEditor()">${data ? 'Edit' : '+ Studio Data'}</button>
      </div>
    </div>
    <div class="an-aud-section">
      <span class="an-sub-label">AGE DEMOGRAPHICS</span>
      ${hasAge ? ageRows.map(r => `<div class="an-age-row">
        <span class="an-age-name">${r.label}</span>
        <div class="an-age-track"><div class="an-age-fill" style="width:${Number.isFinite(r.val)?r.val:0}%;background:${r.color}"></div></div>
        <strong class="an-age-pct">${Number.isFinite(r.val) ? r.val + '%' : '—'}</strong>
      </div>`).join('') : `<p class="an-aud-empty">No Studio age data recorded yet. Click <strong>+ Studio Data</strong> or <strong>Import CSV</strong> from Meta Business Suite, TikTok Studio, or YouTube Studio (100% free &amp; real).</p>`}
    </div>
    <div class="an-aud-section an-sentiment-block">
      <span class="an-sub-label">BRAND SENTIMENT INDEX</span>
      ${hasSentiment ? `<div class="an-sentiment-wrap">
        <div class="an-gauge-box">
          <svg viewBox="0 0 100 58" class="an-gauge-svg" aria-label="Positive sentiment gauge">
            <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#e2e8f0" stroke-width="9" stroke-linecap="round" />
            <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#10b981" stroke-width="9" stroke-linecap="round" stroke-dasharray="${dashLen}" stroke-dashoffset="${dashOffset.toFixed(2)}" />
          </svg>
          <div class="an-gauge-text"><strong>${Math.round(posPct)}%</strong><span>POSITIVE</span></div>
        </div>
        <div class="an-sentiment-legend">
          <div><span><i style="background:#10b981"></i>Positive Sentiment</span><b>${Number.isFinite(data?.positive)?data.positive+'%':'—'}</b></div>
          <div><span><i style="background:#94a3b8"></i>Neutral / Queries</span><b>${Number.isFinite(data?.neutral)?data.neutral+'%':'—'}</b></div>
          <div><span><i style="background:#f43f5e"></i>Negative Feedback</span><b>${Number.isFinite(data?.negative)?data.negative+'%':'—'}</b></div>
        </div>
      </div>` : `<p class="an-aud-empty">Add Positive / Neutral / Negative % in <strong>+ Studio Data</strong> to render the Brand Sentiment gauge.</p>`}
      ${data?.sourceNote ? `<p class="an-footnote">${escapeVideoText(data.sourceNote)}</p>` : ''}
    </div>
  </article>`;
}

function updateAnalysisCreativeFormat(index, value) {
  const video = displayedPosts[index]?.original;
  if (!video) return;
  video.creativeFormat = value || '';
  saveState();
  renderAll();
}

function toggleAnalysisPostDisabled(index) {
  const video = displayedPosts[index]?.original;
  if (!video) return;
  video.disabled = !video.disabled;
  saveState();
  renderAll();
}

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
  const active = videos.filter(v => !v.disabled);
  const total = active.reduce((sum, video) => sum + video.views, 0);
  const visible = showDisabledPosts ? videos : active;
  displayedPosts = visible.slice().sort((a,b) => b.views - a.views);
  return displayedPosts.map((v, i) => `<tr class="${v.disabled ? 'is-disabled' : ''}">
    <td>${i+1}</td><td><strong>${escapeVideoText(v.name || 'Unnamed page')}</strong><small>${escapeVideoText(v.activity || 'Untitled activity')}${v.disabled ? ' · Disabled' : ''}</small></td>
    <td>${escapeVideoText(v.brand || '—')}</td><td><span class="an-tag ${v.source}">${v.source === 'own' ? 'Own' : 'Competitor'}</span></td>
    <td>${escapeVideoText(v.platform)}</td><td>${escapeVideoText(v.channel)}<small>${escapeVideoText(v.format)}</small><span class="an-fmt-chip">${escapeVideoText(v.creativeFormat)}</span></td><td class="an-number">${v.hasViews ? formatExact(v.views) : '—'}<small>${total && v.hasViews && !v.disabled ? (100*v.views/total).toFixed(1)+'% of views' : ''}</small></td>
    <td class="an-number">${v.performance.rate === null ? '—' : v.performance.rate.toFixed(2)+'%'}<small>${v.performance.counts.join(', ') || 'Refresh for metrics'}</small></td>
    <td><span class="an-performance ${v.performance.code}">${v.performance.label}</span></td>
    <td>${v.url ? `<a href="${escapeVideoText(v.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : '—'}<div class="an-row-actions">${v.url ? `<button class="an-refresh" onclick="refreshAnalysisPost(${i})" ${refreshingPosts.has(v.original)?'disabled':''}>${refreshingPosts.has(v.original)?'Refreshing…':'Refresh'}</button>` : ''}<button class="an-toggle-btn" onclick="toggleAnalysisPostDisabled(${i})">${v.disabled ? 'Enable' : 'Disable'}</button></div><small role="status">${escapeVideoText(refreshMessages.get(v.original) || '')}</small></td></tr>`).join('') || '<tr><td colspan="10" class="an-empty">No tracked videos match these filters.</td></tr>';
}
function analysisTable(videos) {
  return `<div class="an-scroll an-posts-scroll"><table class="an-table"><thead><tr><th>#</th><th>Page / activity</th><th>Brand</th><th>Source</th><th>Platform</th><th>Page type &amp; format</th><th>Views</th><th>Eng. rate</th><th>Status</th><th>Link</th></tr></thead><tbody>${analysisRows(videos)}</tbody></table></div>`;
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
  if (currentView !== 'overview' && currentView !== 'executive') return;
  const templateKey = Object.hasOwn(ANALYSIS_TEMPLATES, appState.analysisTemplate || '') ? appState.analysisTemplate : 'studio';
  const template = ANALYSIS_TEMPLATES[templateKey];
  const colors = template.colors;
  const model = selectedAnalysisModel();
  const matchesFormat = v => analysisFormat === 'all' || v.format === analysisFormat || v.creativeFormat === analysisFormat;
  const allMatching = model.videos.filter(v => (analysisSource === 'all' || v.source === analysisSource) && (analysisPerformance === 'all' || v.performance.code === analysisPerformance) && matchesFormat(v));
  const disabledCount = allMatching.filter(v => v.disabled).length;
  const videos = allMatching.filter(v => !v.disabled);
  const ownVideos = videos.filter(v => v.source === 'own');
  const compVideos = videos.filter(v => v.source === 'competitor');
  const activities = model.activities.filter(v => analysisSource === 'all' || v.source === analysisSource);
  const views = videos.reduce((sum,v) => sum+v.views,0);
  const ownViewsTotal = ownVideos.reduce((sum,v) => sum+v.views,0);
  const compViewsTotal = compVideos.reduce((sum,v) => sum+v.views,0);
  const measuredCount = videos.filter(v=>v.hasViews).length;
  const groups = analysisGroup(videos, 'channel');
  const ownPlatforms = analysisGroup(ownVideos, 'platform');
  const compPlatforms = analysisGroup(compVideos, 'platform');
  const week = getWeekMetadata(appState.selectedWeek);
  const prevWeekKey = getDateWeekKey(new Date(Date.parse(week.startDate + 'T00:00:00Z') - WEEK_MS).toISOString().slice(0, 10));
  const allCohort = buildAnalysisModel(appState.events, appState.competitors, []).videos.filter(v => !v.disabled);
  const prevVideos = allCohort.filter(v => v.weekKey === prevWeekKey && (analysisSource === 'all' || v.source === analysisSource));
  const prevViews = prevVideos.reduce((s, v) => s + v.views, 0);
  const prevMeasured = prevVideos.filter(v => v.hasViews).length;
  const prevAvgViews = prevMeasured ? Math.round(prevViews / prevMeasured) : 0;
  const avgViewsNow = measuredCount ? Math.round(views / measuredCount) : 0;
  const deltaBadge = (curr, prev) => {
    if (!prev) return curr > 0 ? `<span class="an-delta up">▲ New</span>` : `<span class="an-delta flat">—</span>`;
    const pct = ((curr - prev) / prev) * 100;
    const cls = pct > 0.5 ? 'up' : pct < -0.5 ? 'down' : 'flat';
    const arrow = pct > 0.5 ? '▲' : pct < -0.5 ? '▼' : '•';
    return `<span class="an-delta ${cls}">${arrow} ${Math.abs(pct).toFixed(1)}%</span>`;
  };
  const erVideos = videos.filter(v => v.performance.rate !== null);
  const avgEr = erVideos.length ? erVideos.reduce((s, v) => s + v.performance.rate, 0) / erVideos.length : null;
  const hotViralCount = videos.filter(v => ['viral', 'trending', 'hot'].includes(v.performance.code)).length;
  const ownShare = model.views ? Math.round(model.ownViews / model.views * 100) : null;
  const root = currentView === 'overview'
    ? document.getElementById('overview-marketing-analysis')
    : document.getElementById(`view-${currentView}`);
  if (!root) return;
  const toolbar = `<div class="an-toolbar"><div><h2 style="margin:0;font-size:17px">${escapeVideoText(week.fullTitle)} <span style="font-size:12px;font-weight:500;color:#64748b;margin-left:6px">${escapeVideoText(week.shortRange)}</span></h2></div><div class="an-controls"><label>Status <select aria-label="Status filter" onchange="setAnalysisPerformance(this.value)">${[['all','All Status'],...Object.entries(levels)].map(([key,label])=>`<option value="${key}" ${analysisPerformance===key?'selected':''}>${label}</option>`).join('')}</select></label><label>Content Format <select aria-label="Content format filter" onchange="setAnalysisFormat(this.value)"><option value="all" ${analysisFormat==='all'?'selected':''}>All Formats</option><optgroup label="Creative Formats">${CREATIVE_FORMATS.map(f=>`<option value="${escapeVideoText(f)}" ${analysisFormat===f?'selected':''}>${escapeVideoText(f)}</option>`).join('')}</optgroup><optgroup label="Platform Formats">${PLATFORM_FORMATS.map(f=>`<option value="${escapeVideoText(f)}" ${analysisFormat===f?'selected':''}>${escapeVideoText(f)}</option>`).join('')}</optgroup></select></label><button onclick="exportAnalysisCsv()">Export CSV ↓</button></div></div>`;
  const stats = `<div class="an-kpi-strip">
    <div class="an-kpi-item"><span class="an-kpi-dot is-emerald">↗</span><div><div class="an-kpi-top"><strong>${formatViews(views)}</strong><span>Tracked Views</span></div><div class="an-kpi-sub">Prev ${formatViews(prevViews)} ${deltaBadge(views, prevViews)}</div></div></div>
    <div class="an-kpi-item"><span class="an-kpi-dot is-cyan">◎</span><div><div class="an-kpi-top"><strong>${ownShare === null ? '—' : ownShare + '%'}</strong><span>Own Share of Voice</span></div><div class="an-kpi-sub">Own ${formatViews(model.ownViews)} · Comp ${formatViews(model.competitorViews)}</div></div></div>
    <div class="an-kpi-item"><span class="an-kpi-dot is-blue">▤</span><div><div class="an-kpi-top"><strong>${measuredCount ? formatViews(avgViewsNow) : '—'}</strong><span>Avg Views / Video</span></div><div class="an-kpi-sub">Prev ${formatViews(prevAvgViews)} ${deltaBadge(avgViewsNow, prevAvgViews)}</div></div></div>
    <div class="an-kpi-item"><span class="an-kpi-dot is-emerald">♥</span><div><div class="an-kpi-top"><strong>${avgEr === null ? '—' : avgEr.toFixed(2) + '%'}</strong><span>Avg Engagement Rate</span></div><div class="an-kpi-sub">${erVideos.length} of ${videos.length} videos with ER</div></div></div>
    <div class="an-kpi-item"><span class="an-kpi-dot is-amber">★</span><div><div class="an-kpi-top"><strong>${hotViralCount}</strong><span>Hot / Viral Posts</span></div><div class="an-kpi-sub">${videos.length} active videos · ${activities.length} campaigns</div></div></div>
  </div>`;

  // Brand Performance Scorecard (Executive Scorecard Table)
  const brandMap = new Map();
  videos.forEach(v => {
    const key = `${v.brand || 'Unassigned'}||${v.source}`;
    const row = brandMap.get(key) || { brand: v.brand || 'Unassigned', source: v.source, posts: 0, views: 0, pis: [], ers: [] };
    row.posts++;
    row.views += v.views;
    if (v.performance.ratio !== null) row.pis.push(v.performance.ratio * 100);
    if (v.performance.rate !== null) row.ers.push(v.performance.rate);
    brandMap.set(key, row);
  });
  const brandRows = [...brandMap.values()].sort((a, b) => b.views - a.views);
  const maxBrandViews = Math.max(1, ...brandRows.map(r => r.views));
  const prevBrandViews = new Map();
  prevVideos.forEach(v => {
    const key = `${v.brand || 'Unassigned'}||${v.source}`;
    prevBrandViews.set(key, (prevBrandViews.get(key) || 0) + v.views);
  });
  const scorecardCard = `<article class="an-card an-scorecard-card">
    <div class="an-panel-head"><div><h3>Brand Performance Scorecard</h3><p>Cross-brand view volume, performance index, engagement quality &amp; week-over-week growth</p></div><span class="an-report-badge">${brandRows.length} ACTIVE BRANDS</span></div>
    <div class="an-scroll"><table class="an-table an-scorecard-table"><thead><tr><th>Brand</th><th>Total Views</th><th>Posts</th><th>Avg / Video</th><th>Performance Score</th><th>Avg Eng. Rate</th><th>Share of Views</th></tr></thead><tbody>${brandRows.map(r => {
      const avgV = r.posts ? Math.round(r.views / r.posts) : 0;
      const avgPi = r.pis.length ? Math.round(r.pis.reduce((a, b) => a + b, 0) / r.pis.length) : null;
      const avgBrandEr = r.ers.length ? (r.ers.reduce((a, b) => a + b, 0) / r.ers.length) : null;
      const sharePct = views ? (r.views / views) * 100 : 0;
      const barPct = Math.max(4, Math.round((r.views / maxBrandViews) * 100));
      const piCls = avgPi === null ? 'is-neutral' : avgPi >= 150 ? 'is-good' : avgPi >= 80 ? 'is-mid' : 'is-low';
      const prevV = prevBrandViews.get(`${r.brand}||${r.source}`) || 0;
      return `<tr>
        <td><div class="an-sc-brand"><strong>${escapeVideoText(r.brand)}</strong><span class="an-tag ${r.source}">${r.source === 'own' ? 'Own' : 'Competitor'}</span></div></td>
        <td><div class="an-sc-bar-cell"><div class="an-sc-bar-track"><div class="an-sc-bar-fill ${r.source}" style="width:${barPct}%"></div></div><strong class="an-number">${formatViews(r.views)}</strong>${deltaBadge(r.views, prevV)}</div></td>
        <td class="an-number">${r.posts}</td>
        <td class="an-number">${formatViews(avgV)}</td>
        <td><span class="an-pi-pill ${piCls}">${avgPi === null ? '—' : avgPi + '%'}</span></td>
        <td class="an-number">${avgBrandEr === null ? '—' : avgBrandEr.toFixed(2) + '%'}</td>
        <td class="an-number">${sharePct.toFixed(1)}%</td>
      </tr>`;
    }).join('') || '<tr><td colspan="7" class="an-empty">No brand data in this selection.</td></tr>'}</tbody></table></div>
  </article>`;

  const note = '<p class="an-note">Coverage: browser-saved ContentPulse activities. Views are cumulative snapshots, not unique reach or views gained during the week. Missing videos and duplicate cross-posting can affect comparisons.</p>';
  const efficiency = CHANNELS.map(channel => {
    const row=groups.find(g=>g.label===channel.label);
    return {label:channel.label, videos:row?.videos||0, measured:row?.measured||0, average:row?.measured ? Math.round(row.views/row.measured) : 0};
  }).sort((a,b)=>b.average-a.average);
  const maxAverage=Math.max(1,...efficiency.map(r=>r.average));
  const buildFormatTable = (list, totalViews) => {
    const field = analysisFormatLayer === 'platform' ? 'format' : 'creativeFormat';
    const rows = analysisGroup(list, field);
    return `<div class="an-scroll an-fmt-scroll"><table class="an-table an-fmt-table"><thead><tr><th>Content format</th><th>Posts</th><th>Total views</th><th>Share of views</th></tr></thead><tbody>${rows.map((r, i) => {
      const share = totalViews ? Math.round((r.views / totalViews) * 100) : 0;
      return `<tr><td><strong>${escapeVideoText(r.label)}</strong></td><td class="an-number">${r.videos}</td><td class="an-number">${formatViews(r.views)}</td><td><div class="an-fmt-share"><div class="an-age-track"><div class="an-age-fill" style="width:${Math.max(3, share)}%;background:${colors[i % colors.length]}"></div></div><b>${share}%</b></div></td></tr>`;
    }).join('') || '<tr><td colspan="4" class="an-empty">No tracked posts in this selection.</td></tr>'}</tbody></table></div>`;
  };
  const fmtToggle = `<div class="an-seg-toggle" role="group" aria-label="Format view"><button type="button" class="${analysisFormatLayer==='creative'?'is-active':''}" onclick="setAnalysisFormatLayer('creative')">Creative</button><button type="button" class="${analysisFormatLayer==='platform'?'is-active':''}" onclick="setAnalysisFormatLayer('platform')">Platform</button></div>`;
  const audienceCard = renderAudienceSentimentCard();
  const content = `<article class="an-card an-trend-panel"><div class="an-panel-head"><div><h3>Weekly video performance trend</h3><p>Cumulative recorded views · ${analysisWeeks} weeks · source filter only</p></div><select class="an-chip" aria-label="Trend comparison window" onchange="setAnalysisWeeks(this.value)">${[6,7,10].map(n=>`<option value="${n}" ${analysisWeeks===n?'selected':''}>${n} weeks</option>`).join('')}</select></div><div class="an-chart an-chart-wide"><canvas id="an-trend-chart" aria-label="Recorded views by activity week" role="img"></canvas></div><div id="an-trend-summary" class="an-chart-footer"></div></article>
    ${scorecardCard}
    <div class="an-mid-bento">
      <article class="an-card an-platform-panel"><div class="an-panel-head"><div><h3>Platform share · Own</h3><p>Own views by social network · selected week</p></div><span class="an-tag own">Own</span></div><div class="an-donut-wrap"><div class="an-chart"><canvas id="an-platform-own-chart" aria-label="Own platform share of views" role="img"></canvas></div><div class="an-donut-center"><strong>${formatViews(ownViewsTotal)}</strong><span>OWN VIEWS</span></div></div><div class="an-platform-legend">${ownPlatforms.map((r,i)=>`<div><span><i style="background:${colors[i%colors.length]}"></i>${escapeVideoText(r.label)}</span><strong>${formatViews(r.views)}</strong><b>${ownViewsTotal ? Math.round(r.views/ownViewsTotal*100) : 0}%</b></div>`).join('') || '<p class="an-empty">No own platform views yet.</p>'}</div></article>
      <article class="an-card an-platform-panel"><div class="an-panel-head"><div><h3>Platform share · Competitor</h3><p>Competitor views by social network · selected week</p></div><span class="an-tag competitor">Competitor</span></div><div class="an-donut-wrap"><div class="an-chart"><canvas id="an-platform-comp-chart" aria-label="Competitor platform share of views" role="img"></canvas></div><div class="an-donut-center"><strong>${formatViews(compViewsTotal)}</strong><span>COMP VIEWS</span></div></div><div class="an-platform-legend">${compPlatforms.map((r,i)=>`<div><span><i style="background:${colors[i%colors.length]}"></i>${escapeVideoText(r.label)}</span><strong>${formatViews(r.views)}</strong><b>${compViewsTotal ? Math.round(r.views/compViewsTotal*100) : 0}%</b></div>`).join('') || '<p class="an-empty">No competitor platform views yet.</p>'}</div></article>
    </div>
    <div class="an-mid-bento">
      <article class="an-card an-formats-card"><div class="an-panel-head"><div><h3>Content Formats · Own</h3><p>Own posts, total views &amp; share of views</p></div><div class="an-trend-controls">${fmtToggle}<span class="an-tag own">Own</span></div></div>${buildFormatTable(ownVideos, ownViewsTotal)}</article>
      <article class="an-card an-formats-card"><div class="an-panel-head"><div><h3>Content Formats · Competitor</h3><p>Competitor posts, total views &amp; share of views</p></div><div class="an-trend-controls">${fmtToggle}<span class="an-tag competitor">Competitor</span></div></div>${buildFormatTable(compVideos, compViewsTotal)}</article>
    </div>
    <article class="an-card an-assets-panel"><div class="an-panel-head"><div><h3>${'Top performing campaign posts'}</h3><p>All ${videos.length} active videos ranked by views${disabledCount ? ` · ${disabledCount} disabled` : ''} · Scroll to view all</p></div><div class="an-controls">${disabledCount ? `<button class="an-link-button" onclick="showDisabledPosts=!showDisabledPosts;renderAnalysisPages()">${showDisabledPosts?'Hide disabled':'Show disabled ('+disabledCount+')'}</button>` : ''}</div></div>${analysisTable(allMatching)}</article>`;
  const pageTypeCard = `<article class="an-card"><h3>Page type efficiency</h3><p>Average recorded views per video by channel</p>${efficiency.map((r,i)=>`<div class="an-efficiency-row"><div><strong>${escapeVideoText(r.label)}</strong><b>${r.videos ? formatViews(r.average) : '—'}</b></div><progress max="${maxAverage}" value="${r.average}" style="--an-bar-color:${colors[i%colors.length]}"></progress><small>${r.videos} tracked videos</small></div>`).join('')}</article>`;
  root.innerHTML = `<div class="an-report-template an-template-${templateKey}">${toolbar+stats+content}<div class="an-bottom-grid-2">${audienceCard+pageTypeCard}</div></div>`;

  function donut(id, labels, values) {
    if (!window.Chart) return;
    const el=document.getElementById(id); if(!el)return;
    if (!values.some(v=>v>0)) { el.parentElement.innerHTML='<p class="an-empty">No recorded views to chart.</p>';return; }
    analysisCharts.push(new Chart(el,{type:'doughnut',data:{labels,datasets:[{data:values,backgroundColor:colors,borderWidth:3,borderColor:templateKey==='editorial'?'#faf7ef':'#fff'}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{display:false}}}}));
  }

  donut('an-platform-own-chart', ownPlatforms.map(p=>p.label), ownPlatforms.map(p=>p.views));
  donut('an-platform-comp-chart', compPlatforms.map(p=>p.label), compPlatforms.map(p=>p.views));
  {
    const weeks=Array.from({length:analysisWeeks},(_,i)=>getWeekMetadata(getDateWeekKey(new Date(Date.parse(week.startDate+'T00:00:00Z')-(analysisWeeks-1-i)*WEEK_MS).toISOString().slice(0,10))));
    const all=buildAnalysisModel(appState.events,appState.competitors,[]).videos;
    const series=weeks.map(w=>({week:w,own:all.filter(v=>v.weekKey===w.key&&v.source==='own').reduce((s,v)=>s+v.views,0),competitor:all.filter(v=>v.weekKey===w.key&&v.source==='competitor').reduce((s,v)=>s+v.views,0)}));
    const cohortValue=row=>analysisSource==='own'?row.own:analysisSource==='competitor'?row.competitor:row.own+row.competitor;
    const peak=series.reduce((best,row)=>cohortValue(row)>cohortValue(best)?row:best,series[0]);
    const peakViews=analysisSource==='own'?peak.own:analysisSource==='competitor'?peak.competitor:peak.own+peak.competitor;
    document.getElementById('an-trend-summary').innerHTML=`<span>Peak cohort: <strong>${peakViews ? escapeVideoText(peak.week.fullTitle) : '—'}</strong></span><span>Peak views: <strong>${formatViews(peakViews)}</strong></span><span>Active weeks: <strong>${series.filter(r => cohortValue(r) > 0).length} / ${series.length}</strong></span>`;
    if (window.Chart) {
      const canvas = document.getElementById('an-trend-chart');
      const ctx = canvas?.getContext?.('2d');
      const makeGrad = (hex) => {
        if (!ctx) return hex + '28';
        const g = ctx.createLinearGradient(0, 0, 0, 260);
        g.addColorStop(0, hex + '42');
        g.addColorStop(1, hex + '03');
        return g;
      };
      const ownColor = templateKey === 'signal' ? '#ff6348' : '#059669';
      const compColor = '#f59e0b';
      const datasets = [
        ...(analysisSource !== 'competitor' ? [{
          label: 'Own views',
          data: series.map(r => r.own),
          borderColor: ownColor,
          backgroundColor: makeGrad(ownColor),
          borderWidth: 2.5,
          pointRadius: 5,
          pointHoverRadius: 7,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: ownColor,
          pointBorderWidth: 2.5,
          fill: true,
          tension: 0.35
        }] : []),
        ...(analysisSource !== 'own' ? [{
          label: 'Competitor views',
          data: series.map(r => r.competitor),
          borderColor: compColor,
          backgroundColor: makeGrad(compColor),
          borderWidth: 2.2,
          borderDash: [5, 4],
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: compColor,
          pointBorderWidth: 2,
          fill: false,
          tension: 0.35
        }] : [])
      ];
      const valueLabelsPlugin = {
        id: 'anTrendValueLabels',
        afterDatasetsDraw(chart) {
          const { ctx: c } = chart;
          c.save();
          c.font = '700 11px Inter, system-ui, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'bottom';
          chart.data.datasets.forEach((ds, di) => {
            const meta = chart.getDatasetMeta(di);
            if (!meta || meta.hidden) return;
            c.fillStyle = ds.borderColor || '#0f172a';
            meta.data.forEach((pt, idx) => {
              const val = Number(ds.data[idx]) || 0;
              if (val <= 0) return;
              const yOffset = di === 0 ? 10 : 24;
              c.fillText(formatViews(val), pt.x, Math.max(14, pt.y - yOffset));
            });
          });
          c.restore();
        }
      };
      analysisCharts.push(new Chart(canvas, {
        type: 'line',
        data: { labels: weeks.map(w => w.label + ' · ' + w.year), datasets },
        plugins: [valueLabelsPlugin],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 24, right: 16 } },
          interaction: { mode: 'index', intersect: false },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#64748b', font: { size: 11, weight: '600' } } },
            y: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: '#f1f5f9' },
              ticks: { color: '#64748b', font: { size: 11 }, callback: val => formatViews(Number(val) || 0) }
            }
          },
          plugins: {
            legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8, padding: 16, color: '#334155', font: { size: 11.5, weight: '600' } } },
            tooltip: {
              backgroundColor: '#0f172a',
              titleColor: '#f8fafc',
              bodyColor: '#e2e8f0',
              padding: 12,
              cornerRadius: 10,
              displayColors: true,
              callbacks: { label: item => ` ${item.dataset.label}: ${formatExact(item.raw || 0)} views` }
            }
          }
        }
      }));
    }
  }
}
function exportAnalysisCsv() {
  const model=selectedAnalysisModel();
  const rows=model.videos.filter(v=>(analysisSource==='all'||v.source===analysisSource)&&(analysisPerformance==='all'||v.performance.code===analysisPerformance));
  const cell=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'"+'$&')+'"';
  const text='\uFEFF'+[['Activity week','Source','Brand','Activity','Page','Platform','Page type','Platform format','Creative format','Views','Performance','Momentum','Engagement %','Included metrics','Views/hour','Growth %','PI %','Velocity ratio','Peer median','Comparable peers','Benchmark source','URL'],...rows.map(v=>[v.weekKey,v.source,v.brand,v.activity,v.name,v.platform,v.channel,v.format,v.creativeFormat||'',v.hasViews?v.views:'',v.performance.label,v.performance.momentum,v.performance.rate,v.performance.counts.join(", "),v.performance.speed,v.performance.growth,v.performance.ratio===null?null:v.performance.ratio*100,v.performance.velocityRatio,v.performance.median,v.performance.peers,v.performance.benchmarkSource||'',v.url])].map(row=>row.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));const link=document.createElement('a');link.href=url;link.download=`ContentPulse-analysis-${appState.selectedWeek}-${analysisSource}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
