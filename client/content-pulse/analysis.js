// Data model uses activity-level attribution, never invented audience metrics.
function buildAnalysisModel(own, competitors) {
  const activities = [
    ...own.map(item => ({ ...item, source: 'own', title: item.event, brand: (item.brands || []).join(' + ') })),
    ...competitors.map(item => ({ ...item, source: 'competitor', title: item.campaign }))
  ];
  const videos = activities.flatMap(activity => CHANNELS.flatMap(channel =>
    getChannelStats(activity.videos, channel.key).list.map(video => ({
      ...video, views: Math.max(0, Number(video.views) || 0), source: activity.source,
      activity: activity.title, brand: activity.brand, channel: channel.label,
      platform: String(video.platform || 'Unknown'), weekKey: activity.weekKey,
      date: activity.activityDate || activity.startDate || '', url: publicVideoUrl(video.url)
    }))));
  const ownViews = videos.filter(v => v.source === 'own').reduce((sum, v) => sum + v.views, 0);
  const competitorViews = videos.filter(v => v.source === 'competitor').reduce((sum, v) => sum + v.views, 0);
  return { activities, videos, ownViews, competitorViews, views: ownViews + competitorViews };
}

let analysisSource = 'all';
const analysisCharts = [];
function analysisGroup(videos, key) {
  const groups = new Map();
  videos.forEach(video => {
    const label = video[key] || 'Unknown';
    const row = groups.get(label) || { label, videos: 0, views: 0 };
    row.videos++; row.views += video.views; groups.set(label, row);
  });
  return [...groups.values()].sort((a, b) => b.views - a.views);
}
function analysisCard(label, value, helper) {
  return `<article class="an-card an-stat"><span>${label}</span><strong>${value}</strong><small>${helper}</small></article>`;
}
function analysisRows(videos) {
  return videos.slice().sort((a,b) => b.views - a.views).slice(0, 12).map((v, i) => `<tr>
    <td>${i+1}</td><td><strong>${escapeVideoText(v.name || 'Unnamed page')}</strong><small>${escapeVideoText(v.activity || 'Untitled activity')}</small></td>
    <td>${escapeVideoText(v.brand || '—')}</td><td><span class="an-tag ${v.source}">${v.source === 'own' ? 'Own' : 'Competitor'}</span></td>
    <td>${escapeVideoText(v.platform)}</td><td>${escapeVideoText(v.channel)}</td><td class="an-number">${formatExact(v.views)}</td>
    <td>${v.url ? `<a href="${escapeVideoText(v.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="an-empty">No tracked videos for this selection. Add links in Event Matrix or Competitor Intelligence.</td></tr>';
}
function analysisTable(videos) {
  return `<div class="an-scroll"><table class="an-table"><thead><tr><th>#</th><th>Page / activity</th><th>Brand</th><th>Source</th><th>Platform</th><th>Page type</th><th>Views</th><th>Link</th></tr></thead><tbody>${analysisRows(videos)}</tbody></table></div>`;
}
function analysisBars(rows) {
  const total = rows.reduce((sum, r) => sum+r.views, 0);
  return rows.map(row => `<div class="an-bar"><div><strong>${escapeVideoText(row.label)}</strong><span>${formatViews(row.views)} · ${row.videos} videos</span></div><progress max="100" value="${total ? row.views / total * 100 : 0}"></progress></div>`).join('') || '<p class="an-empty">No recorded views in this selection.</p>';
}
function setAnalysisSource(value) {
  analysisSource = ['all','own','competitor'].includes(value) ? value : 'all';
  renderAnalysisPages();
}
function renderAnalysisPages() {
  analysisCharts.splice(0).forEach(chart => chart.destroy());
  if (!['executive','trends','channels','ideas'].includes(currentView)) return;
  const model = buildAnalysisModel(getFilteredEvents(), getFilteredCompetitors());
  const videos = model.videos.filter(v => analysisSource === 'all' || v.source === analysisSource);
  const activities = model.activities.filter(v => analysisSource === 'all' || v.source === analysisSource);
  const views = videos.reduce((sum,v) => sum+v.views,0);
  const groups = analysisGroup(videos, 'channel');
  const platforms = analysisGroup(videos, 'platform');
  const week = getWeekMetadata(appState.selectedWeek);
  const root = document.getElementById(`view-${currentView}`);
  const toolbar = `<div class="an-toolbar"><div><span class="an-eyebrow">CONTENTPULSE / ANALYSIS</span><h2>${escapeVideoText(week.fullTitle)}</h2><p>${escapeVideoText(week.shortRange)} · tracked video metrics</p></div><div class="an-controls"><label>Source <select aria-label="Analysis source" onchange="setAnalysisSource(this.value)">${[['all','Own + Competitor'],['own','Own'],['competitor','Competitor']].map(([key,label])=>`<option value="${key}" ${analysisSource===key?'selected':''}>${label}</option>`).join('')}</select></label><button onclick="exportAnalysisCsv()">Export CSV ↓</button></div></div>`;
  const stats = `<div class="an-stats">${analysisCard('Tracked views', formatViews(views), 'Cumulative views on recorded videos')}${analysisCard('Videos', formatExact(videos.length), `${activities.length} activities in selection`)}${analysisCard('Views / video', videos.length ? formatViews(Math.round(views/videos.length)) : '—', 'Average across tracked videos')}${analysisCard('Leading page type', escapeVideoText(groups[0]?.label || '—'), groups[0] ? `${formatViews(groups[0].views)} recorded views` : 'Add videos to compare')}</div>`;
  const note = '<p class="an-note">Coverage: browser-saved ContentPulse activities. Views are cumulative snapshots, not unique reach or views gained during the week. Missing videos and duplicate cross-posting can affect comparisons.</p>';
  let content = '';
  if (currentView === 'executive') {
    const total = model.views;
    const share = total ? Math.round(model.ownViews/total*100) : null;
    const gap = model.ownViews-model.competitorViews;
    content = `<div class="an-grid"><article class="an-card"><h3>Own vs Competitor · full selected week</h3><p>All recorded sources, independent of the source filter above.</p><div class="an-chart"><canvas id="an-source-chart" aria-label="Own and competitor views" role="img"></canvas></div><div class="an-pair"><span>Own <strong>${formatViews(model.ownViews)}</strong></span><span>Competitor <strong>${formatViews(model.competitorViews)}</strong></span></div></article><article class="an-card"><h3>Executive brief</h3><div class="an-insight"><span>Own share of tracked views</span><strong>${share === null ? '—' : share+'%'}</strong></div><p>${total ? `Own views ${gap >= 0 ? 'lead by' : 'trail by'} ${formatExact(Math.abs(gap))}. This describes the tracked sample, not the whole market.` : 'No views recorded yet. Add video links to start comparing.'}</p><h4>Where views are concentrated</h4>${analysisBars(groups.slice(0,4))}<button class="an-link-button" onclick="switchView('ideas')">Review opportunities →</button></article></div><article class="an-card"><h3>Top tracked content</h3><p>Highest cumulative views in the selected week and source · up to 12 videos</p>${analysisTable(videos)}</article>`;
  }
  if (currentView === 'trends') {
    content = `<article class="an-card"><h3>Eight-week activity cohort comparison</h3><p>Views on videos assigned to each activity week. These are not historical growth measurements.</p><div class="an-chart an-chart-wide"><canvas id="an-trend-chart" aria-label="Recorded views by activity week" role="img"></canvas></div><div id="an-trend-table"></div></article><div class="an-grid"><article class="an-card"><h3>Read the chart</h3><p>Compare activity cohorts to find weeks with the most tracked views. Missing weeks show zero recorded views; that does not prove no activity occurred.</p></article><article class="an-card"><h3>Growth analysis requires snapshots</h3><p>Daily views gained, impressions, reach, and engagement growth are unavailable in this ContentPulse dataset. Collect dated metric snapshots before making growth claims.</p></article></div>`;
  }
  if (currentView === 'channels') {
    content = `<div class="an-grid"><article class="an-card"><h3>Platform share of tracked views</h3><div class="an-chart"><canvas id="an-platform-chart" aria-label="Platform distribution" role="img"></canvas></div>${analysisBars(platforms)}</article><article class="an-card"><h3>Page type efficiency</h3><p>Average views is descriptive; sample sizes and post ages differ.</p><div class="an-scroll"><table class="an-table"><thead><tr><th>Page type</th><th>Videos</th><th>Views</th><th>Avg / video</th></tr></thead><tbody>${CHANNELS.map(ch=>{const r=groups.find(g=>g.label===ch.label);return `<tr><td>${ch.label}</td><td>${r?.videos||0}</td><td>${formatExact(r?.views||0)}</td><td>${r ? formatExact(Math.round(r.views/r.videos)) : '—'}</td></tr>`}).join('')}</tbody></table></div><h4>Data availability</h4><p>Audience age, gender, sentiment, CTR, conversions, and creative format are not recorded. No demographic or format-effectiveness scores are inferred.</p></article></div><article class="an-card"><h3>Content inventory</h3>${analysisTable(videos)}</article>`;
  }
  if (currentView === 'ideas') {
    const missing = CHANNELS.filter(ch=>!groups.some(g=>g.label===ch.label));
    const lead = groups[0];
    content = `<div class="an-grid"><article class="an-card"><span class="an-eyebrow">01 / EVIDENCE</span><h3>What the current sample shows</h3><p>${lead ? `${escapeVideoText(lead.label)} contributes ${formatViews(lead.views)} views from ${lead.videos} videos in the selected sample.` : 'No videos available. Add own and competitor links before choosing a content hypothesis.'}</p><p>${missing.length ? `No tracked videos in: ${missing.map(ch=>ch.label).join(', ')}. Check collection coverage before treating this as a marketing gap.` : 'All four page types have tracked videos.'}</p></article><article class="an-card"><span class="an-eyebrow">02 / STRATEGY</span><h3>Choose one measurable experiment</h3><p>Review a leading video's opening manually. Record its topic, first shot, duration, creator, and publishing date. Choose one technique to test for your own brand.</p><p>Views alone cannot establish which hook or creative choice caused performance.</p></article><article class="an-card"><span class="an-eyebrow">03 / CONCEPT IDEAS TO TEST</span><h3>Two filmable opening concepts</h3><p><strong>A · Result first:</strong> open on the event's strongest visible moment, then reveal how it happened.</p><p><strong>B · A clear question:</strong> show the same scene with a question that invites viewers to predict what happens next.</p><p>Use original footage and truthful claims. These are planning ideas, not findings about the tracked videos.</p></article><article class="an-card"><span class="an-eyebrow">04 / MEASURE & DECIDE</span><h3>A/B test plan</h3><p>Change only the first three seconds. Keep creator, duration, posting conditions, budget, and measurement window comparable.</p><p>Record results at 24 and 72 hours. Compare retention if available; otherwise compare views and disclose the limitation. Repeat before scaling.</p></article></div><article class="an-card"><h3>Review queue</h3><p>Open top content for manual creative analysis before selecting a concept.</p>${analysisTable(videos.slice().sort((a,b)=>b.views-a.views).slice(0,5))}</article>`;
  }
  root.innerHTML = toolbar+stats+content+note;
  const colors = ['#13775e','#e89c46','#548bad','#9784bf','#a7b5af'];
  function donut(id, labels, values) {
    if (!window.Chart) return;
    const el=document.getElementById(id); if(!el)return;
    if (!values.some(v=>v>0)) { el.parentElement.innerHTML='<p class="an-empty">No recorded views to chart.</p>';return; }
    analysisCharts.push(new Chart(el,{type:'doughnut',data:{labels,datasets:[{data:values,backgroundColor:colors,borderWidth:3,borderColor:'#fff'}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{position:'bottom'}}}}));
  }
  if(currentView==='executive')donut('an-source-chart',['Own','Competitor'],[model.ownViews,model.competitorViews]);
  if(currentView==='channels')donut('an-platform-chart',platforms.map(p=>p.label),platforms.map(p=>p.views));
  if(currentView==='trends') {
    const weeks=Array.from({length:8},(_,i)=>getWeekMetadata(getDateWeekKey(new Date(Date.parse(week.startDate+'T00:00:00Z')-(7-i)*WEEK_MS).toISOString().slice(0,10))));
    const all=buildAnalysisModel(appState.events,appState.competitors).videos;
    const series=weeks.map(w=>({week:w,own:all.filter(v=>v.weekKey===w.key&&v.source==='own').reduce((s,v)=>s+v.views,0),competitor:all.filter(v=>v.weekKey===w.key&&v.source==='competitor').reduce((s,v)=>s+v.views,0)}));
    document.getElementById('an-trend-table').innerHTML=`<div class="an-scroll"><table class="an-table"><thead><tr><th>Activity week</th>${analysisSource!=='competitor'?'<th>Own views</th>':''}${analysisSource!=='own'?'<th>Competitor views</th>':''}</tr></thead><tbody>${series.map(r=>`<tr><td>${r.week.fullTitle}</td>${analysisSource!=='competitor'?`<td>${formatExact(r.own)}</td>`:''}${analysisSource!=='own'?`<td>${formatExact(r.competitor)}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
    if(window.Chart)analysisCharts.push(new Chart(document.getElementById('an-trend-chart'),{type:'line',data:{labels:weeks.map(w=>w.fullTitle),datasets:[...(analysisSource!=='competitor'?[{label:'Own views',data:series.map(r=>r.own),borderColor:colors[0],backgroundColor:'#13775e16',fill:true,tension:.25}]:[]),...(analysisSource!=='own'?[{label:'Competitor views',data:series.map(r=>r.competitor),borderColor:colors[1],tension:.25}]:[])]},options:{responsive:true,maintainAspectRatio:false,scales:{y:{beginAtZero:true}},plugins:{legend:{position:'bottom'}}}}));
  }
}
function exportAnalysisCsv() {
  const model=buildAnalysisModel(getFilteredEvents(),getFilteredCompetitors());
  const rows=model.videos.filter(v=>analysisSource==='all'||v.source===analysisSource);
  const cell=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'"+'$&')+'"';
  const text='\uFEFF'+[['Activity week','Source','Brand','Activity','Page','Platform','Page type','Views','URL'],...rows.map(v=>[v.weekKey,v.source,v.brand,v.activity,v.name,v.platform,v.channel,v.views,v.url])].map(row=>row.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));const link=document.createElement('a');link.href=url;link.download=`ContentPulse-analysis-${appState.selectedWeek}-${analysisSource}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
