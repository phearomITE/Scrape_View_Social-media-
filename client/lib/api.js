export function getStoredAuthToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('cmfb-auth-token') || '';
}

export function setStoredAuthToken(token) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem('cmfb-auth-token', token);
  } else {
    localStorage.removeItem('cmfb-auth-token');
  }
}

async function requestJson(url, options = {}) {
  const token = getStoredAuthToken();
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || data.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export async function requestAuthCode(email) {
  return requestJson('/api/auth/request-code', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
}

export async function verifyAuthCode(email, code) {
  return requestJson('/api/auth/verify-code', {
    method: 'POST',
    body: JSON.stringify({ email, code })
  });
}

export async function fetchCurrentUser() {
  return requestJson('/api/auth/me');
}

export async function logoutSession() {
  try {
    await requestJson('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network errors on logout
  } finally {
    setStoredAuthToken('');
  }
}

export async function fetchHealth() {
  return requestJson('/api/health');
}

export const fetchDashboardUsage = signal => requestJson('/api/dashboard/usage', { signal });
export const fetchDashboardMembers = signal => requestJson('/api/dashboard/members', { signal });
export const saveDashboardMember = (member, editing) => requestJson('/api/dashboard/members', {
  method: editing ? 'PATCH' : 'POST',
  body: JSON.stringify(member)
});

export function generateCompetitorSummary(metrics) {
  return requestJson('/api/content-pulse/competitor-summary', {
    method: 'POST',
    signal: AbortSignal.timeout(25_000),
    body: JSON.stringify(metrics)
  });
}

export function fetchPublicVideoMetrics(url, { signal } = {}) {
  return requestJson('/api/content-pulse/video-metrics', {
    method: 'POST',
    signal,
    body: JSON.stringify({ url })
  });
}

export async function fetchContentPulseVideoMetrics(url, { brightData = {}, signal } = {}) {
  const host = new URL(url).hostname;
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    try {
      return await fetchPublicVideoMetrics(url, { signal });
    } catch (error) {
      if (error.status === 404) {
        throw new Error('Instagram lookup is unavailable on this Worker. Enter the metrics manually.');
      }
      throw error;
    }
  }

  const result = await scrapeUrls({ urls: [url], mode: 'smart', brightData, signal, fastOnly: true });
  const post = result.results?.[0];
  if (post) return post;
  if (result.jobs?.length) {
    throw new Error('No quick result for this link. Try again or enter the metrics manually.');
  }
  throw new Error(result.errors?.[0]?.message || result.message ||
    'Smart Fast could not read this link. Check that the video is public, or enter the metrics manually.');
}

export async function fetchPosts({ platform = 'all', q = '', sort = 'newest' } = {}) {
  const params = new URLSearchParams();
  if (platform && platform !== 'all') params.set('platform', platform);
  if (q.trim()) params.set('q', q.trim());
  if (sort) params.set('sort', sort);
  const qs = params.toString();
  return requestJson(`/api/posts${qs ? `?${qs}` : ''}`);
}

export async function scrapeUrls({
  urls,
  mode = 'all',
  customApiUrl = '',
  brightData = {},
  signal,
  fastOnly = false
}) {
  if (mode === 'custom' && customApiUrl.trim()) {
    return requestJson(customApiUrl.trim(), {
      method: 'POST',
      body: JSON.stringify({ urls })
    });
  }
  const provider =
    mode === 'live' ? 'live' : mode === 'brightdata' ? 'brightdata' : 'smart';
  return requestJson('/api/scrape', {
    method: 'POST',
    signal,
    body: JSON.stringify({
      urls,
      provider,
      ...(fastOnly ? { fastOnly: true } : {}),
      brightData: provider !== 'live' ? brightData : undefined
    })
  });
}

export async function pollBrightDataJob({
  snapshotId,
  platform,
  urls = [],
  startedAt = 0,
  brightData = {},
  signal
}) {
  return requestJson('/api/brightdata/poll', {
    method: 'POST',
    signal,
    body: JSON.stringify({ snapshotId, platform, urls, startedAt, brightData })
  });
}

export async function refreshAllPosts({ mode = 'live', brightData = {} } = {}) {
  return requestJson('/api/posts/refresh-all', {
    method: 'POST',
    body: JSON.stringify({
      provider: mode === 'brightdata' ? 'brightdata' : 'live',
      brightData: mode === 'brightdata' ? brightData : undefined
    })
  });
}

export async function refreshSinglePost(id, { mode = 'live', brightData = {} } = {}) {
  return requestJson(`/api/posts/${encodeURIComponent(id)}/refresh`, {
    method: 'POST',
    body: JSON.stringify({
      provider: mode === 'brightdata' ? 'brightdata' : 'live',
      brightData: mode === 'brightdata' ? brightData : undefined
    })
  });
}

export async function updatePostMetrics(id, patch) {
  return requestJson(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
}

export async function deleteTrackedPost(id) {
  return requestJson(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}

export async function clearAllPosts() {
  return requestJson('/api/posts', {
    method: 'DELETE'
  });
}

export async function fetchPostHistory(id) {
  return requestJson(`/api/posts/${encodeURIComponent(id)}/history`);
}

export async function fetchSchedules() {
  return requestJson('/api/schedules');
}

export async function createRefreshSchedule(payload) {
  return requestJson('/api/schedules', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateRefreshSchedule(id, patch) {
  return requestJson(`/api/schedules/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
}

export async function deleteRefreshSchedule(id) {
  return requestJson(`/api/schedules/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}

export async function runRefreshScheduleNow(id, { brightData = {} } = {}) {
  return requestJson(`/api/schedules/${encodeURIComponent(id)}/run`, {
    method: 'POST',
    body: JSON.stringify({ brightData })
  });
}

export function getCsvExportUrl({ platform = 'all', q = '', sort = 'newest' } = {}) {
  const params = new URLSearchParams();
  if (platform && platform !== 'all') params.set('platform', platform);
  if (q.trim()) params.set('q', q.trim());
  if (sort) params.set('sort', sort);
  const token = getStoredAuthToken();
  if (token) params.set('token', token);
  const qs = params.toString();
  return `/api/export/csv${qs ? `?${qs}` : ''}`;
}


export async function fetchCampaignReports() {
  return requestJson('/api/campaign-reports');
}

export async function createCampaignReportApi(payload) {
  return requestJson('/api/campaign-reports', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateCampaignReportApi(id, patch) {
  return requestJson(`/api/campaign-reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
}

export async function deleteCampaignReportApi(id) {
  return requestJson(`/api/campaign-reports/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}
