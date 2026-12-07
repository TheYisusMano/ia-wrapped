import type { Metadata } from 'next';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: pick(locale, {
      es: 'Tu resumen · AI Wrapped',
      en: 'Your summary · AI Wrapped',
      pt: 'Seu resumo · AI Wrapped',
    }),
    robots: { index: false, follow: false },
  };
}

export default function RewindPage() {
  return null;
}
