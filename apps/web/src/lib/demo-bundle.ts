import { mergeWrappedEnvironments, normalizeWrappedInput, sanitizePayload, type WrappedPayload } from '@ai-wrapped/core';

type IndexedEvent = NonNullable<WrappedPayload['eventIndex']>[number];

const hex32 = (prefix: string, n: number) => `${prefix}${n.toString(16).padStart(32 - prefix.length, '0')}`.slice(0, 32);

function buildDemoEnvironment(opts: {
  envId: string;
  label: string;
  generatedAt: string;
  timezone: string;
  events: IndexedEvent[];
  withGitHub?: boolean;
}): WrappedPayload {
  const days = new Set<string>();
  const hours = Array(24).fill(0);
  const dow = Array(7).fill(0);
  const platforms: WrappedPayload['pro']['platforms'] = {};
  const phrases: Record<string, number> = {};
  let prompts = 0, tools = 0, errors = 0, assistants = 0, userWords = 0, aiWords = 0;

  for (const e of opts.events) {
    const p = (platforms[e.source] ||= { rootConvs: 1, subagents: 0, prompts: 0, steps: 0, toolCalls: 0 });
    p.steps++;
    if (e.kind === 'user') {
      prompts++;
      p.prompts++;
      userWords += e.words;
      hours[e.hour]++;
      dow[new Date(`${e.day}T12:00:00Z`).getUTCDay()]++;
      days.add(e.day);
      if (e.phrase) phrases[e.phrase] = (phrases[e.phrase] || 0) + 1;
    } else if (e.kind === 'tool') {
      tools++;
      p.toolCalls++;
    } else if (e.kind === 'error') {
      errors++;
    } else {
      assistants++;
      aiWords += e.words;
    }
  }

  const sorted = [...days].sort();
  let streak = 0, maxStreak = 0, prev = 0;
  for (const d of sorted) {
    const n = Date.parse(d);
    streak = n - prev === 86400000 ? streak + 1 : 1;
    maxStreak = Math.max(maxStreak, streak);
    prev = n;
  }

  const base = normalizeWrappedInput({
    schemaVersion: '1.0',
    generatedAt: opts.generatedAt,
    timezone: opts.timezone,
    hostUser: 'demo-builder',
    environment: { id: opts.envId, label: opts.label },
    eventIndex: opts.events,
    runIndex: [
      { id: hex32('aaaa', 1), model: 'claude-sonnet-4.6', status: 'completed', durationMs: 42000 },
      { id: hex32('aaaa', 2), model: 'gpt-6-astra', status: 'failed', durationMs: 18000 },
    ],
    ...(opts.withGitHub
      ? {
          github: {
            login: 'demo-builder',
            year: 2026,
            fetchedAt: '2026-12-03T18:00:00Z',
            mode: 'full' as const,
            totalContributions: 842,
            commits: 691,
            pullRequests: 84,
            issues: 21,
            reviews: 46,
            activeDays: 148,
            restrictedContributions: 120,
          },
        }
      : {}),
    coverage: {
      year: 2026,
      sources: [
        { name: 'Claude Code', status: 'included', files: 42, note: 'Datos sintéticos de ejemplo.' },
        { name: 'Codex', status: 'included', files: 19, note: 'Datos sintéticos de ejemplo.' },
      ],
      warnings: ['Ejemplo interactivo con datos sintéticos para probar el estudio, la deduplicación y el exportador PNG.'],
      excludedRecords: 0,
      includesText: false,
      method: 'Conjunto de ejemplo sintético con identificadores deduplicables entre entornos.',
    },
    pro: {
      dateRange: { firstDate: sorted[0] || '', lastDate: sorted.at(-1) || '', totalActiveDays: days.size, maxStreak },
      totals: {
        rootConversations: 12,
        subagentConversations: 4,
        humanPrompts: prompts,
        totalSteps: opts.events.length,
        plannerResponses: assistants,
        toolCalls: tools,
        errorSteps: errors,
        statusErrorSteps: 0,
        userWords,
        totalAiWords: aiWords,
        aiOutputWords: aiWords,
        t3Runs: 2,
        t3RunDurationMinutes: 1,
        avgPromptWords: prompts ? Math.round(userWords / prompts) : 0,
      },
      platforms,
      t3Models: {
        'claude-sonnet-4.6': { runs: 1, completed: 1, failed: 0, interrupted: 0, cancelled: 0, durationMs: 42000 },
        'gpt-6-astra': { runs: 1, completed: 0, failed: 1, interrupted: 0, cancelled: 0, durationMs: 18000 },
      },
      hourlyPrompts: hours,
      dowPrompts: dow,
    },
    chaos: {
      scopeSummary: { errorMessageSteps: errors, stepStatusErrorCount: 0, t3FailedRuns: 1, t3InterruptedRuns: 0, t3ErrorItems: 0, totalChaosEvents: errors },
      catchphrases: Object.entries(phrases)
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count, note: 'Ejemplo sintético.' })),
      highlights: [],
      worstDays: [],
      worstConversations: [],
    },
  });

  return sanitizePayload(base, true);
}

