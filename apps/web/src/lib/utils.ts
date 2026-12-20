import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Locale } from './i18n';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmt(n: number): string {
  return Number(n || 0).toLocaleString('en-US');
}

export function fmtK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export const GITHUB_REPO_URL =
  process.env.NEXT_PUBLIC_GITHUB_REPO_URL || 'https://github.com/TheYisusMano/ia-wrapped';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://ia-wrapped-eight.vercel.app')
).replace(/\/+$/, '');

/** Build a shareable app URL preserving the active locale and attributing card referrals. */
export function buildShareUrl(locale: Locale, year = 2026): string {
  const origin =
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
      ? window.location.origin
      : SITE_URL;
  const params = new URLSearchParams({
    lang: locale,
    utm_source: 'share',
    utm_medium: 'card',
    utm_campaign: `wrapped${year}`,
  });
  return `${origin}/?${params.toString()}`;
}
