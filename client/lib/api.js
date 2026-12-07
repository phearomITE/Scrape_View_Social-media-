async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHealth() {
  return requestJson('/api/health');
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
  mode = 'brightdata',
  customApiUrl = '',
  brightData = {}
}) {
  if (mode === 'custom' && customApiUrl.trim()) {
    return requestJson(customApiUrl.trim(), {
      method: 'POST',
      body: JSON.stringify({ urls })
    });
  }
  return requestJson('/api/scrape', {
    method: 'POST',
    body: JSON.stringify({
      urls,
      provider: mode === 'brightdata' ? 'brightdata' : 'live',
      brightData: mode === 'brightdata' ? brightData : undefined
    })
  });
}

export async function pollBrightDataJob({ snapshotId, platform, urls = [], brightData = {} }) {
  return requestJson('/api/brightdata/poll', {
    method: 'POST',
    body: JSON.stringify({ snapshotId, platform, urls, brightData })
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

export function getCsvExportUrl({ platform = 'all', q = '', sort = 'newest' } = {}) {
  const params = new URLSearchParams();
  if (platform && platform !== 'all') params.set('platform', platform);
  if (q.trim()) params.set('q', q.trim());
  if (sort) params.set('sort', sort);
  const qs = params.toString();
  return `/api/export/csv${qs ? `?${qs}` : ''}`;
}
