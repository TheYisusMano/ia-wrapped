import type { PromptInvestigation, PromptSuspect, SubmissionSummary, WrappedPayload } from './schema.js';

export function computePeakHour(hourlyPrompts: number[]): number {
  let maxVal = -1;
  let peak = 0;
  hourlyPrompts.forEach((v, idx) => {
    if (v > maxVal) {
      maxVal = v;
      peak = idx;
    }
  });
  return peak;
}

export function computeNightPct(hourlyPrompts: number[]): number {
  const total = hourlyPrompts.reduce((s, v) => s + v, 0);
  if (!total) return 0;
  const night = hourlyPrompts.reduce((s, v, h) => (h >= 18 || h < 6 ? s + v : s), 0);
  return Math.round((night * 100) / total);
}

export function resolveTopModel(t3Models: WrappedPayload['pro']['t3Models']): string {
  const entries = Object.entries(t3Models).sort((a, b) => b[1].runs - a[1].runs);
  if (!entries.length) return 'Multi-Modelo';
  const raw = entries[0][0];
  const labels: Record<string, string> = {
    'claude-opus-4-6-thinking': 'Claude Opus 4.6 Thinking',
    'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
    'gemini-3.8-flash': 'Gemini 3.8 Flash',
    'claude-sonnet-4-6': 'Claude Sonnet 4.6',
  };
  return labels[raw] || raw;
}

export function computeArchetype(payload: WrappedPayload): string {
  const { pro, chaos } = payload;
  const peakHour = computePeakHour(pro.hourlyPrompts);
  const nightPct = computeNightPct(pro.hourlyPrompts);
  const subPerRoot = pro.totals.subagentConversations / Math.max(1, pro.totals.rootConversations);
  const topTopic = pro.topicBuckets[0]?.name || '';
  const chaosEvents = chaos?.scopeSummary.totalChaosEvents || pro.totals.errorSteps;

  if (nightPct >= 55 || peakHour >= 20 || peakHour < 5) {
    return /solana|web3|defi|blockchain/i.test(topTopic)
      ? 'Arquitecto Nocturno Full-Stack & Web3'
      : 'Builder Nocturno';
  }
  if (subPerRoot >= 2) {
    return /backend|sql|fullstack|api/i.test(topTopic)
      ? 'Arquitecto Orquestador Full-Stack'
      : 'Director de Enjambres IA';
  }
  if (chaosEvents >= 100) {
    return 'Persistencia en modo debug';
  }
  return 'Ingeniero AI-First';
}

