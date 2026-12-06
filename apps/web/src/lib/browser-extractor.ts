import {
  extractCopilotCliEvents,
  extractCopilotEventsFromSession,
  extractDeepSeekEventsFromExport,
  isDeepSeekExportShape,
  normalizeWrappedInput,
  replayCopilotJsonl,
  sanitizePayload,
  type WrappedPayload,
} from '@ai-wrapped/core';

export interface BrowserLogFile {
  name: string;
  path?: string;
  text: string;
}

interface Event {
  id: string;
  conversation: string;
  platform: string;
  timestamp: string;
  kind: 'user' | 'assistant' | 'tool' | 'error';
  text?: string;
  tool?: string;
  child?: boolean;
}

interface Stamp {
  day: string;
  month: string;
  hour: number;
  dow: number;
}

const CATCHPHRASES = ['sigue', 'dale', 'ok', 'gracias', 'no funciona', 'otra vez', 'hazlo', 'continúa'] as const;
type Catchphrase = (typeof CATCHPHRASES)[number];

function humanText(text: string): string {
  const value = text.trim();
  if (/^(<environment_context>|<permissions instructions>|<turn_aborted>|<task-notification>|<system-reminder>|<command-name>|<local-command|<user_instructions>|# AGENTS\.md|\[T3 Code:|Delegated task |Message Type:|You are a.*agent)/i.test(value)) {
    return '';
  }
  return value;
}

function contentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((b: any) => b && (b.type === 'text' || b.type === 'input_text' || b.type === 'output_text'))
    .map((b: any) => b.text || '')
    .join('\n');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function detectAntigravityFolder(filePath: string): { convId: string; source: string; isFull: boolean } | null {
  const normalized = filePath.replace(/\\/g, '/');
  const match = normalized.match(/\/([^/]+)\/\.system_generated\/logs\/(transcript_full|transcript)\.jsonl$/i);
  if (!match) return null;
  let source = 'Antigravity';
  if (normalized.includes('antigravity-cli')) source = 'antigravity-cli';
  else if (normalized.includes('antigravity-ide')) source = 'antigravity-ide';
  else if (normalized.includes('antigravity-acp')) source = 'T3 Antigravity';
  return { convId: match[1], source, isFull: match[2].toLowerCase() === 'transcript_full' };
}

/**
 * Parses raw Claude Code, Codex, and Antigravity .jsonl files 100% locally in the browser tab.
 * Zero prompt text is retained in the returned payload.
 */
export async function extractBrowserJsonlLogs(
  files: BrowserLogFile[],
  options: { environment: string; year: number; timezone: string }
): Promise<WrappedPayload> {
  const year = options.year;
  const timezone = options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error('El año debe estar entre 2000 y 2100.');
  }

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    throw new Error(`Zona horaria no válida: ${timezone}`);
  }

  const stamp = (timestamp: string): Stamp | null => {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return null;
    const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
    if (Number(parts.year) !== year) return null;
    const day = `${parts.year}-${parts.month}-${parts.day}`;
    return { day, month: day.slice(0, 7), hour: Number(parts.hour), dow: new Date(`${day}T12:00:00Z`).getUTCDay() };
  };

  // Deduplicate transcript_full.jsonl vs transcript.jsonl inside the same Antigravity folder.
  const fullDirs = new Set<string>();
  for (const f of files) {
    const ag = detectAntigravityFolder(f.path || f.name);
    if (ag?.isFull) fullDirs.add(ag.convId);
  }

  const events: Event[] = [];
  const seen = new Set<string>();
  let excludedRecords = 0;
  const countsBySource = new Map<string, number>();

  const add = (e: Event) => {
    if (!stamp(e.timestamp)) {
      excludedRecords++;
      return;
    }
    if (seen.has(e.id)) return;
    seen.add(e.id);
    events.push(e);
  };

  for (const file of files) {
    const filePath = file.path || file.name;
    const ag = detectAntigravityFolder(filePath);
    if (ag && !ag.isFull && fullDirs.has(ag.convId)) continue;

    const rawTrimmed = file.text.trim();
    if (!rawTrimmed) continue;

    // 0a. Check official DeepSeek Web export (`conversations.json`)
    if (file.name.toLowerCase().endsWith('.json') && (rawTrimmed.startsWith('{') || rawTrimmed.startsWith('['))) {
      try {
        const parsedJson = JSON.parse(rawTrimmed);
        if (isDeepSeekExportShape(parsedJson)) {
          const dsEvents = extractDeepSeekEventsFromExport(parsedJson, file.name);
          if (dsEvents.length) {
            countsBySource.set('DeepSeek', (countsBySource.get('DeepSeek') || 0) + 1);
            for (const ev of dsEvents) {
              if (ev.kind === 'user') {
                const text = humanText(ev.text || '');
                if (text) add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: 'user', text });
              } else {
                add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: ev.kind, text: ev.text, tool: ev.tool });
              }
            }
          }
          continue;
        }
        // 0b. Check VS Code Copilot Chat `.json` session (`{ requests: [...] }`)
        if (parsedJson && typeof parsedJson === 'object' && Array.isArray((parsedJson as { requests?: unknown }).requests)) {
          const copEvents = extractCopilotEventsFromSession(parsedJson as Record<string, unknown>, file.name, 'GitHub Copilot (VS Code)');
          if (copEvents.length) {
            countsBySource.set('GitHub Copilot (VS Code)', (countsBySource.get('GitHub Copilot (VS Code)') || 0) + 1);
            for (const ev of copEvents) {
              if (ev.kind === 'user') {
                const text = humanText(ev.text || '');
                if (text) add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: 'user', text });
              } else {
                add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: ev.kind, text: ev.text, tool: ev.tool });
              }
            }
          }
          continue;
        }
      } catch {
        // Fall through to standard row parsing below
      }
    }

    let rows: any[] = [];
    if (file.name.toLowerCase().endsWith('.json') && rawTrimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(rawTrimmed);
        if (Array.isArray(parsed?.messages)) rows = parsed.messages;
      } catch {
        excludedRecords++;
      }
    } else if (file.name.toLowerCase().endsWith('.json') && rawTrimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(rawTrimmed);
        if (Array.isArray(parsed)) rows = parsed;
      } catch {
        excludedRecords++;
      }
    } else {
      for (const line of file.text.split('\n')) {
        if (!line.trim()) continue;
        try {
          rows.push(JSON.parse(line));
        } catch {
          excludedRecords++;
        }
      }
    }
    if (!rows.length) continue;

    // 0c. Check VS Code Copilot incremental `.jsonl` patch log (`kind: 0` with `v.requests`)
    if (rows.some(r => r && r.kind === 0 && r.v && typeof r.v === 'object' && 'requests' in r.v)) {
      const state = replayCopilotJsonl(file.text);
      const copEvents = extractCopilotEventsFromSession(state, file.name, 'GitHub Copilot (VS Code)');
      if (copEvents.length) {
        countsBySource.set('GitHub Copilot (VS Code)', (countsBySource.get('GitHub Copilot (VS Code)') || 0) + 1);
        for (const ev of copEvents) {
          if (ev.kind === 'user') {
            const text = humanText(ev.text || '');
            if (text) add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: 'user', text });
          } else {
            add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: ev.kind, text: ev.text, tool: ev.tool });
          }
        }
      }
      continue;
    }

    // 0d. Check Copilot CLI `.jsonl` (`user.message`, `tool.execution_start`)
    if (rows.some(r => r && (r.type === 'user.message' || r.type === 'assistant.message' || r.type === 'tool.execution_start'))) {
      const cliEvents = extractCopilotCliEvents(rows, file.name);
      if (cliEvents.length) {
        countsBySource.set('GitHub Copilot CLI', (countsBySource.get('GitHub Copilot CLI') || 0) + 1);
        for (const ev of cliEvents) {
          if (ev.kind === 'user') {
            const text = humanText(ev.text || '');
            if (text) add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: 'user', text });
          } else {
            add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, timestamp: ev.timestamp, kind: ev.kind, text: ev.text, tool: ev.tool });
          }
        }
      }
      continue;
    }

    const isAntigravity = Boolean(ag) || rows.some(r => typeof r.step_index === 'number' && typeof r.type === 'string' && typeof r.created_at === 'string');
    const isCodex = !isAntigravity && rows.some(r => r.type === 'session_meta' || r.type === 'response_item' || r.type === 'event_msg');
    const isClaude = !isAntigravity && !isCodex && rows.some(r => (r.type === 'user' || r.type === 'assistant') && r.message);
    const isGeminiCli = !isAntigravity && !isCodex && !isClaude && rows.some(r => (r.type === 'user' || r.type === 'gemini') && !r.message && (r.timestamp || r.createdAt));

    if (isAntigravity) {
      const sourceName = ag?.source || 'Antigravity';
      const convId = ag?.convId || file.name;
      countsBySource.set(sourceName, (countsBySource.get(sourceName) || 0) + 1);
      for (const s of rows) {
        if (!s.created_at) continue;
        const id = `${convId}:${s.step_index}:${s.created_at}:${s.type}`;
        const base = { id, conversation: convId, platform: sourceName, timestamp: s.created_at, child: false };
        const raw = String(s.content || '');
        const text = (raw.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i)?.[1] || raw.replace(/<ADDITIONAL_METADATA>[\s\S]*$/i, '')).trim();
        if (s.type === 'USER_INPUT' && s.source === 'USER_EXPLICIT' && humanText(text)) {
          add({ ...base, kind: 'user', text });
        } else if (s.type === 'ERROR_MESSAGE' || s.status === 'ERROR') {
          add({ ...base, kind: 'error' });
        } else if (s.type === 'PLANNER_RESPONSE') {
          add({ ...base, kind: 'assistant', text });
        }
        for (const [i, tool] of ((s.tool_calls as any[]) || []).entries()) {
          add({ ...base, id: `${id}:tool:${i}`, kind: 'tool', tool: tool?.name });
        }
      }
    } else if (isCodex) {
      countsBySource.set('Codex', (countsBySource.get('Codex') || 0) + 1);
      const metas = rows.filter(r => r.type === 'session_meta').map(r => r.payload);
      const codexId = metas[0]?.id || metas[0]?.session_id || file.name;
      const completedToolTypes = ['CommandExecution', 'McpToolCall', 'FileChange', 'ImageView'];
      const hasCompletedTools = rows.some(
        r => r.type === 'event_msg' && r.payload?.type === 'item_completed' && completedToolTypes.includes(r.payload?.item?.type)
      );
      const child = metas.some(m => m?.parent_thread_id || (typeof m?.source === 'object' && m.source?.subagent));
      for (const row of rows) {
        const timestamp = row.timestamp;
        if (!timestamp) continue;
        const base = { conversation: codexId, platform: 'Codex', timestamp, child };
        if (row.type === 'event_msg' && row.payload?.type === 'item_completed' && completedToolTypes.includes(row.payload.item?.type)) {
          const item = row.payload.item;
          const id = item.id || (await sha256Hex(JSON.stringify([codexId, timestamp, item.type])));
          add({ ...base, id: `codex:tool:${id}`, kind: 'tool', tool: item.tool || item.type });
          if (item.status === 'failed' || item.result?.isError || (typeof item.exit_code === 'number' && item.exit_code !== 0)) {
            add({ ...base, id: `codex:error:${id}`, kind: 'error' });
          }
        } else if (row.type === 'response_item') {
          const p = row.payload || {};
          const id = p.id || p.call_id || (await sha256Hex(JSON.stringify([codexId, timestamp, p])));
          if (p.type === 'message') {
            const text = contentText(p.content);
            if (p.role === 'user' && humanText(text)) add({ ...base, id: `codex:${id}`, kind: 'user', text });
            else if (p.role === 'assistant' && text) add({ ...base, id: `codex:${id}`, kind: 'assistant', text });
          } else if (!hasCompletedTools && (p.type === 'function_call' || p.type === 'custom_tool_call')) {
            add({ ...base, id: `codex:tool:${id}`, kind: 'tool', tool: p.name });
          }
        }
      }
    } else if (isClaude) {
      countsBySource.set('Claude Code', (countsBySource.get('Claude Code') || 0) + 1);
      for (const row of rows) {
        const timestamp = row.timestamp;
        if (!timestamp) continue;
        const nativeId = row.sessionId || file.name;
        const base = { conversation: nativeId, platform: 'Claude Code', timestamp, child: row.isSidechain === true };
        const content = row.message?.content;
        const text = contentText(content);
        const id = row.uuid || (await sha256Hex(JSON.stringify([nativeId, timestamp, content])));
        if (row.type === 'user') {
          const origin = row.origin?.kind;
          if ((!origin || origin === 'human') && !row.isMeta && row.promptSource !== 'system' && humanText(text)) {
            add({ ...base, id: `claude:${id}`, kind: 'user', text });
          }
          if (Array.isArray(content)) {
            for (const b of content) {
              if (b?.type === 'tool_result' && b.is_error) {
                add({ ...base, id: `claude:error:${b.tool_use_id || id}`, kind: 'error' });
              }
            }
          }
        } else if (row.type === 'assistant') {
          if (text) add({ ...base, id: `claude:${id}`, kind: 'assistant', text });
          if (Array.isArray(content)) {
            for (const b of content) {
              if (b?.type === 'tool_use') {
                add({ ...base, id: `claude:tool:${b.id || id}`, kind: 'tool', tool: b.name });
              }
            }
          }
        }
      }
    } else if (isGeminiCli) {
      countsBySource.set('Gemini CLI', (countsBySource.get('Gemini CLI') || 0) + 1);
      for (const [idx, msg] of rows.entries()) {
        const ts = msg?.timestamp || msg?.createdAt;
        if (!ts) continue;
        const id = `gemini:${file.name}:${msg.id || idx}`;
        const text = contentText(msg.content);
        if (msg.type === 'user' && humanText(text)) {
          add({ id, conversation: file.name, platform: 'Gemini CLI', kind: 'user', timestamp: String(ts), text });
        } else if ((msg.type === 'gemini' || msg.type === 'model' || msg.type === 'assistant') && text) {
          add({ id, conversation: file.name, platform: 'Gemini CLI', kind: 'assistant', timestamp: String(ts), text });
        } else if (msg.type === 'error' || msg.error) {
          add({ id: `${id}:err`, conversation: file.name, platform: 'Gemini CLI', kind: 'error', timestamp: String(ts) });
        }
        for (const [tIdx, tool] of ((msg.toolCalls as any[]) || []).entries()) {
          add({ id: `${id}:tool:${tool?.id || tIdx}`, conversation: file.name, platform: 'Gemini CLI', kind: 'tool', timestamp: String(ts), tool: tool?.name });
        }
      }
    }
  }

  const promptKeys = new Set<string>();
  const filtered: Event[] = [];
  for (const e of events) {
    if (e.kind !== 'user') {
      filtered.push(e);
      continue;
    }
    const key = await sha256Hex(`${new Date(e.timestamp).toISOString()}|${e.text?.trim()}`);
    if (promptKeys.has(key)) continue;
    promptKeys.add(key);
    filtered.push(e);
  }

  const hourly = Array(24).fill(0);
  const dow = Array(7).fill(0);
  const days = new Set<string>();
  const months = new Map<string, { prompts: number; steps: number; toolCalls: number; days: Set<string> }>();
  const platforms: WrappedPayload['pro']['platforms'] = {};
  const convs = new Map<string, { id: string; platform: string; title: string; stepCount: number; userPrompts: number; toolCalls: number; child: boolean }>();
  const tools: Record<string, number> = {};
  const phrases: Record<string, number> = {};
  let prompts = 0, userWords = 0, aiWords = 0, toolCount = 0, errorCount = 0, assistants = 0;

  for (const event of filtered) {
    const t = stamp(event.timestamp)!;
    const platform = (platforms[event.platform] ||= { rootConvs: 0, subagents: 0, prompts: 0, steps: 0, toolCalls: 0 });
    const m = months.get(t.month) || { prompts: 0, steps: 0, toolCalls: 0, days: new Set<string>() };
    months.set(t.month, m);
    let conv = convs.get(event.conversation);
    if (!conv) {
      const convHash = (await sha256Hex(event.conversation)).slice(0, 16);
      conv = { id: convHash, platform: event.platform, title: `Sesión ${convs.size + 1}`, stepCount: 0, userPrompts: 0, toolCalls: 0, child: !!event.child };
      convs.set(event.conversation, conv);
      if (conv.child) platform.subagents++;
      else platform.rootConvs++;
    }
    conv.stepCount++;
    platform.steps++;
    m.steps++;
    if (event.kind === 'user') {
      prompts++;
      platform.prompts++;
      conv.userPrompts++;
      m.prompts++;
      days.add(t.day);
      m.days.add(t.day);
      hourly[t.hour]++;
      dow[t.dow]++;
      userWords += event.text!.split(/\s+/).length;
      const phrase = event.text!.toLowerCase().trim().replace(/[.!¡?¿]+$/g, '') as Catchphrase;
      if ((CATCHPHRASES as readonly string[]).includes(phrase)) phrases[phrase] = (phrases[phrase] || 0) + 1;
    } else if (event.kind === 'tool') {
      toolCount++;
      conv.toolCalls++;
      platform.toolCalls++;
      m.toolCalls++;
      const tName = event.tool || 'Sin nombre';
      tools[tName] = (tools[tName] || 0) + 1;
    } else if (event.kind === 'assistant') {
      assistants++;
      aiWords += event.text?.trim().split(/\s+/).length || 0;
    } else {
      errorCount++;
    }
  }

  const eventIndex: NonNullable<WrappedPayload['eventIndex']> = [];
  for (const e of filtered) {
    const t = stamp(e.timestamp)!;
    const phrase = e.kind === 'user' ? (e.text!.toLowerCase().trim().replace(/[.!¡?¿]+$/g, '') as Catchphrase) : '';
    const idHash = (await sha256Hex(e.kind === 'user' ? `${new Date(e.timestamp).toISOString()}|${e.text?.trim()}` : e.id)).slice(0, 32);
    const sessionHash = (await sha256Hex(e.conversation)).slice(0, 32);
    eventIndex.push({
      id: idHash,
      session: sessionHash,
      source: e.platform,
      day: t.day,
      hour: t.hour,
      kind: e.kind,
      words: e.text?.trim().split(/\s+/).length || 0,
      child: !!e.child,
      ...(e.tool ? { tool: /^[a-zA-Z0-9_.:-]{1,100}$/.test(e.tool) ? e.tool : 'otra-herramienta' } : {}),
      ...((CATCHPHRASES as readonly string[]).includes(phrase) ? { phrase: phrase as Catchphrase } : {}),
    });
  }

  const sortedDays = [...days].sort();
  let streak = 0, maxStreak = 0, prev = 0;
  for (const d of sortedDays) {
    const n = Date.parse(d);
    streak = n - prev === 86400000 ? streak + 1 : 1;
    maxStreak = Math.max(maxStreak, streak);
    prev = n;
  }

  const sources = Array.from(countsBySource.entries()).map(([name, fileCount]) => ({
    name,
    status: 'included' as const,
    files: fileCount,
    note: 'Leído localmente en el navegador (.jsonl) sin subir archivos al servidor.',
  }));

  const envLabel = (options.environment || 'Navegador').trim().slice(0, 40) || 'Navegador';
  const envId = (await sha256Hex(`browser|${envLabel}|${year}|${timezone}`)).slice(0, 32);

  return sanitizePayload(
    normalizeWrappedInput({
      generatedAt: new Date().toISOString(),
      timezone,
      hostUser: 'dev',
      environment: { id: envId, label: envLabel },
      eventIndex,
      runIndex: [],
      coverage: {
        year,
        sources,
        warnings: [
          'Lectura directa en el navegador a partir de archivos .jsonl seleccionados.',
          'Para incluir la base SQLite de T3 Code o credenciales locales de GitHub CLI, usa la CLI.',
        ],
        excludedRecords,
        includesText: false,
        method: 'Lectura local en navegador (.jsonl); fecha local del evento; sin texto de prompts ni rutas en la exportación.',
      },
      pro: {
        dateRange: { firstDate: sortedDays[0] || '', lastDate: sortedDays.at(-1) || '', totalActiveDays: days.size, maxStreak },
        totals: {
          rootConversations: [...convs.values()].filter(c => !c.child).length,
          subagentConversations: [...convs.values()].filter(c => c.child).length,
          humanPrompts: prompts,
          totalSteps: filtered.length,
          plannerResponses: assistants,
          toolCalls: toolCount,
          errorSteps: errorCount,
          statusErrorSteps: 0,
          userWords,
          totalAiWords: aiWords,
          aiOutputWords: aiWords,
          t3Runs: 0,
          t3RunDurationMinutes: 0,
          avgPromptWords: prompts ? Math.round(userWords / prompts) : 0,
        },
        platforms,
        t3Models: {},
        hourlyPrompts: hourly,
        dowPrompts: dow,
        monthlySummary: [...months.entries()]
          .sort()
          .map(([month, v]) => ({ month, prompts: v.prompts, steps: v.steps, toolCalls: v.toolCalls, activeDays: v.days.size })),
        topConversationsBySteps: [...convs.values()].filter(c => !c.child).sort((a, b) => b.stepCount - a.stepCount).slice(0, 6),
        topTools: Object.entries(tools).sort((a, b) => b[1] - a[1]).slice(0, 12),
        topicBuckets: [],
      },
      chaos: {
        scopeSummary: { errorMessageSteps: errorCount, stepStatusErrorCount: 0, totalChaosEvents: errorCount, t3FailedRuns: 0, t3InterruptedRuns: 0 },
        catchphrases: Object.entries(phrases)
          .sort((a, b) => b[1] - a[1])
          .map(([label, count]) => ({ label, count, note: 'Prompt completo, normalizado a minúsculas.' })),
        highlights: [],
        worstDays: [],
        worstConversations: [],
      },
    }),
    true
  );
}
