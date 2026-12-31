import {signInWithPopup, signOut, type User} from 'firebase/auth';
import {type FormEvent, useEffect, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Flag,
  Image as ImageIcon,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  APP_CATEGORIES,
  type AppCategory,
  type AppRequest,
  type BrokenLinkReport,
  type ModApp,
  type ReportStatus,
  type RequestStatus,
  type StoreSettings,
} from '../../shared/types.ts';
import {auth, googleProvider} from '../lib/firebase.ts';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  adminCreateApp,
  adminDeleteApp,
  adminDeleteReport,
  adminDeleteRequest,
  adminListReports,
  adminListRequests,
  adminSaveSettings,
  adminUpdateApp,
  adminUpdateReportStatus,
  adminUpdateRequest,
  checkIsAdminUser,
  compressImageToDataUrl,
} from '../lib/firestoreStore.ts';
import {formatDownloadCount, formatShortDate} from '../lib/format.ts';
import {AppIcon} from './AppIcon.tsx';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  apps: ModApp[];
  settings: StoreSettings;
  onDataChanged: () => Promise<void>;
  onDownloadApp: (app: ModApp) => void;
}

type AdminTab = 'apps' | 'upload' | 'requests' | 'reports' | 'settings';

function formatReadableError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  try {
    const parsed = JSON.parse(raw) as {error?: string};
    if (parsed?.error) return parsed.error;
  } catch {
    // keep raw message
  }
  return raw || fallback;
}

