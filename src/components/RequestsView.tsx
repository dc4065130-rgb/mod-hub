import {signInWithPopup, type User} from 'firebase/auth';
import {type FormEvent, useEffect, useState} from 'react';
import {CheckCircle2, Clock, LogIn, Send, ThumbsUp, XCircle} from 'lucide-react';
import {
  APP_CATEGORIES,
  type AppCategory,
  type AppRequest,
  type RequestStatus,
} from '../../shared/types.ts';
import {auth, googleProvider} from '../lib/firebase.ts';
import {
  fetchPublicRequests,
  fetchUserUpvotedRequestIds,
  submitAppRequest,
  toggleRequestUpvote,
} from '../lib/firestoreStore.ts';
import {formatRelativeDate} from '../lib/format.ts';

interface RequestsViewProps {
  user: User | null;
  authReady: boolean;
  onSubmitted: () => void;
}

const STATUS_META: Record<
  RequestStatus,
  {label: string; textClass: string}
> = {
  pending: {label: 'Pending review', textClass: 'text-amber-300'},
  approved: {label: 'Approved', textClass: 'text-violet-300'},
  completed: {label: 'Completed', textClass: 'text-emerald-300'},
  rejected: {label: 'Declined', textClass: 'text-rose-300'},
};

export function RequestsView({user, authReady, onSubmitted}: RequestsViewProps) {
  const [requests, setRequests] = useState<AppRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState<'votes' | 'newest'>('votes');
  const [upvotedIds, setUpvotedIds] = useState<string[]>([]);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [voteNotice, setVoteNotice] = useState('');

  const [appName, setAppName] = useState('');
  const [category, setCategory] = useState<AppCategory>('Games MOD APK');
  const [requestedVersion, setRequestedVersion] = useState('');
  const [details, setDetails] = useState('');
  const [contactHandle, setContactHandle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');

  const loadRequests = async () => {
    try {
      setLoading(true);
      const list = await fetchPublicRequests();
      setRequests(list);
      setError('');
      if (user && user.emailVerified) {
        const voted = await fetchUserUpvotedRequestIds(
          user,
          list.map((r) => r.id),
        );
        setUpvotedIds(voted);
      } else {
        setUpvotedIds([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRequests();
  }, [user?.uid, user?.emailVerified]);

  const handleToggleVote = async (req: AppRequest) => {
    setVoteNotice('');
    let activeUser = user;
    if (!activeUser) {
      try {
        setVotingId(req.id);
        const cred = await signInWithPopup(auth, googleProvider);
        activeUser = cred.user;
      } catch {
        setVoteNotice(
          'Sign in first to upvote (in APK, sign in once via Admin Panel).',
        );
        setVotingId(null);
        return;
      }
    }
    if (!activeUser.emailVerified) {
      setVoteNotice('Please verify your email before upvoting requests.');
      setVotingId(null);
      return;
    }

    const alreadyVoted = upvotedIds.includes(req.id);
    setVotingId(req.id);
    setUpvotedIds((prev) =>
      alreadyVoted ? prev.filter((id) => id !== req.id) : [...prev, req.id],
    );
    setRequests((prev) =>
      prev.map((item) =>
        item.id === req.id
          ? {
              ...item,
              upvoteCount: Math.max(
                0,
                (item.upvoteCount || 0) + (alreadyVoted ? -1 : 1),
              ),
            }
          : item,
      ),
    );
    try {
      await toggleRequestUpvote(req.id, activeUser, alreadyVoted);
    } catch {
      // Revert optimistic update on failure
      setUpvotedIds((prev) =>
        alreadyVoted ? [...prev, req.id] : prev.filter((id) => id !== req.id),
      );
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? {
                ...item,
                upvoteCount: Math.max(
                  0,
                  (item.upvoteCount || 0) + (alreadyVoted ? 1 : -1),
                ),
              }
            : item,
        ),
      );
      setVoteNotice('Could not save vote right now. Please try again.');
    } finally {
      setVotingId(null);
    }
  };

  const sortedRequests = [...requests].sort((a, b) => {
    if (sortBy === 'votes') {
      const diff = (b.upvoteCount || 0) - (a.upvoteCount || 0);
      if (diff !== 0) return diff;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const handleGoogleSignIn = async () => {
    setSubmitError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Google sign-in failed.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setSubmitError('Please sign in with Google to submit a request.');
      return;
    }
    setSubmitError('');
    setSubmitSuccess('');
    setSubmitting(true);
    try {
      const created = await submitAppRequest(user, {
        appName,
        category,
        requestedVersion: requestedVersion || 'Latest',
        details,
        contactHandle,
      });
      setRequests((prev) => [created, ...prev]);
      setAppName('');
      setRequestedVersion('');
      setDetails('');
      setContactHandle('');
      setSubmitSuccess(
        `Request for "${created.appName}" submitted and saved permanently.`,
      );
      onSubmitted();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not submit request.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-10 animate-enter">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Request a MOD APK
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400 max-w-2xl">
          Looking for an open-source build, homebrew tool, or authorized community update? Submit a request and track moderation status live.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-[#13131C] border border-white/[0.07] p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">Submit a request</h2>

          {!authReady ? (
            <div className="rounded-xl bg-[#0D0D14] p-4 text-xs text-zinc-400">
              Checking sign-in status...
            </div>
          ) : !user ? (
            <div className="rounded-xl bg-[#0D0D14] border border-white/[0.08] p-4 space-y-3">
              <p className="text-xs leading-relaxed text-zinc-400">
                Sign in with Google to submit a new request and protect the queue from spam. Browsing the queue is always public.
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleGoogleSignIn()}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="req-name" className="block text-xs font-medium text-zinc-300">
                  App name *
                </label>
                <input
                  id="req-name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="e.g., PixelCanvas OSS"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="req-cat" className="block text-xs font-medium text-zinc-300">
                    Category
                  </label>
                  <select
                    id="req-cat"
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
                  <label htmlFor="req-ver" className="block text-xs font-medium text-zinc-300">
                    Target version
                  </label>
                  <input
                    id="req-ver"
                    maxLength={40}
                    value={requestedVersion}
                    onChange={(e) => setRequestedVersion(e.target.value)}
                    placeholder="e.g., 2.4.0 or Latest"
                    className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="req-details" className="block text-xs font-medium text-zinc-300">
                  Requested features & details *
                </label>
                <textarea
                  id="req-details"
                  required
                  minLength={8}
                  maxLength={1000}
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the open-source license, link to source repository, or features you are looking for..."
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-violet-500 focus:outline-none resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="req-contact" className="block text-xs font-medium text-zinc-300">
                  Telegram handle (optional, private to admin)
                </label>
                <input
                  id="req-contact"
                  maxLength={60}
                  value={contactHandle}
                  onChange={(e) => setContactHandle(e.target.value)}
                  placeholder="@username"
                  className="w-full rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 border border-white/[0.1] focus:border-violet-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit request'}
              </button>
            </>
          )}

          {submitError && (
            <p className="text-xs text-rose-300">{submitError}</p>
          )}
          {submitSuccess && (
            <p className="text-xs text-emerald-300">{submitSuccess}</p>
          )}

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Requests for pirated software, cracked paid licenses, or copyrighted APKs without distribution rights will be declined.
          </p>
        </form>

        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">
              Community request status ({requests.length})
            </h2>
            <select
              aria-label="Sort requests"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'votes' | 'newest')}
              className="min-h-[36px] rounded-xl bg-[#13131C] px-3 py-1.5 text-xs font-medium text-zinc-200 border border-white/[0.08] focus:border-violet-500 focus:outline-none cursor-pointer"
            >
              <option value="votes">Most Voted</option>
              <option value="newest">Newest</option>
            </select>
          </div>

          {voteNotice && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2 text-xs text-amber-200">
              {voteNotice}
            </div>
          )}

          {loading ? (
            <div className="space-y-3" aria-label="Loading request queue">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-[#13131C] border border-white/[0.06] skeleton-shimmer"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-[#13131C] border border-rose-500/30 p-6 text-sm text-rose-200">
              {error}
            </div>
          ) : sortedRequests.length > 0 ? (
            <div className="space-y-3">
              {sortedRequests.map((req) => {
                const meta = STATUS_META[req.status];
                const isUpvoted = upvotedIds.includes(req.id);
                const votes = req.upvoteCount || 0;
                const StatusIcon =
                  req.status === 'completed' || req.status === 'approved'
                    ? CheckCircle2
                    : req.status === 'rejected'
                      ? XCircle
                      : Clock;
                return (
                  <article
                    key={req.id}
                    className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white">
                          {req.appName}
                        </h3>
                        <div className="mt-0.5 text-xs text-zinc-500">
                          {req.category} · v{req.requestedVersion} · {formatRelativeDate(req.createdAt)}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.textClass}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" />
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-300">
                      {req.details}
                    </p>
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        disabled={votingId === req.id}
                        onClick={() => void handleToggleVote(req)}
                        aria-label={`Upvote ${req.appName}`}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60 cursor-pointer ${
                          isUpvoted
                            ? 'bg-violet-600/25 border-violet-500/50 text-violet-100'
                            : 'bg-[#0D0D14] border-white/[0.08] text-zinc-300 hover:border-violet-500/35 hover:text-white'
                        }`}
                      >
                        <ThumbsUp
                          className={`h-3.5 w-3.5 ${isUpvoted ? 'fill-current' : ''}`}
                        />
                        <span className="font-mono tabular-nums">{votes}</span>
                        <span>{isUpvoted ? 'Voted' : 'Upvote'}</span>
                      </button>
                    </div>
                    {req.adminNote && (
                      <div className="rounded-xl bg-[#0D0D14] px-3.5 py-2.5 text-xs text-zinc-300">
                        <span className="font-medium text-violet-300">Admin note: </span>
                        {req.adminNote}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-10 text-center text-sm text-zinc-400">
              No requests submitted yet. Be the first to suggest an app.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
