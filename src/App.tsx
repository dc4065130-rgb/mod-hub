import {onAuthStateChanged, type User} from 'firebase/auth';
import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Bell,
  Bookmark,
  Compass,
  Film,
  MessageSquarePlus,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  APP_CATEGORIES,
  type LocalDownloadEntry,
  type ModApp,
  type StoreSettings,
  type StoreStats,
  type UpdateNotification,
} from '../shared/types.ts';
import {auth} from './lib/firebase.ts';
import {
  DEFAULT_STORE_SETTINGS,
  fetchStoreBootstrap,
  recordAppDownloadCount,
} from './lib/firestoreStore.ts';
import {
  buildAppShareUrl,
  safeExternalHref,
  triggerApkDownload,
} from './lib/format.ts';
import {
  appendDownloadHistory,
  clearDownloadHistory,
  readCachedCatalog,
  readDownloadHistory,
  readFavorites,
  readLastSeenUpdateId,
  readTelegramPopupDismissed,
  writeCachedCatalog,
  writeFavorites,
  writeLastSeenUpdateId,
  writeTelegramPopupDismissed,
} from './lib/localStore.ts';
import {AdminPanel} from './components/AdminPanel.tsx';
import {AppCard} from './components/AppCard.tsx';
import {AppDetailView} from './components/AppDetailView.tsx';
import {DownloadSheet} from './components/DownloadSheet.tsx';
import {HomeView} from './components/HomeView.tsx';
import {LegalView} from './components/LegalView.tsx';
import {LibraryView} from './components/LibraryView.tsx';
import {MoviesView} from './components/MoviesView.tsx';
import {RequestsView} from './components/RequestsView.tsx';
import {SkeletonCatalog} from './components/SkeletonCatalog.tsx';
import {TelegramPopupModal} from './components/TelegramPopupModal.tsx';
import {UpdatesView} from './components/UpdatesView.tsx';

type ViewKey =
  | 'home'
  | 'movies'
  | 'categories'
  | 'updates'
  | 'requests'
  | 'library'
  | 'admin'
  | 'legal'
  | 'detail';

const EMPTY_STATS: StoreStats = {
  totalApps: 0,
  totalDownloads: 0,
  recentUpdatesCount: 0,
  pendingRequestsCount: 0,
};

function readableErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unable to reach ModFlix database.';
  try {
    const parsed = JSON.parse(raw) as {error?: string};
    if (parsed?.error) return parsed.error;
  } catch {
    // plain message
  }
  return raw;
}

function isTransientOfflineError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('could not reach cloud firestore') ||
    lower.includes('network')
  );
}

