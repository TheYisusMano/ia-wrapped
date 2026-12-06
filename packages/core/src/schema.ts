import { z } from 'zod';
import { rewindCatalogIds } from './rewind-catalog.js';

export const DateRangeSchema = z.object({
  firstDate: z.string(),
  lastDate: z.string(),
  totalActiveDays: z.number().int().nonnegative(),
  maxStreak: z.number().int().nonnegative(),
  maxStreakRange: z.tuple([z.string(), z.string()]).nullable().optional(),
});

export const TotalsSchema = z.object({
  rootConversations: z.number().int().nonnegative(),
  subagentConversations: z.number().int().nonnegative().default(0),
  imageGenCalls: z.number().int().nonnegative().default(0),
  humanPrompts: z.number().int().nonnegative(),
  totalSteps: z.number().int().nonnegative(),
  plannerResponses: z.number().int().nonnegative().default(0),
  toolCalls: z.number().int().nonnegative(),
  errorSteps: z.number().int().nonnegative().default(0),
  statusErrorSteps: z.number().int().nonnegative().default(0),
  userWords: z.number().int().nonnegative(),
  userChars: z.number().int().nonnegative().default(0),
  aiOutputWords: z.number().int().nonnegative().default(0),
  aiThinkingWords: z.number().int().nonnegative().default(0),
  totalAiWords: z.number().int().nonnegative(),
  mdArtifacts: z.number().int().nonnegative().default(0),
  imgArtifacts: z.number().int().nonnegative().default(0),
  t3Runs: z.number().int().nonnegative().default(0),
  t3RunDurationMinutes: z.number().nonnegative().default(0),
  activeAgentHours: z.number().nonnegative().default(0),
  avgPromptWords: z.number().nonnegative().default(0),
  stacktracePrompts: z.number().int().nonnegative().default(0),
  codeSnippetPrompts: z.number().int().nonnegative().default(0),
});

export const PlatformStatSchema = z.object({
  rootConvs: z.number().int().nonnegative(),
  subagents: z.number().int().nonnegative().default(0),
  prompts: z.number().int().nonnegative(),
  steps: z.number().int().nonnegative(),
  toolCalls: z.number().int().nonnegative(),
});

export const ModelStatSchema = z.object({
  runs: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative().default(0),
  failed: z.number().int().nonnegative().default(0),
  interrupted: z.number().int().nonnegative().default(0),
  cancelled: z.number().int().nonnegative().default(0),
  durationMs: z.number().nonnegative().default(0),
});

export const TopicBucketSchema = z.object({
  name: z.string(),
  convs: z.number().int().nonnegative(),
  steps: z.number().int().nonnegative(),
  prompts: z.number().int().nonnegative(),
});

export const TopConvSchema = z.object({
  id: z.string(),
  platform: z.string(),
  title: z.string(),
  displayTitle: z.string().optional(),
  topic: z.string().optional(),
  stepCount: z.number().int().nonnegative(),
  userPrompts: z.number().int().nonnegative(),
  toolCalls: z.number().int().nonnegative(),
  maxTokens: z.number().int().nonnegative().optional(),
});

export const MonthlySummarySchema = z.object({
  month: z.string(),
  prompts: z.number().int().nonnegative(),
  steps: z.number().int().nonnegative(),
  toolCalls: z.number().int().nonnegative(),
  activeDays: z.number().int().nonnegative(),
  rootConvs: z.number().int().nonnegative().default(0),
  subagents: z.number().int().nonnegative().default(0),
});

export const LinguisticSchema = z.object({
  politeCount: z.number().int().nonnegative().default(0),
  politePct: z.number().nonnegative().default(0),
  questionCount: z.number().int().nonnegative().default(0),
  questionPct: z.number().nonnegative().default(0),
  starterPhrases: z.record(z.string(), z.number().int().nonnegative()).default({}),
  topWords: z.array(z.tuple([z.string(), z.number().int().nonnegative()])).default([]),
  longestPrompt: z
    .object({
      words: z.number().int().nonnegative(),
      dateStr: z.string(),
      title: z.string(),
      snippet: z.string(),
    })
    .nullable()
    .optional(),
  earliestPrompt: z
    .object({
      localIso: z.string(),
      title: z.string(),
      snippet: z.string(),
    })
    .nullable()
    .optional(),
  latestNightPrompt: z
    .object({
      localIso: z.string(),
      title: z.string(),
      snippet: z.string(),
    })
    .nullable()
    .optional(),
});

