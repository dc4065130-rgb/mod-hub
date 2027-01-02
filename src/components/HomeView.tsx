import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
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
import {AppGridCard} from './AppCard.tsx';
import {AppIcon} from './AppIcon.tsx';

interface HomeViewProps {
  apps: ModApp[];
  updates: UpdateNotification[];
  settings: StoreSettings;
  stats: StoreStats;
  favorites: string[];
  hasUnreadUpdates?: boolean;
  justDownloadedId?: string | null;
  selectedCategory: string;
  searchQuery: string;
  onSelectCategory: (cat: string) => void;
  onSearchChange: (q: string) => void;
  onOpenApp: (app: ModApp) => void;
  onDownloadApp: (app: ModApp) => void;
  onToggleFavorite: (appId: string) => void;
  onShare?: (app: ModApp) => void;
  onNavigate: (
    view: 'updates' | 'requests' | 'legal' | 'categories' | 'admin' | 'library',
  ) => void;
}

export function HomeView({
  apps,
  updates,
  settings,
  stats,
  favorites,
  hasUnreadUpdates = false,
  justDownloadedId = null,
  selectedCategory,
  searchQuery,
  onSelectCategory,
  onSearchChange,
  onOpenApp,
  onDownloadApp,
  onToggleFavorite,
  onNavigate,
}: HomeViewProps) {
  const [sortBy, setSortBy] = useState<'latest' | 'popular' | 'updated' | 'az'>(
    'latest',
  );
  const [popularMode, setPopularMode] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [sponsorDismissed, setSponsorDismissed] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);

  const featuredSlides = useMemo(() => {
    const picked = [
      ...apps.filter((a) => a.isFeatured),
      ...apps.filter((a) => !a.isFeatured && a.isTrending),
      ...apps.filter((a) => !a.isFeatured && !a.isTrending),
    ];
    return picked.slice(0, 6);
  }, [apps]);

  const telegramHref = safeExternalHref(settings.telegramUrl);
  const isFiltering = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  // Sync active indicator dot cleanly when user swipes the hero carousel
  useEffect(() => {
    const el = carouselRef.current;
    if (!el || featuredSlides.length <= 1) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const width = el.clientWidth;
        if (width <= 0) return;
        const idx = Math.round(el.scrollLeft / width);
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
    el.scrollTo({left: idx * el.clientWidth, behavior: 'smooth'});
    setActiveSlide(idx);
  };

  // Gentle auto-slide for the hero spotlight (pauses on touch/hover and honors reduced motion)
  useEffect(() => {
    if (featuredSlides.length <= 1 || isFiltering || carouselPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % featuredSlides.length;
        const el = carouselRef.current;
        if (el) {
          el.scrollTo({left: next * el.clientWidth, behavior: 'smooth'});
        }
        return next;
      });
    }, 5500);
    return () => window.clearInterval(timer);
  }, [featuredSlides.length, isFiltering, carouselPaused]);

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
    if (popularMode || sortBy === 'popular') {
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
  }, [apps, searchQuery, selectedCategory, sortBy, popularMode]);

  const trendingApps = useMemo(
    () =>
      [...apps]
        .sort((a, b) => {
          const scoreA = (a.isTrending ? 1_000_000 : 0) + a.downloads;
          const scoreB = (b.isTrending ? 1_000_000 : 0) + b.downloads;
          return scoreB - scoreA;
        })
        .slice(0, 6),
    [apps],
  );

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
  const sponsorButton = (
    settings.sponsorBannerButtonLabel || 'Check Offer'
  ).trim();
  const sponsorImage = (settings.sponsorBannerImageUrl || '').trim();
  const showSponsorCard =
    Boolean(settings.showSponsorBanner) &&
    sponsorTitle.length > 0 &&
    Boolean(sponsorHref) &&
    !sponsorDismissed &&
    !isFiltering;

  const handleSelectAll = () => {
    setPopularMode(false);
    setSortBy('latest');
    onSelectCategory('All');
  };

  const handleSelectPopular = () => {
    setPopularMode(true);
    setSortBy('popular');
    onSelectCategory('All');
  };

  const handleSelectCategoryChip = (category: string) => {
    setPopularMode(false);
    onSelectCategory(category);
  };

  return (
    <div className="space-y-6 lg:space-y-8 animate-enter">
      {/* Admin-Controlled Top Announcement Strip */}
      {showTopBanner && (
        <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
              <Megaphone className="h-4 w-4" />
            </span>
            <p className="text-xs sm:text-sm font-medium text-amber-50 leading-snug">
              {bannerText}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss announcement"
            onClick={() => setBannerDismissed(true)}
            className="p-1.5 rounded-lg text-amber-200/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile Showcase Header Card (Obsidian + Sovereign Gold) */}
      <section className="lg:hidden rounded-2xl bg-[#111828] border border-amber-400/25 p-4 space-y-3.5 shadow-lg shadow-black/25">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/modflix-logo.jpg"
              alt="ModFlix logo"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-xl object-cover ring-1 ring-amber-400/35 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-xl font-bold leading-tight tracking-tight text-amber-400 truncate">
                ModFlix
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-zinc-300 truncate">
                APK Store · Movies
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Saved apps and history"
              onClick={() => onNavigate('library')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0E17]/70 border border-amber-400/30 text-amber-300 hover:bg-amber-400/15 active:scale-95 transition-all cursor-pointer"
            >
              <Bookmark className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Open updates"
              onClick={() => onNavigate('updates')}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                hasUnreadUpdates
                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                  : 'bg-[#0A0E17]/70 border-amber-400/30 text-zinc-200 hover:text-amber-200'
              }`}
            >
              <Bell className="h-3.5 w-3.5 text-amber-400" />
              <span>{hasUnreadUpdates ? 'New' : 'Alerts'}</span>
            </button>
          </div>
        </div>

        <div
          className={`grid gap-2.5 ${telegramHref ? 'grid-cols-2' : 'grid-cols-1'}`}
        >
          {telegramHref && (
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2 text-[13px] font-bold text-[#0A0E17] hover:bg-amber-300 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>Join Telegram</span>
            </a>
          )}
          <div className="relative flex items-center">
            <Search
              onClick={() => mobileSearchInputRef.current?.focus()}
              className="pointer-events-none absolute left-3 h-4 w-4 text-amber-300"
            />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Apps"
              aria-label="Search MOD APKs"
              className="w-full min-h-[44px] rounded-xl bg-[#0A0E17]/80 pl-9 pr-8 py-2 text-[13px] font-medium text-white placeholder:text-amber-200/80 border border-amber-400/35 focus:border-amber-400 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute right-2 p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Desktop Top Action Row */}
      <section className="hidden lg:flex items-end justify-between gap-6">
        <div>
          <div className="text-xs font-mono tabular-nums text-zinc-400">
            {stats.totalApps} {stats.totalApps === 1 ? 'app' : 'apps'}
            {stats.totalDownloads > 0
              ? ` · ↓ ${formatDownloadCount(stats.totalDownloads)} downloads`
              : ''}
          </div>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight text-white">
            Discover APKs
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {telegramHref && (
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-[#0A0E17] hover:bg-amber-300 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              Join Telegram
            </a>
          )}
          <div className="relative w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-300" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search apps, tools, games..."
              aria-label="Search MOD APKs"
              className="w-full min-h-[44px] rounded-xl bg-[#111828] pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-zinc-400 border border-amber-400/25 focus:border-amber-400 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Full-Bleed Auto-Sliding Featured Hero Carousel */}
      {!isFiltering && featuredSlides.length > 0 && (
        <section
          className="space-y-3"
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
          onTouchStart={() => setCarouselPaused(true)}
          onTouchEnd={() => setCarouselPaused(false)}
        >
          <div className="relative overflow-hidden rounded-3xl border border-amber-400/25 shadow-xl shadow-black/35">
            {featuredSlides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous featured app"
                  onClick={() =>
                    scrollToSlide(
                      (activeSlide - 1 + featuredSlides.length) %
                        featuredSlides.length,
                    )
                  }
                  className="hidden sm:inline-flex absolute left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full bg-black/45 border border-white/[0.15] text-white hover:bg-amber-400 hover:text-[#0A0E17] hover:border-amber-400 transition-colors cursor-pointer backdrop-blur-sm"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next featured app"
                  onClick={() =>
                    scrollToSlide((activeSlide + 1) % featuredSlides.length)
                  }
                  className="hidden sm:inline-flex absolute right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full bg-black/45 border border-white/[0.15] text-white hover:bg-amber-400 hover:text-[#0A0E17] hover:border-amber-400 transition-colors cursor-pointer backdrop-blur-sm"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
            <div
              ref={carouselRef}
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
            >
              {featuredSlides.map((app) => {
                const badge = getAppStatusBadge(app);
                const hue = app.accentHue || '#FACC15';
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
                    className="relative w-full snap-start shrink-0 min-h-[210px] sm:min-h-[245px] lg:min-h-[270px] flex flex-col justify-between p-5 sm:p-7 overflow-hidden bg-[#0E1422] cursor-pointer group"
                  >
                    {/* Atmospheric blurred backdrop from the app's own icon */}
                    {app.iconUrl ? (
                      <img
                        src={app.iconUrl}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-150 blur-3xl opacity-35 group-hover:opacity-45 transition-opacity duration-300"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-40"
                        style={{
                          background: `radial-gradient(circle at 70% 35%, ${hue}66, transparent 62%)`,
                        }}
                      />
                    )}
                    {/* Measured contrast scrim ensuring strong text legibility */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080C14]/95 via-[#0A0E17]/65 to-[#0A0E17]/40"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080C14]/85 via-transparent to-[#080C14]/45"
                    />

                    {/* Top kicker */}
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                        <span>
                          {app.isFeatured
                            ? 'Featured'
                            : app.isTrending
                              ? 'Trending'
                              : 'Spotlight'}
                        </span>
                        {badge && (
                          <>
                            <span aria-hidden="true" className="text-zinc-500">
                              ·
                            </span>
                            <span
                              className={
                                badge === 'NEW'
                                  ? 'font-bold text-emerald-300'
                                  : 'font-bold text-amber-200'
                              }
                            >
                              {badge}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-300">
                        {formatShortDate(app.releaseDate || app.createdAt)}
                      </span>
                    </div>

                    {/* Main hero lockup */}
                    <div className="relative mt-8 flex items-end justify-between gap-3 sm:gap-5">
                      <div className="flex items-center gap-3.5 sm:gap-5 min-w-0 flex-1">
                        <AppIcon
                          src={app.iconUrl}
                          name={app.name}
                          size="xl"
                          scale={app.iconScale}
                          accentHue={hue}
                          className="ring-amber-400/30 shadow-2xl shadow-black/60"
                        />
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-white">
                            {app.name}
                          </h2>
                          <p className="mt-1 truncate text-xs sm:text-sm text-zinc-200/90">
                            {app.modFeatures[0] || app.category}
                          </p>
                          <div className="mt-2 flex items-center gap-1.5 text-xs font-mono tabular-nums text-amber-300">
                            <span>v{app.version}</span>
                            <span aria-hidden="true" className="text-zinc-500">
                              ·
                            </span>
                            <span className="text-zinc-200">
                              {app.fileSizeLabel}
                            </span>
                            <span aria-hidden="true" className="text-zinc-500">
                              ·
                            </span>
                            <span className="text-zinc-300">
                              ↓ {formatDownloadCount(app.downloads)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDownloadApp(app);
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-amber-400 px-5 sm:px-7 py-2.5 text-xs sm:text-sm font-extrabold tracking-wide text-[#0A0E17] hover:bg-amber-300 active:scale-95 transition-all shadow-lg shadow-amber-400/20 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        GET
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Elongated gold dot pagination */}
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
                      ? 'w-7 bg-amber-400'
                      : 'w-1.5 bg-zinc-600 hover:bg-zinc-400'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Admin-Controlled Monetization / Sponsor Promo Card */}
      {showSponsorCard && sponsorHref && (
        <div className="relative rounded-2xl bg-[#111828] border border-amber-400/30 p-4 flex items-center justify-between gap-3.5">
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
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-xl object-cover border border-white/[0.1] shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Sponsored
              </div>
              <div className="mt-0.5 truncate text-sm font-semibold text-white group-hover:text-amber-200 transition-colors">
                {sponsorTitle}
              </div>
              {sponsorSubtitle && (
                <div className="truncate text-xs text-zinc-400">
                  {sponsorSubtitle}
                </div>
              )}
            </div>
            <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-2 text-xs font-bold text-[#0A0E17] whitespace-nowrap shrink-0 transition-colors">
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

      {/* Compact Trending Now Quick-Pick Shelf */}
      {!isFiltering && trendingApps.length >= 2 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <Flame className="h-4 w-4 text-amber-400" />
              Trending now
            </h2>
            <button
              type="button"
              onClick={handleSelectPopular}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              See popular
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            {trendingApps.map((app) => (
              <div
                key={`trend-${app.id}`}
                role="button"
                tabIndex={0}
                onClick={() => onOpenApp(app)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenApp(app);
                  }
                }}
                className="shrink-0 w-[240px] sm:w-[260px] rounded-2xl bg-[#111828] border border-white/[0.07] hover:border-amber-400/40 p-3 flex items-center gap-3 active:scale-[0.985] transition-all cursor-pointer"
              >
                <AppIcon
                  src={app.iconUrl}
                  name={app.name}
                  size="md"
                  scale={app.iconScale}
                  accentHue={app.accentHue}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-semibold text-white">
                    {app.name}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-zinc-400 truncate">
                    <span className="text-amber-300">v{app.version}</span> · ↓{' '}
                    {formatDownloadCount(app.downloads)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadApp(app);
                  }}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    justDownloadedId === app.id
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                      : 'bg-amber-400 text-[#0A0E17] hover:bg-amber-300'
                  }`}
                >
                  {justDownloadedId === app.id ? 'Done' : 'GET'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Category Filter Strip + Bold 2-Column Showcase Grid */}
      <section id="catalog" className="space-y-4 scroll-mt-24">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={handleSelectAll}
            className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === 'All' && !popularMode
                ? 'bg-amber-400 text-[#0A0E17]'
                : 'bg-[#111828] text-zinc-200 border border-white/[0.09] hover:border-amber-400/40'
            }`}
          >
            All Apps
          </button>
          <button
            type="button"
            onClick={handleSelectPopular}
            className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === 'All' && popularMode
                ? 'bg-amber-400 text-[#0A0E17]'
                : 'bg-[#111828] text-zinc-200 border border-white/[0.09] hover:border-amber-400/40'
            }`}
          >
            Popular
          </button>
          {APP_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => handleSelectCategoryChip(category)}
              className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === category
                  ? 'bg-amber-400 text-[#0A0E17] font-bold'
                  : 'bg-[#111828] text-zinc-200 border border-white/[0.09] hover:border-amber-400/40'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Clean count & sort row */}
        <div className="flex items-center justify-between gap-4">
          <div className="text-xs font-mono tabular-nums text-zinc-400">
            {filteredApps.length} {filteredApps.length === 1 ? 'app' : 'apps'}
            {isFiltering ? ' found' : ''}
          </div>
          <select
            aria-label="Sort apps"
            value={popularMode ? 'popular' : sortBy}
            onChange={(e) => {
              const next = e.target.value as
                | 'latest'
                | 'popular'
                | 'updated'
                | 'az';
              setPopularMode(next === 'popular');
              setSortBy(next);
            }}
            className="min-h-[36px] rounded-xl bg-[#111828] px-3 py-1.5 text-xs font-medium text-zinc-200 border border-white/[0.09] focus:border-amber-400 focus:outline-none cursor-pointer"
          >
            <option value="latest">Latest</option>
            <option value="popular">Most Downloaded</option>
            <option value="updated">Recently Updated</option>
            <option value="az">A–Z</option>
          </select>
        </div>

        {filteredApps.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
            {filteredApps.map((app) => (
              <AppGridCard
                key={app.id}
                app={app}
                isFavorite={favorites.includes(app.id)}
                justDownloaded={justDownloadedId === app.id}
                onOpen={onOpenApp}
                onDownload={onDownloadApp}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        ) : apps.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#111828] p-10 text-center space-y-4">
            <Download className="mx-auto h-7 w-7 text-amber-400/80" />
            <div>
              <p className="text-base font-semibold text-white">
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
                className="min-h-[42px] rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-[#0A0E17] hover:bg-amber-300 cursor-pointer"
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
          <div className="rounded-2xl border border-white/[0.08] bg-[#111828] p-10 text-center space-y-4">
            <p className="text-base font-semibold text-white">
              No matching apps found
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  handleSelectAll();
                }}
                className="min-h-[40px] rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
              >
                Reset filters
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="min-h-[40px] rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-[#0A0E17] hover:bg-amber-300 cursor-pointer"
              >
                Request app
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Adsterra Automatic Banner Slot */}
      <AdBannerSlot settings={settings} />

      {/* Release Schedule Shelf */}
      {!isFiltering && upcomingReleases.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Calendar className="h-4 w-4 text-amber-400" />
            Release schedule
          </h2>
          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            {upcomingReleases.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => onOpenApp(app)}
                className="shrink-0 w-[230px] rounded-2xl bg-[#111828] border border-white/[0.07] p-4 flex items-center gap-3 text-left hover:border-amber-400/40 active:scale-[0.98] transition-all cursor-pointer"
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
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-amber-300">
                    {formatShortDate(app.releaseDate || app.createdAt)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recent Updates Log */}
      {!isFiltering && updates.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight text-white">
              Recent updates
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('updates')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="rounded-2xl bg-[#111828] border border-white/[0.07] divide-y divide-white/[0.06]">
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
                    <span className="font-mono text-[11px] tabular-nums text-amber-300 shrink-0">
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
    </div>
  );
}
