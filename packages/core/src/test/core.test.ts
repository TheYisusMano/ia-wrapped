import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWrappedInput,
  sanitizeText,
  sanitizePayload,
  computeArchetype,
  compareSubmissions,
  extractSubmissionStats,
  derivePromptInvestigation,
} from '../index.js';

const sampleLegacy = {
  generatedAt: '2026-12-03T18:00:00.000Z',
  timezone: 'America/Caracas (UTC-4)',
  dateRange: { firstDate: '2026-08-19', lastDate: '2026-12-03', totalActiveDays: 78, maxStreak: 12 },
  totals: {
    rootConversations: 76,
    subagentConversations: 212,
    humanPrompts: 3816,
    totalSteps: 105869,
    toolCalls: 48510,
    errorSteps: 344,
    userWords: 138660,
    totalAiWords: 13780515,
    activeAgentHours: 183.2,
    avgPromptWords: 36.3,
  },
  t3Models: {
    'claude-opus-4-6-thinking': { runs: 548, completed: 524, failed: 7, interrupted: 17, durationMs: 70538956 },
  },
  hourlyPrompts: [0,0,0,0,0,0,2,4,324,464,471,511,505,22,428,491,397,81,12,7,20,39,32,6],
  dowPrompts: [79,734,801,776,715,707,4],
  topicBuckets: [{ name: 'Fullstack APIs & SQL', convs: 20, steps: 50000, prompts: 1500 }],
  topConversationsBySteps: [{ id: '1', platform: 'T3 Code', title: 'Secret Repo postgresql://u:p@host/db', stepCount: 100, userPrompts: 10, toolCalls: 20 }],
};

test('sanitizeText redacts credentials and emails', () => {
  const cleaned = sanitizeText('connect postgresql://postgres:MyPass123@db.supabase.co:5432/postgres with Bearer abc.def.ghi and user@test.com');
  assert.ok(!cleaned.includes('MyPass123'));
  assert.ok(!cleaned.includes('abc.def.ghi'));
  assert.ok(!cleaned.includes('user@test.com'));
});

test('normalizeWrappedInput supports legacy flat format and anonymous mode', () => {
  const normalized = normalizeWrappedInput(sampleLegacy);
  assert.equal(normalized.pro.totals.humanPrompts, 3816);
  assert.equal(computeArchetype(normalized), 'Arquitecto Orquestador Full-Stack');
  const anon = sanitizePayload(normalized, true);
  assert.equal(anon.hostUser, 'anon-builder');
  assert.ok(!anon.pro.topConversationsBySteps[0].title.includes('Secret Repo'));
});

test('compareSubmissions computes totals and winners', () => {
  const norm = normalizeWrappedInput(sampleLegacy);
  const subA = {
    id: 'a', slug: 'a', handle: 'demo-home', machineLabel: 'Demo Home', anonymousMode: true,
    includeInLeaderboard: true, verifiedMcp: false, isDemo: true, year: 2026,
    archetype: 'Builder', sourceHash: '1', createdAt: '2026-12-03',
    stats: { ...extractSubmissionStats(norm), prompts: 515, nightPct: 70 },
    payload: norm,
  };
  const subB = {
    id: 'b', slug: 'b', handle: 'demo-work', machineLabel: 'Demo Work', anonymousMode: true,
    includeInLeaderboard: true, verifiedMcp: false, isDemo: true, year: 2026,
    archetype: 'Orquestador', sourceHash: '2', createdAt: '2026-12-03',
    stats: { ...extractSubmissionStats(norm), prompts: 3816, nightPct: 12 },
    payload: norm,
  };
  const cmp = compareSubmissions(subA, subB);
  assert.equal(cmp.combined.prompts, 4331);
  assert.equal(cmp.winners.prompts, 'demo-work');
  assert.equal(cmp.winners.nightOwl, 'demo-home');
});

test('derivePromptInvestigation classifies worst, funniest, impatient and weirdest suspects', () => {
  const withChaos = normalizeWrappedInput({
    ...sampleLegacy,
    chaos: {
      scopeSummary: {
        errorMessageSteps: 27,
        stepStatusErrorCount: 10,
        t3FailedRuns: 1,
        t3InterruptedRuns: 0,
        t3ErrorItems: 0,
        totalChaosEvents: 37,
      },
      errorBurst: {
        title: 'Bursts Session',
        dateLocal: '2026-11-28',
        windowSeconds: 19,
        errorMessageCount: 27,
        totalErrorsInBurst: 37,
        promptSequence: [{ time: '23:09', text: 'genera 25 variantes completas' }],
      },
      highlights: [
        { tag: 'PACIENCIA 0%', time: '2026-11-15 20:55', quote: '«¿seguimos vivos?»', context: 'Check' },
        { tag: 'SIDE QUEST', time: '2026-11-21 21:50', quote: '«pon lluvia de confetti»', context: 'DX' },
        { tag: 'MODO PROFE', time: '2026-11-27 20:47', quote: '«Explícame como lunes 7am»', context: 'Learn' },
      ],
    },
  });
  const inv = derivePromptInvestigation(withChaos);
  assert.equal(inv.worst?.quote, 'genera 25 variantes completas');
  assert.equal(inv.impatient?.label, 'PACIENCIA 0%');
  assert.equal(inv.weirdest?.label, 'SIDE QUEST');
  assert.equal(inv.funniest?.label, 'MODO PROFE');
  assert.ok(inv.suspects.length >= 4);
});

test('Rewind validates collection concepts and keeps imported roast text local', async () => {
  const { rewindCatalogIds } = await import('../index.js');
  assert.equal(new Set(rewindCatalogIds).size, 50);
  const base = normalizeWrappedInput(sampleLegacy);
  const payload = normalizeWrappedInput({ ...base, editorial: {
    recommendedStories: ['imported-bug'],
    stories: [
      { id: 'bug', type: 'moment', catalogId: 'toxic-bug', layout: 'terminal', theme: 'lime',
        title: 'El bug volvió', body: 'Dos intentos registrados.', confidence: 'observed',
        roast: { friendly: 'El bug volvió. https://internal.example/local' } },
      { id: 'invalid', title: 'Sin contrato' },
    ],
  } });
  const local = sanitizePayload(payload, true, true);
  assert.equal(local.editorial?.stories?.length, 1);
  assert.equal(local.editorial?.stories?.[0]?.roast?.friendly, 'El bug volvió. [ENLACE OMITIDO]');
  assert.equal(local.editorial?.stories?.[0]?.shareable, false);
  assert.equal(sanitizePayload(payload, true).editorial, undefined);
});
