import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bookmark,
  Calendar,
  ExternalLink,
  Film,
  Play,
  Search,
  Star,
  Tv,
  X,
} from 'lucide-react';
import {
  MOVIE_CATEGORIES,
  type MovieItem,
} from '../../shared/types.ts';
import {formatShortDate, safeExternalHref} from '../lib/format.ts';
import {fetchMovies} from '../lib/firestoreStore.ts';
import {readMovieWatchlist, writeMovieWatchlist} from '../lib/localStore.ts';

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
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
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
  const diffDays = Math.round((target - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays > 1) return `In ${diffDays} days`;
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === 0) return 'Releases today';
  return null;
}

interface MoviesViewProps {
  onOpenAdmin: () => void;
  onToast: (msg: string) => void;
}

export function MoviesView({onOpenAdmin, onToast}: MoviesViewProps) {
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [showWatchlistOnly, setShowWatchlistOnly] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>(() => readMovieWatchlist());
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
      onToast(exists ? `Removed "${title}" from watchlist` : `Saved "${title}" to watchlist`);
      return next;
    });
  };

  const featured = useMemo(() => {
    const picked = [
      ...movies.filter((m) => m.isFeatured),
      ...movies.filter((m) => !m.isFeatured),
    ];
    return picked.slice(0, 5);
  }, [movies]);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el || featured.length <= 1) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const first = el.firstElementChild as HTMLElement | null;
        if (!first) return;
        const idx = Math.round(el.scrollLeft / Math.max(1, first.offsetWidth + 16));
        setActiveSlide(Math.max(0, Math.min(featured.length - 1, idx)));
      });
    };
    el.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [featured.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movies.filter((item) => {
      if (showWatchlistOnly && !watchlist.includes(item.id)) return false;
      if (category !== 'All' && item.category !== category) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.cast.toLowerCase().includes(q) ||
          item.language.toLowerCase().includes(q) ||
          item.ottPlatform.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [movies, category, search, showWatchlistOnly, watchlist]);

  const isFiltering = Boolean(search.trim()) || category !== 'All' || showWatchlistOnly;
  const activeYtId = activeItem ? extractYouTubeId(activeItem.trailerUrl) : null;
  const activeWatchHref = activeItem ? safeExternalHref(activeItem.watchUrl) : null;
  const activeTrailerHref = activeItem ? safeExternalHref(activeItem.trailerUrl) : null;

  return (
    <div className="space-y-8 animate-enter">
      {/* CinePulse Branded Header */}
      <section className="rounded-3xl bg-gradient-to-br from-[#240D19] via-[#13101D] to-[#0B0B11] border border-rose-500/20 p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src="/cinepulse-logo.jpg"
            alt="CinePulse logo"
            className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl object-cover border border-rose-400/25 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              CinePulse
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-zinc-300">
              Official trailers, release dates &amp; OTT watch guide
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
              placeholder="Search movies, series, OTT..."
              aria-label="Search movies and web series"
              className="w-full min-h-[42px] rounded-xl bg-[#0B0A12] pl-10 pr-9 py-2 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-rose-500 focus:outline-none"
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
                : 'bg-[#0B0A12] border-white/[0.1] text-zinc-300 hover:text-white'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${showWatchlistOnly ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">Saved</span>
            {watchlist.length > 0 && (
              <span className="font-mono text-[11px]">{watchlist.length}</span>
            )}
          </button>
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="aspect-[2/3] rounded-2xl bg-[#13131C] border border-white/[0.06] skeleton-shimmer"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#13131C] border border-rose-500/30 p-8 text-center text-sm text-rose-200">
          {error}
        </div>
      ) : (
        <>
          {/* Swipeable Featured Trailer Hero */}
          {!isFiltering && featured.length > 0 && (
            <section className="space-y-3">
              <div
                ref={carouselRef}
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0 pb-1"
              >
                {featured.map((item) => {
                  const countdown = getReleaseCountdown(item.releaseDate);
                  return (
                    <article
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setActiveItem(item);
                        setPlayTrailer(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveItem(item);
                          setPlayTrailer(false);
                        }
                      }}
                      className="snap-start shrink-0 w-[88%] sm:w-[440px] rounded-3xl overflow-hidden border border-rose-500/20 bg-gradient-to-br from-[#23101B] via-[#15121F] to-[#0D0D14] p-5 flex gap-4 active:scale-[0.99] transition-transform cursor-pointer"
                    >
                      <div className="w-24 sm:w-28 aspect-[2/3] rounded-2xl overflow-hidden bg-[#1B1829] shrink-0 border border-white/[0.08]">
                        {item.posterUrl ? (
                          <img
                            src={item.posterUrl}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-rose-300/60">
                            {item.type === 'series' ? <Tv className="h-7 w-7" /> : <Film className="h-7 w-7" />}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                            <span className="text-rose-300">{item.category}</span>
                            {countdown && (
                              <span className="text-amber-300">{countdown}</span>
                            )}
                          </div>
                          <h2 className="font-display text-lg sm:text-xl font-bold text-white line-clamp-2 leading-tight">
                            {item.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                            <span>{item.language}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.ottPlatform}</span>
                            {item.rating > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-amber-300 font-mono tabular-nums">
                                  <Star className="h-3 w-3 fill-current" />
                                  {item.rating.toFixed(1)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveItem(item);
                              setPlayTrailer(Boolean(extractYouTubeId(item.trailerUrl)));
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-4 py-2 text-xs font-bold text-white active:scale-95 transition-transform cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Watch Trailer
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              {featured.length > 1 && (
                <div className="flex justify-center gap-1.5">
                  {featured.map((item, i) => (
                    <span
                      key={item.id}
                      className={`h-1.5 rounded-full transition-all ${
                        i === activeSlide ? 'w-6 bg-rose-500' : 'w-1.5 bg-zinc-600'
                      }`}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setShowWatchlistOnly(false);
              }}
              className={`min-h-[38px] rounded-xl px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === 'All' && !showWatchlistOnly
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : 'bg-[#13131C] text-zinc-300 border border-white/[0.08] hover:text-white'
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
                className={`min-h-[38px] rounded-xl px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  category === cat && !showWatchlistOnly
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                    : 'bg-[#13131C] text-zinc-300 border border-white/[0.08] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Poster Grid */}
          {filtered.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {filtered.map((item) => {
                const saved = watchlist.includes(item.id);
                const countdown = getReleaseCountdown(item.releaseDate);
                return (
                  <article
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveItem(item);
                      setPlayTrailer(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveItem(item);
                        setPlayTrailer(false);
                      }
                    }}
                    className="group rounded-2xl bg-[#13111C] border border-white/[0.07] overflow-hidden hover:border-rose-500/40 active:scale-[0.98] transition-all cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-[2/3] bg-[#1B1829] overflow-hidden">
                      {item.posterUrl ? (
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-rose-300/50">
                          {item.type === 'series' ? <Tv className="h-9 w-9" /> : <Film className="h-9 w-9" />}
                        </div>
                      )}
                      <button
                        type="button"
                        aria-label={saved ? `Remove ${item.title}` : `Save ${item.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchlist(item.id, item.title);
                        }}
                        className={`absolute top-2.5 right-2.5 h-8 w-8 rounded-lg flex items-center justify-center border cursor-pointer transition-colors ${
                          saved
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-[#09090D]/80 border-white/[0.15] text-zinc-200 hover:bg-[#09090D]'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                      </button>
                      {countdown && (
                        <div className="absolute bottom-2 left-2 rounded-lg bg-[#09090D]/85 border border-amber-400/35 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          {countdown}
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="truncate text-sm font-semibold text-white group-hover:text-rose-200 transition-colors">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                          {item.language} · {item.ottPlatform}
                        </p>
                      </div>
                      <div className="pt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500">
                        <span>{item.type === 'series' ? 'Series' : 'Movie'}</span>
                        {item.rating > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-amber-300">
                            <Star className="h-3 w-3 fill-current" />
                            {item.rating.toFixed(1)}
                          </span>
                        ) : item.releaseDate ? (
                          <span>{formatShortDate(item.releaseDate)}</span>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : movies.length === 0 ? (
            <div className="rounded-3xl bg-[#13111C] border border-white/[0.07] p-10 text-center space-y-4">
              <img
                src="/cinepulse-logo.jpg"
                alt="CinePulse"
                className="mx-auto h-16 w-16 rounded-2xl object-cover border border-rose-500/25"
              />
              <div>
                <p className="text-base font-semibold text-white">
                  No movies or trailers added yet
                </p>
                <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                  Open Admin Panel → Movies &amp; Trailers to publish your first official trailer or web series!
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Open Admin Panel
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#13111C] border border-white/[0.07] p-8 text-center text-sm text-zinc-400">
              No matching movies or web series found.
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-zinc-500 text-center pt-2">
            CinePulse is a legal movie &amp; web series discovery hub featuring official trailers, release schedules, and links to authorized streaming platforms.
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
                      {activeItem.type === 'series' ? 'Web Series' : 'Movie'}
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
                    ? 'Saved in Watchlist'
                    : 'Add to Watchlist'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