export const ProMetricsSchema = z.object({
  dateRange: DateRangeSchema,
  totals: TotalsSchema,
  platforms: z.record(z.string(), PlatformStatSchema).default({}),
  t3Models: z.record(z.string(), ModelStatSchema).default({}),
  hourlyPrompts: z.array(z.number().int().nonnegative()).length(24),
  hourlySteps: z.array(z.number().int().nonnegative()).length(24).optional(),
  dowPrompts: z.array(z.number().int().nonnegative()).length(7),
  dowSteps: z.array(z.number().int().nonnegative()).length(7).optional(),
  timeOfDayBuckets: z
    .object({
      madrugada_22_06: z.number().int().nonnegative(),
      manana_06_12: z.number().int().nonnegative(),
      tarde_12_18: z.number().int().nonnegative(),
      noche_18_22: z.number().int().nonnegative(),
    })
    .optional(),
  monthlySummary: z.array(MonthlySummarySchema).default([]),
  topConversationsBySteps: z.array(TopConvSchema).default([]),
  topTools: z.array(z.tuple([z.string(), z.number().int().nonnegative()])).default([]),
  toolCategories: z.record(z.string(), z.number().int().nonnegative()).default({}),
  topicBuckets: z.array(TopicBucketSchema).default([]),
  linguistic: LinguisticSchema.default({
    politeCount: 0,
    politePct: 0,
    questionCount: 0,
    questionPct: 0,
    starterPhrases: {},
    topWords: [],
  }),
  skillsInstalled: z.array(z.string()).default([]),
  mcpServers: z.array(z.string()).default([]),
});

export const ChaosDaySchema = z.object({
  date: z.string(),
  errorMessage: z.number().int().nonnegative().default(0),
  statusError: z.number().int().nonnegative().default(0),
  t3Failed: z.number().int().nonnegative().default(0),
  t3Interrupted: z.number().int().nonnegative().default(0),
  total: z.number().int().nonnegative(),
});

export const ChaosConvSchema = z.object({
  id: z.string(),
  title: z.string(),
  platform: z.string(),
  errorMessages: z.number().int().nonnegative().default(0),
  statusErrors: z.number().int().nonnegative().default(0),
  total: z.number().int().nonnegative(),
});

export const PromptSuspectSchema = z.object({
  category: z.enum(['worst', 'funniest', 'impatient', 'weirdest']),
  label: z.string(),
  quote: z.string(),
  timestamp: z.string(),
  context: z.string(),
  damageReport: z.string(),
  score: z.number().min(0).max(100),
});

export const PromptInvestigationSchema = z.object({
  worst: PromptSuspectSchema.optional(),
  funniest: PromptSuspectSchema.optional(),
  impatient: PromptSuspectSchema.optional(),
  weirdest: PromptSuspectSchema.optional(),
  suspects: z.array(PromptSuspectSchema).default([]),
});

export const ChaosMetricsSchema = z.object({
  scopeSummary: z.object({
    errorMessageSteps: z.number().int().nonnegative().default(0),
    stepStatusErrorCount: z.number().int().nonnegative().default(0),
    t3FailedRuns: z.number().int().nonnegative().default(0),
    t3InterruptedRuns: z.number().int().nonnegative().default(0),
    t3ErrorItems: z.number().int().nonnegative().default(0),
    totalChaosEvents: z.number().int().nonnegative().default(0),
  }),
  worstDays: z.array(ChaosDaySchema).default([]),
  worstConversations: z.array(ChaosConvSchema).default([]),
  errorBurst: z
    .object({
      title: z.string(),
      dateLocal: z.string(),
      windowSeconds: z.number().nonnegative(),
      errorMessageCount: z.number().int().nonnegative(),
      totalErrorsInBurst: z.number().int().nonnegative(),
      promptSequence: z
        .array(
          z.object({
            time: z.string(),
            text: z.string(),
          })
        )
        .default([]),
    })
    .nullable()
    .optional(),
  catchphrases: z
    .array(
      z.object({
        label: z.string(),
        count: z.number().int().nonnegative(),
        note: z.string(),
      })
    )
    .default([]),
  highlights: z
    .array(
      z.object({
        tag: z.string(),
        time: z.string(),
        quote: z.string(),
        context: z.string(),
      })
    )
    .default([]),
  promptInvestigation: PromptInvestigationSchema.optional(),
});

