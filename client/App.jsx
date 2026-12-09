import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import AuthGate from './components/AuthGate.jsx';
import KpiCards from './components/KpiCards.jsx';
import ExecutiveBrief from './components/ExecutiveBrief.jsx';
import ScrapeBar from './components/ScrapeBar.jsx';
import ActiveJobsBanner from './components/ActiveJobsBanner.jsx';
import AnalyticsCharts from './components/AnalyticsCharts.jsx';
import CreatorLeaderboardPage from './components/CreatorLeaderboardPage.jsx';
import ContentIntelligencePage from './components/ContentIntelligencePage.jsx';
import ExecutiveReportPage from './components/ExecutiveReportPage.jsx';
import MonthlyTrackerPage from './components/MonthlyTrackerPage.jsx';
import AutoSchedulesPage from './components/AutoSchedulesPage.jsx';
import CampaignReportBuilderPage from './components/CampaignReportBuilderPage.jsx';
import PostsView from './components/PostsView.jsx';
import EditMetricsModal from './components/EditMetricsModal.jsx';
import HistoryDrawer from './components/HistoryDrawer.jsx';
import CustomizeDrawer from './components/CustomizeDrawer.jsx';
import ToastStack from './components/ToastStack.jsx';
import {
  fetchHealth,
  fetchPosts,
  fetchCurrentUser,
  getStoredAuthToken,
  logoutSession,
  scrapeUrls,
  pollBrightDataJob,
  refreshAllPosts,
  refreshSinglePost,
  updatePostMetrics,
  deleteTrackedPost,
  clearAllPosts,
  getCsvExportUrl,
  fetchSchedules,
  createRefreshSchedule,
  updateRefreshSchedule,
  deleteRefreshSchedule,
  runRefreshScheduleNow
} from './lib/api.js';
import { exportDashboardExcel } from './lib/excelExport.js';

const DEFAULT_PREFS = {
  accent: 'chipmong',
  density: 'comfortable',
  autoRefreshSec: 0,
  columns: {
    comments: true,
    shares: true,
    saves: true,
    engagementRate: true,
    source: true
  }
};

