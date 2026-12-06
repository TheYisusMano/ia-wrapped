import { z } from 'zod';
import { normalizeWrappedInput, WrappedPayloadSchema, type WrappedPayload } from './schema.js';
import { sanitizeText } from './sanitizer.js';
import { rewindCatalog, rewindCatalogIds } from './rewind-catalog.js';

const id = z.string().regex(/^[a-z0-9-]{1,40}$/);
const refs = z.array(id).max(20);
const confidence = z.enum(['verified', 'estimated', 'partial', 'unknown', 'interpretation']);
const coverage = z.enum(['complete', 'partial', 'unknown']);
const day = z.iso.date();
const source = z.object({
  id,
  type: z.enum(['ai_history', 'git', 'github', 'manual']),
  provider: z.string().max(80),
  label: z.string().max(80),
  visibility: z.enum(['personal', 'professional', 'public', 'private']),
  coverage,
  periodStart: day.nullable(),
  periodEnd: day.nullable(),
  recordsAnalyzed: z.number().int().nonnegative().nullable(),
  limitations: z.array(z.string().max(180)).max(10),
});
const evidence = z.object({
  id,
  type: z.enum(['statistic', 'pattern', 'anecdote', 'git', 'github', 'comparison']),
  sourceIds: refs.min(1),
  description: z.string().trim().min(1).max(240),
  metricIds: z.array(z.string().max(80)).max(20),
  confidence,
  sensitive: z.boolean(),
});
const score = z.number().int().min(0).max(100);
const story = z.object({
  id,
  type: z.enum(rewindCatalogIds),
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(240),
  confidence,
  sourceIds: refs.min(1),
  evidenceIds: refs.min(1),
  roastVariants: z.object({
    friendly: z.string().trim().min(1).max(180).optional(),
    spicy: z.string().trim().min(1).max(180).optional(),
    savage: z.string().trim().min(1).max(180).optional(),
  }).optional(),
  scores: z.object({
    relevance: score,
    humor: score,
    originality: score,
    shareability: score,
    emotionalImpact: score,
    evidenceQuality: score,
    visualPotential: score,
  }),
  visual: z.object({
    theme: z.enum(['acid-lime', 'digital-lavender', 'electric-orange', 'cyber-blue', 'hot-pink', 'ink']),
  }),
  sharing: z.object({
    caption: z.string().trim().min(1).max(240),
  }).optional(),
  privacy: z.object({
    shareable: z.boolean(),
    containsSensitiveData: z.boolean(),
    requiresManualReview: z.boolean(),
  }),
});

export const RewindExportSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  metadata: z.object({
    generator: z.literal('dev-rewind-master-prompt'),
    generatorVersion: z.literal('1.0.0'),
    locale: z.literal('es-419'),
    year: z.number().int().min(2000).max(2100),
    timezone: z.string().trim().min(1).max(100),
    generatedAt: z.iso.datetime({ offset: true }),
    periodStart: day,
    periodEnd: day,
    isPartialYear: z.boolean(),
    coverage,
  }),
  sources: z.array(source).max(40),
  statistics: z.record(z.string().max(80), z.object({
    value: z.number().nonnegative().nullable(),
    unit: z.string().max(40),
    confidence,
    method: z.string().max(180).nullable(),
    sourceIds: refs,
    evidenceIds: refs,
  })).refine(group => Object.keys(group).length <= 100),
  evidence: z.array(evidence).max(200),
  stories: z.array(story).max(50),
  summary: z.object({
    headline: z.string().max(80).nullable(),
    closingMessage: z.string().max(240).nullable(),
    featuredStoryIds: refs.max(10),
  }),
  qualityReport: z.object({
    limitations: z.array(z.string().max(180)).max(20),
    warnings: z.array(z.string().max(180)).max(20),
  }),
  // Preserve the existing aggregate and the privacy-safe event index across imports.
  wrapped: WrappedPayloadSchema.omit({ editorial: true }),
});

const themes = {
  'acid-lime': 'lime',
  'digital-lavender': 'lavender',
  'electric-orange': 'orange',
  'cyber-blue': 'blue',
  'hot-pink': 'pink',
  ink: 'ink',
} as const;

const typeByCategory = { identity: 'identity', prompt: 'moment', habit: 'habit', github: 'achievement', culture: 'reflection' } as const;

