import Script from 'next/script';

const DEFAULT_UMAMI_SCRIPT_URL = 'https://cloud.umami.is/script.js';
const DEFAULT_PLAUSIBLE_SCRIPT_URL = 'https://plausible.io/js/script.tagged-events.js';

/**
 * Optional, cookie-free analytics loader (Umami Cloud / self-hosted or Plausible).
 * Renders nothing unless the corresponding NEXT_PUBLIC_* environment variables are configured.
 */
export function Analytics() {
  const umamiWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();
  const umamiScriptUrl = process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim() || DEFAULT_UMAMI_SCRIPT_URL;
  const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN?.trim();
  const plausibleScriptUrl =
    process.env.NEXT_PUBLIC_PLAUSIBLE_SCRIPT_URL?.trim() || DEFAULT_PLAUSIBLE_SCRIPT_URL;

  return (
    <>
      {umamiWebsiteId ? (
        <Script
          src={umamiScriptUrl}
          data-website-id={umamiWebsiteId}
          strategy="afterInteractive"
        />
      ) : null}
      {plausibleDomain ? (
        <Script
          src={plausibleScriptUrl}
          data-domain={plausibleDomain}
          strategy="afterInteractive"
        />
      ) : null}
    </>
  );
}
