import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  Download,
  Megaphone,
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
  formatShortDate,
  getAppStatusBadge,
  safeExternalHref,
} from '../lib/format.ts';
import {AdBannerSlot} from './AdBannerSlot.tsx';
import {AppCard, AppCompactRow} from './AppCard.tsx';
import {AppIcon} from './AppIcon.tsx';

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

function getTelegramHandle(url: string): string {
  try {
    const parsed = new URL(url);
    const handle = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    return handle ? `@${handle}` : 'Official channel';
  } catch {
    return 'Official channel';
  }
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
  const [sortBy, setSortBy] = useState<'latest' | 'popular' | 'updated' | 'az'>('latest');
  const [activeSlide, setActiveSlide] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [sponsorDismissed, setSponsorDismissed] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const featuredSlides = useMemo(() => {
    const picked = [
      ...apps.filter((a) => a.isFeatured),
      ...apps.filter((a) => !a.isFeatured && a.isTrending),
      ...apps.filter((a) => !a.isFeatured && !a.isTrending),
    ];
    return picked.slice(0, 5);
  }, [apps]);

  const latestUpdate = updates[0] || null;
  const telegramHref = safeExternalHref(settings.telegramUrl);
  const tgHandle = getTelegramHandle(settings.telegramUrl);
  const isFiltering = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  // Sync active dot cleanly when user swipes the native snap carousel
  useEffect(() => {
    const el = carouselRef.current;
    if (!el || featuredSlides.length <= 1) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const firstCard = el.firstElementChild as HTMLElement | null;
        if (!firstCard) return;
        const step = firstCard.offsetWidth + 16;
        const idx = Math.round(el.scrollLeft / Math.max(1, step));
        setActiveSlide(Math.max(0, Math.min(featuredSlides.length - 1, idx)));
      });
    };
    el.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [featuredSlides.length]);

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const target = el.children[idx] as HTMLElement | undefined;
    if (!target) return;
    el.scrollTo({left: target.offsetLeft, behavior: 'smooth'});
    setActiveSlide(idx);
  };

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
    } else if (sortBy === 'az') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    return list;
  }, [apps, searchQuery, selectedCategory, sortBy]);

  const upcomingReleases = useMemo(
    () =>
      apps
        .filter((a) => a.releaseDate && a.releaseDate.trim().length > 0)
        .sort((a, b) => (a.releaseDate || '').localeCompare(b.releaseDate || ''))
        .slice(0, 4),
    [apps],
  );

  const bannerText = (settings.announcementBannerText || '').trim();
  const showTopBanner =
    Boolean(settings.showAnnouncementBanner) &&
    bannerText.length > 0 &&
    !bannerDismissed &&
    !isFiltering;

  const sponsorHref = safeExternalHref(settings.sponsorBannerUrl || '');
  const sponsorTitle = (settings.sponsorBannerTitle || '').trim();
  const sponsorSubtitle = (settings.sponsorBannerSubtitle || '').trim();
  const sponsorButton = (settings.sponsorBannerButtonLabel || 'Check Offer').trim();
  const sponsorImage = (settings.sponsorBannerImageUrl || '').trim();
  const showSponsorCard =
    Boolean(settings.showSponsorBanner) &&
    sponsorTitle.length > 0 &&
    Boolean(sponsorHref) &&
    !sponsorDismissed &&
    !isFiltering;

  return (
    <div className="space-y-8 lg:space-y-11 animate-enter">
      {/* Admin-Controlled Top Announcement Strip */}
      {showTopBanner && (
        <div className="rounded-2xl bg-gradient-to-r from-violet-600/25 via-[#1C1833] to-violet-600/15 border border-violet-400/30 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/25 text-violet-200">
              <Megaphone className="h-4 w-4" />
            </span>
            <p className="text-xs sm:text-sm font-medium text-violet-50 leading-snug">
              {bannerText}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss announcement"
            onClick={() => setBannerDismissed(true)}
            className="p-1.5 rounded-lg text-violet-200/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Compact Header + Search Row */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-mono tabular-nums text-zinc-400">
            {stats.totalApps} {stats.totalApps === 1 ? 'app' : 'apps'}
            {stats.totalDownloads > 0
              ? ` · ${formatDownloadCount(stats.totalDownloads)} downloads`
              : ''}
          </div>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Discover APKs
          </h1>
        </div>

        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search apps, movies, tools..."
            aria-label="Search MOD APKs"
            className="w-full min-h-[44px] rounded-xl bg-[#13131C] pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.08] focus:border-violet-500 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Top New Update Highlight Strip */}
      {latestUpdate && !isFiltering && (
        <button
          type="button"
          onClick={() => {
            const target = apps.find((a) => a.id === latestUpdate.appId);
            if (target) onOpenApp(target);
            else onNavigate('updates');
          }}
          className="w-full rounded-2xl bg-[#151522] border border-violet-500/25 px-4 py-3 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-600/25 text-violet-200">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs sm:text-sm font-medium text-white">
                {latestUpdate.appName}{' '}
                <span className="font-mono text-violet-300">
                  v{latestUpdate.version}
                </span>
              </div>
              <div className="truncate text-[11px] text-zinc-400">
                {latestUpdate.type === 'new' ? 'New release' : 'Updated'} ·{' '}
                {formatRelativeDate(latestUpdate.date)}
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-violet-300" />
        </button>
      )}

      {/* Smooth Native-Swipe Featured Carousel (Zero heavy backdrop blur) */}
      {!isFiltering && featuredSlides.length > 0 && (
        <section className="space-y-3.5">
          <div
            ref={carouselRef}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0"
          >
            {featuredSlides.map((app) => {
              const badge = getAppStatusBadge(app);
              return (
              <article
                key={app.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenApp(app)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenApp(app);
                  }
                }}
                className="snap-start shrink-0 w-[86%] sm:w-[420px] lg:w-[460px] rounded-3xl p-6 flex flex-col justify-between gap-6 border border-violet-400/25 bg-gradient-to-br from-[#281E4E] via-[#1B1733] to-[#12121B] active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium tracking-wide text-violet-200">
                        {app.isFeatured
                          ? 'Featured release'
                          : app.isTrending
                            ? 'Trending now'
                            : 'Spotlight'}
                      </span>
                      {badge && (
                        <span
                          className={`text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded ${
                            badge === 'NEW'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-violet-500/25 text-violet-100'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-300">
                      {formatShortDate(app.releaseDate || app.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <AppIcon
                      src={app.iconUrl}
                      name={app.name}
                      size="lg"
                      scale={app.iconScale}
                      accentHue={app.accentHue}
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-xl font-bold text-white">
                        {app.name}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-zinc-300">
                        {app.developer} · {app.category}
                      </p>
                      <p className="mt-2 line-clamp-1 text-xs text-violet-200/90">
                        {app.modFeatures[0] || app.description}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#0D0D14]/70 border border-white/[0.08] pl-4 pr-2 py-2">
                  <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-zinc-200 truncate">
                    <span>{app.fileSizeLabel}</span>
                    <span className="text-zinc-500">·</span>
                    <span>v{app.version}</span>
                    <span className="text-zinc-500">·</span>
                    <span>{formatDownloadCount(app.downloads)} dl</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDownloadApp(app);
                    }}
                    className="min-h-[38px] rounded-xl bg-white px-5 py-2 text-xs font-bold text-[#09090D] hover:bg-zinc-200 active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
                  >
                    GET
                  </button>
                </div>
              </article>
              );
            })}
          </div>

          {featuredSlides.length > 1 && (
            <div className="flex items-center justify-center gap-1.5">
              {featuredSlides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Go to slide ${i + 1}`}
                  onClick={() => scrollToSlide(i)}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    i === activeSlide
                      ? 'w-7 bg-violet-400'
                      : 'w-1.5 bg-zinc-600 hover:bg-zinc-400'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Sleek Telegram Channel Strip */}
      {telegramHref && (
        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#1D8CE0] via-[#1B9CE2] to-[#30A7EC] px-4 py-3.5 text-white active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#1D8CE0]">
              <Send className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold leading-tight">
                ModFlix on Telegram
              </div>
              <div className="mt-0.5 truncate text-xs text-white/90">
                {tgHandle} · New releases & updates first
              </div>
            </div>
          </div>
          <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#1474BF] whitespace-nowrap shrink-0">
            Join
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </a>
      )}

      {/* Admin-Controlled Monetization / Sponsor Promo Card */}
      {showSponsorCard && sponsorHref && (
        <div className="relative rounded-2xl bg-[#14131D] border border-amber-500/30 p-4 flex items-center justify-between gap-3.5">
          <a
            href={sponsorHref}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="flex items-center gap-3.5 min-w-0 flex-1 group"
          >
            {sponsorImage && (
              <img
                src={sponsorImage}
                alt={sponsorTitle}
                className="h-12 w-12 rounded-xl object-cover border border-white/[0.1] shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/25 px-1.5 py-0.5 rounded">
                  Sponsored
                </span>
              </div>
              <div className="mt-1 truncate text-sm font-semibold text-white group-hover:text-amber-200 transition-colors">
                {sponsorTitle}
              </div>
              {sponsorSubtitle && (
                <div className="truncate text-xs text-zinc-400">
                  {sponsorSubtitle}
                </div>
              )}
            </div>
            <span className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#09090D] whitespace-nowrap shrink-0 transition-colors">
              {sponsorButton}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </a>
          <button
            type="button"
            aria-label="Dismiss sponsored banner"
            onClick={() => setSponsorDismissed(true)}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Release Dates / Upcoming Schedule Strip */}
      {!isFiltering && upcomingReleases.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Calendar className="h-4 w-4 text-violet-400" />
              Release schedule
            </h2>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0">
            {upcomingReleases.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => onOpenApp(app)}
                className="shrink-0 w-[230px] rounded-2xl bg-[#13131C] border border-white/[0.06] p-4 flex items-center gap-3 text-left hover:border-violet-500/40 active:scale-[0.98] transition-all cursor-pointer"
              >
                <AppIcon
                  src={app.iconUrl}
                  name={app.name}
                  size="sm"
                  scale={app.iconScale}
                  accentHue={app.accentHue}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-white">
                    {app.name}
                  </div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-violet-300">
                    {formatShortDate(app.releaseDate || app.createdAt)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* All Apps Catalog */}
      <section id="catalog" className="space-y-5 scroll-mt-24">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="text-2xl font-semibold tracking-tight text-white truncate">
              {isFiltering ? 'Results' : 'All apps'}
            </h2>
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              {filteredApps.length}
            </span>
          </div>

          <select
            aria-label="Sort apps"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'latest' | 'popular' | 'updated' | 'az')
            }
            className="min-h-[38px] rounded-xl bg-[#13131C] px-3.5 py-2 text-xs font-medium text-zinc-200 border border-white/[0.08] focus:border-violet-500 focus:outline-none cursor-pointer"
          >
            <option value="latest">Latest</option>
            <option value="popular">Most Downloaded</option>
            <option value="updated">Recently Updated</option>
            <option value="az">A–Z</option>
          </select>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-white text-[#09090D]'
                : 'bg-[#13131C] text-zinc-300 border border-white/[0.07] hover:text-white'
            }`}
          >
            All
          </button>
          {APP_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === category
                  ? 'bg-white text-[#09090D]'
                  : 'bg-[#13131C] text-zinc-300 border border-white/[0.07] hover:text-white'
              }`}
            >
              {category.replace(' MOD APK', '')}
            </button>
          ))}
        </div>

        {filteredApps.length > 0 ? (
          <>
            {/* Mobile: Buttery-smooth compact horizontal app rows */}
            <div className="md:hidden divide-y divide-white/[0.06] rounded-2xl bg-[#13131C] border border-white/[0.06] px-4">
              {filteredApps.map((app, i) => (
                <AppCompactRow
                  key={app.id}
                  index={i + 1}
                  app={app}
                  onOpen={onOpenApp}
                  onDownload={onDownloadApp}
                />
              ))}
            </div>

            {/* Tablet & Desktop: Spacious multi-column card grid */}
            <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-5">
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
          </>
        ) : apps.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] p-10 text-center space-y-4">
            <Download className="mx-auto h-7 w-7 text-zinc-500" />
            <div>
              <p className="text-base font-medium text-white">
                No APKs published yet
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                Sign in to Admin Panel to publish your first release.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[42px] rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
              >
                Open Admin Panel
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="min-h-[42px] rounded-xl border border-white/[0.12] px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
              >
                Request an app
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] p-10 text-center space-y-4">
            <p className="text-base font-medium text-white">
              No matching apps found
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSelectCategory('All');
                }}
                className="min-h-[40px] rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
              >
                Reset filters
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="min-h-[40px] rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
              >
                Request app
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Recent Updates Log */}
      {!isFiltering && updates.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Recent updates
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('updates')}
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] divide-y divide-white/[0.06]">
            {updates.slice(0, 4).map((upd) => (
              <button
                key={upd.id}
                type="button"
                onClick={() => {
                  const matched = apps.find((a) => a.id === upd.appId);
                  if (matched) onOpenApp(matched);
                }}
                className="w-full p-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer flex items-center gap-3.5"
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
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {upd.summary}
                  </p>
                  <div className="mt-1 text-[11px] text-zinc-500">
                    {upd.type === 'new' ? 'New upload' : 'Updated'} ·{' '}
                    {formatRelativeDate(upd.date)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <AdBannerSlot settings={settings} />
    </div>
  );
}
