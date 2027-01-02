import {signInWithPopup, type User} from 'firebase/auth';
import {type FormEvent, useEffect, useState} from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Heart,
  Send,
  Share2,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type {ModApp, StoreSettings} from '../../shared/types.ts';
import {auth, googleProvider} from '../lib/firebase.ts';
import {
  type AppRatingsSummary,
  fetchAppRatings,
  submitAppRating,
  submitBrokenLinkReport,
} from '../lib/firestoreStore.ts';
import {
  buildAppShareUrl,
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  formatDownloadCount,
  formatShortDate,
  getAppStatusBadge,
  safeExternalHref,
} from '../lib/format.ts';
import {AppCard} from './AppCard.tsx';
import {AppIcon} from './AppIcon.tsx';

interface AppDetailViewProps {
  app: ModApp;
  allApps: ModApp[];
  settings: StoreSettings;
  user: User | null;
  favorites: string[];
  isFavorite: boolean;
  onBack: () => void;
  onOpenApp: (app: ModApp) => void;
  onDownload: (app: ModApp, useMirror?: boolean) => void;
  onToggleFavorite: (appId: string) => void;
  onShare: (app: ModApp) => void;
  onToast: (message: string) => void;
}

export function AppDetailView({
  app,
  allApps,
  settings,
  user,
  favorites,
  isFavorite,
  onBack,
  onOpenApp,
  onDownload,
  onToggleFavorite,
  onShare,
  onToast,
}: AppDetailViewProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  // Star Rating State
  const [ratingSummary, setRatingSummary] = useState<AppRatingsSummary>({
    average: 0,
    count: 0,
    userStars: 0,
  });
  const [hoverStars, setHoverStars] = useState(0);
  const [ratingBusy, setRatingBusy] = useState(false);

  // Broken Link Report State
  const [reportOpen, setReportOpen] = useState(false);
  const [reportNote, setReportNote] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [reportError, setReportError] = useState('');

  const telegramHref = safeExternalHref(settings.telegramUrl);
  const mirrorHref = safeExternalHref(app.mirrorDownloadUrl);
  const statusBadge = getAppStatusBadge(app);
  const shareUrl = buildAppShareUrl(app);
  const shareText = `Check out ${app.name} v${app.version} on ModFlix`;
  const whatsappShareHref = buildWhatsAppShareUrl(shareText, shareUrl);
  const telegramShareHref = buildTelegramShareUrl(shareText, shareUrl);

  const related = allApps
    .filter((a) => a.id !== app.id && a.category === app.category)
    .concat(allApps.filter((a) => a.id !== app.id && a.category !== app.category))
    .slice(0, 3);

  useEffect(() => {
    let active = true;
    setReportOpen(false);
    setReportSubmitted(false);
    setReportNote('');
    setReportError('');
    void fetchAppRatings(app.id, user)
      .then((res) => {
        if (active) setRatingSummary(res);
      })
      .catch(() => {
        // non-fatal
      });
    return () => {
      active = false;
    };
  }, [app.id, user]);

  const handleDownloadClick = () => {
    setDownloading(true);
    onDownload(app);
    window.setTimeout(() => setDownloading(false), 1800);
  };

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(app.sha256);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onToast('App link copied');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onShare(app);
    }
  };

  const handleRate = async (stars: number) => {
    if (!user) {
      try {
        setRatingBusy(true);
        const cred = await signInWithPopup(auth, googleProvider);
        await submitAppRating(app.id, cred.user, stars);
        const updated = await fetchAppRatings(app.id, cred.user);
        setRatingSummary(updated);
        onToast(`Rated ${app.name} ${stars}/5 stars`);
      } catch {
        onToast('Sign in with Google to rate this app');
      } finally {
        setRatingBusy(false);
      }
      return;
    }
    try {
      setRatingBusy(true);
      await submitAppRating(app.id, user, stars);
      const updated = await fetchAppRatings(app.id, user);
      setRatingSummary(updated);
      onToast(`Rated ${app.name} ${stars}/5 stars`);
    } catch {
      onToast('Could not save rating right now');
    } finally {
      setRatingBusy(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    setReportError('');
    setReportBusy(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        const cred = await signInWithPopup(auth, googleProvider);
        activeUser = cred.user;
      }
      await submitBrokenLinkReport(
        activeUser,
        app,
        reportNote || 'Download link appears broken or unavailable.',
      );
      setReportSubmitted(true);
      setReportNote('');
      onToast('Broken link report sent to admin');
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : 'Could not submit report. Please sign in and retry.',
      );
    } finally {
      setReportBusy(false);
    }
  };

  const activeStars = hoverStars || ratingSummary.userStars;

  return (
    <div className="space-y-10 animate-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to store
      </button>

      {/* Main Header Block */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <AppIcon
              src={app.iconUrl}
              name={app.name}
              size="xl"
              scale={app.iconScale}
              accentHue={app.accentHue}
            />
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2">
                <div className="text-xs font-medium text-violet-300">
                  {app.category}
                </div>
                {statusBadge && (
                  <span
                    className={`text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded ${
                      statusBadge === 'NEW'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-violet-500/20 text-violet-200'
                    }`}
                  >
                    {statusBadge}
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                {app.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-zinc-400">
                <span>{app.developer}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-zinc-300">
                  v{app.version}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {app.fileSizeLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{app.minAndroid}</span>
                {ratingSummary.count > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {ratingSummary.average} ({ratingSummary.count})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Screenshots or Authentic Preview Cards */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Preview</h2>
            {app.screenshots && app.screenshots.length > 0 ? (
              <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                {app.screenshots.map((shot, idx) => (
                  <img
                    key={`${shot}-${idx}`}
                    src={shot}
                    alt={`${app.name} screenshot ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-64 w-auto rounded-2xl border border-white/[0.08] object-cover shrink-0 bg-[#13131C]"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 flex flex-col justify-between min-h-[168px]">
                  <div className="text-[11px] font-medium text-zinc-500">
                    Overview
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                      {formatDownloadCount(app.downloads)}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Direct community downloads
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 flex flex-col justify-between min-h-[168px]">
                  <div className="text-[11px] font-medium text-zinc-500">
                    Package
                  </div>
                  <div>
                    <div className="font-mono text-sm text-violet-200 break-all">
                      {app.packageName}
                    </div>
                    <div className="mt-2 text-xs text-zinc-400">
                      {app.minAndroid} · Verified release listing
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 flex flex-col justify-between min-h-[168px]">
                  <div className="text-[11px] font-medium text-zinc-500">
                    Latest build
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                      v{app.version}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Updated {formatShortDate(app.updatedAt)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Description */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">About this release</h2>
            <p className="text-[15px] leading-relaxed text-zinc-300 max-w-3xl">
              {app.description}
            </p>
          </section>

          {/* MOD Features */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Included MOD features</h2>
            <ul className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
              {app.modFeatures.map((feature, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 py-3.5 text-sm text-zinc-200"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Interactive Star Rating */}
          <section className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Rate this release
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {ratingSummary.count > 0
                    ? `Average ${ratingSummary.average}/5 from ${ratingSummary.count} ${ratingSummary.count === 1 ? 'rating' : 'ratings'}`
                    : 'Be the first to rate this app'}
                </p>
              </div>
              {ratingSummary.userStars > 0 && (
                <span className="text-xs font-medium text-amber-300">
                  Your rating: {ratingSummary.userStars}★
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  disabled={ratingBusy}
                  aria-label={`Rate ${star} stars`}
                  onMouseEnter={() => setHoverStars(star)}
                  onMouseLeave={() => setHoverStars(0)}
                  onClick={() => void handleRate(star)}
                  className="p-1.5 rounded-lg hover:bg-white/[0.05] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Star
                    className={`h-6 w-6 transition-colors ${
                      star <= activeStars
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-zinc-600'
                    }`}
                  />
                </button>
              ))}
              {!user && (
                <span className="ml-2 text-[11px] text-zinc-500">
                  (Google sign-in on tap)
                </span>
              )}
            </div>
          </section>

          {/* Version & Update History */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Version history</h2>
            <div className="space-y-4">
              {app.versionHistory.map((entry, idx) => (
                <div
                  key={`${entry.version}-${idx}`}
                  className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      Version {entry.version}
                      {idx === 0 ? ' · Current' : ''}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-400">
                      {formatShortDate(entry.date)} · {entry.fileSizeLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {entry.changelog}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Download Module */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.08] p-6 space-y-5">
            <button
              type="button"
              onClick={handleDownloadClick}
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 active:scale-[0.98] transition-all cursor-pointer"
            >
              {downloading ? (
                <>
                  <Check className="h-4 w-4" />
                  Download started
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download APK ({app.fileSizeLabel})
                </>
              )}
            </button>

            {mirrorHref && (
              <button
                type="button"
                onClick={() => onDownload(app, true)}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Backup Download Link (Mirror)
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onToggleFavorite(app.id)}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  isFavorite
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-200'
                    : 'border-white/[0.1] text-zinc-200 hover:bg-white/[0.05]'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                {isFavorite ? 'Saved' : 'Favorite'}
              </button>
              <button
                type="button"
                onClick={() => onShare(app)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/[0.1] text-xs font-medium text-zinc-200 hover:border-violet-500/40 hover:bg-violet-500/10 transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5 text-violet-300" />
                Share app
              </button>
            </div>

            {/* Direct WhatsApp / Telegram / Copy Share Strip */}
            <div className="grid grid-cols-3 gap-2">
              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[36px] items-center justify-center rounded-lg bg-[#0D0D14] border border-white/[0.08] text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/10 transition-colors"
              >
                WhatsApp
              </a>
              <a
                href={telegramShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[36px] items-center justify-center rounded-lg bg-[#0D0D14] border border-white/[0.08] text-[11px] font-medium text-violet-300 hover:bg-violet-500/10 transition-colors"
              >
                Telegram
              </a>
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg bg-[#0D0D14] border border-white/[0.08] text-[11px] font-medium text-zinc-300 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>

            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 text-xs font-medium text-violet-200 hover:bg-violet-500/20 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                {settings.telegramLabel || 'Join Telegram'}
              </a>
            )}

            {/* Complete Information Card */}
            <div className="space-y-1.5 pt-1">
              <h3 className="text-base font-semibold text-white">Information</h3>
              <dl className="divide-y divide-white/[0.06] text-xs">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Provider</dt>
                  <dd className="text-white text-right truncate">{app.developer}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Size</dt>
                  <dd className="font-mono tabular-nums text-white">{app.fileSizeLabel}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Category</dt>
                  <dd className="text-white text-right truncate">{app.category}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Compatibility</dt>
                  <dd className="text-white text-right">{app.minAndroid}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Version</dt>
                  <dd className="font-mono tabular-nums text-white">{app.version}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Updated</dt>
                  <dd className="font-mono tabular-nums text-white">
                    {formatShortDate(app.updatedAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Released</dt>
                  <dd className="font-mono tabular-nums text-violet-200">
                    {formatShortDate(app.releaseDate || app.createdAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-400">Downloads</dt>
                  <dd className="font-mono tabular-nums text-white">
                    {formatDownloadCount(app.downloads)}
                  </dd>
                </div>
                {app.packageName && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-zinc-400 shrink-0">Package</dt>
                    <dd className="font-mono text-[11px] text-zinc-200 text-right break-all">
                      {app.packageName}
                    </dd>
                  </div>
                )}
                {app.sha256 && (
                  <div className="py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-zinc-400">SHA-256 checksum</dt>
                      <button
                        type="button"
                        onClick={() => void handleCopyHash()}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                      >
                        {copiedHash ? (
                          <>
                            <Check className="h-3 w-3" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <dd className="font-mono text-[10px] leading-relaxed text-zinc-500 break-all">
                      {app.sha256}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded-xl bg-[#0D0D14] border border-white/[0.06] overflow-hidden">
              <button
                type="button"
                onClick={() => setInstallGuideOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <span>How to install APK</span>
                {installGuideOpen ? (
                  <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
                )}
              </button>
              {installGuideOpen && (
                <ol className="px-3.5 pb-3.5 pt-0.5 space-y-2 text-xs leading-relaxed text-zinc-400 border-t border-white/[0.05]">
                  <li>
                    <span className="text-violet-300 font-semibold">1.</span> Tap <span className="text-zinc-200">Download APK</span> (if slow or limit reached, tap <span className="text-zinc-200">Backup Download Link</span>).
                  </li>
                  <li>
                    <span className="text-violet-300 font-semibold">2.</span> Open the downloaded <span className="font-mono text-zinc-300">.apk</span> file from your notifications or File Manager.
                  </li>
                  <li>
                    <span className="text-violet-300 font-semibold">3.</span> If Android asks, allow <span className="text-zinc-200">Install unknown apps</span> once for your browser, then tap <span className="text-zinc-200">Install</span>.
                  </li>
                  <li>
                    <span className="text-amber-300 font-semibold">Tip:</span> If an older file saved as <span className="font-mono text-zinc-300">.bin</span>, rename <span className="font-mono text-zinc-300">.bin</span> → <span className="font-mono text-zinc-300">.apk</span> in File Manager and tap to install.
                  </li>
                </ol>
              )}
            </div>

            <div className="rounded-xl bg-[#0D0D14] p-3.5 text-xs leading-relaxed text-zinc-400 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-violet-400 mt-0.5" />
              <span>{app.legalNote}</span>
            </div>

            {/* Report Broken Link */}
            <div className="pt-1 border-t border-white/[0.06]">
              {reportSubmitted ? (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200">
                  Report sent — admin will check and fix the link soon.
                </div>
              ) : !reportOpen ? (
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report broken link
                </button>
              ) : (
                <form onSubmit={handleSubmitReport} className="space-y-2.5">
                  <label
                    htmlFor="report-note"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Tell admin what went wrong
                  </label>
                  <input
                    id="report-note"
                    maxLength={400}
                    value={reportNote}
                    onChange={(e) => setReportNote(e.target.value)}
                    placeholder="e.g., Link expired or wrong version..."
                    className="w-full rounded-xl bg-[#0D0D14] px-3 py-2 text-xs text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                  />
                  {reportError && (
                    <p className="text-[11px] text-rose-300">{reportError}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={reportBusy}
                      className="min-h-[34px] rounded-lg bg-amber-600/90 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-60 cursor-pointer"
                    >
                      {reportBusy ? 'Sending...' : 'Send report'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportOpen(false)}
                      className="min-h-[34px] rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Related Apps */}
      {related.length > 0 && (
        <section className="space-y-5 pt-6 border-t border-white/[0.06]">
          <h2 className="text-xl font-semibold text-white">More apps to explore</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {related.map((item) => (
              <AppCard
                key={item.id}
                app={item}
                isFavorite={favorites.includes(item.id)}
                onOpen={onOpenApp}
                onDownload={onDownload}
                onToggleFavorite={onToggleFavorite}
                onShare={onShare}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
