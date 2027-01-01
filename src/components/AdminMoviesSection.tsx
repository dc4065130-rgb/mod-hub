import type {User} from 'firebase/auth';
import {type FormEvent, useEffect, useState} from 'react';
import {Film, Pencil, Trash2, Upload} from 'lucide-react';
import {
  MOVIE_CATEGORIES,
  OTT_PLATFORMS,
  type MovieCategory,
  type MovieItem,
  type OttPlatform,
} from '../../shared/types.ts';
import {
  adminCreateMovie,
  adminDeleteMovie,
  adminUpdateMovie,
  compressImageToDataUrl,
  fetchMovies,
} from '../lib/firestoreStore.ts';
import {formatShortDate} from '../lib/format.ts';

interface AdminMoviesSectionProps {
  user: User;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminMoviesSection({
  user,
  onFeedback,
  onError,
}: AdminMoviesSectionProps) {
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<MovieItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [processingPoster, setProcessingPoster] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<'movie' | 'series'>('movie');
  const [category, setCategory] = useState<MovieCategory>('Upcoming');
  const [language, setLanguage] = useState('Hindi');
  const [releaseDate, setReleaseDate] = useState('');
  const [ottPlatform, setOttPlatform] = useState<OttPlatform>('Theatres');
  const [watchUrl, setWatchUrl] = useState('');
  const [trailerUrl, setTrailerUrl] = useState('');
  const [posterUrlInput, setPosterUrlInput] = useState('');
  const [posterDataUrl, setPosterDataUrl] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [cast, setCast] = useState('');
  const [rating, setRating] = useState('0');
  const [durationOrEpisodes, setDurationOrEpisodes] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);

