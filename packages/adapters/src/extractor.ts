import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { normalizeWrappedInput, sanitizePayload, type ExtractedProviderEvent, type WrappedPayload } from '@ai-wrapped/core';
import { findCursorDbPaths, findT3AcpBase } from './scanner.js';
import { scanCopilotLocalEvents } from './copilot.js';
import { scanDeepSeekLocalEvents } from './deepseek.js';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
export interface ExtractOptions {
  homeDir?: string;
  environment?: string;
  year?: number;
  timezone?: string;
  utcOffsetHours?: number;
  timezoneLabel?: string;
  anonymousMode?: boolean;
  deepseekPaths?: string[];
}
interface Event {
  id: string; conversation: string; platform: string; timestamp: string;
  kind: 'user' | 'assistant' | 'tool' | 'error'; text?: string; tool?: string; child?: boolean;
}
interface Stamp { day: string; month: string; hour: number; dow: number }

/** Conservative filter for injected context and machine-originated messages. */
export function humanText(text: string): string {
  const value = text.trim();
  if (/^(<environment_context>|<permissions instructions>|<turn_aborted>|<task-notification>|<system-reminder>|<command-name>|<local-command|<user_instructions>|# AGENTS\.md|\[T3 Code:|Delegated task |Message Type:|You are a.*agent)/i.test(value)) return '';
  return value;
}
function files(dir: string, extension: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const result: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...files(full, extension));
    else if (entry.isFile() && entry.name.endsWith(extension)) result.push(full);
  }
  return result;
}
function contentText(content: any): string {
  return typeof content === 'string' ? content : Array.isArray(content)
    ? content.filter(b => b.type === 'text' || b.type === 'input_text' || b.type === 'output_text').map(b => b.text || '').join('\n') : '';
}
const hash = (s: string) => createHash('sha256').update(s).digest('hex');

