import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  compareSubmissions,
  computeArchetype,
  computePercentiles,
  computeSourceHash,
  extractSubmissionStats,
  normalizeWrappedInput,
  sanitizePayload,
  SubmissionCreateSchema,
  type PartyComparison,
  type PercentileBreakdown,
  type SubmissionSummary,
} from '@ai-wrapped/core';
import { getSeedSubmissions } from './seed-data';

const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'submissions.json');

let memoryFallback: SubmissionSummary[] | null = null;

function hasSupabaseConfig(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, key, { auth: { persistSession: false } });
}

function readLocalStore(): SubmissionSummary[] {
  if (memoryFallback) return memoryFallback;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryFallback = parsed;
        return parsed;
      }
    }
    const seeds = getSeedSubmissions();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(seeds, null, 2), 'utf8');
    memoryFallback = seeds;
    return seeds;
  } catch {
    memoryFallback = getSeedSubmissions();
    return memoryFallback;
  }
}

function writeLocalStore(items: SubmissionSummary[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const temporary = `${DATA_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(temporary, DATA_FILE);
    memoryFallback = items;
  } catch {
    throw new Error("No se pudo guardar el perfil. Configura almacenamiento persistente para publicar.");
  }
}

export function getStorageMode(): 'supabase' | 'local' {
  return hasSupabaseConfig() ? 'supabase' : 'local';
}

export async function listSubmissions(): Promise<SubmissionSummary[]> {
  if (hasSupabaseConfig()) {
    try {
      const sb = getSupabaseAdmin();
      const { data, error } = await sb
        .from('submissions')
        .select('*')
        .order('steps', { ascending: false })
        .limit(100);
      if (!error && data && data.length > 0) {
        return data.map(row => ({
          id: row.id,
          slug: row.slug,
          handle: row.handle,
          machineLabel: row.machine_label,
          anonymousMode: row.anonymous_mode,
          includeInLeaderboard: row.include_in_leaderboard,
          verifiedMcp: row.verified_mcp,
          isDemo: row.is_demo,
          year: row.year,
          archetype: row.archetype,
          sourceHash: row.source_hash,
          createdAt: row.created_at,
          stats: {
            prompts: row.prompts,
            steps: row.steps,
            toolCalls: row.tool_calls,
            activeHours: Number(row.active_hours),
            activeDays: row.active_days,
            maxStreak: row.max_streak,
            aiHumanRatio: row.ai_human_ratio,
            autonomyRatio: Number(row.autonomy_ratio),
            peakHour: row.peak_hour,
            nightPct: row.night_pct,
            topModel: row.top_model,
            topTopic: row.top_topic,
            chaosEvents: row.chaos_events,
          },
          payload: row.payload,
        }));
      }
    } catch {
      // Fallback to local seeds if Supabase table isn't initialized yet
    }
  }
  return [...readLocalStore()].sort((a, b) => b.stats.steps - a.stats.steps);
}

export async function getSubmissionBySlug(slug: string): Promise<{
  submission: SubmissionSummary;
  percentiles: PercentileBreakdown;
} | null> {
  const all = await listSubmissions();
  const found = all.find(s => s.slug === slug);
  if (!found) return null;
  return {
    submission: found,
    percentiles: computePercentiles(found, all),
  };
}

export async function createSubmission(rawBody: unknown): Promise<{
  submission: SubmissionSummary;
  percentiles: PercentileBreakdown;
  deduplicated: boolean;
}> {
  const input = SubmissionCreateSchema.parse(rawBody);
  const normalized = normalizeWrappedInput(input.payload);
  const sanitized = sanitizePayload(normalized, true);
  // Public profiles contain aggregate stats only, never the cross-device event index.
  delete sanitized.eventIndex;
  delete sanitized.runIndex;
  delete sanitized.environments;
  delete sanitized.environment;
  const sourceHash = crypto.createHash('sha256').update(JSON.stringify(sanitized.pro)).digest('hex');
  const stats = extractSubmissionStats(sanitized);
  const archetype = computeArchetype(sanitized);
  const all = await listSubmissions();

  const existing = all.find(s => s.sourceHash === sourceHash && s.handle.toLowerCase() === input.handle.toLowerCase());
  if (existing) {
    return {
      submission: existing,
      percentiles: computePercentiles(existing, all),
      deduplicated: true,
    };
  }

  const year = sanitized.coverage?.year || Number(sanitized.pro.dateRange.lastDate.slice(0,4)) || new Date().getFullYear();
  const publicHandle = input.anonymousMode ? `anon-${sourceHash.slice(0,8)}` : input.handle;
  const baseSlug = `${publicHandle.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}-${year}`;
  const slugExists = all.some(s => s.slug === baseSlug);
  const slug = slugExists ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;

  const created: SubmissionSummary = {
    id: crypto.randomUUID(),
    slug,
    handle: input.anonymousMode ? `anon-${sourceHash.slice(0, 4)}` : input.handle,
    machineLabel: input.anonymousMode ? 'Equipo Privado' : input.machineLabel,
    anonymousMode: input.anonymousMode,
    includeInLeaderboard: input.includeInLeaderboard,
    verifiedMcp: false,
    isDemo: false,
    year,
    archetype,
    sourceHash,
    createdAt: new Date().toISOString(),
    stats,
    payload: sanitized,
  };

  if (hasSupabaseConfig()) {
    const sb = getSupabaseAdmin();
    const { error } = await sb.from('submissions').insert({
      id: created.id,
      slug: created.slug,
      handle: created.handle,
      machine_label: created.machineLabel,
      anonymous_mode: created.anonymousMode,
      include_in_leaderboard: created.includeInLeaderboard,
      verified_mcp: created.verifiedMcp,
      is_demo: created.isDemo,
      year: created.year,
      archetype: created.archetype,
      source_hash: created.sourceHash,
      prompts: created.stats.prompts,
      steps: created.stats.steps,
      tool_calls: created.stats.toolCalls,
      active_hours: created.stats.activeHours,
      active_days: created.stats.activeDays,
      max_streak: created.stats.maxStreak,
      ai_human_ratio: created.stats.aiHumanRatio,
      autonomy_ratio: created.stats.autonomyRatio,
      peak_hour: created.stats.peakHour,
      night_pct: created.stats.nightPct,
      top_model: created.stats.topModel,
      top_topic: created.stats.topTopic,
      chaos_events: created.stats.chaosEvents,
      payload: created.payload,
    });
    if (error) throw new Error(`Error Supabase: ${error.message}`);
  } else {
    writeLocalStore([created, ...readLocalStore()]);
  }

  const updatedAll = [created, ...all];
  return {
    submission: created,
    percentiles: computePercentiles(created, updatedAll),
    deduplicated: false,
  };
}

export async function getComparison(slugA: string, slugB: string): Promise<PartyComparison | null> {
  const all = await listSubmissions();
  const a = all.find(s => s.slug === slugA) || all[0];
  const b = all.find(s => s.slug === slugB) || all[1] || all[0];
  if (!a || !b) return null;
  return compareSubmissions(a, b);
}