  const loadList = async () => {
    try {
      setLoading(true);
      const list = await fetchMovies();
      setMovies(list);
    } catch {
      onError('Could not load movies list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, []);

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setType('movie');
    setCategory('Upcoming');
    setLanguage('Hindi');
    setReleaseDate('');
    setOttPlatform('Theatres');
    setWatchUrl('');
    setTrailerUrl('');
    setPosterUrlInput('');
    setPosterDataUrl('');
    setSynopsis('');
    setCast('');
    setRating('0');
    setDurationOrEpisodes('');
    setIsFeatured(false);
  };

  const startEdit = (m: MovieItem) => {
    setEditing(m);
    setTitle(m.title);
    setType(m.type);
    setCategory(m.category);
    setLanguage(m.language);
    setReleaseDate(m.releaseDate);
    setOttPlatform(m.ottPlatform);
    setWatchUrl(m.watchUrl || '');
    setTrailerUrl(m.trailerUrl || '');
    if (m.posterUrl.startsWith('data:image/')) {
      setPosterDataUrl(m.posterUrl);
      setPosterUrlInput('');
    } else {
      setPosterUrlInput(m.posterUrl);
      setPosterDataUrl('');
    }
    setSynopsis(m.synopsis);
    setCast(m.cast);
    setRating(String(m.rating || 0));
    setDurationOrEpisodes(m.durationOrEpisodes);
    setIsFeatured(m.isFeatured);
  };

  const handlePosterPick = async (file: File | null) => {
    if (!file) return;
    setProcessingPoster(true);
    try {
      const compressed = await compressImageToDataUrl(file, 360, 140000);
      setPosterDataUrl(compressed);
      setPosterUrlInput('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not process poster image.');
    } finally {
      setProcessingPoster(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    onError('');
    onFeedback('');
    setSaving(true);
    const payload = {
      title,
      type,
      category,
      language,
      releaseDate,
      ottPlatform,
      watchUrl,
      trailerUrl,
      posterUrl: posterDataUrl || posterUrlInput.trim(),
      synopsis,
      cast,
      rating: Number(rating) || 0,
      durationOrEpisodes,
      isFeatured,
    };
    try {
      if (editing) {
        await adminUpdateMovie(editing, payload);
        onFeedback(`Updated "${title}" on CinePulse.`);
      } else {
        await adminCreateMovie(user, payload);
        onFeedback(`Added "${title}" to CinePulse.`);
      }
      resetForm();
      await loadList();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: MovieItem) => {
    try {
      await adminDeleteMovie(m.id);
      setMovies((prev) => prev.filter((item) => item.id !== m.id));
      onFeedback(`Removed "${m.title}" from CinePulse.`);
      if (editing?.id === m.id) resetForm();
    } catch {
      onError('Could not delete movie entry.');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#13111C] border border-rose-500/25 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/cinepulse-logo.jpg"
              alt="CinePulse"
              className="h-9 w-9 rounded-xl object-cover border border-rose-500/25"
            />
            <div>
              <h2 className="text-lg font-semibold text-white">
                {editing ? `Edit "${editing.title}"` : 'Add Movie / Web Series Trailer'}
              </h2>
              <p className="text-[11px] text-zinc-400">
                Only add official trailers and authorized watch links (no pirated full movies).
              </p>
            </div>
          </div>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="mv-title" className="block text-xs font-medium text-zinc-300">
              Movie / Series title *
            </label>
            <input
              id="mv-title"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Pushpa 2 Trailer"
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="mv-type" className="block text-xs font-medium text-zinc-300">
                Type
              </label>
              <select
                id="mv-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'movie' | 'series')}
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              >
                <option value="movie">Movie</option>
                <option value="series">Web Series</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mv-cat" className="block text-xs font-medium text-zinc-300">
                Category
              </label>
              <select
                id="mv-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as MovieCategory)}
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              >
                {MOVIE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mv-trailer" className="block text-xs font-medium text-zinc-300">
              Official YouTube trailer URL
            </label>
            <input
              id="mv-trailer"
              type="url"
              value={trailerUrl}
              onChange={(e) => setTrailerUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-xs font-mono text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mv-watch" className="block text-xs font-medium text-zinc-300">
              Official OTT / watch link (optional)
            </label>
            <input
              id="mv-watch"
              type="url"
              value={watchUrl}
              onChange={(e) => setWatchUrl(e.target.value)}
              placeholder="https://www.netflix.com/title/..."
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-xs font-mono text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="mv-ott" className="block text-xs font-medium text-zinc-300">
                Platform
              </label>
              <select
                id="mv-ott"
                value={ottPlatform}
                onChange={(e) => setOttPlatform(e.target.value as OttPlatform)}
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              >
                {OTT_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mv-date" className="block text-xs font-medium text-zinc-300">
                Release date
              </label>
              <input
                id="mv-date"
                type="date"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="mv-lang" className="block text-xs font-medium text-zinc-300">
                Language
              </label>
              <input
                id="mv-lang"
                maxLength={40}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="Hindi"
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mv-rating" className="block text-xs font-medium text-zinc-300">
                Rating /10
              </label>
              <input
                id="mv-rating"
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mv-dur" className="block text-xs font-medium text-zinc-300">
                Length / Ep
              </label>
              <input
                id="mv-dur"
                maxLength={60}
                value={durationOrEpisodes}
                onChange={(e) => setDurationOrEpisodes(e.target.value)}
                placeholder="2h 15m / 8 Ep"
                className="w-full rounded-xl bg-[#0D0D14] px-3 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#0D0D14] border border-white/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Poster image</span>
            {(posterDataUrl || posterUrlInput) && (
              <img
                src={posterDataUrl || posterUrlInput}
                alt="Poster preview"
                className="h-12 w-8 rounded object-cover border border-white/[0.12]"
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-dashed border-white/[0.2] px-3 py-1.5 text-xs text-zinc-200 hover:border-rose-500/50 cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-rose-300" />
              {processingPoster ? 'Compressing...' : posterDataUrl ? 'Poster saved' : 'Pick poster from gallery'}
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                className="sr-only"
                onChange={(e) => void handlePosterPick(e.target.files?.[0] || null)}
              />
            </label>
            <input
              type="url"
              value={posterUrlInput}
              onChange={(e) => {
                setPosterUrlInput(e.target.value);
                if (e.target.value.trim()) setPosterDataUrl('');
              }}
              placeholder="Or paste https:// poster image URL"
              className="flex-1 min-w-[200px] rounded-lg bg-[#13131C] px-3 py-2 text-xs text-white placeholder:text-zinc-500 border border-white/[0.08] focus:border-rose-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="mv-cast" className="block text-xs font-medium text-zinc-300">
              Cast (optional)
            </label>
            <input
              id="mv-cast"
              maxLength={300}
              value={cast}
              onChange={(e) => setCast(e.target.value)}
              placeholder="Lead actors..."
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2.5 self-end pb-2.5 text-sm text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 rounded accent-rose-500"
            />
            Feature in CinePulse hero slider
          </label>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="mv-syn" className="block text-xs font-medium text-zinc-300">
            Story / Synopsis (optional)
          </label>
          <textarea
            id="mv-syn"
            rows={2}
            maxLength={1500}
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            placeholder="Short summary about the movie or web series..."
            className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-rose-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving || processingPoster}
          className="min-h-[44px] rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Publish to CinePulse'}
        </button>
      </form>

      {/* Published Movies List */}
      <div className="space-y-3">
        <h3 className="text-base font-semibold text-white">
          Published on CinePulse ({movies.length})
        </h3>
        {loading ? (
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-8 text-center text-sm text-zinc-400">
            Loading CinePulse catalog...
          </div>
        ) : movies.length === 0 ? (
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-8 text-center text-sm text-zinc-400">
            No movies or web series added yet.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] rounded-2xl bg-[#13131C] border border-white/[0.06]">
            {movies.map((m) => (
              <div
                key={m.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-14 w-10 rounded-lg bg-[#1B1829] overflow-hidden shrink-0 flex items-center justify-center border border-white/[0.08]">
                    {m.posterUrl ? (
                      <img
                        src={m.posterUrl}
                        alt={m.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Film className="h-4 w-4 text-rose-300/60" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {m.title}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {m.category} · {m.ottPlatform}
                      {m.releaseDate ? ` · ${formatShortDate(m.releaseDate)}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(m)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(m)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
