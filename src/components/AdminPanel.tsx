import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {type FormEvent, useEffect, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Film,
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
import {AdminMoviesSection} from './AdminMoviesSection.tsx';
import {AppIcon} from './AppIcon.tsx';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  apps: ModApp[];
  settings: StoreSettings;
  onDataChanged: () => Promise<void>;
  onDownloadApp: (app: ModApp) => void;
}

type AdminTab = 'apps' | 'upload' | 'movies' | 'requests' | 'reports' | 'settings';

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
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [emailInput, setEmailInput] = useState(BOOTSTRAPPED_ADMIN_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');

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
  const [category, setCategory] = useState<AppCategory>('Trending Drama Apps');
  const [version, setVersion] = useState('1.0.0');
  const [minAndroid, setMinAndroid] = useState('Android 9.0+');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');
  const [mirrorDownloadUrl, setMirrorDownloadUrl] = useState('');
  const [sha256, setSha256] = useState('');
  const [iconUrlInput, setIconUrlInput] = useState('');
  const [iconDataUrl, setIconDataUrl] = useState('');
  const [iconFileName, setIconFileName] = useState('');
  const [screenshotDataUrls, setScreenshotDataUrls] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [modFeatures, setModFeatures] = useState('');
  const [changelog, setChangelog] = useState('');
  const [legalNote, setLegalNote] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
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
  const [showAnnBanner, setShowAnnBanner] = useState(
    Boolean(settings.showAnnouncementBanner),
  );
  const [annBannerText, setAnnBannerText] = useState(
    settings.announcementBannerText || '',
  );
  const [showSponsorBanner, setShowSponsorBanner] = useState(
    Boolean(settings.showSponsorBanner),
  );
  const [sponsorTitle, setSponsorTitle] = useState(
    settings.sponsorBannerTitle || '',
  );
  const [sponsorSubtitle, setSponsorSubtitle] = useState(
    settings.sponsorBannerSubtitle || '',
  );
  const [sponsorImageUrl, setSponsorImageUrl] = useState(
    settings.sponsorBannerImageUrl || '',
  );
  const [sponsorButtonLabel, setSponsorButtonLabel] = useState(
    settings.sponsorBannerButtonLabel || 'Check Offer',
  );
  const [sponsorUrl, setSponsorUrl] = useState(settings.sponsorBannerUrl || '');
  const [uploadingSponsorImg, setUploadingSponsorImg] = useState(false);
  const [showAdBanner, setShowAdBanner] = useState(
    Boolean(settings.showAdBanner),
  );
  const [adBannerKey, setAdBannerKey] = useState(settings.adBannerKey || '');
  const [adBannerScriptUrl, setAdBannerScriptUrl] = useState(
    settings.adBannerScriptUrl || '',
  );
  const [adBannerSize, setAdBannerSize] = useState<'320x50' | '300x250'>(
    settings.adBannerSize === '300x250' ? '300x250' : '320x50',
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setTgUrl(settings.telegramUrl);
    setTgLabel(settings.telegramLabel);
    setSupportEmail(settings.supportEmail);
    setAnnouncement(settings.announcementText);
    setLegalNotice(settings.legalNotice);
    setShowTgPopup(settings.showTelegramPopup !== false);
    setShowAnnBanner(Boolean(settings.showAnnouncementBanner));
    setAnnBannerText(settings.announcementBannerText || '');
    setShowSponsorBanner(Boolean(settings.showSponsorBanner));
    setSponsorTitle(settings.sponsorBannerTitle || '');
    setSponsorSubtitle(settings.sponsorBannerSubtitle || '');
    setSponsorImageUrl(settings.sponsorBannerImageUrl || '');
    setSponsorButtonLabel(settings.sponsorBannerButtonLabel || 'Check Offer');
    setSponsorUrl(settings.sponsorBannerUrl || '');
    setShowAdBanner(Boolean(settings.showAdBanner));
    setAdBannerKey(settings.adBannerKey || '');
    setAdBannerScriptUrl(settings.adBannerScriptUrl || '');
    setAdBannerSize(
      settings.adBannerSize === '300x250' ? '300x250' : '320x50',
    );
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

  const mapFirebaseAuthError = (err: unknown, fallback: string): string => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as {code: unknown}).code)
        : '';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password login is not enabled yet. In Firebase Console → Authentication → Sign-in method, turn ON "Email/Password", then try again.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Wrong password (or no password set yet for this Google account). Tap "Set / Forgot password" to create a password by email.';
    }
    if (code === 'auth/user-not-found') {
      return 'No password account found for this email. Switch to "Create account" or use "Set / Forgot password".';
    }
    if (code === 'auth/email-already-in-use') {
      return 'This email already exists — switch to "Sign in" and tap "Set / Forgot password" if needed.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a minute and try again.';
    }
    if (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user') {
      return 'Google Sign-In popup was blocked or closed. Use Email & Password above inside the APK!';
    }
    return formatReadableError(err, fallback);
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !passwordInput) {
      setAuthError('Please enter both your email and password.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setAuthNotice('Account created! Check your Gmail inbox and click the verification link, then tap "I verified".');
        }
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
      }
      setPasswordInput('');
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Sign-in failed.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async () => {
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = emailInput.trim();
    if (!cleanEmail) {
      setAuthError('Enter your email address first.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setAuthNotice(`Password link sent to ${cleanEmail}! Check your Gmail inbox (and Spam folder), set your password, then sign in right here inside the app.`);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Could not send password email.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);
    try {
      await sendEmailVerification(user);
      setAuthNotice(`Verification email sent to ${user.email}. Click the link in Gmail, then tap "I verified — refresh".`);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Could not send verification email.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      const ok = await checkIsAdminUser(auth.currentUser);
      setIsAdmin(ok);
      if (!auth.currentUser?.emailVerified) {
        setAuthError('Email is still not verified yet. Please click the link inside Gmail first.');
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Could not refresh status.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Google sign-in failed.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setAuthError('');
    setAuthNotice('');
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
    setCategory('Trending Drama Apps');
    setVersion('1.0.0');
    setMinAndroid('Android 9.0+');
    setFileSizeLabel('');
    setApkDownloadUrl('');
    setMirrorDownloadUrl('');
    setSha256('');
    setIconUrlInput('');
    setIconDataUrl('');
    setIconFileName('');
    setScreenshotDataUrls([]);
    setDescription('');
    setModFeatures('');
    setChangelog('');
    setLegalNote('');
    setReleaseDate('');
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
    setMirrorDownloadUrl(app.mirrorDownloadUrl || '');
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
    setReleaseDate(app.releaseDate || '');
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
      mirrorDownloadUrl,
      sha256,
      legalNote,
      releaseDate,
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
        setFeedback(`Published "${name}" permanently to ModFlix.`);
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
        storeName: 'ModFlix',
        telegramUrl: tgUrl,
        telegramLabel: tgLabel,
        supportEmail,
        announcementText: announcement,
        legalNotice,
        showTelegramPopup: showTgPopup,
        showAnnouncementBanner: showAnnBanner,
        announcementBannerText: annBannerText,
        showSponsorBanner,
        sponsorBannerTitle: sponsorTitle,
        sponsorBannerSubtitle: sponsorSubtitle,
        sponsorBannerImageUrl: sponsorImageUrl,
        sponsorBannerButtonLabel: sponsorButtonLabel,
        sponsorBannerUrl: sponsorUrl,
        showAdBanner,
        adBannerKey,
        adBannerScriptUrl,
        adBannerSize,
      });
      await onDataChanged();
      setFeedback('Store, Sponsor Banner & Auto Ads settings saved permanently.');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to save settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSponsorImageFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingSponsorImg(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 320, 140000);
      setSponsorImageUrl(dataUrl);
      setFeedback('Sponsor image ready. Tap "Save settings" to publish.');
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not process image.'));
    } finally {
      setUploadingSponsorImg(false);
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
      <div className="mx-auto max-w-md py-6 animate-enter">
        <div className="rounded-3xl bg-[#13131C] border border-white/[0.08] p-7 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Admin sign in
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Sign in directly inside the app using Email &amp; Password — works smoothly inside the Android APK without Chrome.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#0D0D14] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setAuthError('');
                setAuthNotice('');
              }}
              className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                authMode === 'signin'
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError('');
                setAuthNotice('');
              }}
              className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                authMode === 'signup'
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Create account
            </button>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-200">
              {authNotice}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-300">
                Admin email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                className="w-full min-h-[44px] rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-300">
                  Password
                </label>
                {authMode === 'signin' && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleResetPassword()}
                    className="text-[11px] font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                  >
                    Set / Forgot password?
                  </button>
                )}
              </div>
              <input
                id="admin-password"
                type="password"
                autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password (min 6 characters)"
                className="w-full min-h-[44px] rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {authBusy
                ? 'Please wait...'
                : authMode === 'signup'
                  ? 'Create admin account'
                  : 'Sign in inside app'}
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] text-zinc-500">
            <span className="h-px flex-1 bg-white/[0.08]" />
            <span>or in Chrome browser</span>
            <span className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleSignIn()}
            className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] disabled:opacity-60 transition-colors cursor-pointer"
          >
            Continue with Google
          </button>

          <p className="text-[11px] leading-relaxed text-zinc-500">
            First time using APK login? Tap <span className="text-zinc-300">Set / Forgot password?</span> once to create your app password via Gmail, then stay signed in permanently inside the APK.
          </p>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="mx-auto max-w-md py-8 animate-enter">
        <div className="rounded-3xl bg-[#13131C] border border-amber-500/30 p-8 space-y-5 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-white">Verify your email</h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Signed in as <span className="text-white">{user.email}</span>. Click the verification link sent to your Gmail inbox once to unlock full admin access.
          </p>
          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200">
              {authNotice}
            </div>
          )}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleRefreshVerification()}
              className="min-h-[44px] w-full rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 cursor-pointer"
            >
              I verified — refresh
            </button>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleResendVerification()}
              className="min-h-[42px] w-full rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
            >
              Send verification email again
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[40px] w-full text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Sign out
            </button>
          </div>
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
            ['movies', 'Movies (CinePulse)', Film],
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
            <div className="pt-2 space-y-1.5 border-t border-white/[0.08]">
              <label
                htmlFor="up-mirror-url"
                className="block text-xs font-medium text-zinc-200"
              >
                Backup / Mirror link (optional)
              </label>
              <input
                id="up-mirror-url"
                type="url"
                value={mirrorDownloadUrl}
                onChange={(e) => setMirrorDownloadUrl(e.target.value)}
                placeholder="https://www.mediafire.com/... or second Drive link"
                className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2 text-xs font-mono text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
              />
              <p className="text-[11px] text-zinc-400">
                Shown as a Backup Link button when Google Drive is slow or hits a limit.
              </p>
            </div>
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

          <div className="space-y-1.5 max-w-xs">
            <label htmlFor="up-release" className="block text-xs font-medium text-zinc-300">
              Release date (optional — movie / app)
            </label>
            <input
              id="up-release"
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm font-mono text-white border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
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
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs tabular-nums text-amber-300">
                      {req.upvoteCount || 0} votes
                    </span>
                    <span className="text-xs font-medium capitalize text-violet-300">
                      {req.status}
                    </span>
                  </div>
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
              placeholder="Join ModFlix on Telegram"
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

          <div className="rounded-xl bg-[#0D0D14] border border-violet-500/25 p-4 space-y-3">
            <label className="flex items-start gap-3 text-xs leading-relaxed text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showAnnBanner}
                onChange={(e) => setShowAnnBanner(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-violet-500"
              />
              <span>
                <span className="block font-semibold text-white">
                  Show Top Announcement Banner on Home screen
                </span>
                <span className="block mt-0.5 text-zinc-400">
                  Highlight upcoming releases or notices right at the top of the store.
                </span>
              </span>
            </label>
            <input
              id="set-ann-banner"
              maxLength={160}
              value={annBannerText}
              onChange={(e) => setAnnBannerText(e.target.value)}
              placeholder="e.g., Story TV v1.1 coming tonight! Stay tuned."
              className="w-full rounded-xl bg-[#13131C] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-[#0D0D14] border border-amber-500/30 p-4 space-y-3.5">
            <label className="flex items-start gap-3 text-xs leading-relaxed text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showSponsorBanner}
                onChange={(e) => setShowSponsorBanner(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-amber-500"
              />
              <span>
                <span className="block font-semibold text-amber-200">
                  Sponsor / Promo Banner (Monetization ON / OFF)
                </span>
                <span className="block mt-0.5 text-zinc-400">
                  Show a clean Sponsored card on the Home screen for affiliate offers, paid promotions, or partner channels.
                </span>
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="sp-title" className="block text-[11px] font-medium text-zinc-400">
                  Banner title
                </label>
                <input
                  id="sp-title"
                  maxLength={80}
                  value={sponsorTitle}
                  onChange={(e) => setSponsorTitle(e.target.value)}
                  placeholder="e.g., Best Budget Gaming Earbuds"
                  className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sp-btn" className="block text-[11px] font-medium text-zinc-400">
                  Button label
                </label>
                <input
                  id="sp-btn"
                  maxLength={32}
                  value={sponsorButtonLabel}
                  onChange={(e) => setSponsorButtonLabel(e.target.value)}
                  placeholder="Check Offer"
                  className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="sp-sub" className="block text-[11px] font-medium text-zinc-400">
                Short description
              </label>
              <input
                id="sp-sub"
                maxLength={160}
                value={sponsorSubtitle}
                onChange={(e) => setSponsorSubtitle(e.target.value)}
                placeholder="e.g., Flat 40% off on Amazon today"
                className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sp-url" className="block text-[11px] font-medium text-zinc-400">
                Offer / Sponsor link (https://)
              </label>
              <input
                id="sp-url"
                type="url"
                maxLength={500}
                value={sponsorUrl}
                onChange={(e) => setSponsorUrl(e.target.value)}
                placeholder="https://amzn.to/..."
                className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-sm font-mono text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="sp-img" className="block text-[11px] font-medium text-zinc-400">
                Logo / Thumbnail image (optional)
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {sponsorImageUrl && (
                  <img
                    src={sponsorImageUrl}
                    alt="Sponsor preview"
                    className="h-11 w-11 rounded-xl object-cover border border-white/[0.12] shrink-0"
                  />
                )}
                <input
                  id="sp-img"
                  value={sponsorImageUrl}
                  onChange={(e) => setSponsorImageUrl(e.target.value)}
                  placeholder="https://... or upload"
                  className="flex-1 min-w-[160px] rounded-xl bg-[#13131C] px-3 py-2 text-xs text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-amber-500 focus:outline-none"
                />
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] px-3 py-2 text-xs font-medium text-zinc-200 cursor-pointer shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingSponsorImg ? 'Loading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleSponsorImageFile(file);
                    }}
                  />
                </label>
                {sponsorImageUrl && (
                  <button
                    type="button"
                    onClick={() => setSponsorImageUrl('')}
                    className="text-xs text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0D0D14] border border-emerald-500/30 p-4 space-y-3.5">
            <label className="flex items-start gap-3 text-xs leading-relaxed text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showAdBanner}
                onChange={(e) => setShowAdBanner(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-emerald-500"
              />
              <span>
                <span className="block font-semibold text-emerald-200">
                  Automatic Banner Ads (Adsterra — Works with any user count)
                </span>
                <span className="block mt-0.5 text-zinc-400">
                  No 1,000-user minimum! Runs inside a safe isolated frame on Home &amp; Movies with zero pop-ups.
                </span>
              </span>
            </label>

            <div className="rounded-lg bg-[#13131C] border border-white/[0.06] px-3 py-2 text-[11px] leading-relaxed text-zinc-400">
              1. Sign up free at <span className="text-zinc-200 font-medium">adsterra.com</span> → add <span className="font-mono text-zinc-200">mod-hub-x4lu.onrender.com</span><br />
              2. Create a <span className="text-zinc-200 font-medium">Banner 320×50</span> ad unit → copy the <span className="font-mono text-emerald-300">key</span> and <span className="font-mono text-emerald-300">https://.../invoke.js</span> URL below.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ad-key" className="block text-[11px] font-medium text-zinc-400">
                  Ad Unit Key
                </label>
                <input
                  id="ad-key"
                  maxLength={64}
                  value={adBannerKey}
                  onChange={(e) => setAdBannerKey(e.target.value)}
                  placeholder="e.g., a1b2c3d4e5f6g7h8"
                  className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-size" className="block text-[11px] font-medium text-zinc-400">
                  Banner Size
                </label>
                <select
                  id="ad-size"
                  value={adBannerSize}
                  onChange={(e) =>
                    setAdBannerSize(
                      e.target.value === '300x250' ? '300x250' : '320x50',
                    )
                  }
                  className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-xs text-white border border-white/[0.1] focus:border-emerald-500 focus:outline-none"
                >
                  <option value="320x50">320×50 (Mobile strip — Recommended)</option>
                  <option value="300x250">300×250 (Medium rectangle)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ad-script" className="block text-[11px] font-medium text-zinc-400">
                Ad Script URL (https://.../invoke.js)
              </label>
              <input
                id="ad-script"
                type="url"
                maxLength={400}
                value={adBannerScriptUrl}
                onChange={(e) => setAdBannerScriptUrl(e.target.value)}
                placeholder="https://www.highperformanceformat.com/.../invoke.js"
                className="w-full rounded-xl bg-[#13131C] px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-emerald-500 focus:outline-none"
              />
            </div>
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

      {/* TAB 6: MOVIES & TRAILERS (CinePulse removable module) */}
      {tab === 'movies' && (
        <AdminMoviesSection
          user={user}
          onFeedback={(msg) => setFeedback(msg)}
          onError={(msg) => setErrorMsg(msg)}
        />
      )}
    </div>
  );
}
