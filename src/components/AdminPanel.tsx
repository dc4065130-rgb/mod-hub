import {type FormEvent, useEffect, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Settings,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  APP_CATEGORIES,
  type AdminStatus,
  type AppCategory,
  type AppRequest,
  type ModApp,
  type RequestStatus,
  type StoreSettings,
} from '../../shared/types.ts';
import {api} from '../lib/api.ts';
import {formatDownloadCount, formatShortDate} from '../lib/format.ts';
import {AppIcon} from './AppIcon.tsx';

interface AdminPanelProps {
  token: string | null;
  onTokenChange: (token: string | null) => void;
  apps: ModApp[];
  settings: StoreSettings;
  onDataChanged: () => Promise<void>;
  onDownloadApp: (app: ModApp) => void;
}

type AdminTab = 'apps' | 'upload' | 'requests' | 'settings';

export function AdminPanel({
  token,
  onTokenChange,
  apps,
  settings,
  onDataChanged,
  onDownloadApp,
}: AdminPanelProps) {
  const [authStatus, setAuthStatus] = useState<AdminStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<AdminTab>(() => (apps.length === 0 ? 'upload' : 'apps'));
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
  const [description, setDescription] = useState('');
  const [modFeatures, setModFeatures] = useState('');
  const [changelog, setChangelog] = useState('');
  const [legalNote, setLegalNote] = useState('');
  const [isTrending, setIsTrending] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [legalConfirmed, setLegalConfirmed] = useState(false);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [screenshotFiles, setScreenshotFiles] = useState<FileList | null>(null);
  const [savingApp, setSavingApp] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Admin Requests State
  const [adminRequests, setAdminRequests] = useState<AppRequest[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Settings State
  const [tgUrl, setTgUrl] = useState(settings.telegramUrl);
  const [tgLabel, setTgLabel] = useState(settings.telegramLabel);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [announcement, setAnnouncement] = useState(settings.announcementText);
  const [legalNotice, setLegalNotice] = useState(settings.legalNotice);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setTgUrl(settings.telegramUrl);
    setTgLabel(settings.telegramLabel);
    setSupportEmail(settings.supportEmail);
    setAnnouncement(settings.announcementText);
    setLegalNotice(settings.legalNotice);
  }, [settings]);

  const checkAuth = async (activeToken: string | null) => {
    try {
      setAuthLoading(true);
      const st = await api.adminStatus(activeToken);
      setAuthStatus(st);
      if (!st.authenticated && activeToken) {
        onTokenChange(null);
      }
    } catch {
      setAuthStatus({source: 'unconfigured', authenticated: false});
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    void checkAuth(token);
  }, []);

  const fetchAdminRequests = async (activeToken: string) => {
    try {
      const list = await api.adminListRequests(activeToken);
      setAdminRequests(list);
      const drafts: Record<string, string> = {};
      for (const r of list) drafts[r.id] = r.adminNote || '';
      setNoteDrafts(drafts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load requests.');
    }
  };

  useEffect(() => {
    if (token && authStatus?.authenticated) {
      void fetchAdminRequests(token);
    }
  }, [token, authStatus?.authenticated]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDeveloper('');
    setPackageName('');
    setCategory('Games MOD APK');
    setVersion('1.0.0');
    setMinAndroid('Android 9.0+');
    setFileSizeLabel('');
    setDescription('');
    setModFeatures('');
    setChangelog('');
    setLegalNote('');
    setIsTrending(false);
    setIsFeatured(false);
    setLegalConfirmed(false);
    setApkFile(null);
    setIconFile(null);
    setScreenshotFiles(null);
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
    setDescription(app.description);
    setModFeatures(app.modFeatures.join('\n'));
    setChangelog(app.changelog);
    setLegalNote(app.legalNote);
    setIsTrending(app.isTrending);
    setIsFeatured(app.isFeatured);
    setLegalConfirmed(false);
    setApkFile(null);
    setIconFile(null);
    setScreenshotFiles(null);
    setFeedback('');
    setErrorMsg('');
    setTab('upload');
  };

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (password.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await api.adminBootstrap(password);
      onTokenChange(res.token);
      setAuthStatus({source: res.source, authenticated: true});
      setPassword('');
      setConfirmPassword('');
      setFeedback('Admin password configured and signed in securely.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await api.adminLogin(password);
      onTokenChange(res.token);
      setAuthStatus({source: res.source, authenticated: true});
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid password.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await api.adminLogout(token);
    onTokenChange(null);
    setAuthStatus((prev) => (prev ? {...prev, authenticated: false} : null));
    setAdminRequests([]);
  };

  const handleSubmitApp = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrorMsg('');
    setFeedback('');

    if ((!editingId || apkFile) && !legalConfirmed) {
      setErrorMsg('Please confirm the APK is legally distributable before publishing.');
      return;
    }
    if (!editingId && !apkFile) {
      setErrorMsg('Please attach a valid .apk file to publish a new app.');
      return;
    }

    const fd = new FormData();
    fd.append('name', name);
    fd.append('developer', developer || 'Community Release');
    fd.append('packageName', packageName);
    fd.append('category', category);
    fd.append('version', version);
    fd.append('minAndroid', minAndroid);
    if (fileSizeLabel.trim()) fd.append('fileSizeLabel', fileSizeLabel.trim());
    fd.append('description', description);
    fd.append('modFeatures', modFeatures);
    fd.append('changelog', changelog || 'Release published on MOD HUB.');
    fd.append(
      'legalNote',
      legalNote || 'Confirmed open-source, homebrew, or developer-authorized package.',
    );
    fd.append('isTrending', String(isTrending));
    fd.append('isFeatured', String(isFeatured));
    fd.append('legalConfirmed', String(legalConfirmed));
    if (apkFile) fd.append('apk', apkFile);
    if (iconFile) fd.append('icon', iconFile);
    if (screenshotFiles) {
      for (const file of Array.from(screenshotFiles).slice(0, 6)) {
        fd.append('screenshots', file);
      }
    }

    setSavingApp(true);
    try {
      if (editingId) {
        await api.adminUpdateApp(token, editingId, fd);
        setFeedback(`Updated "${name}" successfully.`);
      } else {
        await api.adminCreateApp(token, fd);
        setFeedback(`Published "${name}" to MOD HUB and sent update entry.`);
      }
      await onDataChanged();
      resetForm();
      setTab('apps');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save app.');
    } finally {
      setSavingApp(false);
    }
  };

  const handleDeleteApp = async (id: string) => {
    if (!token) return;
    setErrorMsg('');
    setFeedback('');
    try {
      await api.adminDeleteApp(token, id);
      setConfirmDeleteId(null);
      await onDataChanged();
      setFeedback('App and stored APK removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete app.');
    }
  };

  const handleUpdateRequest = async (id: string, status: RequestStatus) => {
    if (!token) return;
    setErrorMsg('');
    try {
      const updated = await api.adminUpdateRequest(
        token,
        id,
        status,
        noteDrafts[id] || '',
      );
      setAdminRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r)),
      );
      await onDataChanged();
      setFeedback(`Request marked as ${status}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update request.');
    }
  };

  const handleDeleteRequest = async (id: string) => {
    if (!token) return;
    try {
      await api.adminDeleteRequest(token, id);
      setAdminRequests((prev) => prev.filter((r) => r.id !== id));
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove request.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await api.adminSaveSettings(token, {
        telegramUrl: tgUrl,
        telegramLabel: tgLabel,
        supportEmail,
        announcementText: announcement,
        legalNotice,
      });
      await onDataChanged();
      setFeedback('Store and Telegram settings updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (authLoading) {
    return (
      <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-12 text-center text-sm text-zinc-400">
        Verifying admin session...
      </div>
    );
  }

  if (!authStatus?.authenticated || !token) {
    const isFirstRun = authStatus?.source === 'unconfigured';
    return (
      <div className="mx-auto max-w-md py-8 animate-enter">
        <div className="rounded-3xl bg-[#13131C] border border-white/[0.08] p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {isFirstRun ? 'Claim admin access' : 'Admin sign in'}
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              {isFirstRun
                ? 'First-run setup: create a strong admin password (stored hashed server-side) to unlock APK uploads, requests, and Telegram settings.'
                : authStatus?.source === 'env'
                  ? 'Sign in with your ADMIN_PASSWORD (set in Settings → Secrets) to open the Upload APK form, manage apps, and update Telegram settings.'
                  : 'Sign in with your admin password to open the Upload APK form, manage apps, and update Telegram settings.'}
            </p>
          </div>

          <form
            onSubmit={isFirstRun ? handleBootstrap : handleLogin}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-zinc-300"
              >
                {isFirstRun ? 'New admin password (min 8 chars)' : 'Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={isFirstRun ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isFirstRun ? 'new-password' : 'current-password'}
                placeholder="••••••••••••"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-3 text-sm text-white placeholder:text-zinc-600 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            {isFirstRun && (
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Confirm password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="••••••••••••"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-3 text-sm text-white placeholder:text-zinc-600 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-rose-300">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="flex w-full min-h-[44px] items-center justify-center rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'Verifying...'
                : isFirstRun
                  ? 'Set password & enter panel'
                  : 'Sign in'}
            </button>
          </form>

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Admin sessions remain strictly in memory and clear on reload or sign out. You can also set{' '}
            <span className="font-mono text-zinc-400">ADMIN_PASSWORD</span> in server environment secrets.
          </p>
        </div>
      </div>
    );
  }

  const pendingCount = adminRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-8 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Admin panel
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Upload legally distributable APKs, publish version updates, moderate user requests, and configure Telegram.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setTab('upload');
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload APK
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#13131C] p-1 border border-white/[0.06] w-fit max-w-full">
        <button
          type="button"
          onClick={() => setTab('apps')}
          className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'apps' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Manage apps ({apps.length})
        </button>
        <button
          type="button"
          onClick={() => {
            if (!editingId) resetForm();
            setTab('upload');
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'upload' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          {editingId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {editingId ? 'Edit app' : 'Upload APK'}
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'requests' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Requests ({pendingCount} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'settings' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Settings className="h-3.5 w-3.5" />
          Settings
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-3 text-xs text-emerald-200">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: MANAGE APPS */}
      {tab === 'apps' && (
        apps.length === 0 ? (
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-10 text-center space-y-4">
            <Upload className="mx-auto h-8 w-8 text-violet-400" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-white">No apps uploaded yet</p>
              <p className="text-sm text-zinc-400">
                Publish your first Android MOD APK to make it live on the store.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setTab('upload');
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Upload first APK
            </button>
          </div>
        ) : (
        <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] divide-y divide-white/[0.06]">
          {apps.map((app) => (
            <div
              key={app.id}
              className="flex flex-col sm:flex-row sm:items-center gap-4 p-4"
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
                  <div className="truncate font-semibold text-sm text-white">
                    {app.name}
                    {app.isFeatured ? ' · Featured' : ''}
                    {app.isTrending ? ' · Trending' : ''}
                  </div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-zinc-400">
                    {app.category} · v{app.version} · {app.fileSizeLabel} · {formatDownloadCount(app.downloads)} dl · {formatShortDate(app.updatedAt)}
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
                  Test
                </button>
                <button
                  type="button"
                  onClick={() => startEditApp(app)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-violet-500/40 hover:text-violet-200 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                {confirmDeleteId === app.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteApp(app.id)}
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
        )
      )}

      {/* TAB 2: UPLOAD / EDIT APK */}
      {tab === 'upload' && (
        <form
          onSubmit={handleSubmitApp}
          className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-white">
              {editingId ? 'Edit app / push version update' : 'Publish new MOD APK'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
              >
                Switch to new upload
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="up-name" className="block text-xs font-medium text-zinc-300">
                App name *
              </label>
              <input
                id="up-name"
                required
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
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.0"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="up-size" className="block text-xs font-medium text-zinc-300">
                  Size label (auto if blank)
                </label>
                <input
                  id="up-size"
                  value={fileSizeLabel}
                  onChange={(e) => setFileSizeLabel(e.target.value)}
                  placeholder="Auto"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="up-android" className="block text-xs font-medium text-zinc-300">
                  Min Android
                </label>
                <input
                  id="up-android"
                  value={minAndroid}
                  onChange={(e) => setMinAndroid(e.target.value)}
                  placeholder="Android 9.0+"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* File Uploads */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="rounded-xl border border-dashed border-white/[0.16] bg-[#0D0D14] p-4 flex flex-col gap-2 cursor-pointer hover:border-violet-500/50 transition-colors">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Upload className="h-4 w-4 text-violet-400" />
                APK file {editingId ? '(optional update)' : '*'}
              </div>
              <span className="truncate text-[11px] text-zinc-400">
                {apkFile ? `${apkFile.name} (${(apkFile.size / 1024).toFixed(1)} KB)` : 'Select .apk archive'}
              </span>
              <input
                type="file"
                accept=".apk"
                className="sr-only"
                onChange={(e) => setApkFile(e.target.files?.[0] || null)}
              />
            </label>

            <label className="rounded-xl border border-dashed border-white/[0.16] bg-[#0D0D14] p-4 flex flex-col gap-2 cursor-pointer hover:border-violet-500/50 transition-colors">
              <div className="text-xs font-semibold text-white">App icon (PNG/JPG/WebP)</div>
              <span className="truncate text-[11px] text-zinc-400">
                {iconFile ? iconFile.name : 'Optional square icon'}
              </span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                className="sr-only"
                onChange={(e) => setIconFile(e.target.files?.[0] || null)}
              />
            </label>

            <label className="rounded-xl border border-dashed border-white/[0.16] bg-[#0D0D14] p-4 flex flex-col gap-2 cursor-pointer hover:border-violet-500/50 transition-colors">
              <div className="text-xs font-semibold text-white">Screenshots (up to 6)</div>
              <span className="truncate text-[11px] text-zinc-400">
                {screenshotFiles && screenshotFiles.length > 0
                  ? `${screenshotFiles.length} image(s) selected`
                  : 'Optional preview shots'}
              </span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                multiple
                className="sr-only"
                onChange={(e) => setScreenshotFiles(e.target.files)}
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
                rows={4}
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="What changed in this version? Changing version automatically notifies the Updates feed."
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="up-legal" className="block text-xs font-medium text-zinc-300">
              License / distribution note
            </label>
            <input
              id="up-legal"
              value={legalNote}
              onChange={(e) => setLegalNote(e.target.value)}
              placeholder="e.g., Apache-2.0 open-source release or author-authorized community build."
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-zinc-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              Show in Trending
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              Set as Hero Featured release
            </label>
          </div>

          <label className="flex items-start gap-3 rounded-xl bg-[#0D0D14] border border-white/[0.08] p-4 text-xs leading-relaxed text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={legalConfirmed}
              onChange={(e) => setLegalConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-violet-600 shrink-0"
            />
            <span>
              I confirm this APK package is legally distributable (open-source, homebrew, or developer-authorized) and does not infringe copyright or bypass paid app licensing.
            </span>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={savingApp}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {savingApp
                ? 'Uploading...'
                : editingId
                  ? 'Save changes & publish update'
                  : 'Publish APK'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setTab('apps');
              }}
              className="min-h-[44px] rounded-xl border border-white/[0.1] px-5 py-2.5 text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: MODERATE REQUESTS */}
      {tab === 'requests' && (
        <div className="space-y-4">
          {adminRequests.length > 0 ? (
            adminRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-semibold text-white">
                      {req.appName}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400">
                      {req.category} · v{req.requestedVersion} · {formatShortDate(req.createdAt)}
                      {req.contactHandle ? ` · Contact: ${req.contactHandle}` : ''}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 capitalize">
                    {req.status === 'completed' || req.status === 'approved' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : req.status === 'rejected' ? (
                      <XCircle className="h-3.5 w-3.5 text-rose-300" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    {req.status}
                  </span>
                </div>

                <p className="text-sm text-zinc-300">{req.details}</p>

                <input
                  type="text"
                  value={noteDrafts[req.id] ?? ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({...prev, [req.id]: e.target.value}))
                  }
                  placeholder="Optional admin note shown to users (e.g., Published v2.1 now)..."
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2 text-xs text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateRequest(req.id, 'approved')}
                    className="min-h-[36px] rounded-lg bg-violet-600/20 border border-violet-500/35 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/35 cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateRequest(req.id, 'completed')}
                    className="min-h-[36px] rounded-lg bg-emerald-600/20 border border-emerald-500/35 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-600/35 cursor-pointer"
                  >
                    Mark completed
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateRequest(req.id, 'rejected')}
                    className="min-h-[36px] rounded-lg bg-rose-600/20 border border-rose-500/35 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-600/35 cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(req.id)}
                    className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-10 text-center text-sm text-zinc-400">
              No user requests yet.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SETTINGS & TELEGRAM */}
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
              placeholder="https://t.me/your_channel_name"
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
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
              Support / takedown email
            </label>
            <input
              id="set-email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-announce" className="block text-xs font-medium text-zinc-300">
              Footer announcement
            </label>
            <input
              id="set-announce"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-legal" className="block text-xs font-medium text-zinc-300">
              Legal distribution disclaimer
            </label>
            <textarea
              id="set-legal"
              rows={3}
              value={legalNotice}
              onChange={(e) => setLegalNotice(e.target.value)}
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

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