export const IndexedEventSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/), session: z.string().regex(/^[a-f0-9]{32}$/),
  source: z.string().max(100), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hour: z.number().int().min(0).max(23), kind: z.enum(['user','assistant','tool','error']),
  words: z.number().int().nonnegative(), child: z.boolean(), tool: z.string().max(100).optional(),
  phrase: z.enum(['sigue','dale','ok','gracias','no funciona','otra vez','hazlo','continúa']).optional(),
});
export const IndexedRunSchema = z.object({ id: z.string().regex(/^[a-f0-9]{32}$/), model: z.string().max(100), status: z.string().max(30), durationMs: z.number().nonnegative() });
export const GitHubSummarySchema = z.object({
  login: z.string().max(100), year: z.number().int(), fetchedAt: z.string(),
  mode: z.enum(['full', 'public']).optional(),
  totalContributions: z.number().int().nonnegative(), commits: z.number().int().nonnegative(),
  pullRequests: z.number().int().nonnegative(), issues: z.number().int().nonnegative(), reviews: z.number().int().nonnegative(),
  activeDays: z.number().int().nonnegative(), restrictedContributions: z.number().int().nonnegative(),
  activeDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(366).optional(),
});

const EditorialMomentSchema = z.object({
  title: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(1).max(180),
});

const RewindStorySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  type: z.enum(['identity', 'habit', 'moment', 'achievement', 'reflection']),
  catalogId: z.enum(rewindCatalogIds).optional().catch(undefined),
  roast: z.object({
    friendly: z.string().trim().min(1).max(180).optional().catch(undefined),
    spicy: z.string().trim().min(1).max(180).optional().catch(undefined),
    savage: z.string().trim().min(1).max(180).optional().catch(undefined),
  }).optional().catch(undefined),
  layout: z.enum(['poster', 'terminal', 'quote', 'badge']),
  theme: z.enum(['lime', 'lavender', 'orange', 'blue', 'pink', 'ink']),
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(240),
  caption: z.string().trim().min(1).max(240).optional().catch(undefined),
  evidenceConfidence: z.enum(['verified', 'estimated', 'partial', 'interpretation']).optional().catch(undefined),
  confidence: z.enum(['observed', 'interpretation']),
  score: z.number().int().min(0).max(100).default(50),
  shareable: z.boolean().default(false),
});

const EditorialSchema = z.object({
  closing: EditorialMomentSchema.extend({ summary: z.string().trim().min(1).max(240) }).optional().catch(undefined),
  stories: z.array(RewindStorySchema.optional().catch(undefined)).max(50).optional().catch(undefined),
  recommendedStories: z.array(z.union([z.enum(['worst', 'best', 'funniest', 'prompts', 'hora', 'racha', 'mes', 'asistente', 'caos', 'github']), z.string().regex(/^imported-[a-z0-9-]{1,40}$/)])).max(10).optional().catch(undefined),
  worst: EditorialMomentSchema.optional().catch(undefined),
  best: EditorialMomentSchema.optional().catch(undefined),
  funniest: EditorialMomentSchema.optional().catch(undefined),
});

export const WrappedPayloadSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  generatedAt: z.string(),
  timezone: z.string().default('America/Caracas (UTC-4)'),
  hostUser: z.string().default('dev'),
  environment: z.object({ id: z.string().max(64), label: z.string().min(1).max(40) }).optional(),
  environments: z.array(z.object({ id: z.string(), label: z.string(), generatedAt: z.string() })).optional(),
  eventIndex: z.array(IndexedEventSchema).max(200000).optional(),
  runIndex: z.array(IndexedRunSchema).max(100000).optional(),
  github: GitHubSummarySchema.optional(),
  githubAccounts: z.array(GitHubSummarySchema).max(10).optional(),
  coverage: z.object({
    year: z.number().int(),
    sources: z.array(z.object({ name: z.string(), status: z.enum(['included', 'missing', 'unsupported', 'error']), files: z.number(), note: z.string() })),
    warnings: z.array(z.string()),
    excludedRecords: z.number().int().nonnegative(),
    method: z.string(),
    includesText: z.boolean().default(false),
  }).optional(),
  editorial: EditorialSchema.optional().catch(undefined),
  pro: ProMetricsSchema,
  chaos: ChaosMetricsSchema.optional(),
});

