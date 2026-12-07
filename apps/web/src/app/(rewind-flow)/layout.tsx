import { Suspense } from 'react';
import { RewindFlow } from '@/components/rewind-flow';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';

export default async function RewindFlowLayout({ children }: { children: React.ReactNode }) {
  const locale = await getServerLocale();
  const loadingText = pick(locale, {
    es: 'Preparando AI Wrapped…',
    en: 'Preparing AI Wrapped…',
    pt: 'Preparando AI Wrapped…',
  });
  return (
    <Suspense fallback={<p className="notice" role="status">{loadingText}</p>}>
      <RewindFlow />
      {children}
    </Suspense>
  );
}