export default function App() {
  const [cachedCatalog] = useState(() => readCachedCatalog());
  const [view, setView] = useState<ViewKey>('home');
  const [activeAppId, setActiveAppId] = useState<string | null>(null);
  const [apps, setApps] = useState<ModApp[]>(() => cachedCatalog?.apps || []);
  const [updates, setUpdates] = useState<UpdateNotification[]>(
    () => cachedCatalog?.updates || [],
  );
  const [settings, setSettings] = useState<StoreSettings>(
    () => cachedCatalog?.settings || DEFAULT_STORE_SETTINGS,
  );
  const [stats, setStats] = useState<StoreStats>(
    () => cachedCatalog?.stats || EMPTY_STATS,
  );
  const [loading, setLoading] = useState(!cachedCatalog);
  const [loadError, setLoadError] = useState('');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [browseSort, setBrowseSort] = useState<'latest' | 'popular' | 'updated' | 'az'>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => readFavorites());
  const [history, setHistory] = useState<LocalDownloadEntry[]>(() =>
    readDownloadHistory(),
  );
  const [lastSeenUpdateId, setLastSeenUpdateId] = useState<string>(() =>
    readLastSeenUpdateId(),
  );
  const [toast, setToast] = useState<string>('');
  const [showTgPopup, setShowTgPopup] = useState(false);
  const [downloadSheetState, setDownloadSheetState] = useState<{
    app: ModApp;
    usedMirror: boolean;
  } | null>(null);
  const [justDownloadedId, setJustDownloadedId] = useState<string | null>(null);
  const deepLinkHandledRef = useRef(false);

  // Pull-to-refresh gesture state (smooth GPU transform, Android APK friendly)
  const [pullDist, setPullDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? '' : curr));
    }, 2800);
  }, []);

  const hasAppsRef = useRef(Boolean(cachedCatalog?.apps?.length));
  const retryTimerRef = useRef<number | null>(null);

  const refreshStore = useCallback(async (isAutoRetry = false) => {
    try {
      const payload = await fetchStoreBootstrap();
      setApps(payload.apps);
      setUpdates(payload.updates);
      setSettings(payload.settings);
      setStats(payload.stats);
      setLoadError('');
      hasAppsRef.current = payload.apps.length > 0;
      writeCachedCatalog(payload);
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    } catch (err) {
      const msg = readableErrorMessage(err);
      const transient = isTransientOfflineError(msg);
      if (transient && hasAppsRef.current) {
        // Keep cached catalog visible silently while connectivity recovers
        setLoadError('');
      } else {
        setLoadError(msg);
      }
      if (transient && !isAutoRetry && retryTimerRef.current === null) {
        retryTimerRef.current = window.setTimeout(() => {
          retryTimerRef.current = null;
          void refreshStore(true);
        }, 4000);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStore();
    const handleOnline = () => {
      void refreshStore(true);
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [refreshStore]);

  // Deep-link support for shared URLs (?app=slug-or-id)
  useEffect(() => {
    if (deepLinkHandledRef.current || loading || apps.length === 0) return;
    deepLinkHandledRef.current = true;
    const param = new URLSearchParams(window.location.search).get('app');
    if (!param) return;
    const found = apps.find((a) => a.slug === param || a.id === param);
    if (found) {
      setActiveAppId(found.id);
      setView('detail');
    }
  }, [loading, apps]);

  // One-time Telegram Join Popup controlled by Admin Settings
  useEffect(() => {
    if (loading) return;
    if (settings.showTelegramPopup === false) return;
    if (!safeExternalHref(settings.telegramUrl)) return;
    if (readTelegramPopupDismissed()) return;
    const timer = window.setTimeout(() => {
      setShowTgPopup(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [loading, settings.showTelegramPopup, settings.telegramUrl]);

  const handleDismissTgPopup = () => {
    writeTelegramPopupDismissed();
    setShowTgPopup(false);
  };

  const handleShareApp = useCallback(
    async (app: ModApp) => {
      const url = buildAppShareUrl(app);
      const text = `Check out ${app.name} v${app.version} on ModFlix`;
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({title: app.name, text, url});
          return;
        } catch {
          // fall back to clipboard
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        showToast(`Share link copied for ${app.name}`);
      } catch {
        showToast(url);
      }
    },
    [showToast],
  );

  const navigate = (nextView: ViewKey) => {
    setView(nextView);
    if (nextView !== 'detail') setActiveAppId(null);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleOpenApp = (app: ModApp) => {
    setActiveAppId(app.id);
    setView('detail');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const lastDownloadRef = useRef<Record<string, number>>({});

  const handleDownloadApp = (app: ModApp, useMirror = false) => {
    const key = `${app.id}:${useMirror ? 'mirror' : 'main'}`;
    const now = Date.now();
    if (now - (lastDownloadRef.current[key] || 0) < 4500) {
      setDownloadSheetState({app, usedMirror: useMirror});
      showToast('Download already started — check your notification bar');
      return;
    }
    lastDownloadRef.current[key] = now;

    const targetUrl =
      useMirror && app.mirrorDownloadUrl
        ? app.mirrorDownloadUrl
        : app.apkDownloadUrl;
    triggerApkDownload(app.id, app.apkFileName || app.name, targetUrl);
    setDownloadSheetState({app, usedMirror: useMirror});
    setJustDownloadedId(app.id);
    window.setTimeout(() => {
      setJustDownloadedId((curr) => (curr === app.id ? null : curr));
    }, 4500);
    const updatedHistory = appendDownloadHistory(app);
    setHistory(updatedHistory);
    setApps((prev) =>
      prev.map((a) => (a.id === app.id ? {...a, downloads: a.downloads + 1} : a)),
    );
    setStats((prev) => ({...prev, totalDownloads: prev.totalDownloads + 1}));
    void recordAppDownloadCount(app.id, user);
  };

  const handleToggleFavorite = (appId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(appId);
      const next = exists ? prev.filter((id) => id !== appId) : [...prev, appId];
      writeFavorites(next);
      showToast(exists ? 'Removed from favorites' : 'Saved to favorites');
      return next;
    });
  };

  const handleClearHistory = () => {
    clearDownloadHistory();
    setHistory([]);
    showToast('Download history cleared');
  };

  const handleMarkAllSeen = () => {
    const newest = updates[0]?.id || '';
    if (newest) {
      writeLastSeenUpdateId(newest);
      setLastSeenUpdateId(newest);
      showToast('All updates marked as read');
    }
  };

  const activeApp = activeAppId
    ? apps.find((a) => a.id === activeAppId) || null
    : null;
  const telegramHref = safeExternalHref(settings.telegramUrl);
  const hasUnreadUpdates = Boolean(
    updates[0]?.id && updates[0].id !== lastSeenUpdateId,
  );

  const navItems: Array<{key: ViewKey; label: string}> = [
    {key: 'home', label: 'Discover'},
    {key: 'movies', label: 'Movies'},
    {key: 'categories', label: 'Categories'},
    {key: 'updates', label: 'Updates'},
    {key: 'requests', label: 'Requests'},
    {key: 'library', label: 'Library'},
  ];

  const categoriesCount = (cat: string) =>
    apps.filter((a) => a.category === cat).length;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (window.scrollY <= 2 && !refreshing && e.touches.length === 1) {
      touchStartYRef.current = e.touches[0].clientY;
    } else {
      touchStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || refreshing) return;
    if (window.scrollY > 2) {
      touchStartYRef.current = null;
      setPullDist(0);
      return;
    }
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 8) {
      setPullDist(Math.min(72, delta * 0.45));
    } else {
      setPullDist(0);
    }
  };

  const handleTouchEnd = () => {
    const shouldRefresh = pullDist >= 52 && !refreshing;
    touchStartYRef.current = null;
    if (shouldRefresh) {
      setRefreshing(true);
      setPullDist(44);
      void refreshStore(true).finally(() => {
        setRefreshing(false);
        setPullDist(0);
      });
    } else {
      setPullDist(0);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#0A0E17] text-[#F5F7FA] flex flex-col"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartYRef.current = null;
        if (!refreshing) setPullDist(0);
      }}
    >
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-14 lg:h-16 border-b border-white/[0.06] bg-[#0A0E17]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/modflix-logo.jpg"
              alt="ModFlix logo"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-amber-400/35 shrink-0"
            />
            <span>ModFlix</span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-zinc-400"
          >
            {navItems.map((item) => {
              const active =
                view === item.key || (view === 'detail' && item.key === 'home');
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.key)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-amber-300' : 'hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-amber-400" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`min-h-[38px] rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'admin'
                  ? 'bg-amber-300 text-[#0A0E17]'
                  : 'bg-amber-400 text-[#0A0E17] hover:bg-amber-300'
              }`}
            >
              Admin Panel
            </button>
          </div>
        </div>
      </header>

      {/* Pull-to-refresh indicator */}
      {(pullDist > 0 || refreshing) && (
        <div
          aria-live="polite"
          className="fixed top-14 lg:top-16 inset-x-0 z-30 flex justify-center pointer-events-none"
          style={{transform: `translateY(${Math.min(pullDist, 56) - 36}px)`}}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-[#161F33] border border-amber-400/35 px-3.5 py-1.5 text-[11px] font-medium text-amber-200 shadow-lg">
            <RefreshCw
              className={`h-3.5 w-3.5 text-amber-300 ${refreshing ? 'animate-spin' : ''}`}
              style={!refreshing ? {transform: `rotate(${pullDist * 4}deg)`} : undefined}
            />
            <span>
              {refreshing
                ? 'Refreshing...'
                : pullDist >= 52
                  ? 'Release to refresh'
                  : 'Pull to refresh'}
            </span>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-8 pt-5 lg:pt-8 pb-24 lg:pb-16">
        {loading ? (
          <SkeletonCatalog />
        ) : loadError ? (
          <div className="rounded-2xl bg-[#111828] border border-rose-500/30 p-8 text-center space-y-3">
            <p className="text-base font-medium text-white">
              Could not load catalog
            </p>
            <p className="text-sm text-rose-200">{loadError}</p>
            <button
              type="button"
              onClick={() => void refreshStore()}
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-[#0A0E17] hover:bg-amber-300 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : view === 'home' ? (
          <HomeView
            apps={apps}
            updates={updates}
            settings={settings}
            stats={stats}
            favorites={favorites}
            hasUnreadUpdates={hasUnreadUpdates}
            justDownloadedId={justDownloadedId}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            onSelectCategory={setSelectedCategory}
            onSearchChange={setSearchQuery}
            onOpenApp={handleOpenApp}
            onDownloadApp={handleDownloadApp}
            onToggleFavorite={handleToggleFavorite}
            onShare={(app) => void handleShareApp(app)}
            onNavigate={(next) => navigate(next)}
          />
        ) : view === 'movies' ? (
          <MoviesView
            settings={settings}
            onOpenAdmin={() => navigate('admin')}
            onToast={showToast}
          />
        ) : view === 'categories' ? (
          <div className="space-y-10 animate-enter">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">
                Categories
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400">
                Explore every legally distributable Android MOD APK organized by collection.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {APP_CATEGORIES.map((category) => {
                const isActive = selectedCategory === category;
                const count = categoriesCount(category);
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() =>
                      setSelectedCategory(isActive ? 'All' : category)
                    }
                    className={`rounded-2xl p-6 text-left border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-amber-400/12 border-amber-400/55'
                        : 'bg-[#111828] border-white/[0.07] hover:border-amber-400/35'
                    }`}
                  >
                    <div className="text-base font-semibold text-white">
                      {category}
                    </div>
                    <div className="mt-1.5 text-xs font-mono tabular-nums text-zinc-400">
                      {count} {count === 1 ? 'package' : 'packages'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-white">
                  {selectedCategory === 'All' ? 'All packages' : selectedCategory}
                </h2>
                <div className="flex items-center gap-3">
                  <select
                    aria-label="Sort category apps"
                    value={browseSort}
                    onChange={(e) =>
                      setBrowseSort(e.target.value as 'latest' | 'popular' | 'updated' | 'az')
                    }
                    className="min-h-[36px] rounded-xl bg-[#111828] px-3 py-1.5 text-xs font-medium text-zinc-200 border border-white/[0.08] focus:border-amber-400 focus:outline-none cursor-pointer"
                  >
                    <option value="latest">Latest</option>
                    <option value="popular">Most Downloaded</option>
                    <option value="updated">Recently Updated</option>
                    <option value="az">A–Z</option>
                  </select>
                  {selectedCategory !== 'All' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('All')}
                      className="text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      Show all
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {apps
                  .filter((a) =>
                    selectedCategory === 'All'
                      ? true
                      : a.category === selectedCategory,
                  )
                  .sort((a, b) => {
                    if (browseSort === 'popular') return b.downloads - a.downloads;
                    if (browseSort === 'updated') {
                      return (
                        new Date(b.updatedAt).getTime() -
                        new Date(a.updatedAt).getTime()
                      );
                    }
                    if (browseSort === 'az') return a.name.localeCompare(b.name);
                    return (
                      new Date(b.createdAt).getTime() -
                      new Date(a.createdAt).getTime()
                    );
                  })
                  .map((app) => (
                    <AppCard
                      key={app.id}
                      app={app}
                      isFavorite={favorites.includes(app.id)}
                      onOpen={handleOpenApp}
                      onDownload={handleDownloadApp}
                      onToggleFavorite={handleToggleFavorite}
                      onShare={(item) => void handleShareApp(item)}
                    />
                  ))}
              </div>
            </div>
          </div>
        ) : view === 'updates' ? (
          <UpdatesView
            updates={updates}
            apps={apps}
            lastSeenUpdateId={lastSeenUpdateId}
            onMarkAllSeen={handleMarkAllSeen}
            onOpenApp={handleOpenApp}
            onDownloadApp={handleDownloadApp}
          />
        ) : view === 'requests' ? (
          <RequestsView
            user={user}
            authReady={authReady}
            onSubmitted={() => void refreshStore()}
          />
        ) : view === 'library' ? (
          <LibraryView
            apps={apps}
            favorites={favorites}
            history={history}
            onOpenApp={handleOpenApp}
            onDownloadApp={handleDownloadApp}
            onToggleFavorite={handleToggleFavorite}
            onClearHistory={handleClearHistory}
            onBrowseAll={() => navigate('home')}
          />
        ) : view === 'legal' ? (
          <LegalView settings={settings} />
        ) : view === 'admin' ? (
          <AdminPanel
            user={user}
            authReady={authReady}
            apps={apps}
            settings={settings}
            onDataChanged={refreshStore}
            onDownloadApp={handleDownloadApp}
          />
        ) : view === 'detail' && activeApp ? (
          <AppDetailView
            app={activeApp}
            allApps={apps}
            settings={settings}
            user={user}
            favorites={favorites}
            isFavorite={favorites.includes(activeApp.id)}
            onBack={() => navigate('home')}
            onOpenApp={handleOpenApp}
            onDownload={handleDownloadApp}
            onToggleFavorite={handleToggleFavorite}
            onShare={(item) => void handleShareApp(item)}
            onToast={showToast}
          />
        ) : null}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-white/[0.06] bg-[#080C14] pb-20 lg:pb-0">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-lg">
            <div className="inline-flex items-center gap-2.5 font-display text-base font-bold text-amber-400">
              <img
                src="/modflix-logo.jpg"
                alt="ModFlix logo"
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-lg object-cover ring-1 ring-amber-400/30"
              />
              <span>ModFlix</span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-500">
              {settings.announcementText ||
                'Community Android APK store hosting legally distributable open-source and authorized builds.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => navigate('legal')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Privacy Policy & Disclaimer
            </button>
            <button
              type="button"
              onClick={() => navigate('requests')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Request an App
            </button>
            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Telegram
              </a>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (5 clean thumb-friendly tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] border-t border-white/[0.08] bg-[#0A0E17]/95 backdrop-blur-md grid grid-cols-5"
      >
        {(
          [
            ['home', 'Home', Compass],
            ['movies', 'Movies', Film],
            ['updates', 'Updates', Bell],
            ['requests', 'Request', MessageSquarePlus],
            ['library', 'Library', Bookmark],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = view === key || (view === 'detail' && key === 'home');
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigate(key)}
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-5 h-[2px] rounded-b-full bg-amber-400"
                />
              )}
              <div className="relative">
                <Icon className="h-[19px] w-[19px]" />
                {key === 'updates' && hasUnreadUpdates && (
                  <span
                    aria-label="Unread updates"
                    className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-amber-400"
                  />
                )}
              </div>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* One-tap Easy Download Confirmation & Recovery Sheet */}
      {downloadSheetState && (
        <DownloadSheet
          app={downloadSheetState.app}
          usedMirror={downloadSheetState.usedMirror}
          onRetry={handleDownloadApp}
          onShare={(app) => void handleShareApp(app)}
          onClose={() => setDownloadSheetState(null)}
          onToast={showToast}
        />
      )}

      {/* Feature #3: Dismissible Telegram Join Popup */}
      {showTgPopup && (
        <TelegramPopupModal
          telegramUrl={settings.telegramUrl}
          telegramLabel={settings.telegramLabel}
          onDismiss={handleDismissTgPopup}
        />
      )}

      {/* Non-intrusive Action Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-5 z-50 rounded-xl bg-[#161F33] border border-amber-400/40 px-4 py-2.5 text-xs font-medium text-white shadow-xl shadow-black/50 animate-enter"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