export const SubmissionCreateSchema = z.object({
  handle: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'El handle solo puede tener letras, números, . _ -'),
  machineLabel: z.string().trim().min(1).max(40).default('Mi PC'),
  anonymousMode: z.boolean().default(true),
  includeInLeaderboard: z.boolean().default(false),
  verifiedMcp: z.boolean().default(false),
  isDemo: z.boolean().default(false),
  payload: z.unknown(),
});

export type PromptSuspect = z.infer<typeof PromptSuspectSchema>;
export type PromptInvestigation = z.infer<typeof PromptInvestigationSchema>;
export type ProMetrics = z.infer<typeof ProMetricsSchema>;
export type ChaosMetrics = z.infer<typeof ChaosMetricsSchema>;
export type WrappedPayload = z.infer<typeof WrappedPayloadSchema>;

export interface SubmissionSummary {
  id: string;
  slug: string;
  handle: string;
  machineLabel: string;
  anonymousMode: boolean;
  includeInLeaderboard: boolean;
  verifiedMcp: boolean;
  isDemo: boolean;
  year: number;
  archetype: string;
  sourceHash: string;
  createdAt: string;
  stats: {
    prompts: number;
    steps: number;
    toolCalls: number;
    activeHours: number;
    activeDays: number;
    maxStreak: number;
    aiHumanRatio: number;
    autonomyRatio: number;
    peakHour: number;
    nightPct: number;
    topModel: string;
    topTopic: string;
    chaosEvents: number;
  };
  payload: WrappedPayload;
}

/**
 * Normalizes either the legacy flat `wrapped_data.json` shape
 * or the newer `{ pro, chaos }` format into a strict WrappedPayload.
 */
export function normalizeWrappedInput(raw: unknown): WrappedPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('El JSON debe ser un objeto válido.');
  }
  const obj = raw as Record<string, unknown>;

  if (obj.pro && typeof obj.pro === 'object') {
    const normalized = WrappedPayloadSchema.parse(obj);
    if (normalized.pro.totals.humanPrompts > normalized.pro.totals.totalSteps && normalized.pro.totals.totalSteps > 0) {
      throw new Error('Métricas incoherentes: humanPrompts no puede superar totalSteps.');
    }
    return normalized;
  }

  // Legacy flat `wrapped_data.json` shape -> promote to `{ pro, chaos }`
  const pro = ProMetricsSchema.parse(obj);
  const errorSteps = pro.totals.errorSteps || 0;
  const fallbackChaos: ChaosMetrics =
    obj.chaos && typeof obj.chaos === 'object'
      ? ChaosMetricsSchema.parse(obj.chaos)
      : {
          scopeSummary: {
            errorMessageSteps: errorSteps,
            stepStatusErrorCount: 0,
            t3FailedRuns: Object.values(pro.t3Models).reduce((s, m) => s + (m.failed || 0), 0),
            t3InterruptedRuns: Object.values(pro.t3Models).reduce((s, m) => s + (m.interrupted || 0), 0),
            t3ErrorItems: 0,
            totalChaosEvents: errorSteps,
          },
          worstDays: [],
          worstConversations: [],
          errorBurst: null,
          catchphrases: [],
          highlights: [],
        };

  return WrappedPayloadSchema.parse({
    schemaVersion: '1.0',
    generatedAt: typeof obj.generatedAt === 'string' ? obj.generatedAt : new Date().toISOString(),
    timezone: typeof obj.timezone === 'string' ? obj.timezone : 'America/Caracas (UTC-4)',
    hostUser: typeof obj.hostUser === 'string' ? obj.hostUser : 'dev-builder',
    pro,
    chaos: fallbackChaos,
  });
}