/**
 * Generates an interactive 2-environment + GitHub demo bundle with real overlapping IDs
 * so visitors can test deduplication, environment toggles, GitHub & PNG exports in 1 click.
 */
export function buildInteractiveDemoBundle(): Array<{ name: string; payload: WrappedPayload }> {
  const timezone = 'America/Caracas';
  const sharedEvents: IndexedEvent[] = [
    { id: hex32('1111', 1), session: hex32('9001', 1), source: 'Claude Code', day: '2026-11-10', hour: 22, kind: 'user', words: 12, child: false, phrase: 'sigue' },
    { id: hex32('1111', 2), session: hex32('9001', 1), source: 'Claude Code', day: '2026-11-10', hour: 22, kind: 'tool', words: 0, child: false, tool: 'Bash' },
    { id: hex32('1111', 3), session: hex32('9001', 1), source: 'Claude Code', day: '2026-11-10', hour: 22, kind: 'assistant', words: 180, child: false },
  ];

  const macDays = ['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-18', '2026-11-19', '2026-11-20'];
  const macEvents: IndexedEvent[] = [...sharedEvents];
  let idx = 10;
  for (const day of macDays) {
    for (const hour of [21, 22, 23, 0]) {
      const phrase = hour === 23 ? 'sigue' : hour === 22 ? 'dale' : undefined;
      macEvents.push({ id: hex32('2222', idx++), session: hex32('9002', idx), source: 'Claude Code', day, hour, kind: 'user', words: 18, child: false, ...(phrase ? { phrase } : {}) });
      macEvents.push({ id: hex32('2222', idx++), session: hex32('9002', idx), source: 'Claude Code', day, hour, kind: 'tool', words: 0, child: false, tool: 'Edit' });
      macEvents.push({ id: hex32('2222', idx++), session: hex32('9002', idx), source: 'Claude Code', day, hour, kind: 'assistant', words: 240, child: false });
    }
    if (day.endsWith('12') || day.endsWith('19')) {
      macEvents.push({ id: hex32('2222', idx++), session: hex32('9002', idx), source: 'Claude Code', day, hour: 23, kind: 'error', words: 0, child: false });
    }
  }

  const vpsDays = ['2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-21', '2026-11-22'];
  const vpsEvents: IndexedEvent[] = [...sharedEvents];
  idx = 500;
  for (const day of vpsDays) {
    for (const hour of [14, 15, 22]) {
      vpsEvents.push({ id: hex32('3333', idx++), session: hex32('9003', idx), source: 'Codex', day, hour, kind: 'user', words: 15, child: false, ...(hour === 22 ? { phrase: 'sigue' } : {}) });
      vpsEvents.push({ id: hex32('3333', idx++), session: hex32('9003', idx), source: 'Codex', day, hour, kind: 'tool', words: 0, child: false, tool: 'CommandExecution' });
      vpsEvents.push({ id: hex32('3333', idx++), session: hex32('9003', idx), source: 'Codex', day, hour, kind: 'assistant', words: 210, child: false });
    }
    if (day.endsWith('16')) {
      vpsEvents.push({ id: hex32('3333', idx++), session: hex32('9003', idx), source: 'Codex', day, hour: 15, kind: 'error', words: 0, child: false });
    }
  }

  const mac = buildDemoEnvironment({
    envId: 'demo-mac',
    label: 'MacBook Pro · Ejemplo',
    generatedAt: '2026-12-03T18:00:00Z',
    timezone,
    events: macEvents,
    withGitHub: true,
  });

  const vps = buildDemoEnvironment({
    envId: 'demo-vps',
    label: 'VPS Ubuntu · Ejemplo',
    generatedAt: '2026-12-03T18:05:00Z',
    timezone,
    events: vpsEvents,
    withGitHub: false,
  });

  // Verify merge compatibility at build/runtime
  mergeWrappedEnvironments([mac, vps]);

  return [
    { name: 'demo-mac.json', payload: mac },
    { name: 'demo-vps.json', payload: vps },
  ];
}
