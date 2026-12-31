import {Send, X} from 'lucide-react';
import {safeExternalHref} from '../lib/format.ts';

interface TelegramPopupModalProps {
  telegramUrl: string;
  telegramLabel: string;
  onDismiss: () => void;
}

export function TelegramPopupModal({
  telegramUrl,
  telegramLabel,
  onDismiss,
}: TelegramPopupModalProps) {
  const href = safeExternalHref(telegramUrl);
  if (!href) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tg-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-5 animate-enter"
      onClick={onDismiss}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl bg-[#13131C] border border-violet-500/35 p-7 text-center space-y-5 shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close Telegram popup"
          onClick={onDismiss}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/20 border border-violet-500/30 text-violet-300">
          <Send className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h2 id="tg-popup-title" className="text-xl font-bold text-white">
            Join us on Telegram
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Get instant alerts for new MOD APK releases, version updates, and request approvals directly on Telegram.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onDismiss}
            className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 active:scale-[0.98] transition-all"
          >
            <Send className="h-4 w-4" />
            {telegramLabel || 'Join Telegram Channel'}
          </a>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full min-h-[40px] rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
