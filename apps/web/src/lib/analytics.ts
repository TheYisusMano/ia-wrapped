import type { Locale } from './i18n';

export type AnalyticsEventName =
  | 'demo_started'
  | 'prompt_copied'
  | 'json_imported'
  | 'github_connected'
  | 'card_exported'
  | 'share_caption_copied'
  | 'github_cta_clicked';

export type AnalyticsEventProps = Record<string, string | number | boolean>;

type EventPayloads = {
  demo_started: { locale: Locale };
  prompt_copied: { locale: Locale };
  json_imported: {
    locale: Locale;
    method: 'file' | 'paste';
    filesCount: number;
    envCount: number;
  };
  github_connected: { locale: Locale; mode: 'public' | 'token' };
  card_exported: {
    locale: Locale;
    viewer: 'stories' | 'poster';
    format: string;
    mode: string;
    action: 'download' | 'share' | 'copy_image';
  };
  share_caption_copied: { locale: Locale; viewer: 'stories' | 'poster' };
  github_cta_clicked: { locale: Locale; placement: 'header' | 'footer' };
};

declare global {
  interface Window {
    umami?: { track: (eventName: string, data?: AnalyticsEventProps) => void };
    plausible?: (eventName: string, options?: { props?: AnalyticsEventProps }) => void;
  }
}

/**
 * Emit strictly anonymous funnel events to opt-in Umami or Plausible scripts.
 * Never pass prompt text, filenames, GitHub usernames, or raw payload content.
 */
export function trackEvent<K extends AnalyticsEventName>(
  name: K,
  props: EventPayloads[K],
): void {
  if (typeof window === 'undefined') return;
  try {
    window.umami?.track(name, props as AnalyticsEventProps);
    window.plausible?.(name, { props: props as AnalyticsEventProps });
  } catch {
    // Analytics failures must never disrupt the local app flow.
  }
}
