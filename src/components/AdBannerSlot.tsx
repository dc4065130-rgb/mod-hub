import {useMemo} from 'react';
import type {StoreSettings} from '../../shared/types.ts';

const SAFE_AD_KEY_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const SAFE_SCRIPT_URL_RE = /^https:\/\/[^\s"'<>\\]{6,380}$/;

function buildSafeAdSrcDoc(
  adKey: string,
  scriptUrl: string,
  width: number,
  height: number,
): string {
  // Both adKey and scriptUrl are strictly regex-validated before interpolation.
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        width: 100%;
        height: 100%;
      }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key': '${adKey}',
        'format': 'iframe',
        'height': ${height},
        'width': ${width},
        'params': {}
      };
    </script>
    <script data-cfasync="false" src="${scriptUrl}"></script>
  </body>
</html>`;
}

interface AdBannerSlotProps {
  settings: StoreSettings;
  className?: string;
}

/**
 * Isolated, sandboxed banner ad container (zero allow-same-origin) so
 * verified admin Adsterra/banner tags run safely without access to app DOM,
 * cookies, localStorage, or Firebase Auth sessions.
 */
export function AdBannerSlot({settings, className = ''}: AdBannerSlotProps) {
  const enabled = Boolean(settings.showAdBanner);
  const adKey = (settings.adBannerKey || '').trim();
  const scriptUrl = (settings.adBannerScriptUrl || '').trim();
  const size = settings.adBannerSize === '300x250' ? '300x250' : '320x50';
  const width = size === '300x250' ? 300 : 320;
  const height = size === '300x250' ? 250 : 50;

  const isValid =
    enabled && SAFE_AD_KEY_RE.test(adKey) && SAFE_SCRIPT_URL_RE.test(scriptUrl);

  const srcDoc = useMemo(() => {
    if (!isValid) return '';
    return buildSafeAdSrcDoc(adKey, scriptUrl, width, height);
  }, [isValid, adKey, scriptUrl, width, height]);

  if (!isValid || !srcDoc) return null;

  return (
    <div
      className={`rounded-2xl bg-[#111119] border border-white/[0.06] px-3 py-2.5 flex flex-col items-center gap-1.5 ${className}`}
    >
      <span className="text-[9px] font-semibold uppercase tracking-widest text-zinc-500">
        Advertisement
      </span>
      <div
        className="max-w-full overflow-hidden rounded-lg flex items-center justify-center"
        style={{width: `${width}px`, height: `${height}px`}}
      >
        <iframe
          title="Advertisement banner"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          width={width}
          height={height}
          loading="lazy"
          className="border-0 bg-transparent block"
        />
      </div>
    </div>
  );
}