export function AdminPanel({
  user,
  authReady,
  apps,
  settings,
  onDataChanged,
  onDownloadApp,
}: AdminPanelProps) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(true);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>(() =>
    apps.length === 0 ? 'upload' : 'apps',
  );
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Upload / Edit App State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [developer, setDeveloper] = useState('');
  const [packageName, setPackageName] = useState('');
  const [category, setCategory] = useState<AppCategory>('Games MOD APK');
  const [version, setVersion] = useState('1.0.0');
  const [minAndroid, setMinAndroid] = useState('Android 9.0+');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');
  const [sha256, setSha256] = useState('');
  const [iconUrlInput, setIconUrlInput] = useState('');
  const [iconDataUrl, setIconDataUrl] = useState('');
  const [iconFileName, setIconFileName] = useState('');
  const [screenshotDataUrls, setScreenshotDataUrls] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [modFeatures, setModFeatures] = useState('');
  const [changelog, setChangelog] = useState('');
  const [legalNote, setLegalNote] = useState('');
  const [isTrending, setIsTrending] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [legalConfirmed, setLegalConfirmed] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [savingApp, setSavingApp] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Admin Requests & Broken Link Reports State
  const [adminRequests, setAdminRequests] = useState<AppRequest[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [adminReports, setAdminReports] = useState<BrokenLinkReport[]>([]);

  // Settings State
  const [tgUrl, setTgUrl] = useState(settings.telegramUrl);
  const [tgLabel, setTgLabel] = useState(settings.telegramLabel);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [announcement, setAnnouncement] = useState(settings.announcementText);
  const [legalNotice, setLegalNotice] = useState(settings.legalNotice);
  const [showTgPopup, setShowTgPopup] = useState(settings.showTelegramPopup !== false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setTgUrl(settings.telegramUrl);
    setTgLabel(settings.telegramLabel);
    setSupportEmail(settings.supportEmail);
    setAnnouncement(settings.announcementText);
    setLegalNotice(settings.legalNotice);
    setShowTgPopup(settings.showTelegramPopup !== false);
  }, [settings]);

  useEffect(() => {
    let cancelled = false;
    if (!authReady) return;
    if (!user) {
      setIsAdmin(false);
      setCheckingRole(false);
      return;
    }
    setCheckingRole(true);
    void checkIsAdminUser(user)
      .then((ok) => {
        if (!cancelled) {
          setIsAdmin(ok);
          setCheckingRole(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAdmin(false);
          setCheckingRole(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const fetchRequests = async () => {
    try {
      const list = await adminListRequests();
      setAdminRequests(list);
      const drafts: Record<string, string> = {};
      for (const r of list) drafts[r.id] = r.adminNote || '';
      setNoteDrafts(drafts);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to load requests.'));
    }
  };

  const fetchReports = async () => {
    try {
      const list = await adminListReports();
      setAdminReports(list);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to load broken-link reports.'));
    }
  };

  useEffect(() => {
    if (isAdmin && user) {
      void fetchRequests();
      void fetchReports();
    }
  }, [isAdmin, user]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatReadableError(err, 'Google sign-in failed.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setAuthError('');
    try {
      await signOut(auth);
      setIsAdmin(false);
      setAdminRequests([]);
      setAdminReports([]);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Sign out failed.'));
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDeveloper('');
    setPackageName('');
    setCategory('Games MOD APK');
    setVersion('1.0.0');
    setMinAndroid('Android 9.0+');
    setFileSizeLabel('');
    setApkDownloadUrl('');
    setSha256('');
    setIconUrlInput('');
    setIconDataUrl('');
    setIconFileName('');
    setScreenshotDataUrls([]);
    setDescription('');
    setModFeatures('');
    setChangelog('');
    setLegalNote('');
    setIsTrending(false);
    setIsFeatured(false);
    setLegalConfirmed(false);
  };

  const startEditApp = (app: ModApp) => {
    setEditingId(app.id);
    setName(app.name);
    setDeveloper(app.developer);
    setPackageName(app.packageName);
    setCategory(app.category);
    setVersion(app.version);
    setMinAndroid(app.minAndroid);
    setFileSizeLabel(app.fileSizeLabel);
    setApkDownloadUrl(app.apkDownloadUrl || '');
    setSha256(app.sha256 || '');
    if (app.iconUrl.startsWith('data:image/')) {
      setIconDataUrl(app.iconUrl);
      setIconUrlInput('');
      setIconFileName('Saved icon');
    } else {
      setIconUrlInput(app.iconUrl);
      setIconDataUrl('');
      setIconFileName('');
    }
    setScreenshotDataUrls(app.screenshots || []);
    setDescription(app.description);
    setModFeatures(app.modFeatures.join('\n'));
    setChangelog(app.changelog);
    setLegalNote(app.legalNote);
    setIsTrending(app.isTrending);
    setIsFeatured(app.isFeatured);
    setLegalConfirmed(true);
    setFeedback('');
    setErrorMsg('');
    setTab('upload');
  };

  const handleIconFilePick = async (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setProcessingMedia(true);
    try {
      const compressed = await compressImageToDataUrl(file, 192, 160000);
      setIconDataUrl(compressed);
      setIconFileName(file.name);
      setIconUrlInput('');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not process icon image.'));
    } finally {
      setProcessingMedia(false);
    }
  };

  const handleScreenshotsPick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    setProcessingMedia(true);
    try {
      const next: string[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const compressed = await compressImageToDataUrl(file, 480, 120000);
        next.push(compressed);
      }
      setScreenshotDataUrls(next);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not process screenshot images.'));
    } finally {
      setProcessingMedia(false);
    }
  };

  const handleSubmitApp = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setErrorMsg('');
    setFeedback('');

    if (!legalConfirmed) {
      setErrorMsg(
        'Please confirm this APK is legally distributable before publishing.',
      );
      return;
    }

    const finalIconUrl = iconDataUrl || iconUrlInput.trim();
    const features = modFeatures
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);

    const payload = {
      name,
      developer,
      packageName,
      category,
      version,
      minAndroid,
      fileSizeLabel: fileSizeLabel || 'APK',
      description,
      modFeatures: features,
      changelog,
      iconUrl: finalIconUrl,
      screenshots: screenshotDataUrls,
      apkDownloadUrl,
      sha256,
      legalNote,
      isTrending,
      isFeatured,
    };

    setSavingApp(true);
    try {
      if (editingId) {
        const existingApp = apps.find((a) => a.id === editingId);
        if (!existingApp) throw new Error('App record could not be found.');
        await adminUpdateApp(user, existingApp, payload, apps);
        setFeedback(`Updated "${name}" permanently in cloud storage.`);
      } else {
        await adminCreateApp(user, payload, apps);
        setFeedback(`Published "${name}" permanently to MOD HUB.`);
      }
      await onDataChanged();
      resetForm();
      setTab('apps');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save app.'));
    } finally {
      setSavingApp(false);
    }
  };

  const handleDeleteApp = async (id: string) => {
    if (!user || !isAdmin) return;
    setErrorMsg('');
    setFeedback('');
    try {
      await adminDeleteApp(id);
      setConfirmDeleteId(null);
      await onDataChanged();
      setFeedback('App removed from cloud catalog.');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to delete app.'));
    }
  };

  const handleUpdateRequest = async (id: string, status: RequestStatus) => {
    if (!user || !isAdmin) return;
    setErrorMsg('');
    try {
      const note = noteDrafts[id] || '';
      await adminUpdateRequest(id, status, note);
      setAdminRequests((prev) =>
        prev.map((r) => (r.id === id ? {...r, status, adminNote: note} : r)),
      );
      await onDataChanged();
      setFeedback(`Request marked as ${status}.`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to update request.'));
    }
  };

  const handleDeleteRequest = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await adminDeleteRequest(id);
      setAdminRequests((prev) => prev.filter((r) => r.id !== id));
      await onDataChanged();
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to remove request.'));
    }
  };

  const handleUpdateReportStatus = async (id: string, status: ReportStatus) => {
    if (!user || !isAdmin) return;
    setErrorMsg('');
    try {
      await adminUpdateReportStatus(id, status);
      setAdminReports((prev) =>
        prev.map((r) => (r.id === id ? {...r, status} : r)),
      );
      setFeedback(`Report marked as ${status}.`);
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to update report status.'));
    }
  };

  const handleDeleteReport = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await adminDeleteReport(id);
      setAdminReports((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to remove report.'));
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setSavingSettings(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await adminSaveSettings({
        storeName: settings.storeName || 'MOD HUB',
        telegramUrl: tgUrl,
        telegramLabel: tgLabel,
        supportEmail,
        announcementText: announcement,
        legalNotice,
        showTelegramPopup: showTgPopup,
      });
      await onDataChanged();
      setFeedback('Store and Telegram settings saved permanently.');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady || checkingRole) {
    return (
      <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-12 text-center text-sm text-zinc-400">
        Checking admin session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-8 animate-enter">
        <div className="rounded-3xl bg-[#13131C] border border-white/[0.08] p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Admin sign in
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Sign in once with your admin Google account ({BOOTSTRAPPED_ADMIN_EMAIL}) to manage permanently saved apps, updates, requests, and Telegram settings.
            </p>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
              {authError}
            </div>
          )}

          <label className="flex items-start gap-3 rounded-xl bg-[#0D0D14] border border-white/[0.08] p-4 text-xs leading-relaxed text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showTgPopup}
              onChange={(e) => setShowTgPopup(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-violet-500"
            />
            <span>
              <span className="block font-semibold text-white">
                Show Telegram join popup for new visitors
              </span>
              <span className="block mt-0.5 text-zinc-400">
                Displays a dismissible popup inviting first-time visitors to join your Telegram channel.
              </span>
            </span>
          </label>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleSignIn()}
            className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            {authBusy ? 'Opening Google Sign-In...' : 'Continue with Google'}
          </button>

          <p className="text-[11px] leading-relaxed text-zinc-500">
            No passwords to reset — all published apps and settings stay safely stored in Cloud Firestore even if the server restarts.
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md py-8 animate-enter">
        <div className="rounded-3xl bg-[#13131C] border border-rose-500/30 p-8 space-y-5 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-white">Access denied</h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Signed in as <span className="text-white">{user.email}</span>, which is not authorized as an admin. Please sign in with the store owner account.
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="min-h-[42px] w-full rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
          >
            Sign out and switch account
          </button>
        </div>
      </div>
    );
  }

  const pendingCount = adminRequests.filter((r) => r.status === 'pending').length;
  const openReportsCount = adminReports.filter((r) => r.status === 'open').length;
  const previewIcon = iconDataUrl || iconUrlInput.trim();

  return (
    <div className="space-y-8 animate-enter">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Admin panel
          </h1>
          <p className="mt-1 text-sm text-zinc-400 flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Permanent cloud storage active · {user.email}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFeedback('');
              setErrorMsg('');
              setTab('upload');
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Add App
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#13131C] p-1.5 border border-white/[0.06] w-full sm:w-fit">
        {(
          [
            ['apps', `Manage apps (${apps.length})`, null],
            ['upload', editingId ? 'Edit app' : 'Add App', Plus],
            ['requests', `Requests (${pendingCount} pending)`, null],
            ['reports', `Reports (${openReportsCount} open)`, Flag],
            ['settings', 'Settings', Settings],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setFeedback('');
              setErrorMsg('');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              tab === key
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-200">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: MANAGE APPS */}
      {tab === 'apps' &&
        (apps.length === 0 ? (
          <div className="rounded-2xl bg-[#13131C] border border-dashed border-white/[0.12] px-6 py-12 text-center space-y-4">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
              <Upload className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white">
                No apps published yet
              </h2>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">
                Add your first app with a permanent APK download link. It will stay saved forever even after server restarts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setTab('upload');
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add your first app
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] divide-y divide-white/[0.06]">
            {apps.map((app) => (
              <div
                key={app.id}
                className="flex flex-col md:flex-row md:items-center gap-4 p-4 sm:p-5"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <AppIcon
                    src={app.iconUrl}
                    name={app.name}
                    size="sm"
                    scale={app.iconScale}
                    accentHue={app.accentHue}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {app.name}
                      </h3>
                      {app.isFeatured && (
                        <span className="text-[10px] font-medium text-violet-300">
                          Featured
                        </span>
                      )}
                      {app.isTrending && (
                        <span className="text-[10px] font-medium text-amber-300">
                          Trending
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400">
                      {app.category} · v{app.version} · {app.fileSizeLabel} ·{' '}
                      {formatDownloadCount(app.downloads)} downloads · Updated{' '}
                      {formatShortDate(app.updatedAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDownloadApp(app)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Test link
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditApp(app)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/15 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {confirmDeleteId === app.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDeleteApp(app.id)}
                        className="min-h-[36px] rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${app.name}`}
                      onClick={() => setConfirmDeleteId(app.id)}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-white/[0.1] text-zinc-400 hover:border-rose-500/40 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* TAB 2: ADD / EDIT APP */}
      {tab === 'upload' && (
        <form
          onSubmit={handleSubmitApp}
          className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-white">
              {editingId ? 'Edit app / push version update' : 'Publish new MOD APK'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
              >
                Switch to new app
              </button>
            )}
          </div>

          {/* Permanent APK Download Link */}
          <div className="rounded-2xl bg-violet-600/10 border border-violet-500/30 p-4 sm:p-5 space-y-2">
            <label
              htmlFor="up-apk-url"
              className="flex items-center gap-2 text-xs font-semibold text-violet-200"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Permanent APK download link (https://...) *
            </label>
            <input
              id="up-apk-url"
              type="url"
              required
              value={apkDownloadUrl}
              onChange={(e) => setApkDownloadUrl(e.target.value)}
              placeholder="https://github.com/.../releases/download/v1.0/app.apk"
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-zinc-500 border border-white/[0.12] focus:border-violet-500 focus:outline-none"
            />
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Use a permanent link from GitHub Releases, Google Drive, MediaFire, Dropbox, or Archive.org so downloads never break when the server restarts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="up-name" className="block text-xs font-medium text-zinc-300">
                App name *
              </label>
              <input
                id="up-name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Nova Sketch OSS"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="up-dev" className="block text-xs font-medium text-zinc-300">
                Developer / Team
              </label>
              <input
                id="up-dev"
                maxLength={80}
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                placeholder="e.g., OpenCanvas Collective"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="up-cat" className="block text-xs font-medium text-zinc-300">
                Category *
              </label>
              <select
                id="up-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as AppCategory)}
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              >
                {APP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="up-pkg" className="block text-xs font-medium text-zinc-300">
                Android package ID
              </label>
              <input
                id="up-pkg"
                maxLength={120}
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="org.example.app"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="up-ver" className="block text-xs font-medium text-zinc-300">
                Version *
              </label>
              <input
                id="up-ver"
                required
                maxLength={32}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.0"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="up-size" className="block text-xs font-medium text-zinc-300">
                  File size (e.g. 42 MB)
                </label>
                <input
                  id="up-size"
                  maxLength={32}
                  value={fileSizeLabel}
                  onChange={(e) => setFileSizeLabel(e.target.value)}
                  placeholder="42 MB"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="up-android" className="block text-xs font-medium text-zinc-300">
                  Min Android
                </label>
                <input
                  id="up-android"
                  maxLength={40}
                  value={minAndroid}
                  onChange={(e) => setMinAndroid(e.target.value)}
                  placeholder="Android 9.0+"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Icon + Screenshots (saved permanently inside Firestore) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/[0.1] bg-[#0D0D14] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ImageIcon className="h-4 w-4 text-violet-400" />
                  App icon (gallery or URL)
                </div>
                {previewIcon && (
                  <img
                    src={previewIcon}
                    alt="Icon preview"
                    className="h-8 w-8 rounded-lg object-cover border border-white/[0.1]"
                  />
                )}
              </div>
              <label className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-dashed border-white/[0.2] px-3 py-1.5 text-xs text-zinc-200 hover:border-violet-500/50 cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-violet-300" />
                {processingMedia
                  ? 'Compressing...'
                  : iconFileName || 'Pick icon image (auto-saved)'}
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="sr-only"
                  onChange={(e) => void handleIconFilePick(e.target.files?.[0] || null)}
                />
              </label>
              <input
                type="url"
                value={iconUrlInput}
                onChange={(e) => {
                  setIconUrlInput(e.target.value);
                  if (e.target.value.trim()) {
                    setIconDataUrl('');
                    setIconFileName('');
                  }
                }}
                placeholder="Or paste https:// icon image URL"
                className="w-full rounded-lg bg-[#13131C] px-3 py-2 text-xs text-white placeholder:text-zinc-500 border border-white/[0.08] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <label className="rounded-xl border border-dashed border-white/[0.16] bg-[#0D0D14] p-4 flex flex-col justify-center gap-2 cursor-pointer hover:border-violet-500/50 transition-colors">
              <div className="text-xs font-semibold text-white">
                Preview screenshots (optional, up to 6)
              </div>
              <span className="truncate text-[11px] text-zinc-400">
                {processingMedia
                  ? 'Compressing images...'
                  : screenshotDataUrls.length > 0
                    ? `${screenshotDataUrls.length} image(s) ready to save`
                    : 'Auto-compressed and stored permanently'}
              </span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                multiple
                className="sr-only"
                onChange={(e) => void handleScreenshotsPick(e.target.files)}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="up-desc" className="block text-xs font-medium text-zinc-300">
              Description *
            </label>
            <textarea
              id="up-desc"
              required
              minLength={10}
              maxLength={2500}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize what the app does and why users will love this release..."
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="up-features" className="block text-xs font-medium text-zinc-300">
                MOD features (one per line)
              </label>
              <textarea
                id="up-features"
                rows={4}
                value={modFeatures}
                onChange={(e) => setModFeatures(e.target.value)}
                placeholder={'Pure OLED black theme\nZero telemetry or ads\nUnlocked offline presets'}
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="up-changelog" className="block text-xs font-medium text-zinc-300">
                Update changelog
              </label>
              <textarea
                id="up-changelog"
                maxLength={800}
                rows={4}
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="What changed in this version? Changing version automatically adds an entry to Updates."
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="up-legal" className="block text-xs font-medium text-zinc-300">
                License / distribution note
              </label>
              <input
                id="up-legal"
                maxLength={300}
                value={legalNote}
                onChange={(e) => setLegalNote(e.target.value)}
                placeholder="e.g., Apache-2.0 open-source build"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="up-sha" className="block text-xs font-medium text-zinc-300">
                SHA-256 checksum (optional)
              </label>
              <input
                id="up-sha"
                maxLength={128}
                value={sha256}
                onChange={(e) => setSha256(e.target.value)}
                placeholder="Optional verification hash"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-xs font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm text-zinc-300">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
                className="h-4 w-4 rounded accent-violet-500"
              />
              Show in Trending
            </label>
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded accent-violet-500"
              />
              Set as Featured hero release
            </label>
          </div>

          <label className="flex items-start gap-3 rounded-xl bg-[#0D0D14] border border-violet-500/30 p-4 text-xs leading-relaxed text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={legalConfirmed}
              onChange={(e) => setLegalConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-violet-500"
            />
            <span>
              I confirm this APK is legally distributable (open-source, homebrew, or developer-authorized) and does not infringe copyright or bypass paid app licensing.
            </span>
          </label>

          <button
            type="submit"
            disabled={savingApp || processingMedia}
            className="min-h-[46px] rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {savingApp
              ? 'Saving permanently...'
              : editingId
                ? 'Save changes & update'
                : 'Publish permanently'}
          </button>
        </form>
      )}

      {/* TAB 3: USER REQUESTS MODERATION */}
      {tab === 'requests' && (
        <div className="space-y-4">
          {adminRequests.length === 0 ? (
            <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-10 text-center text-sm text-zinc-400">
              No community requests yet.
            </div>
          ) : (
            adminRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {req.appName}{' '}
                      <span className="font-mono text-xs text-zinc-400">
                        v{req.requestedVersion}
                      </span>
                    </h3>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {req.category}
                      {req.contactHandle ? ` · Contact: ${req.contactHandle}` : ''} ·{' '}
                      {formatShortDate(req.createdAt)}
                    </div>
                  </div>
                  <span className="text-xs font-medium capitalize text-violet-300">
                    {req.status}
                  </span>
                </div>

                <p className="text-sm text-zinc-300">{req.details}</p>

                <input
                  value={noteDrafts[req.id] || ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({...prev, [req.id]: e.target.value}))
                  }
                  placeholder="Optional admin note shown publicly on status board..."
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2 text-xs text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleUpdateRequest(req.id, 'approved')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-violet-600/20 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/35 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleUpdateRequest(req.id, 'completed')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-600/35 cursor-pointer"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Completed
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleUpdateRequest(req.id, 'rejected')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-rose-600/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-600/30 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRequest(req.id)}
                    className="ml-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: BROKEN LINK REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {adminReports.length === 0 ? (
            <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-10 text-center text-sm text-zinc-400">
              No broken-link reports yet.
            </div>
          ) : (
            adminReports.map((rpt) => {
              const matched = apps.find((a) => a.id === rpt.appId);
              const isOpen = rpt.status === 'open';
              return (
                <div
                  key={rpt.id}
                  className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {rpt.appName}{' '}
                        {rpt.version && (
                          <span className="font-mono text-xs text-zinc-400">
                            v{rpt.version}
                          </span>
                        )}
                      </h3>
                      <div className="mt-0.5 text-xs text-zinc-500">
                        Reported {formatShortDate(rpt.createdAt)}
                        {!matched ? ' · App deleted' : ''}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium capitalize ${
                        isOpen ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {rpt.status}
                    </span>
                  </div>

                  {rpt.note && (
                    <p className="text-sm text-zinc-300">{rpt.note}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {matched && (
                      <button
                        type="button"
                        onClick={() => startEditApp(matched)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/15 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit app
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateReportStatus(
                          rpt.id,
                          isOpen ? 'resolved' : 'open',
                        )
                      }
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        isOpen
                          ? 'bg-emerald-600/20 text-emerald-200 hover:bg-emerald-600/35'
                          : 'bg-amber-600/20 text-amber-200 hover:bg-amber-600/35'
                      }`}
                    >
                      {isOpen ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark resolved
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5" />
                          Reopen
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReport(rpt.id)}
                      className="ml-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-zinc-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 5: SETTINGS & TELEGRAM */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-6 sm:p-8 space-y-5 max-w-2xl"
        >
          <h2 className="text-xl font-semibold text-white">
            Telegram & store settings
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="set-tg" className="block text-xs font-medium text-zinc-300">
              Telegram channel URL
            </label>
            <input
              id="set-tg"
              type="url"
              value={tgUrl}
              onChange={(e) => setTgUrl(e.target.value)}
              placeholder="https://t.me/modapp60"
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-tg-label" className="block text-xs font-medium text-zinc-300">
              Telegram button label
            </label>
            <input
              id="set-tg-label"
              value={tgLabel}
              onChange={(e) => setTgLabel(e.target.value)}
              placeholder="Join MOD HUB on Telegram"
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-email" className="block text-xs font-medium text-zinc-300">
              Contact / DMCA email
            </label>
            <input
              id="set-email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              placeholder="contact@example.com"
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-ann" className="block text-xs font-medium text-zinc-300">
              Footer / store announcement
            </label>
            <textarea
              id="set-ann"
              rows={2}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-legal" className="block text-xs font-medium text-zinc-300">
              Legal & copyright disclaimer
            </label>
            <textarea
              id="set-legal"
              rows={4}
              value={legalNotice}
              onChange={(e) => setLegalNotice(e.target.value)}
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-3 rounded-xl bg-[#0D0D14] border border-white/[0.08] p-4 text-xs leading-relaxed text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showTgPopup}
              onChange={(e) => setShowTgPopup(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-violet-500"
            />
            <span>
              <span className="block font-semibold text-white">
                Show Telegram join popup for new visitors
              </span>
              <span className="block mt-0.5 text-zinc-400">
                Displays a dismissible popup inviting first-time visitors to join your Telegram channel.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[44px] rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 cursor-pointer"
          >
            {savingSettings ? 'Saving...' : 'Save settings'}
          </button>
        </form>
      )}
    </div>
  );
}
