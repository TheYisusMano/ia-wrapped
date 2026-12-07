import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HubShell } from '@/components/hub-shell';
import { AuraWrappedViewer } from '@/components/aura-wrapped-viewer';
import { fmtNumber, pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import { getSubmissionBySlug } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const locale = await getServerLocale();
  const { slug } = await params;
  const result = await getSubmissionBySlug(slug);
  if (!result) {
    return {
      title: pick(locale, {
        es: 'Wrapped no encontrado',
        en: 'Wrapped not found',
        pt: 'Wrapped não encontrado',
      }),
    };
  }
  const s = result.submission;
  const title = `${s.isDemo ? 'Demo' : '@' + s.handle} · AI Wrapped ${s.year}`;
  const description = pick(locale, {
    es: `${fmtNumber(s.stats.prompts, locale)} prompts, ${s.stats.activeDays} días activos. Genera el tuyo con tu historial local.`,
    en: `${fmtNumber(s.stats.prompts, locale)} prompts, ${s.stats.activeDays} active days. Generate yours from your local history.`,
    pt: `${fmtNumber(s.stats.prompts, locale)} prompts, ${s.stats.activeDays} dias ativos. Gere o seu com seu histórico local.`,
  });
  return { title, description, openGraph: { title, description }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function WrappedProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getSubmissionBySlug(slug);
  if (!result) notFound();

  return (
    <HubShell>
      <AuraWrappedViewer submission={result.submission} percentiles={result.percentiles} />
    </HubShell>
  );
}
