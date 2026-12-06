import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HubShell } from '@/components/hub-shell';
import { AuraWrappedViewer } from '@/components/aura-wrapped-viewer';
import { getSubmissionBySlug } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{slug:string}> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getSubmissionBySlug(slug);
  if (!result) return { title:'Wrapped no encontrado' };
  const s = result.submission;
  const title = `${s.isDemo ? 'Demo' : '@'+s.handle} · AI Wrapped ${s.year}`;
  const description = `${s.stats.prompts} prompts, ${s.stats.activeDays} días activos. Genera el tuyo con tu historial local.`;
  return { title, description, openGraph:{title,description}, twitter:{card:'summary_large_image',title,description} };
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
