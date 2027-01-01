import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bookmark,
  Calendar,
  ChevronRight,
  ExternalLink,
  Film,
  Flame,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  Tv,
  X,
} from 'lucide-react';
import {
  MOVIE_CATEGORIES,
  type MovieItem,
  type OttPlatform,
  type StoreSettings,
} from '../../shared/types.ts';
import {formatShortDate, safeExternalHref} from '../lib/format.ts';
import {fetchMovies} from '../lib/firestoreStore.ts';
import {readMovieWatchlist, writeMovieWatchlist} from '../lib/localStore.ts';
import {AdBannerSlot} from './AdBannerSlot.tsx';

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,15}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex(
        (p) => p === 'embed' || p === 'shorts' || p === 'live',
      );
      if (markerIdx >= 0 && parts[markerIdx + 1]) {
        const id = parts[markerIdx + 1];
        return /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function getReleaseCountdown(releaseDate: string): string | null {
  if (!releaseDate) return null;
  const target = new Date(`${releaseDate}T00:00:00`).getTime();
  if (Number.isNaN(target)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target - today.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays > 1) return `In ${diffDays}d`;
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === 0) return 'Today';
  return null;
}

interface PlatformHub {
  name: OttPlatform;
  tag: string;
  gradient: string;
  border: string;
  activeRing: string;
}

const PLATFORM_HUBS: PlatformHub[] = [
  {
    name: 'Story TV',
    tag: 'Short Drama',
    gradient: 'from-[#3B1142] via-[#200E2E] to-[#110D1C]',
    border: 'border-fuchsia-500/30',
    activeRing: 'ring-2 ring-fuchsia-400 border-fuchsia-400',
  },
  {
    name: 'Quick TV',
    tag: 'Mini Series',
    gradient: 'from-[#422006] via-[#25130A] to-[#120E14]',
    border: 'border-amber-500/30',
    activeRing: 'ring-2 ring-amber-400 border-amber-400',
  },
  {
    name: 'JioHotstar',
    tag: 'Originals',
    gradient: 'from-[#0D2149] via-[#0B1733] to-[#0C0F1C]',
    border: 'border-blue-500/30',
    activeRing: 'ring-2 ring-blue-400 border-blue-400',
  },
  {
    name: 'Netflix',
    tag: 'Global Hits',
    gradient: 'from-[#420C14] via-[#230C12] to-[#110B10]',
    border: 'border-rose-500/30',
    activeRing: 'ring-2 ring-rose-400 border-rose-400',
  },
  {
    name: 'Prime Video',
    tag: 'Exclusive',
    gradient: 'from-[#0A2C3E] via-[#0C1D2A] to-[#0B111A]',
    border: 'border-cyan-500/30',
    activeRing: 'ring-2 ring-cyan-400 border-cyan-400',
  },
  {
    name: 'SonyLIV',
    tag: 'Thrillers',
    gradient: 'from-[#0C2F2B] via-[#0B1E20] to-[#0B1116]',
    border: 'border-emerald-500/30',
    activeRing: 'ring-2 ring-emerald-400 border-emerald-400',
  },
  {
    name: 'ZEE5',
    tag: 'Hindi Shows',
    gradient: 'from-[#2A1044] via-[#190D2B] to-[#100C18]',
    border: 'border-purple-500/30',
    activeRing: 'ring-2 ring-purple-400 border-purple-400',
  },
  {
    name: 'MX Player',
    tag: 'Free Series',
    gradient: 'from-[#0D2542] via-[#0C1A2F] to-[#0B101B]',
    border: 'border-sky-500/30',
    activeRing: 'ring-2 ring-sky-400 border-sky-400',
  },
  {
    name: 'YouTube',
    tag: 'Official',
    gradient: 'from-[#3E0F0F] via-[#220D0D] to-[#120C0E]',
    border: 'border-red-500/30',
    activeRing: 'ring-2 ring-red-400 border-red-400',
  },
];

interface PosterCardProps {
  item: MovieItem;
  saved: boolean;
  onOpen: (item: MovieItem) => void;
  onToggleWatchlist: (id: string, title: string) => void;
  className?: string;
}