export default function App() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    return localStorage.getItem('cmfb-theme') || 'light';
  });
  const [prefs, setPrefs] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_PREFS;
    try {
      const saved = JSON.parse(localStorage.getItem('cmfb-prefs') || 'null');
      return saved
        ? { ...DEFAULT_PREFS, ...saved, columns: { ...DEFAULT_PREFS.columns, ...(saved.columns || {}) } }
        : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  const [activeTab, setActiveTab] = useState('scraper');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState(null);

  const [health, setHealth] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [platform, setPlatform] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');

  const [scrapeMode, setScrapeMode] = useState(() => {
    if (typeof window === 'undefined') return 'all';
    const saved = localStorage.getItem('socialpulse-engine');
    return ['all', 'tiktok', 'youtube', 'facebook'].includes(saved) ? saved : 'all';
  });
  const cancelledJobsRef = useRef(new Set());
  const [customApiUrl, setCustomApiUrl] = useState('');
  const [brightDataConfig, setBrightDataConfig] = useState(() => {
    if (typeof window === 'undefined') return { apiKey: '', datasets: {} };
    try {
      return JSON.parse(
        localStorage.getItem('socialpulse-brightdata') || '{"apiKey":"","datasets":{}}'
      );
    } catch {
      return { apiKey: '', datasets: {} };
    }
  });

  const [activeJobs, setActiveJobs] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [runningScheduleId, setRunningScheduleId] = useState(null);
  const runningScheduleRef = useRef(false);
  const [isScraping, setIsScraping] = useState(false);
  const [isRefreshingAll, setIsRefreshingAll] = useState(false);
  const [isBulkRefreshing, setIsBulkRefreshing] = useState(false);
  const [refreshingId, setRefreshingId] = useState(null);

  const [editingPost, setEditingPost] = useState(null);
  const [historyPost, setHistoryPost] = useState(null);
  const [toasts, setToasts] = useState([]);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('cmfb-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', prefs.accent || 'chipmong');
    localStorage.setItem('cmfb-prefs', JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => {
    localStorage.setItem('socialpulse-engine', scrapeMode);
  }, [scrapeMode]);

  useEffect(() => {
    localStorage.setItem('socialpulse-brightdata', JSON.stringify(brightDataConfig));
  }, [brightDataConfig]);

  const loadPosts = useCallback(async () => {
    if (!user?.email) {
      setPosts([]);
      setLoading(false);
      return;
    }
    try {
      const data = await fetchPosts({ platform, q: search, sort });
      setPosts(data.results || []);
    } catch (err) {
      pushToast(err.message || 'Failed to load tracked posts', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.email, platform, search, sort, pushToast]);

  useEffect(() => {
    const token = getStoredAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    fetchCurrentUser()
      .then((res) => {
        if (res?.authenticated && res?.user) {
          setUser(res.user);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => {});
  }, []);

  const loadSchedules = useCallback(async () => {
    if (!user?.email) {
      setSchedules([]);
      return;
    }
    setSchedulesLoading(true);
    try {
      const res = await fetchSchedules();
      setSchedules(res.results || []);
    } catch {
      // ignore initial schedule load error
    } finally {
      setSchedulesLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPosts();
    }, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadPosts, search]);

  useEffect(() => {
    if (!prefs.autoRefreshSec || prefs.autoRefreshSec <= 0) return;
    const id = setInterval(() => {
      loadPosts();
    }, prefs.autoRefreshSec * 1000);
    return () => clearInterval(id);
  }, [prefs.autoRefreshSec, loadPosts]);

  const handleCancelJob = useCallback(
    (snapshotId) => {
      cancelledJobsRef.current.add(snapshotId);
      setActiveJobs((prev) => prev.filter((j) => j.snapshotId !== snapshotId));
      pushToast('Cancelled background polling for this job.', 'info');
    },
    [pushToast]
  );

  const pollBrightDataJobs = useCallback(
    (jobs) => {
      const tagged = jobs.map((j) => ({ ...j, startedAt: Date.now() }));
      setActiveJobs((prev) => [...prev, ...tagged]);

      for (const job of tagged) {
        const pollLoop = async () => {
          try {
            for (let attempt = 0; attempt < 45; attempt++) {
              await new Promise((r) => setTimeout(r, 4000));
              if (cancelledJobsRef.current.has(job.snapshotId)) return;
              const polled = await pollBrightDataJob({
                snapshotId: job.snapshotId,
                platform: job.platform,
                urls: job.urls || [],
                startedAt: job.startedAt,
                brightData: brightDataConfig
              });
              if (cancelledJobsRef.current.has(job.snapshotId)) return;
              if (polled.status === 'running') continue;
              if (polled.status === 'ready') {
                if (polled.processed > 0) {
                  pushToast(
                    `Saved ${polled.processed} ${job.platform} post${
                      polled.processed > 1 ? 's' : ''
                    } to Cloudflare D1.`,
                    'success'
                  );
                } else {
                  const firstErr = polled.errors?.[0]?.message;
                  pushToast(
                    firstErr ||
                      `Collection finished (${job.platform}) with 0 extractable posts. Ensure the post is public.`,
                    'error'
                  );
                }
                await loadPosts();
                return;
              }
              pushToast(polled.message || 'Collection job failed.', 'error');
              return;
            }
            pushToast('Collection is still running — refresh shortly.', 'info');
          } catch (err) {
            if (!cancelledJobsRef.current.has(job.snapshotId)) {
              pushToast(err.message || 'Polling error', 'error');
            }
          } finally {
            cancelledJobsRef.current.delete(job.snapshotId);
            setActiveJobs((prev) => prev.filter((j) => j.snapshotId !== job.snapshotId));
          }
        };
        pollLoop();
      }
    },
    [brightDataConfig, loadPosts, pushToast]
  );

  const handleScrape = async (urls) => {
    setIsScraping(true);
    try {
      const res = await scrapeUrls({
        urls,
        mode: scrapeMode,
        customApiUrl,
        brightData: brightDataConfig
      });

      const processed = res.processed ?? res.results?.length ?? 0;
      const failed = res.failed ?? res.errors?.length ?? 0;
      const pendingJobs = Array.isArray(res.jobs) ? res.jobs : [];

      if (processed > 0) {
        pushToast(
          `Scraped and saved ${processed} post${processed > 1 ? 's' : ''} instantly${
            failed > 0 ? ` (${failed} failed)` : ''
          }.`,
          'success'
        );
        await loadPosts();
      }

      if (pendingJobs.length > 0) {
        const totalLinks = pendingJobs.reduce((acc, j) => acc + (j.count || 1), 0);
        pushToast(
          `Collecting ${totalLinks} link${totalLinks > 1 ? 's' : ''} in background...`,
          'info'
        );
        pollBrightDataJobs(pendingJobs);
        return true;
      }

      if (processed === 0) {
        const firstErr = res.errors?.[0]?.message;
        pushToast(
          firstErr ||
            'No URLs could be scraped. Verify that the links are valid public TikTok, YouTube, or Facebook URLs.',
          'error'
        );
      }
      return processed > 0;
    } catch (err) {
      pushToast(err.message || 'Scrape failed', 'error');
      return false;
    } finally {
      setIsScraping(false);
    }
  };

  const handleCreateSchedule = async (payload) => {
    try {
      const res = await createRefreshSchedule(payload);
      if (res?.result) {
        setSchedules((prev) => [res.result, ...prev]);
        pushToast(`Schedule "${res.result.name}" saved.`, 'success');
        return true;
      }
      return false;
    } catch (err) {
      pushToast(err.message || 'Failed to save schedule', 'error');
      return false;
    }
  };

  const handleToggleSchedule = async (sch) => {
    try {
      const res = await updateRefreshSchedule(sch.id, { enabled: !sch.enabled });
      if (res?.result) {
        setSchedules((prev) => prev.map((s) => (s.id === sch.id ? res.result : s)));
        pushToast(
          `Schedule "${sch.name}" ${res.result.enabled ? 'activated' : 'paused'}.`,
          'info'
        );
      }
    } catch (err) {
      pushToast(err.message || 'Failed to update schedule', 'error');
    }
  };

  const handleDeleteSchedule = async (sch) => {
    try {
      await deleteRefreshSchedule(sch.id);
      setSchedules((prev) => prev.filter((s) => s.id !== sch.id));
      pushToast(`Deleted schedule "${sch.name}".`, 'info');
    } catch (err) {
      pushToast(err.message || 'Failed to delete schedule', 'error');
    }
  };

  const handleRunScheduleNow = useCallback(
    async (sch, { silent = false } = {}) => {
      if (runningScheduleRef.current) return;
      runningScheduleRef.current = true;
      setRunningScheduleId(sch.id);
      try {
        const res = await runRefreshScheduleNow(sch.id, { brightData: brightDataConfig });
        if (res?.schedule) {
          setSchedules((prev) => prev.map((s) => (s.id === sch.id ? res.schedule : s)));
        }
        const processed = res?.processed || 0;
        const pendingJobs = Array.isArray(res?.jobs) ? res.jobs : [];
        if (processed > 0) {
          await loadPosts();
        }
        if (pendingJobs.length > 0) {
          pollBrightDataJobs(pendingJobs);
        }
        if (!silent || processed > 0 || pendingJobs.length > 0) {
          pushToast(
            `Schedule "${sch.name}" ran: ${processed} instant${
              pendingJobs.length ? ` · ${pendingJobs.length} background job(s)` : ''
            }.`,
            'success'
          );
        }
      } catch (err) {
        pushToast(err.message || `Schedule "${sch.name}" failed`, 'error');
      } finally {
        runningScheduleRef.current = false;
        setRunningScheduleId(null);
      }
    },
    [brightDataConfig, loadPosts, pollBrightDataJobs, pushToast]
  );

  useEffect(() => {
    if (!user?.email || schedules.length === 0) return;
    const id = setInterval(() => {
      if (runningScheduleRef.current) return;
      const now = Date.now();
      const due = schedules.find(
        (s) => s.enabled && s.nextRunAt && new Date(s.nextRunAt).getTime() <= now
      );
      if (due) {
        handleRunScheduleNow(due, { silent: true });
      }
    }, 30000);
    return () => clearInterval(id);
  }, [user?.email, schedules, handleRunScheduleNow]);

  const handleRefreshAll = async () => {
    if (!posts.length) {
      pushToast('No tracked posts to refresh yet.', 'info');
      return;
    }
    setIsRefreshingAll(true);
    try {
      const urls = posts.slice(0, 15).map((p) => p.url).filter(Boolean);
      await handleScrape(urls);
    } catch (err) {
      pushToast(err.message || 'Refresh failed', 'error');
    } finally {
      setIsRefreshingAll(false);
    }
  };

  const handleRefreshSingle = async (post) => {
    setRefreshingId(post.id);
    try {
      await handleScrape([post.url]);
    } catch (err) {
      pushToast(err.message || 'Failed to refresh post', 'error');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleBulkRefreshPosts = async (selectedPosts) => {
    if (!selectedPosts?.length) return;
    setIsBulkRefreshing(true);
    try {
      const urls = selectedPosts.map((p) => p.url).filter(Boolean);
      await handleScrape(urls);
    } finally {
      setIsBulkRefreshing(false);
    }
  };

  const handleBulkDeletePosts = async (selectedPosts) => {
    if (!selectedPosts?.length) return false;
    if (
      !window.confirm(
        `Delete ${selectedPosts.length} selected post${selectedPosts.length > 1 ? 's' : ''} from Cloudflare D1?`
      )
    ) {
      return false;
    }
    let deletedCount = 0;
    for (const post of selectedPosts) {
      try {
        await deleteTrackedPost(post.id);
        deletedCount += 1;
      } catch {
        // continue
      }
    }
    pushToast(`Deleted ${deletedCount} selected post${deletedCount > 1 ? 's' : ''}.`, 'info');
    await loadPosts();
    return true;
  };

  const handleSaveManual = async (id, patch) => {
    try {
      await updatePostMetrics(id, patch);
      pushToast('Metrics saved to Cloudflare D1.', 'success');
      await loadPosts();
    } catch (err) {
      pushToast(err.message || 'Failed to update metrics', 'error');
      throw err;
    }
  };

  const handleDeletePost = async (post) => {
    if (!window.confirm(`Remove "${post.creator}" from tracked posts?`)) return;
    try {
      await deleteTrackedPost(post.id);
      pushToast(`Removed ${post.creator}.`, 'info');
      await loadPosts();
    } catch (err) {
      pushToast(err.message || 'Failed to delete post', 'error');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all tracked posts and scrape history from Cloudflare D1?')) return;
    try {
      const res = await clearAllPosts();
      pushToast(`Cleared ${res.deletedCount || 0} tracked posts.`, 'info');
      await loadPosts();
    } catch (err) {
      pushToast(err.message || 'Failed to clear posts', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const filterLabel =
        platform === 'all'
          ? 'All Platforms'
          : platform.charAt(0).toUpperCase() + platform.slice(1);
      pushToast('Generating color-formatted Excel report (.xlsx)…', 'info');
      await exportDashboardExcel({ posts, filterLabel });
      pushToast('Exported styled Excel workbook (.xlsx) with 3 sheets.', 'success');
    } catch (err) {
      const url = getCsvExportUrl({ platform, q: search, sort });
      window.open(url, '_blank', 'noopener');
      pushToast(err?.message || 'Exported fallback CSV report.', 'info');
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(posts, null, 2));
      pushToast(`Copied ${posts.length} tracked posts as JSON.`, 'success');
    } catch {
      pushToast('Could not access clipboard.', 'error');
    }
  };

  const handleCopyUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      pushToast('Post URL copied to clipboard.', 'info');
    } catch {
      pushToast('Could not access clipboard.', 'error');
    }
  };

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setPosts([]);
    setActiveJobs([]);
    pushToast('Signed out securely.', 'info');
  };

  const isDark = theme === 'dark';

  if (authChecking) {
    return (
      <div className="ambient-bg flex min-h-screen items-center justify-center bg-[#f4f7f5] text-slate-600 dark:bg-[#070c0a] dark:text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#008037] border-t-transparent" />
          <div className="text-xs font-semibold">Verifying Chip Mong FoodBev session…</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onAuthenticated={(signedInUser, meta = {}) => {
          setPosts([]);
          setLoading(true);
          setActiveTab('scraper');
          setUser(signedInUser);
          pushToast(
            meta.signInAlertSent
              ? `Verified! Sign-in alert emailed to ${signedInUser?.email}.`
              : `Signed in & verified as ${signedInUser?.email}.`,
            'success'
          );
        }}
      />
    );
  }

  const sharedPostsView = (
    <PostsView
      posts={posts}
      loading={loading}
      platform={platform}
      onPlatformChange={setPlatform}
      search={search}
      onSearchChange={setSearch}
      sort={sort}
      onSortChange={setSort}
      refreshingId={refreshingId}
      isBulkRefreshing={isBulkRefreshing}
      onRefreshPost={handleRefreshSingle}
      onBulkRefreshPosts={handleBulkRefreshPosts}
      onBulkDeletePosts={handleBulkDeletePosts}
      onEditPost={setEditingPost}
      onViewHistory={setHistoryPost}
      onDeletePost={handleDeletePost}
      onClearAll={handleClearAll}
      onCopyUrl={handleCopyUrl}
      density={prefs.density}
      visibleColumns={prefs.columns}
    />
  );

  return (
    <div className="ambient-bg flex min-h-screen bg-[#f4f7f5] text-slate-900 dark:bg-[#070c0a] dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        posts={posts}
        user={user}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeTab={activeTab}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          autoRefreshSec={prefs.autoRefreshSec}
          onRefreshAll={handleRefreshAll}
          isRefreshingAll={isRefreshingAll}
          onExportCsv={handleExportCsv}
          onCopyJson={handleCopyJson}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="w-full flex-1 px-4 py-5 sm:px-6">
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <KpiCards posts={posts} />
                <ExecutiveBrief posts={posts} onNavigate={setActiveTab} />
                <ScrapeBar
                  mode={scrapeMode}
                  onModeChange={setScrapeMode}
                  customApiUrl={customApiUrl}
                  onCustomApiUrlChange={setCustomApiUrl}
                  brightDataConfig={brightDataConfig}
                  serverHasBrightData={Boolean(health?.brightDataConfigured)}
                  onOpenCustomize={() => setCustomizeOpen(true)}
                  onScrape={handleScrape}
                  isScraping={isScraping}
                />
                <ActiveJobsBanner jobs={activeJobs} onCancelJob={handleCancelJob} />
                {sharedPostsView}
              </motion.div>
            )}

            {activeTab === 'analytics' && (
              <motion.div
                key="analytics"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <KpiCards posts={posts} />
                <AnalyticsCharts posts={posts} isDark={isDark} />
                {sharedPostsView}
              </motion.div>
            )}

            {activeTab === 'creators' && (
              <motion.div
                key="creators"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <CreatorLeaderboardPage posts={posts} isDark={isDark} />
              </motion.div>
            )}

            {activeTab === 'intelligence' && (
              <motion.div
                key="intelligence"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <ContentIntelligencePage posts={posts} isDark={isDark} />
              </motion.div>
            )}

            {activeTab === 'scraper' && (
              <motion.div
                key="scraper"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <ScrapeBar
                  mode={scrapeMode}
                  onModeChange={setScrapeMode}
                  customApiUrl={customApiUrl}
                  onCustomApiUrlChange={setCustomApiUrl}
                  brightDataConfig={brightDataConfig}
                  serverHasBrightData={Boolean(health?.brightDataConfigured)}
                  onOpenCustomize={() => setCustomizeOpen(true)}
                  onScrape={handleScrape}
                  isScraping={isScraping}
                  expanded
                />
                <ActiveJobsBanner jobs={activeJobs} onCancelJob={handleCancelJob} />
                {sharedPostsView}
              </motion.div>
            )}

            {activeTab === 'monthly' && (
              <motion.div
                key="monthly"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <MonthlyTrackerPage posts={posts} />
              </motion.div>
            )}

            {activeTab === 'schedules' && (
              <motion.div
                key="schedules"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <ActiveJobsBanner jobs={activeJobs} onCancelJob={handleCancelJob} />
                <AutoSchedulesPage
                  posts={posts}
                  schedules={schedules}
                  loading={schedulesLoading}
                  runningId={runningScheduleId}
                  onCreateSchedule={handleCreateSchedule}
                  onToggleSchedule={handleToggleSchedule}
                  onRunNow={handleRunScheduleNow}
                  onDeleteSchedule={handleDeleteSchedule}
                />
              </motion.div>
            )}

            {activeTab === 'campaignReport' && (
              <motion.div
                key="campaignReport"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <CampaignReportBuilderPage posts={posts} onNotify={pushToast} />
              </motion.div>
            )}

            {activeTab === 'reports' && (
              <motion.div
                key="reports"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <ExecutiveReportPage
                  posts={posts}
                  user={user}
                  onExportCsv={handleExportCsv}
                  onNotify={pushToast}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      <EditMetricsModal
        post={editingPost}
        onClose={() => setEditingPost(null)}
        onSave={handleSaveManual}
      />

      <HistoryDrawer
        post={historyPost}
        onClose={() => setHistoryPost(null)}
        isDark={isDark}
      />

      <CustomizeDrawer
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        prefs={prefs}
        onPrefsChange={setPrefs}
        onResetPrefs={() => {
          setPrefs(DEFAULT_PREFS);
          setTheme('light');
          pushToast('Workspace reset to Chip Mong FoodBev defaults.', 'info');
        }}
        brightDataConfig={brightDataConfig}
        onBrightDataConfigChange={setBrightDataConfig}
        serverHasBrightData={Boolean(health?.brightDataConfigured)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