function indexById<T extends { id: string }>(rows: T[], label: string): Map<string, T> {
  const index = new Map(rows.map(row => [row.id, row]));
  if (index.size !== rows.length) throw new Error(`DEV//REWIND: hay IDs repetidos en ${label}.`);
  return index;
}

export function normalizeRewindImport(raw: unknown): WrappedPayload {
  if (!raw || typeof raw !== 'object' || !('schemaVersion' in raw) || raw.schemaVersion !== '1.0.0') {
    return normalizeWrappedInput(raw);
  }
  const result = RewindExportSchema.safeParse(raw);
  if (!result.success) {
    const field = result.error.issues[0]?.path.join('.') || 'archivo';
    throw new Error(`DEV//REWIND 1.0.0: revisa el campo ${field}. Vuelve a generar el archivo con las instrucciones actuales.`);
  }
  const input = result.data;
  const { metadata, wrapped } = input;
  const base = normalizeWrappedInput(wrapped);
  if (base.coverage?.year !== metadata.year || base.timezone !== metadata.timezone ||
      metadata.periodStart > metadata.periodEnd ||
      ![metadata.periodStart, metadata.periodEnd].every(date => date.startsWith(`${metadata.year}-`))) {
    throw new Error('DEV//REWIND: el año, el periodo o la zona horaria no coinciden. Revisa metadata y wrapped.');
  }

  const sources = indexById(input.sources, 'sources');
  const evidenceRows = indexById(input.evidence, 'evidence');
  const stories = indexById(input.stories, 'stories');
  const validEvidence = (ids: string[], allowedSources: string[]) => ids.every(evidenceId =>
    evidenceRows.get(evidenceId)?.sourceIds.every(sourceId => allowedSources.includes(sourceId)),
  );
  const knownSources = (ids: string[]) => ids.every(sourceId => sources.has(sourceId));
  if (input.evidence.some(row => !knownSources(row.sourceIds) || row.metricIds.some(metric => !Object.hasOwn(input.statistics, metric))) ||
      Object.values(input.statistics).some(metric => !knownSources(metric.sourceIds) || !validEvidence(metric.evidenceIds, metric.sourceIds)) ||
      input.stories.some(item => !knownSources(item.sourceIds) || !validEvidence(item.evidenceIds, item.sourceIds)) ||
      input.summary.featuredStoryIds.some(storyId => !stories.has(storyId))) {
    throw new Error('DEV//REWIND: hay referencias a fuentes, evidencias, métricas o historias que faltan o no coinciden.');
  }

  const imported = input.stories.flatMap(item => {
    if (item.confidence === 'unknown') return [];
    const [category, , , layout] = rewindCatalog[item.type];
    const supportingEvidence = item.evidenceIds.map(evidenceId => evidenceRows.get(evidenceId)!);
    if (supportingEvidence.every(row => row.confidence === 'unknown')) return [];
    const privateSource = item.sourceIds.some(sourceId => ['professional', 'private'].includes(sources.get(sourceId)!.visibility));
    const scores = item.scores;
    return [{
      id: item.id,
      type: typeByCategory[category],
      catalogId: item.type,
      layout,
      theme: themes[item.visual.theme],
      title: item.title,
      body: item.body,
      confidence: item.confidence === 'interpretation' ? 'interpretation' as const : 'observed' as const,
      evidenceConfidence: item.confidence,
      score: Math.round((scores.relevance * 2 + scores.evidenceQuality * 2 + scores.originality + scores.humor + scores.shareability + scores.emotionalImpact + scores.visualPotential) / 9),
      shareable: item.privacy.shareable && !item.privacy.containsSensitiveData && !privateSource && !supportingEvidence.some(row => row.sensitive),
      roast: item.roastVariants,
      caption: item.sharing?.caption,
    }];
  });
  const visible = new Set(imported.map(item => item.id));
  return normalizeWrappedInput({
    ...base,
    coverage: {
      ...base.coverage,
      warnings: [...(base.coverage?.warnings ?? []), ...[...input.qualityReport.limitations, ...input.qualityReport.warnings].map(sanitizeText)],
    },
    editorial: {
      stories: imported,
      recommendedStories: input.summary.featuredStoryIds.filter(id => visible.has(id)).map(id => `imported-${id}`),
      closing: input.summary.closingMessage && {
        title: input.summary.headline ?? 'Así termina tu Rewind.',
        summary: input.summary.closingMessage,
      },
    },
  });
}