function PosterCard({
  item,
  saved,
  onOpen,
  onToggleWatchlist,
  className = '',
}: PosterCardProps) {
  const countdown = getReleaseCountdown(item.releaseDate);
  const isShort = item.category === 'Short Story';

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      className={`group rounded-2xl bg-[#13111C] border border-white/[0.07] overflow-hidden hover:border-rose-400/45 active:scale-[0.98] transition-all cursor-pointer flex flex-col ${className}`}
    >
      <div className="relative aspect-[2/3] bg-[#1A1626] overflow-hidden">
        {item.posterUrl ? (
          <img
            src={item.posterUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#23152B] to-[#120F1B] text-rose-300/60 px-3 text-center">
            {item.type === 'series' ? (
              <Tv className="h-8 w-8" />
            ) : (
              <Film className="h-8 w-8" />
            )}
            <span className="text-[10px] font-medium text-zinc-400 line-clamp-2">
              {item.title}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#09090D] via-[#09090D]/55 to-transparent" />

        {/* Platform pill top-left */}
        <span
          className={`absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border ${
            isShort
              ? 'bg-fuchsia-950/90 border-fuchsia-400/40 text-fuchsia-200'
              : 'bg-[#09090D]/85 border-white/[0.14] text-zinc-100'
          }`}
        >
          {item.ottPlatform}
        </span>

        {/* Save button top-right */}
        <button
          type="button"
          aria-label={saved ? `Remove ${item.title}` : `Save ${item.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatchlist(item.id, item.title);
          }}
          className={`absolute top-2.5 right-2.5 h-8 w-8 rounded-lg flex items-center justify-center border cursor-pointer transition-colors ${
            saved
              ? 'bg-rose-600 border-rose-400 text-white'
              : 'bg-[#09090D]/80 border-white/[0.16] text-zinc-200 hover:bg-[#09090D]'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
        </button>

        {/* Bottom rating / countdown row */}
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
          {countdown ? (
            <span className="rounded-md bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 font-sans font-bold text-amber-200">
              {countdown}
            </span>
          ) : (
            <span className="text-zinc-300 font-sans font-medium truncate">
              {item.language}
            </span>
          )}
          {item.rating > 0 && (
            <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold shrink-0">
              <Star className="h-3 w-3 fill-current" />
              {item.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      <div className="p-3 space-y-0.5">
        <h3 className="truncate text-sm font-semibold text-white group-hover:text-rose-200 transition-colors">
          {item.title}
        </h3>
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span className="truncate">
            {isShort ? 'Short Story' : item.type === 'series' ? 'Web Series' : 'Movie'}
          </span>
          {item.durationOrEpisodes ? (
            <span className="shrink-0 font-mono text-[10px] text-zinc-500">
              {item.durationOrEpisodes}
            </span>
          ) : item.releaseDate ? (
            <span className="shrink-0 font-mono text-[10px] text-zinc-500">
              {formatShortDate(item.releaseDate)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

interface MoviesViewProps {
  settings?: StoreSettings;
  onOpenAdmin: () => void;
  onToast: (msg: string) => void;
}

export function MoviesView({settings, onOpenAdmin, onToast}: MoviesViewProps) {
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [showWatchlistOnly, setShowWatchlistOnly] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>(() =>
    readMovieWatchlist(),
  );
  const [activeItem, setActiveItem] = useState<MovieItem | null>(null);
  const [playTrailer, setPlayTrailer] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    void fetchMovies()
      .then((list) => {
        if (active) {
          setMovies(list);
          setError('');
        }
      })
      .catch(() => {
        if (active) setError('Could not load movies & trailers right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleWatchlist = (id: string, title: string) => {
    setWatchlist((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      writeMovieWatchlist(next);
      onToast(
        exists
          ? `Removed "${title}" from watchlist`
          : `Saved "${title}" to watchlist`,
      );
      return next;
    });
  };

  const openDetail = (item: MovieItem, autoplay = false) => {
    setActiveItem(item);
    setPlayTrailer(autoplay && Boolean(extractYouTubeId(item.trailerUrl)));
  };

  const featured = useMemo(() => {
    const picked = [
      ...movies.filter((m) => m.isFeatured),
      ...movies.filter((m) => !m.isFeatured),
    ];
    return picked.slice(0, 6);
  }, [movies]);

  const shortStories = useMemo(
    () =>
      movies.filter(
        (m) =>
          m.category === 'Short Story' ||
          m.ottPlatform === 'Story TV' ||
          m.ottPlatform === 'Quick TV',
      ),
    [movies],
  );

  const webSeries = useMemo(
    () => movies.filter((m) => m.type === 'series' && m.category !== 'Short Story'),
    [movies],
  );

  const upcomingList = useMemo(
    () =>
      movies.filter(
        (m) => m.category === 'Upcoming' || Boolean(getReleaseCountdown(m.releaseDate)),
      ),
    [movies],
  );

  const topRated = useMemo(
    () => [...movies].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 10),
    [movies],
  );

  const platformCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of movies) {
      map[m.ottPlatform] = (map[m.ottPlatform] || 0) + 1;
    }
    return map;
  }, [movies]);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el || featured.length <= 1) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const idx = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
        setActiveSlide(Math.max(0, Math.min(featured.length - 1, idx)));
      });
    };
    el.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [featured.length]);

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollTo({left: idx * el.clientWidth, behavior: 'smooth'});
    setActiveSlide(idx);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movies.filter((item) => {
      if (showWatchlistOnly && !watchlist.includes(item.id)) return false;
      if (category !== 'All' && item.category !== category) return false;
      if (platformFilter !== 'All' && item.ottPlatform !== platformFilter) {
        return false;
      }
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.cast.toLowerCase().includes(q) ||
          item.language.toLowerCase().includes(q) ||
          item.ottPlatform.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [movies, category, platformFilter, search, showWatchlistOnly, watchlist]);

  const isFiltering =
    Boolean(search.trim()) ||
    category !== 'All' ||
    platformFilter !== 'All' ||
    showWatchlistOnly;
  const activeYtId = activeItem ? extractYouTubeId(activeItem.trailerUrl) : null;
  const activeWatchHref = activeItem ? safeExternalHref(activeItem.watchUrl) : null;
  const activeTrailerHref = activeItem
    ? safeExternalHref(activeItem.trailerUrl)
    : null;

  const resetFilters = () => {
    setCategory('All');
    setPlatformFilter('All');
    setSearch('');
    setShowWatchlistOnly(false);
  };

  return (
    <div className="space-y-8 animate-enter">
      {/* Sleek OTT Header & Search */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/cinepulse-logo.jpg"
            alt="CinePulse logo"
            className="h-12 w-12 rounded-2xl object-cover border border-rose-400/30 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              CinePulse
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 truncate">
              Official trailers, Short Stories &amp; OTT watch guide
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:max-w-sm">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Story TV, Quick TV, movies..."
              aria-label="Search movies and web series"
              className="w-full min-h-[42px] rounded-xl bg-[#13111C] pl-10 pr-9 py-2 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-rose-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowWatchlistOnly((v) => !v)}
            aria-label="Toggle watchlist"
            className={`min-h-[42px] rounded-xl border px-3.5 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              showWatchlistOnly
                ? 'bg-rose-600/25 border-rose-500/60 text-rose-100'
                : 'bg-[#13111C] border-white/[0.1] text-zinc-300 hover:text-white'
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${showWatchlistOnly ? 'fill-current' : ''}`}
            />
            <span className="hidden sm:inline">My List</span>
            {watchlist.length > 0 && (
              <span className="font-mono text-[11px]">{watchlist.length}</span>
            )}
          </button>
        </div>
      </section>

      {loading ? (
        <div className="space-y-6">
          <div className="h-[280px] sm:h-[340px] rounded-3xl bg-[#13111C] border border-white/[0.06] skeleton-shimmer" />
          <div className="flex gap-3 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 w-36 shrink-0 rounded-2xl bg-[#13111C] border border-white/[0.06] skeleton-shimmer"
              />
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="aspect-[2/3] rounded-2xl bg-[#13111C] border border-white/[0.06] skeleton-shimmer"
              />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#13111C] border border-rose-500/30 p-8 text-center text-sm text-rose-200">
          {error}
        </div>
      ) : (
        <>
          {/* Full-Bleed JioHotstar-Style Hero Spotlight Carousel */}
          {!isFiltering && featured.length > 0 && (
            <section className="space-y-3">
              <div className="relative rounded-3xl overflow-hidden border border-white/[0.1] bg-[#120D1A]">
                <div
                  ref={carouselRef}
                  className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
                >
                  {featured.map((item) => {
                    const saved = watchlist.includes(item.id);
                    const countdown = getReleaseCountdown(item.releaseDate);
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openDetail(item, false)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openDetail(item, false);
                          }
                        }}
                        className="relative snap-start w-full shrink-0 min-h-[300px] sm:min-h-[370px] flex items-end cursor-pointer"
                      >
                        {item.posterUrl ? (
                          <img
                            src={item.posterUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 h-full w-full object-cover object-center"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-[#3A1030] via-[#1B122A] to-[#0B0A12]" />
                        )}

                        {/* Deep cinematic vignette */}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/65 to-black/20" />
                        <div className="absolute inset-0 bg-gradient-to-r from-[#09090D]/90 via-[#09090D]/40 to-transparent" />

                        <div className="relative z-10 w-full max-w-2xl p-6 sm:p-9 space-y-3.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                            <span className="rounded-md bg-rose-600/90 px-2 py-0.5 text-white">
                              {item.ottPlatform}
                            </span>
                            <span className="text-amber-300">
                              {item.category}
                            </span>
                            {countdown && (
                              <span className="rounded-md bg-amber-500/25 border border-amber-400/40 px-2 py-0.5 text-amber-200">
                                {countdown}
                              </span>
                            )}
                          </div>

                          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.08] line-clamp-2">
                            {item.title}
                          </h2>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-zinc-200">
                            <span>{item.language}</span>
                            <span aria-hidden="true" className="text-zinc-500">
                              •
                            </span>
                            <span>
                              {item.type === 'series' ? 'Web Series' : 'Movie'}
                            </span>
                            {item.durationOrEpisodes && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-zinc-500"
                                >
                                  •
                                </span>
                                <span>{item.durationOrEpisodes}</span>
                              </>
                            )}
                            {item.rating > 0 && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-zinc-500"
                                >
                                  •
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
                                  <Star className="h-3.5 w-3.5 fill-current" />
                                  {item.rating.toFixed(1)}
                                </span>
                              </>
                            )}
                          </div>

                          {item.synopsis && (
                            <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2 max-w-xl leading-relaxed">
                              {item.synopsis}
                            </p>
                          )}

                          <div className="flex items-center gap-3 pt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetail(item, true);
                              }}
                              className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 px-6 py-2.5 text-sm font-bold text-[#09090D] active:scale-95 transition-transform cursor-pointer"
                            >
                              <Play className="h-4 w-4 fill-current" />
                              Watch Trailer
                            </button>
                            <button
                              type="button"
                              aria-label={
                                saved
                                  ? `Remove ${item.title} from list`
                                  : `Add ${item.title} to list`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleWatchlist(item.id, item.title);
                              }}
                              className={`inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border cursor-pointer transition-colors shrink-0 ${
                                saved
                                  ? 'bg-rose-600/85 border-rose-400 text-white'
                                  : 'bg-white/[0.12] border-white/[0.22] text-white hover:bg-white/[0.2]'
                              }`}
                            >
                              {saved ? (
                                <Bookmark className="h-4 w-4 fill-current" />
                              ) : (
                                <Plus className="h-5 w-5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {featured.length > 1 && (
                <div className="flex items-center justify-center gap-1.5">
                  {featured.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={`Spotlight ${i + 1}`}
                      onClick={() => scrollToSlide(i)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        i === activeSlide
                          ? 'w-7 bg-gradient-to-r from-rose-500 to-amber-400'
                          : 'w-1.5 bg-zinc-600 hover:bg-zinc-400'
                      }`}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* JioHotstar-Style Platform Hub Tiles (Story TV, Quick TV, OTTs) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-white">
                Browse by Platform
              </h2>
              {platformFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setPlatformFilter('All')}
                  className="text-xs font-medium text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  Clear platform
                </button>
              )}
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
              {PLATFORM_HUBS.map((hub) => {
                const active = platformFilter === hub.name;
                const count = platformCounts[hub.name] || 0;
                return (
                  <button
                    key={hub.name}
                    type="button"
                    onClick={() => {
                      setPlatformFilter(active ? 'All' : hub.name);
                      setShowWatchlistOnly(false);
                    }}
                    className={`shrink-0 w-[132px] sm:w-[148px] rounded-2xl bg-gradient-to-br ${hub.gradient} border ${
                      active ? hub.activeRing : hub.border
                    } px-4 py-3.5 text-left hover:brightness-110 active:scale-[0.97] transition-all cursor-pointer`}
                  >
                    <div className="font-display text-sm font-bold text-white truncate">
                      {hub.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
                      <span className="text-zinc-300/85 truncate">{hub.tag}</span>
                      {count > 0 && (
                        <span className="font-mono font-semibold text-amber-300 shrink-0">
                          {count}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setShowWatchlistOnly(false);
              }}
              className={`min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === 'All' && !showWatchlistOnly
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : 'bg-[#13111C] text-zinc-300 border border-white/[0.08] hover:text-white'
              }`}
            >
              All
            </button>
            {MOVIE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setShowWatchlistOnly(false);
                }}
                className={`min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  category === cat && !showWatchlistOnly
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                    : 'bg-[#13111C] text-zinc-300 border border-white/[0.08] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Dedicated OTT Shelves (Shown on Home browse when movies exist) */}
          {!isFiltering && movies.length > 0 && (
            <div className="space-y-9">
              {/* Short Stories Shelf: Story TV & Quick TV */}
              {shortStories.length > 0 && (
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                      <Sparkles className="h-5 w-5 text-fuchsia-400" />
                      Short Stories · Story TV &amp; Quick TV
                    </h2>
                    <button
                      type="button"
                      onClick={() => setCategory('Short Story')}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                    >
                      See all
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
                    {shortStories.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        saved={watchlist.includes(item.id)}
                        onOpen={(it) => openDetail(it, false)}
                        onToggleWatchlist={toggleWatchlist}
                        className="w-[156px] sm:w-[180px] shrink-0"
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Top 10 Ranked Shelf (JioHotstar iconic big rank numbers) */}
              {topRated.length >= 2 && (
                <section className="space-y-3.5">
                  <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                    <Flame className="h-5 w-5 text-amber-400" />
                    Top {topRated.length} Trending Today
                  </h2>
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-5 px-5 sm:mx-0 sm:px-0">
                    {topRated.map((item, idx) => (
                      <div
                        key={item.id}
                        className="relative flex items-end shrink-0 pl-8 sm:pl-10"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none select-none absolute left-0 bottom-4 z-0 font-display text-[86px] sm:text-[104px] font-black leading-none text-[#09090D]"
                          style={{
                            WebkitTextStroke: '2px rgba(251, 191, 36, 0.55)',
                          }}
                        >
                          {idx + 1}
                        </span>
                        <PosterCard
                          item={item}
                          saved={watchlist.includes(item.id)}
                          onOpen={(it) => openDetail(it, false)}
                          onToggleWatchlist={toggleWatchlist}
                          className="relative z-10 w-[148px] sm:w-[172px]"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Web Series Shelf */}
              {webSeries.length > 0 && (
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                      <Tv className="h-5 w-5 text-rose-400" />
                      Binge-Worthy Web Series
                    </h2>
                    <button
                      type="button"
                      onClick={() => setCategory('Web Series')}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                    >
                      See all
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
                    {webSeries.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        saved={watchlist.includes(item.id)}
                        onOpen={(it) => openDetail(it, false)}
                        onToggleWatchlist={toggleWatchlist}
                        className="w-[156px] sm:w-[180px] shrink-0"
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Upcoming Releases Shelf */}
              {upcomingList.length > 0 && (
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                      <Calendar className="h-5 w-5 text-amber-400" />
                      Coming Soon
                    </h2>
                    <button
                      type="button"
                      onClick={() => setCategory('Upcoming')}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                    >
                      See all
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
                    {upcomingList.map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        saved={watchlist.includes(item.id)}
                        onOpen={(it) => openDetail(it, false)}
                        onToggleWatchlist={toggleWatchlist}
                        className="w-[156px] sm:w-[180px] shrink-0"
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Full Explore Grid / Active Filter Results */}
          {filtered.length > 0 ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-white truncate">
                  {showWatchlistOnly
                    ? 'My Watchlist'
                    : isFiltering
                      ? [
                          category !== 'All' ? category : '',
                          platformFilter !== 'All' ? platformFilter : '',
                          search.trim() ? `"${search.trim()}"` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'Explore All'}
                </h2>
                {isFiltering && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                  >
                    Reset filters
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {filtered.map((item) => (
                  <PosterCard
                    key={item.id}
                    item={item}
                    saved={watchlist.includes(item.id)}
                    onOpen={(it) => openDetail(it, false)}
                    onToggleWatchlist={toggleWatchlist}
                  />
                ))}
              </div>
            </section>
          ) : movies.length === 0 ? (
            <div className="rounded-3xl bg-gradient-to-br from-[#230E22] via-[#14111E] to-[#0E0D15] border border-fuchsia-500/25 p-8 sm:p-10 text-center space-y-4">
              <img
                src="/cinepulse-logo.jpg"
                alt="CinePulse"
                className="mx-auto h-16 w-16 rounded-2xl object-cover border border-rose-500/30"
              />
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="font-display text-lg font-bold text-white">
                  Ready for Story TV, Quick TV &amp; Movies
                </p>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Open Admin Panel → Movies (CinePulse) to add your first Short Story series, official trailer, or OTT release. It will automatically populate the Hero spotlight, Top 10 &amp; shelves!
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Open Admin Panel
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#13111C] border border-white/[0.07] p-8 text-center space-y-3">
              <p className="text-sm text-zinc-400">
                No titles found for this filter yet.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[38px] rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
              >
                Show all titles
              </button>
            </div>
          )}

          {settings && <AdBannerSlot settings={settings} />}

          <p className="text-[11px] leading-relaxed text-zinc-500 text-center pt-2">
            CinePulse is a legal movie, web series &amp; Short Story discovery hub featuring official trailers, release dates, and links to authorized streaming platforms.
          </p>
        </>
      )}

      {/* Detail & Built-in Official YouTube Trailer Modal */}
      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
          onClick={() => {
            setActiveItem(null);
            setPlayTrailer(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl bg-[#12101A] border border-rose-500/25 overflow-hidden shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
          >
            {/* Trailer Video Stage */}
            <div className="relative bg-black aspect-video w-full flex items-center justify-center">
              {playTrailer && activeYtId ? (
                <iframe
                  title={`${activeItem.title} trailer`}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(activeYtId)}?autoplay=1&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              ) : (
                <>
                  {activeItem.posterUrl && (
                    <img
                      src={activeItem.posterUrl}
                      alt={activeItem.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover opacity-55"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#12101A] via-black/30 to-black/40" />
                  {activeYtId ? (
                    <button
                      type="button"
                      onClick={() => setPlayTrailer(true)}
                      className="absolute inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-3 text-sm font-bold text-white shadow-xl active:scale-95 transition-transform cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Play Official Trailer
                    </button>
                  ) : activeTrailerHref ? (
                    <a
                      href={activeTrailerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-3 text-sm font-bold text-white shadow-xl"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Open Trailer
                    </a>
                  ) : (
                    <span className="absolute text-xs text-zinc-400">
                      No trailer link added yet
                    </span>
                  )}
                </>
              )}
              <button
                type="button"
                aria-label="Close details"
                onClick={() => {
                  setActiveItem(null);
                  setPlayTrailer(false);
                }}
                className="absolute top-3 right-3 h-9 w-9 rounded-full bg-black/70 border border-white/[0.15] flex items-center justify-center text-white hover:bg-black cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-rose-300">
                      {activeItem.category}
                    </span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-300">{activeItem.language}</span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-300">
                      {activeItem.category === 'Short Story'
                        ? 'Short Story'
                        : activeItem.type === 'series'
                          ? 'Web Series'
                          : 'Movie'}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {activeItem.title}
                  </h2>
                </div>
                {activeItem.rating > 0 && (
                  <div className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 border border-amber-400/30 px-3 py-1.5 text-sm font-mono font-bold text-amber-300">
                    <Star className="h-4 w-4 fill-current" />
                    {activeItem.rating.toFixed(1)}/10
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D0D14] border border-white/[0.08] px-3 py-1.5">
                  <Tv className="h-3.5 w-3.5 text-rose-300" />
                  {activeItem.ottPlatform}
                </span>
                {activeItem.releaseDate && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D0D14] border border-white/[0.08] px-3 py-1.5 font-mono">
                    <Calendar className="h-3.5 w-3.5 text-amber-300" />
                    {formatShortDate(activeItem.releaseDate)}
                  </span>
                )}
                {activeItem.durationOrEpisodes && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D0D14] border border-white/[0.08] px-3 py-1.5">
                    {activeItem.durationOrEpisodes}
                  </span>
                )}
              </div>

              {activeItem.synopsis && (
                <p className="text-sm leading-relaxed text-zinc-300">
                  {activeItem.synopsis}
                </p>
              )}

              {activeItem.cast && (
                <div className="text-xs leading-relaxed text-zinc-400">
                  <span className="font-semibold text-zinc-200">Cast: </span>
                  {activeItem.cast}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {activeWatchHref && (
                  <a
                    href={activeWatchHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-5 py-2.5 text-xs font-bold text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Watch on {activeItem.ottPlatform}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => toggleWatchlist(activeItem.id, activeItem.title)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/[0.12] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      watchlist.includes(activeItem.id)
                        ? 'fill-current text-rose-400'
                        : ''
                    }`}
                  />
                  {watchlist.includes(activeItem.id)
                    ? 'Saved in My List'
                    : 'Add to My List'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