export function computeSourceHash(payload: WrappedPayload): string {
  const fingerprint = JSON.stringify({
    first: payload.pro.dateRange.firstDate,
    last: payload.pro.dateRange.lastDate,
    prompts: payload.pro.totals.humanPrompts,
    steps: payload.pro.totals.totalSteps,
    tools: payload.pro.totals.toolCalls,
  });
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < fingerprint.length; i++) {
    const ch = fingerprint.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function extractSubmissionStats(payload: WrappedPayload): SubmissionSummary['stats'] {
  const t = payload.pro.totals;
  const autonomyRatio = +(t.totalSteps / Math.max(1, t.humanPrompts)).toFixed(1);
  const aiHumanRatio = Math.round(t.totalAiWords / Math.max(1, t.userWords));
  const peakHour = computePeakHour(payload.pro.hourlyPrompts);
  const nightPct = computeNightPct(payload.pro.hourlyPrompts);
  const topModel = resolveTopModel(payload.pro.t3Models);
  const topTopic = payload.pro.topicBuckets[0]?.name || 'General';
  const chaosEvents = payload.chaos?.scopeSummary.totalChaosEvents ?? (t.errorSteps + t.statusErrorSteps);

  return {
    prompts: t.humanPrompts,
    steps: t.totalSteps,
    toolCalls: t.toolCalls,
    activeHours: t.activeAgentHours,
    activeDays: payload.pro.dateRange.totalActiveDays,
    maxStreak: payload.pro.dateRange.maxStreak,
    aiHumanRatio,
    autonomyRatio,
    peakHour,
    nightPct,
    topModel,
    topTopic,
    chaosEvents,
  };
}

export interface PercentileBreakdown {
  autonomyTopPct: number;
  promptsTopPct: number;
  nightTopPct: number;
  ratioTopPct: number;
  chaosTopPct: number;
  sampleSize: number;
}

function topPercentile(value: number, population: number[]): number {
  if (population.length < 20) return 0;
  const beatOrEqual = population.filter(v => v <= value).length;
  const pctFromTop = Math.max(1, Math.min(99, Math.round(100 - ((beatOrEqual - 1) / population.length) * 100)));
  return pctFromTop;
}

export function computePercentiles(target: SubmissionSummary, all: SubmissionSummary[]): PercentileBreakdown {
  const pool = all.filter(s => s.includeInLeaderboard && !s.isDemo && s.year === target.year);
  const sample = [...new Map(pool.map(s => [s.sourceHash, s])).values()];
  return {
    autonomyTopPct: topPercentile(target.stats.autonomyRatio, sample.map(s => s.stats.autonomyRatio)),
    promptsTopPct: topPercentile(target.stats.prompts, sample.map(s => s.stats.prompts)),
    nightTopPct: topPercentile(target.stats.nightPct, sample.map(s => s.stats.nightPct)),
    ratioTopPct: topPercentile(target.stats.aiHumanRatio, sample.map(s => s.stats.aiHumanRatio)),
    chaosTopPct: topPercentile(target.stats.chaosEvents, sample.map(s => s.stats.chaosEvents)),
    sampleSize: sample.length,
  };
}

export interface PartyComparison {
  a: SubmissionSummary;
  b: SubmissionSummary;
  combined: {
    prompts: number;
    steps: number;
    toolCalls: number;
    activeHours: number;
    chaosEvents: number;
  };
  winners: {
    prompts: string;
    autonomy: string;
    nightOwl: string;
    chaosSurvivor: string;
    streak: string;
  };
}

export function compareSubmissions(a: SubmissionSummary, b: SubmissionSummary): PartyComparison {
  return {
    a,
    b,
    combined: {
      prompts: a.stats.prompts + b.stats.prompts,
      steps: a.stats.steps + b.stats.steps,
      toolCalls: a.stats.toolCalls + b.stats.toolCalls,
      activeHours: +(a.stats.activeHours + b.stats.activeHours).toFixed(1),
      chaosEvents: a.stats.chaosEvents + b.stats.chaosEvents,
    },
    winners: {
      prompts: a.stats.prompts >= b.stats.prompts ? a.handle : b.handle,
      autonomy: a.stats.autonomyRatio >= b.stats.autonomyRatio ? a.handle : b.handle,
      nightOwl: a.stats.nightPct >= b.stats.nightPct ? a.handle : b.handle,
      chaosSurvivor: a.stats.chaosEvents >= b.stats.chaosEvents ? a.handle : b.handle,
      streak: a.stats.maxStreak >= b.stats.maxStreak ? a.handle : b.handle,
    },
  };
}

export function derivePromptInvestigation(payload: WrappedPayload): PromptInvestigation {
  const existing = payload.chaos?.promptInvestigation;
  if (existing && (existing.worst || existing.funniest || existing.suspects.length > 0)) {
    return existing;
  }

  const suspects: PromptSuspect[] = [];
  const chaos = payload.chaos;
  const burst = chaos?.errorBurst;

  if (burst && burst.promptSequence.length > 0) {
    const trigger = burst.promptSequence.find(p => p.text.length < 100 && !p.text.startsWith('⚡')) || burst.promptSequence[0];
    suspects.push({
      category: 'worst',
      label: 'Detonante de Caos API',
      quote: trigger.text,
      timestamp: `${burst.dateLocal} (${trigger.time})`,
      context: burst.title,
      damageReport: `${burst.totalErrorsInBurst} errores registrados en ${burst.windowSeconds}s`,
      score: 96,
    });
  } else if (chaos?.worstConversations[0]) {
    const wc = chaos.worstConversations[0];
    suspects.push({
      category: 'worst',
      label: 'Sesión más accidentada',
      quote: payload.pro.linguistic.longestPrompt?.snippet || `Sesión en ${wc.title}`,
      timestamp: payload.pro.dateRange.lastDate,
      context: `${wc.title} (${wc.platform})`,
      damageReport: `${wc.total} eventos de error acumulados`,
      score: 88,
    });
  }

  for (const h of chaos?.highlights || []) {
    const tagLower = h.tag.toLowerCase();
    const category: PromptSuspect['category'] =
      /paciencia|503|timeout|auditor|amnesia/.test(tagLower)
        ? 'impatient'
        : /limpieza|absurda|confetti|easter|side/.test(tagLower)
          ? 'weirdest'
          : 'funniest';
    suspects.push({
      category,
      label: h.tag,
      quote: h.quote,
      timestamp: h.time,
      context: h.context,
      damageReport: category === 'impatient' ? 'Tensión detectada en sesión activa' : 'Hallazgo literal en logs',
      score: category === 'funniest' ? 94 : 89,
    });
  }

  if (!suspects.some(s => s.category === 'worst') && payload.pro.linguistic.longestPrompt) {
    const lp = payload.pro.linguistic.longestPrompt;
    suspects.push({
      category: 'worst',
      label: 'Prompt maratón / sobrecarga',
      quote: lp.snippet,
      timestamp: lp.dateStr,
      context: lp.title,
      damageReport: `${lp.words.toLocaleString('en-US')} palabras en un solo envío`,
      score: 84,
    });
  }

  return {
    worst: suspects.find(s => s.category === 'worst') || suspects[0],
    funniest: suspects.find(s => s.category === 'funniest') || suspects[1] || suspects[0],
    impatient: suspects.find(s => s.category === 'impatient'),
    weirdest: suspects.find(s => s.category === 'weirdest'),
    suspects,
  };
}
