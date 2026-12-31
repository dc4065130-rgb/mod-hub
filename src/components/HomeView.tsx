import {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  APP_CATEGORIES,
  type ModApp,
  type StoreSettings,
  type StoreStats,
  type UpdateNotification,
} from '../../shared/types.ts';
import {
  formatDownloadCount,
  formatRelativeDate,
  safeExternalHref,
} from '../lib/format.ts';
import {AppCard, AppCompactRow} from './AppCard.tsx';
import {AppIcon} from './AppIcon.tsx';

const HERO_BANNER_URL = '/src/assets/images/hero_showcase_banner_1798686178854.jpg';

interface HomeViewProps {
  apps: ModApp[];
  updates: UpdateNotification[];
  settings: StoreSettings;
  stats: StoreStats;
  favorites: string[];
  selectedCategory: string;
  searchQuery: string;
  onSelectCategory: (cat: string) => void;
  onSearchChange: (q: string) => void;
  onOpenApp: (app: ModApp) => void;
  onDownloadApp: (app: ModApp) => void;
  onToggleFavorite: (appId: string) => void;
  onShare?: (app: ModApp) => void;
  onNavigate: (view: 'updates' | 'requests' | 'legal' | 'categories' | 'admin') => void;
}

export function HomeView({
  apps,
  updates,
  settings,
  stats,
  favorites,
  selectedCategory,
  searchQuery,
  onSelectCategory,
  onSearchChange,
  onOpenApp,
  onDownloadApp,
  onToggleFavorite,
  onShare,
  onNavigate,
}: HomeViewProps) {
  const [sortBy, setSortBy] = useState<'latest' | 'popular' | 'updated'>('latest');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const featuredSlides = useMemo(() => {
    const picked = [
      ...apps.filter((a) => a.isFeatured),
      ...apps.filter((a) => !a.isFeatured && a.isTrending),
      ...apps.filter((a) => !a.isFeatured && !a.isTrending),
    ];
    return picked.slice(0, 4);
  }, [apps]);

  const featuredApp = featuredSlides[slideIdx % Math.max(1, featuredSlides.length)] || null;
  const latestUpdate = updates[0] || null;

  useEffect(() => {
    if (featuredSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % featuredSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [featuredSlides.length]);

  const trendingApps = useMemo(() => {
    const picked = apps.filter((a) => a.isTrending);
    return (picked.length > 0 ? picked : apps).slice(0, 3);
  }, [apps]);

  const popularApps = useMemo(
    () => [...apps].sort((a, b) => b.downloads - a.downloads).slice(0, 5),
    [apps],
  );

  const recentlyUpdated = useMemo(
    () =>
      [...apps]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        )
        .slice(0, 4),
    [apps],
  );

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...apps];
    if (selectedCategory !== 'All') {
      list = list.filter((a) => a.category === selectedCategory);
    }
    if (q) {
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.developer.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.modFeatures.some((f) => f.toLowerCase().includes(q)),
      );
    }
    if (sortBy === 'popular') {
      list.sort((a, b) => b.downloads - a.downloads);
    } else if (sortBy === 'updated') {
      list.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    } else {
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    return list;
  }, [apps, searchQuery, selectedCategory, sortBy]);

  const telegramHref = safeExternalHref(settings.telegramUrl);
  const isFiltering = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  return (
    <div className="space-y-12 animate-enter">
      {/* Feature #5: Top New Update Highlight Strip */}
      {latestUpdate && !isFiltering && (
        <button
          type="button"
          onClick={() => {
            const target = apps.find((a) => a.id === latestUpdate.appId);
            if (target) onOpenApp(target);
            else onNavigate('updates');
          }}
          className="w-full rounded-2xl bg-violet-600/15 border border-violet-500/35 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-violet-600/20 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-600/30 text-violet-200">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-violet-300">
                {latestUpdate.type === 'new' ? 'New release added' : 'New update available'}
              </div>
              <div className="truncate text-xs sm:text-sm font-medium text-white">
                {latestUpdate.appName}{' '}
                <span className="font-mono text-violet-200">v{latestUpdate.version}</span>
                <span className="hidden sm:inline text-zinc-400">
                  {' '}· {formatRelativeDate(latestUpdate.date)}
                </span>
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-violet-300" />
        </button>
      )}

      {/* Hero Showcase */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0F0F17] border border-white/[0.07]">
        {!heroImgFailed && (
          <img
            src={HERO_BANNER_URL}
            alt="MOD HUB dark obsidian Android interface showcase"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090D] via-[#09090D]/85 to-[#09090D]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-transparent to-transparent" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 p-7 sm:p-10 lg:p-14 items-end">
          <div className="lg:col-span-8 space-y-6">
            <h1 className="text-[clamp(2.15rem,4.5vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-white max-w-2xl">
              Curated Android MOD APKs, built for direct download.
            </h1>
            <p className="text-[15px] sm:text-base leading-relaxed text-zinc-300 max-w-xl">
              Explore verified community builds, open-source mods, and fresh version releases with zero sign-up walls and fast direct APK downloads.
            </p>

            {/* Primary Search Input */}
            <div className="relative max-w-xl">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search MOD APKs, tools, games, or features..."
                aria-label="Search MOD APKs"
                className="w-full rounded-xl bg-[#13131C]/90 pl-11 pr-10 py-3.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.12] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {featuredApp && (
                <button
                  type="button"
                  onClick={() => onOpenApp(featuredApp)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  Explore {featuredApp.name}
                </button>
              )}
              {telegramHref && (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-zinc-100 hover:border-violet-400/50 hover:bg-violet-500/10 transition-colors whitespace-nowrap"
                >
                  <Send className="h-4 w-4 text-violet-300" />
                  Join Telegram Channel
                </a>
              )}
            </div>
          </div>

          {/* Feature #4: Featured Banner Slider Carousel */}
          {featuredApp && (
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <div className="w-full max-w-xs space-y-2.5">
                <button
                  type="button"
                  onClick={() => onOpenApp(featuredApp)}
                  className="w-full text-left rounded-2xl bg-[#13131C]/90 backdrop-blur-md p-5 border border-white/[0.1] hover:border-violet-500/50 transition-all cursor-pointer space-y-3"
                >
                  <div className="flex items-center gap-3.5">
                    <AppIcon
                      src={featuredApp.iconUrl}
                      name={featuredApp.name}
                      size="md"
                      scale={featuredApp.iconScale}
                      accentHue={featuredApp.accentHue}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-violet-300">
                        {featuredApp.isFeatured
                          ? 'Featured release'
                          : featuredApp.isTrending
                            ? 'Trending now'
                            : 'Spotlight'}
                      </div>
                      <div className="truncate font-semibold text-sm text-white">
                        {featuredApp.name}
                      </div>
                      <div className="mt-0.5 text-xs font-mono tabular-nums text-zinc-400">
                        v{featuredApp.version} · {featuredApp.fileSizeLabel}
                      </div>
                    </div>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
                    {featuredApp.modFeatures[0] || featuredApp.description}
                  </p>
                </button>

                {featuredSlides.length > 1 && (
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      {featuredSlides.map((slide, i) => (
                        <button
                          key={slide.id}
                          type="button"
                          aria-label={`Show slide ${i + 1}`}
                          onClick={() => setSlideIdx(i)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            i === slideIdx % featuredSlides.length
                              ? 'w-6 bg-violet-400'
                              : 'w-1.5 bg-zinc-600 hover:bg-zinc-400'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Previous featured app"
                        onClick={() =>
                          setSlideIdx(
                            (prev) =>
                              (prev - 1 + featuredSlides.length) %
                              featuredSlides.length,
                          )
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#13131C]/80 border border-white/[0.1] text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next featured app"
                        onClick={() =>
                          setSlideIdx((prev) => (prev + 1) % featuredSlides.length)
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#13131C]/80 border border-white/[0.1] text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Quiet Store Metrics Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-6 border-b border-white/[0.06] pb-8">
        <div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {stats.totalApps}
          </div>
          <div className="mt-1 text-xs text-zinc-400">Published APK builds</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {formatDownloadCount(stats.totalDownloads)}
          </div>
          <div className="mt-1 text-xs text-zinc-400">Direct downloads</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {stats.recentUpdatesCount}
          </div>
          <div className="mt-1 text-xs text-zinc-400">Updates this week</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {stats.pendingRequestsCount}
          </div>
          <div className="mt-1 text-xs text-zinc-400">Open app requests</div>
        </div>
      </section>

      {/* Active Search / Catalog Browser */}
      <section id="catalog" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              {isFiltering ? 'Filtered results' : 'Latest MOD APKs'}
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              {isFiltering
                ? `Showing ${filteredApps.length} matching ${filteredApps.length === 1 ? 'package' : 'packages'}`
                : 'Browse by category or sort by latest releases, updates, and popularity.'}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-[#13131C] p-1 border border-white/[0.06] self-start">
            {(
              [
                ['latest', 'Latest'],
                ['updated', 'Updated'],
                ['popular', 'Popular'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === key
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-white text-[#09090D]'
                : 'bg-[#13131C] text-zinc-400 border border-white/[0.06] hover:text-white'
            }`}
          >
            All Apps
          </button>
          {APP_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className={`min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === category
                  ? 'bg-white text-[#09090D]'
                  : 'bg-[#13131C] text-zinc-400 border border-white/[0.06] hover:text-white'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {filteredApps.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredApps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                isFavorite={favorites.includes(app.id)}
                onOpen={onOpenApp}
                onDownload={onDownloadApp}
                onToggleFavorite={onToggleFavorite}
                onShare={onShare}
              />
            ))}
          </div>
        ) : apps.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] p-12 text-center">
            <p className="text-base font-medium text-white">
              No MOD APKs published yet
            </p>
            <p className="mt-1.5 text-sm text-zinc-400">
              Admins can sign in to upload the first Android MOD APK package.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 cursor-pointer"
              >
                Open Admin Panel to Upload
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="rounded-xl border border-white/[0.12] px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
              >
                Request an app
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] p-12 text-center">
            <p className="text-base font-medium text-white">
              No matching MOD APKs found
            </p>
            <p className="mt-1.5 text-sm text-zinc-400">
              Try clearing your filters or submit an app request for our team to review.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSelectCategory('All');
                }}
                className="rounded-xl border border-white/[0.12] px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
              >
                Reset filters
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 cursor-pointer"
              >
                Request this app
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Trending MOD Apps */}
      {!isFiltering && apps.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Trending MOD apps
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Most active community releases downloaded this month.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {trendingApps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                isFavorite={favorites.includes(app.id)}
                onOpen={onOpenApp}
                onDownload={onDownloadApp}
                onToggleFavorite={onToggleFavorite}
                onShare={onShare}
              />
            ))}
          </div>
        </section>
      )}

      {/* Split Section: Popular Downloads & Recent Updates */}
      {!isFiltering && apps.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-end justify-between">
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Popular downloads
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSortBy('popular');
                  document.getElementById('catalog')?.scrollIntoView({behavior: 'smooth'});
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                Sort catalog
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div>
              {popularApps.map((app, i) => (
                <AppCompactRow
                  key={app.id}
                  index={i + 1}
                  app={app}
                  onOpen={onOpenApp}
                  onDownload={onDownloadApp}
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-end justify-between">
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                New updates
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('updates')}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                Full log
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] divide-y divide-white/[0.06]">
              {(updates.slice(0, 4).length > 0 ? updates.slice(0, 4) : []).map((upd) => (
                <button
                  key={upd.id}
                  type="button"
                  onClick={() => {
                    const matched = apps.find((a) => a.id === upd.appId);
                    if (matched) onOpenApp(matched);
                  }}
                  className="w-full p-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer flex items-start gap-3.5"
                >
                  <AppIcon
                    src={upd.appIcon}
                    name={upd.appName}
                    size="sm"
                    scale={upd.iconScale}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-white">
                        {upd.appName}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-violet-300 shrink-0">
                        v{upd.version}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                      {upd.summary}
                    </p>
                    <div className="mt-1.5 text-[11px] text-zinc-500">
                      {upd.type === 'new' ? 'New upload' : 'Version update'} · {formatRelativeDate(upd.date)}
                    </div>
                  </div>
                </button>
              ))}
              {recentlyUpdated.length === 0 && (
                <div className="p-6 text-sm text-zinc-400">
                  No updates published yet.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Telegram Community Integration Section */}
      <section className="rounded-3xl bg-[#13131C] border border-white/[0.07] p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="text-xs font-medium text-violet-300">
            Community channel
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Get instant release alerts on Telegram
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Follow our official Telegram channel for changelog announcements, newly uploaded open-source builds, and quick updates on approved user requests.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {telegramHref && (
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              {settings.telegramLabel || 'Join Telegram'}
            </a>
          )}
          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/[0.12] px-5 py-3 text-sm font-medium text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
          >
            Request an APK
          </button>
        </div>
      </section>
    </div>
  );
}