export function extractLocalWrapped(options: ExtractOptions = {}): WrappedPayload {
  const home = options.homeDir || os.homedir();
  const timezone = options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const year = options.year ?? new Date().getFullYear();
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error('El año debe estar entre 2000 y 2100.');
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const stamp = (timestamp: string): Stamp | null => {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return null;
    const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
    if (Number(parts.year) !== year) return null;
    const day = `${parts.year}-${parts.month}-${parts.day}`;
    return { day, month: day.slice(0, 7), hour: Number(parts.hour), dow: new Date(`${day}T12:00:00Z`).getUTCDay() };
  };
  const sources: NonNullable<WrappedPayload['coverage']>['sources'] = [];
  const warnings: string[] = [];
  const events: Event[] = [];
  const nativeToT3 = new Map<string, string>();
  const children = new Set<string>();
  const seen = new Set<string>();
  let excludedRecords = 0;
  const add = (event: Event) => {
    if (!stamp(event.timestamp)) { excludedRecords++; return; }
    if (seen.has(event.id)) return;
    seen.add(event.id);
    events.push(event);
  };
  const models: WrappedPayload['pro']['t3Models'] = {};
  let runs = 0, runMinutes = 0;
  const runIndex: NonNullable<WrappedPayload['runIndex']> = [];
  const t3Path = path.join(home, '.t3', 'userdata', 'statev2.sqlite');
  if (fs.existsSync(t3Path)) {
    let db: InstanceType<typeof DatabaseSync> | undefined;
    try {
      db = new DatabaseSync(t3Path, { readOnly: true });
      for (const row of db.prepare('SELECT thread_id, payload_json FROM orchestration_v2_projection_threads').all() as any[]) {
        const p = JSON.parse(row.payload_json);
        if (p.lineage?.parentThreadId || /thread:(subagent|delegated-task):/.test(row.thread_id)) children.add(row.thread_id);
        if (row.thread_id.startsWith('import:')) nativeToT3.set(row.thread_id.split(':').slice(2).join(':'), row.thread_id);
      }
      for (const row of db.prepare('SELECT thread_id, payload_json FROM orchestration_v2_projection_provider_threads').all() as any[]) {
        const p = JSON.parse(row.payload_json);
        if (p.nativeThreadRef?.nativeId) nativeToT3.set(p.nativeThreadRef.nativeId, row.thread_id);
      }
      for (const row of db.prepare("SELECT message_id, thread_id, created_at, payload_json FROM orchestration_v2_projection_messages WHERE role='user'").all() as any[]) {
        const p = JSON.parse(row.payload_json);
        if (p.createdBy !== 'user' || children.has(row.thread_id)) continue;
        const text = humanText(p.text || '');
        if (!text || !stamp(row.created_at)) continue;
        add({ id: `t3:${row.message_id}`, conversation: row.thread_id, platform: 'T3 Code', kind: 'user', timestamp: row.created_at, text });
      }
      for (const row of db.prepare('SELECT run_id,status,requested_at,completed_at,payload_json FROM orchestration_v2_projection_runs').all() as any[]) {
        if (!stamp(row.requested_at)) continue;
        const p = JSON.parse(row.payload_json);
        const model = p.modelSelection?.model || 'Modelo no registrado';
        const m = models[model] ||= { runs: 0, completed: 0, failed: 0, interrupted: 0, cancelled: 0, durationMs: 0 };
        runs++; m.runs++;
        if (['completed', 'failed', 'interrupted', 'cancelled'].includes(row.status)) m[row.status as 'completed']++;
        const duration = new Date(row.completed_at).getTime() - new Date(row.requested_at).getTime();
        if (row.completed_at && duration > 0) { m.durationMs += duration; runMinutes += duration / 60000; }
        runIndex.push({ id: hash(row.run_id).slice(0,32), model, status: row.status, durationMs: row.completed_at && duration > 0 ? duration : 0 });
      }
      sources.push({ name: 'T3 Code', status: 'included', files: 1, note: 'Prompts humanos explícitos; modelos y estados de ejecuciones. Los pasos se completan con logs nativos disponibles.' });
    } catch {
      warnings.push('T3: esquema no compatible o archivo ilegible; los resultados pueden ser parciales.');
      sources.push({ name: 'T3 Code', status: 'error', files: 1, note: 'No se pudo completar la lectura de SQLite.' });
    } finally { db?.close(); }
  } else sources.push({ name: 'T3 Code', status: 'missing', files: 0, note: 'Sin base local.' });

  const readLines = (file: string): any[] => {
    const rows: any[] = [];
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try { rows.push(JSON.parse(line)); } catch { excludedRecords++; }
    }
    return rows;
  };
  const nativeEvent = (e: Event, nativeId: string) => {
    const t3 = nativeToT3.get(nativeId);
    const conversation = t3 || nativeId;
    if (e.kind === 'user' && (e.child || children.has(conversation))) return;
    add({ ...e, conversation, platform: t3 ? 'T3 Code' : e.platform, child: e.child || children.has(conversation) });
  };
  for (const [name, dir] of [['Claude Code', path.join(home, '.claude', 'projects')], ['Codex', path.join(home, '.codex', 'sessions')]] as const) {
    let count = 0, errors = 0;
    try {
      const logs = files(dir, '.jsonl'); count = logs.length;
      for (const file of logs) {
        try {
          const rows = readLines(file);
          const metas = rows.filter(r => r.type === 'session_meta').map(r => r.payload);
          const codexId = metas[0]?.id || metas[0]?.session_id || path.basename(file);
          const completedToolTypes = ['CommandExecution', 'McpToolCall', 'FileChange', 'ImageView'];
          const hasCompletedTools = rows.some(r => r.type === 'event_msg' && r.payload?.type === 'item_completed' && completedToolTypes.includes(r.payload?.item?.type));
          const child = metas.some(m => m.parent_thread_id || typeof m.source === 'object' && m.source?.subagent);
          for (const row of rows) {
            const nativeId = name === 'Claude Code' ? row.sessionId || path.basename(file) : codexId;
            const timestamp = row.timestamp;
            if (!timestamp) continue;
            const base = { conversation: nativeId, platform: name, timestamp, child: child || row.isSidechain === true };
            if (name === 'Claude Code') {
              const content = row.message?.content;
              const text = contentText(content);
              const id = row.uuid || hash(JSON.stringify([nativeId, timestamp, content]));
              if (row.type === 'user') {
                const origin = row.origin?.kind;
                if ((!origin || origin === 'human') && !row.isMeta && row.promptSource !== 'system' && humanText(text)) {
                  nativeEvent({ ...base, id: `claude:${id}`, kind: 'user', text }, nativeId);
                }
                // Tool results are not human prompts, and are not new tool calls.
                if (Array.isArray(content)) for (const b of content) if (b.type === 'tool_result' && b.is_error) {
                  nativeEvent({ ...base, id: `claude:error:${b.tool_use_id || id}`, kind: 'error' }, nativeId);
                }
              } else if (row.type === 'assistant') {
                if (text) nativeEvent({ ...base, id: `claude:${id}`, kind: 'assistant', text }, nativeId);
                if (Array.isArray(content)) for (const b of content) if (b.type === 'tool_use') {
                  nativeEvent({ ...base, id: `claude:tool:${b.id || id}`, kind: 'tool', tool: b.name }, nativeId);
                }
              }
            } else if (row.type === 'event_msg' && row.payload?.type === 'item_completed' && completedToolTypes.includes(row.payload.item?.type)) {
              const item = row.payload.item;
              const id = item.id || hash(JSON.stringify([nativeId, timestamp, item.type]));
              nativeEvent({ ...base, id: `codex:tool:${id}`, kind: 'tool', tool: item.tool || item.type }, nativeId);
              if (item.status === 'failed' || item.result?.isError || typeof item.exit_code === 'number' && item.exit_code !== 0) nativeEvent({ ...base, id: `codex:error:${id}`, kind: 'error' }, nativeId);
            } else if (row.type === 'response_item') {
              const p = row.payload || {};
              const id = p.id || p.call_id || hash(JSON.stringify([nativeId, timestamp, p]));
              if (p.type === 'message') {
                const text = contentText(p.content);
                if (p.role === 'user' && humanText(text)) nativeEvent({ ...base, id: `codex:${id}`, kind: 'user', text }, nativeId);
                else if (p.role === 'assistant' && text) nativeEvent({ ...base, id: `codex:${id}`, kind: 'assistant', text }, nativeId);
              } else if (!hasCompletedTools && (p.type === 'function_call' || p.type === 'custom_tool_call')) {
                nativeEvent({ ...base, id: `codex:tool:${id}`, kind: 'tool', tool: p.name }, nativeId);
              }
            }
          }
        } catch { errors++; }
      }
    } catch { errors++; }
    sources.push({ name, status: errors ? 'error' : count ? 'included' : 'missing', files: count, note: errors ? `${errors} archivos no legibles; lectura parcial.` : 'Logs locales. Se excluyen subagentes de los prompts humanos y se priorizan los prompts de T3 en sesiones enlazadas.' });
    if (errors) warnings.push(`${name}: algunos archivos no se pudieron leer.`);
  }

  const acp = findT3AcpBase(home);
  const brains = ['antigravity', 'antigravity-ide', 'antigravity-cli'].map(n => ({ name: n, dir: path.join(home, '.gemini', n, 'brain') }));
  if (acp) brains.push({ name: 'T3 Antigravity', dir: path.join(acp, 'brain') });
  for (const source of brains) {
    let count = 0, errors = 0;
    if (fs.existsSync(source.dir)) {
      try {
        for (const entry of fs.readdirSync(source.dir, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const logdir = path.join(source.dir, entry.name, '.system_generated', 'logs');
          const file = ['transcript_full.jsonl', 'transcript.jsonl'].map(f => path.join(logdir, f)).find(f => fs.existsSync(f));
          if (!file) continue;
          count++;
          try {
            const rows = readLines(file);
            const summaryPath = path.join(source.dir, '..', 'conversation_summaries.db');
            let child = false;
            if (fs.existsSync(summaryPath)) {
              let db: InstanceType<typeof DatabaseSync> | undefined;
              try { db = new DatabaseSync(summaryPath, { readOnly: true }); child = !!(db.prepare('SELECT parent_conversation_id FROM conversation_summaries WHERE conversation_id=?').get(entry.name) as any)?.parent_conversation_id; } catch { warnings.push(`${source.name}: no se pudo determinar la jerarquía de sesiones.`); } finally { db?.close(); }
            }
            for (const s of rows) {
              const id = `${entry.name}:${s.step_index}:${s.created_at}:${s.type}`;
              const base = { id, conversation: entry.name, platform: source.name, timestamp: s.created_at, child };
              const raw = String(s.content || '');
              const text = (raw.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i)?.[1] || raw.replace(/<ADDITIONAL_METADATA>[\s\S]*$/i, '')).trim();
              if (s.type === 'USER_INPUT' && s.source === 'USER_EXPLICIT' && humanText(text)) nativeEvent({ ...base, kind: 'user', text }, entry.name);
              else if (s.type === 'ERROR_MESSAGE' || s.status === 'ERROR') nativeEvent({ ...base, kind: 'error' }, entry.name);
              else if (s.type === 'PLANNER_RESPONSE') nativeEvent({ ...base, kind: 'assistant', text }, entry.name);
              for (const [i, tool] of (s.tool_calls || []).entries()) nativeEvent({ ...base, id: `${id}:tool:${i}`, kind: 'tool', tool: tool.name }, entry.name);
            }
          } catch { errors++; }
        }
      } catch { errors++; }
    }
    sources.push({ name: source.name, status: errors ? 'error' : count ? 'included' : 'missing', files: count, note: 'Transcripciones locales; errores contados una sola vez por paso.' });
  }
  // Gemini CLI (.gemini/tmp/**/chats/session-*.jsonl or session-*.json)
  const geminiTmpDir = path.join(home, '.gemini', 'tmp');
  if (fs.existsSync(geminiTmpDir)) {
    let gFiles = 0, gErrors = 0;
    try {
      const sessionFiles = [...files(geminiTmpDir, '.jsonl'), ...files(geminiTmpDir, '.json')].filter(
        f => /\/chats\/session-/.test(f.replace(/\\/g, '/')) || /session-[^/]+\.jsonl?$/i.test(f)
      );
      gFiles = sessionFiles.length;
      for (const file of sessionFiles) {
        try {
          const raw = fs.readFileSync(file, 'utf8').trim();
          if (!raw) continue;
          let rows: any[] = [];
          if (file.endsWith('.jsonl')) {
            rows = readLines(file);
          } else {
            const parsed = JSON.parse(raw);
            rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.messages) ? parsed.messages : [];
          }
          const convId = path.basename(file);
          for (const [idx, msg] of rows.entries()) {
            const ts = msg?.timestamp || msg?.createdAt;
            if (!ts) continue;
            const id = `gemini:${convId}:${msg.id || idx}`;
            const text = contentText(msg.content);
            if (msg.type === 'user' && humanText(text)) {
              add({ id, conversation: convId, platform: 'Gemini CLI', kind: 'user', timestamp: String(ts), text });
            } else if ((msg.type === 'gemini' || msg.type === 'model' || msg.type === 'assistant') && text) {
              add({ id, conversation: convId, platform: 'Gemini CLI', kind: 'assistant', timestamp: String(ts), text });
            } else if (msg.type === 'error' || msg.error) {
              add({ id: `${id}:err`, conversation: convId, platform: 'Gemini CLI', kind: 'error', timestamp: String(ts) });
            }
            for (const [tIdx, tool] of ((msg.toolCalls as any[]) || []).entries()) {
              add({ id: `${id}:tool:${tool?.id || tIdx}`, conversation: convId, platform: 'Gemini CLI', kind: 'tool', timestamp: String(ts), tool: tool?.name });
            }
          }
        } catch { gErrors++; }
      }
    } catch { gErrors++; }
    sources.push({ name: 'Gemini CLI', status: gErrors ? 'error' : gFiles ? 'included' : 'missing', files: gFiles, note: 'Sesiones de ~/.gemini/tmp/**/chats/.' });
    if (gErrors) warnings.push('Gemini CLI: algunos archivos de sesión no se pudieron leer.');
  } else {
    sources.push({ name: 'Gemini CLI', status: 'missing', files: 0, note: 'Sin sesiones locales.' });
  }

  // Cursor (state.vscdb -> cursorDiskKV composerData:* & bubbleId:*)
  const cursorDbs = findCursorDbPaths(home);
  if (cursorDbs.length) {
    let cFiles = 0, cErrors = 0;
    const toIso = (v: unknown): string | null => {
      if (typeof v === 'number' && Number.isFinite(v)) {
        const d = new Date(v);
        return Number.isNaN(d.getTime()) ? null : d.toISOString();
      }
      if (typeof v === 'string' && v.trim()) {
        const d = new Date(v);
        return Number.isNaN(d.getTime()) ? null : d.toISOString();
      }
      return null;
    };
    for (const dbPath of cursorDbs) {
      cFiles++;
      let db: InstanceType<typeof DatabaseSync> | undefined;
      try {
        db = new DatabaseSync(dbPath, { readOnly: true });
        const hasKv = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='cursorDiskKV'").get();
        if (!hasKv) continue;
        const bubbles = new Map<string, any>();
        for (const row of db.prepare("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'bubbleId:%'").all() as any[]) {
          try {
            const val = typeof row.value === 'string' ? row.value : Buffer.from(row.value).toString('utf8');
            bubbles.set(row.key, JSON.parse(val));
          } catch { excludedRecords++; }
        }
        for (const row of db.prepare("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'composerData:%'").all() as any[]) {
          try {
            const val = typeof row.value === 'string' ? row.value : Buffer.from(row.value).toString('utf8');
            const comp = JSON.parse(val);
            const composerId = comp.composerId || String(row.key).replace(/^composerData:/, '');
            const fallbackIso = toIso(comp.createdAt || comp.lastUpdatedAt);
            const inlineList: any[] = Array.isArray(comp.conversation)
              ? comp.conversation
              : Array.isArray(comp.fullConversationHeadersOnly)
                ? comp.fullConversationHeadersOnly.map((h: any) => ({ ...h, ...(bubbles.get(`bubbleId:${composerId}:${h.bubbleId}`) || {}) }))
                : [];
            for (const [idx, msg] of inlineList.entries()) {
              const iso = toIso(msg?.createdAt || msg?.timingInfo?.clientStartTime) || fallbackIso;
              if (!iso) continue;
              const msgId = msg?.bubbleId || `${idx}`;
              const id = `cursor:${composerId}:${msgId}`;
              const text = contentText(msg?.text || msg?.rawText || msg?.content);
              if (msg?.type === 1 && humanText(text)) {
                add({ id, conversation: composerId, platform: 'Cursor', kind: 'user', timestamp: iso, text });
              } else if (msg?.type === 2) {
                if (text) add({ id, conversation: composerId, platform: 'Cursor', kind: 'assistant', timestamp: iso, text });
                if (msg?.toolFormerData?.name) {
                  add({ id: `${id}:tool`, conversation: composerId, platform: 'Cursor', kind: 'tool', timestamp: iso, tool: msg.toolFormerData.name });
                }
                if (msg?.toolFormerData?.status === 'error' || msg?.error) {
                  add({ id: `${id}:err`, conversation: composerId, platform: 'Cursor', kind: 'error', timestamp: iso });
                }
              }
            }
          } catch { excludedRecords++; }
        }
      } catch {
        cErrors++;
        warnings.push('Cursor: no se pudo leer state.vscdb completo.');
      } finally { db?.close(); }
    }
    sources.push({ name: 'Cursor', status: cErrors ? 'error' : 'included', files: cFiles, note: 'Historial de Composer/Chat en state.vscdb (solo lectura).' });
  } else {
    sources.push({ name: 'Cursor', status: 'missing', files: 0, note: 'Sin base state.vscdb local.' });
  }

  const pushProviderEvents = (list: ExtractedProviderEvent[]) => {
    for (const ev of list) {
      if (ev.kind === 'user') {
        const cleaned = humanText(ev.text || '');
        if (!cleaned) continue;
        add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, kind: 'user', timestamp: ev.timestamp, text: cleaned });
      } else {
        add({ id: ev.id, conversation: ev.conversation, platform: ev.platform, kind: ev.kind, timestamp: ev.timestamp, text: ev.text, tool: ev.tool });
      }
    }
  };

  // GitHub Copilot (VS Code chatSessions + Copilot CLI)
  const copilotData = scanCopilotLocalEvents(home);
  pushProviderEvents(copilotData.vsCodeEvents);
  sources.push({
    name: 'GitHub Copilot (VS Code)',
    status: copilotData.vsCodeErrors && !copilotData.vsCodeEvents.length ? 'error' : copilotData.vsCodeFiles ? 'included' : 'missing',
    files: copilotData.vsCodeFiles,
    note: 'Sesiones chatSessions (.json y .jsonl) en solo lectura.',
  });
  if (copilotData.vsCodeErrors) warnings.push('GitHub Copilot (VS Code): algunos archivos de sesión no se pudieron leer.');

  pushProviderEvents(copilotData.cliEvents);
  sources.push({
    name: 'GitHub Copilot CLI',
    status: copilotData.cliErrors && !copilotData.cliEvents.length ? 'error' : copilotData.cliFiles ? 'included' : 'missing',
    files: copilotData.cliFiles,
    note: 'Sesiones locales en ~/.copilot/session-state.',
  });

  // DeepSeek Web exports (~/.deepseek o --deepseek)
  const deepseekData = scanDeepSeekLocalEvents(home, options.deepseekPaths);
  pushProviderEvents(deepseekData.events);
  sources.push({
    name: 'DeepSeek',
    status: deepseekData.errors && !deepseekData.events.length ? 'error' : deepseekData.files ? 'included' : 'missing',
    files: deepseekData.files,
    note: 'Exportaciones locales conversations.json (~/.deepseek o --deepseek).',
  });
  if (deepseekData.errors) warnings.push('DeepSeek: algunos archivos de exportación no se pudieron leer.');

  // Native providers may replay the same prompt into another session; only collapse exact
  // text + timestamp copies, never repeated commands at different times.
  const promptKeys = new Set<string>();
  const filtered = events.filter(e => {
    if (e.kind !== 'user') return true;
    const key = hash(`${new Date(e.timestamp).toISOString()}|${e.text?.trim()}`);
    if (promptKeys.has(key)) return false;
    promptKeys.add(key); return true;
  });
  const hourly = Array(24).fill(0), dow = Array(7).fill(0);
  const days = new Set<string>();
  const months = new Map<string, { prompts: number; steps: number; toolCalls: number; days: Set<string> }>();
  const platforms: WrappedPayload['pro']['platforms'] = {};
  const convs = new Map<string, { id: string; platform: string; title: string; stepCount: number; userPrompts: number; toolCalls: number; child: boolean }>();
  const tools: Record<string, number> = {}, phrases: Record<string, number> = {};
  let prompts = 0, userWords = 0, aiWords = 0, toolCount = 0, errorCount = 0, assistants = 0;
  for (const event of filtered) {
    const t = stamp(event.timestamp)!;
    const platform = platforms[event.platform] ||= { rootConvs: 0, subagents: 0, prompts: 0, steps: 0, toolCalls: 0 };
    const m = months.get(t.month) || { prompts: 0, steps: 0, toolCalls: 0, days: new Set<string>() }; months.set(t.month, m);
    let conv = convs.get(event.conversation);
    if (!conv) { conv = { id: hash(event.conversation).slice(0, 16), platform: event.platform, title: `Sesión ${convs.size + 1}`, stepCount: 0, userPrompts: 0, toolCalls: 0, child: !!event.child }; convs.set(event.conversation, conv); if (conv.child) platform.subagents++; else platform.rootConvs++; }
    conv.stepCount++; platform.steps++; m.steps++;
    if (event.kind === 'user') {
      prompts++; platform.prompts++; conv.userPrompts++; m.prompts++; days.add(t.day); m.days.add(t.day); hourly[t.hour]++; dow[t.dow]++;
      userWords += event.text!.split(/\s+/).length;
      const phrase = event.text!.toLowerCase().trim().replace(/[.!¡?¿]+$/g, '');
      if (['sigue', 'dale', 'ok', 'gracias', 'no funciona', 'otra vez', 'hazlo', 'continúa'].includes(phrase)) phrases[phrase] = (phrases[phrase] || 0) + 1;
    } else if (event.kind === 'tool') { toolCount++; conv.toolCalls++; platform.toolCalls++; m.toolCalls++; tools[event.tool || 'Sin nombre'] = (tools[event.tool || 'Sin nombre'] || 0) + 1; }
    else if (event.kind === 'assistant') { assistants++; aiWords += event.text?.trim().split(/\s+/).length || 0; }
    else errorCount++;
  }
  const sortedDays = [...days].sort();
  let streak = 0, maxStreak = 0, prev = 0;
  for (const d of sortedDays) { const n = Date.parse(d); streak = n - prev === 86400000 ? streak + 1 : 1; maxStreak = Math.max(maxStreak, streak); prev = n; }
  warnings.push('Los totales cubren solo los registros conservados en este equipo. Ausencia de registros no significa ausencia de actividad.');
  if (runs) warnings.push('Los modelos y estados corresponden únicamente a ejecuciones de T3; no a todo el historial nativo. Fallos de ejecución y errores de herramientas se muestran separados.');
  if (nativeToT3.size) warnings.push('T3 y los logs nativos se enlazan por sesión. Las copias exactas de prompts con la misma fecha se cuentan una vez; copias con fechas distintas pueden no reconocerse.');
  return sanitizePayload(normalizeWrappedInput({
    generatedAt: new Date().toISOString(), timezone, hostUser: 'dev',
    environment: { id: hash(`${os.hostname()}|${home}`).slice(0,32), label: options.environment || 'Mi equipo' },
    eventIndex: filtered.map(e => {
      const t = stamp(e.timestamp)!;
      const phrase = e.kind === 'user' ? e.text!.toLowerCase().trim().replace(/[.!¡?¿]+$/g, '') : '';
      const native = [...nativeToT3].find(([,tid]) => tid === e.conversation)?.[0] || e.conversation;
      return { id: hash(e.kind === 'user' ? `${new Date(e.timestamp).toISOString()}|${e.text?.trim()}` : e.id).slice(0,32),
        session: hash(native).slice(0,32), source: e.platform, day: t.day, hour: t.hour, kind: e.kind,
        words: e.text?.trim().split(/\s+/).length || 0, child: !!e.child,
        ...(e.tool ? { tool: /^[a-zA-Z0-9_.:-]{1,100}$/.test(e.tool) ? e.tool : 'otra-herramienta' } : {}),
        ...(['sigue','dale','ok','gracias','no funciona','otra vez','hazlo','continúa'].includes(phrase) ? { phrase } : {}) };
    }), runIndex,
    coverage: { year, sources, warnings: [...new Set(warnings)], excludedRecords, includesText: false, method: 'Mensajes humanos filtrados; fecha local del evento; IDs nativos para deduplicar; sin contenido de prompts ni rutas en la exportación. Actividad = días con prompts humanos. Pasos = mensajes, llamadas y errores observados.' },
    pro: {
      dateRange: { firstDate: sortedDays[0] || '', lastDate: sortedDays.at(-1) || '', totalActiveDays: days.size, maxStreak },
      totals: { rootConversations: [...convs.values()].filter(c => !c.child).length, subagentConversations: [...convs.values()].filter(c => c.child).length, humanPrompts: prompts, totalSteps: filtered.length, plannerResponses: assistants, toolCalls: toolCount, errorSteps: errorCount, statusErrorSteps: 0, userWords, totalAiWords: aiWords, aiOutputWords: aiWords, t3Runs: runs, t3RunDurationMinutes: Math.round(runMinutes), avgPromptWords: prompts ? Math.round(userWords / prompts) : 0 },
      platforms, t3Models: models, hourlyPrompts: hourly, dowPrompts: dow,
      monthlySummary: [...months.entries()].sort().map(([month, v]) => ({ month, prompts: v.prompts, steps: v.steps, toolCalls: v.toolCalls, activeDays: v.days.size })),
      topConversationsBySteps: [...convs.values()].filter(c => !c.child).sort((a,b) => b.stepCount-a.stepCount).slice(0,6),
      topTools: Object.entries(tools).sort((a,b)=>b[1]-a[1]).slice(0,12), topicBuckets: [],
    },
    chaos: { scopeSummary: { errorMessageSteps: errorCount, stepStatusErrorCount: 0, totalChaosEvents: errorCount, t3FailedRuns: Object.values(models).reduce((s,m)=>s+m.failed,0), t3InterruptedRuns: Object.values(models).reduce((s,m)=>s+m.interrupted,0) },
      catchphrases: Object.entries(phrases).sort((a,b)=>b[1]-a[1]).map(([label,count])=>({label,count,note:'Prompt completo, normalizado a minúsculas.'})), highlights: [], worstDays: [], worstConversations: [] },
  }), options.anonymousMode ?? true);
}
