import type { Metadata } from 'next';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: pick(locale, {
      es: 'Importar datos · AI Wrapped',
      en: 'Import data · AI Wrapped',
      pt: 'Importar dados · AI Wrapped',
    }),
  };
}

export default function UploadPage() {
  return null;
}
