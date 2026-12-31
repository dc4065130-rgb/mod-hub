import type {StoreSettings} from '../../shared/types.ts';

interface LegalViewProps {
  settings: StoreSettings;
}

export function LegalView({settings}: LegalViewProps) {
  return (
    <div className="max-w-3xl space-y-10 animate-enter">
      <div className="space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          Privacy Policy & Disclaimer
        </h1>
        <p className="text-sm text-zinc-400">
          Last updated December 2026 · Applies to all users and administrators of {settings.storeName}.
        </p>
      </div>

      <section className="space-y-3 border-t border-white/[0.06] pt-6">
        <h2 className="text-xl font-semibold text-white">
          Legal Distribution & Copyright Policy
        </h2>
        <p className="text-[15px] leading-relaxed text-zinc-300">
          {settings.legalNotice}
        </p>
        <p className="text-[15px] leading-relaxed text-zinc-300">
          Every administrator upload requires explicit attestation confirming that the package is either open-source (under an applicable permissive or copyleft license), original homebrew software, or explicitly authorized for redistribution by the copyright holder. Packages designed to bypass paid licensing, DRM, or infringe third-party intellectual property are strictly prohibited.
        </p>
      </section>

      <section className="space-y-3 border-t border-white/[0.06] pt-6">
        <h2 className="text-xl font-semibold text-white">
          Privacy & Local Storage
        </h2>
        <p className="text-[15px] leading-relaxed text-zinc-300">
          {settings.storeName} does not require visitors to register an account or share personal credentials to browse or download APK files. Your saved favorites, download history, and update read state are stored locally in your browser via <span className="font-mono text-zinc-200">localStorage</span> and are never uploaded to third-party advertising networks.
        </p>
        <p className="text-[15px] leading-relaxed text-zinc-300">
          When you submit a public app request, the app name, category, target version, and details appear on the community status board. Any optional Telegram or contact handle you provide is visible strictly inside the password-protected admin panel and is stripped from all public API responses.
        </p>
      </section>

      <section className="space-y-3 border-t border-white/[0.06] pt-6">
        <h2 className="text-xl font-semibold text-white">
          Security & Package Verification
        </h2>
        <p className="text-[15px] leading-relaxed text-zinc-300">
          Uploaded APK files are validated server-side for authentic archive structure before storage and assigned a SHA-256 checksum displayed on every app detail page so users can verify integrity before installation on Android devices. Always inspect app permissions prior to installing any sideloaded package.
        </p>
      </section>

      <section className="space-y-3 border-t border-white/[0.06] pt-6">
        <h2 className="text-xl font-semibold text-white">
          Takedown Requests & Contact
        </h2>
        <p className="text-[15px] leading-relaxed text-zinc-300">
          If you are a developer or rights holder and believe a listed build requires modification or removal, please contact the store maintainer at{' '}
          <span className="font-mono text-violet-300">{settings.supportEmail}</span>{' '}
          with the package name and details for prompt review.
        </p>
      </section>
    </div>
  );
}
