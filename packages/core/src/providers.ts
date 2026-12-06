export interface ExtractedProviderEvent {
  id: string;
  conversation: string;
  platform: string;
  timestamp: string;
  kind: 'user' | 'assistant' | 'tool' | 'error';
  text?: string;
  tool?: string;
  child?: boolean;
  model?: string;
}

function isSafePathSegment(seg: unknown): seg is string | number {
  if (typeof seg === 'number') return Number.isInteger(seg) && seg >= 0;
  if (typeof seg !== 'string') return false;
  return seg !== '__proto__' && seg !== 'constructor' && seg !== 'prototype';
}

function toIsoTimestamp(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof raw === 'string' && raw.trim()) {
    const num = Number(raw);
    if (Number.isFinite(num) && /^\d+(\.\d+)?$/.test(raw.trim())) {
      return toIsoTimestamp(num);
    }
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function joinMessageText(msg: Record<string, unknown> | undefined): string {
  if (!msg) return '';
  if (typeof msg.text === 'string' && msg.text.trim()) return msg.text.trim();
  if (typeof msg.content === 'string' && msg.content.trim()) return msg.content.trim();
  if (Array.isArray(msg.parts)) {
    return msg.parts
      .map(p => (p && typeof p === 'object' && typeof (p as { text?: unknown }).text === 'string' ? (p as { text: string }).text : ''))
      .join(' ')
      .trim();
  }
  return '';
}

/**
 * Replays VS Code's incremental Copilot chatSession JSONL patch log (`kind: 0/1/2`)
 * into a single session state object.
 */
export function replayCopilotJsonl(raw: string): Record<string, unknown> {
  let state: Record<string, unknown> = {};
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    let op: { kind?: number; k?: unknown[]; i?: number; v?: unknown };
    try {
      op = JSON.parse(line);
    } catch {
      continue;
    }

    if (op.kind === 0 && op.v && typeof op.v === 'object' && !Array.isArray(op.v)) {
      state = op.v as Record<string, unknown>;
      continue;
    }

    if (!Array.isArray(op.k) || op.k.length === 0 || !op.k.every(isSafePathSegment)) {
      continue;
    }

    let cur: Record<string | number, unknown> = state;
    for (let idx = 0; idx < op.k.length - 1; idx++) {
      const key = op.k[idx];
      const nextKey = op.k[idx + 1];
      if (cur[key] == null || typeof cur[key] !== 'object') {
        cur[key] = typeof nextKey === 'number' ? [] : {};
      }
      cur = cur[key] as Record<string | number, unknown>;
    }

    const last = op.k[op.k.length - 1];
    if (op.kind === 1) {
      cur[last] = op.v;
    } else if (op.kind === 2) {
      if (!Array.isArray(cur[last])) cur[last] = [];
      const arr = cur[last] as unknown[];
      const items = Array.isArray(op.v) ? op.v : [op.v];
      if (typeof op.i === 'number' && Number.isInteger(op.i) && op.i >= 0) {
        arr.splice(op.i, 0, ...items);
      } else {
        arr.push(...items);
      }
    }
  }
  return state;
}

/**
 * Extracts normalized events from a VS Code Copilot Chat session object (`.json` or replayed `.jsonl`).
 */
export function extractCopilotEventsFromSession(
  obj: Record<string, unknown>,
  fallbackId: string,
  platform = 'GitHub Copilot (VS Code)',
): ExtractedProviderEvent[] {
  const rawReqs = Array.isArray(obj.requests) ? obj.requests : [];
  if (!rawReqs.length) return [];

  const sessionId = typeof obj.sessionId === 'string' && obj.sessionId ? obj.sessionId : fallbackId;
  const fallbackIso = toIsoTimestamp(obj.creationDate);
  const events: ExtractedProviderEvent[] = [];

  for (const [idx, rawReq] of rawReqs.entries()) {
    if (!rawReq || typeof rawReq !== 'object') continue;
    const req = rawReq as Record<string, unknown>;
    const reqId = typeof req.requestId === 'string' && req.requestId ? req.requestId : `${idx}`;
    const timestamp = toIsoTimestamp(req.timestamp) || fallbackIso;
    if (!timestamp) continue;

    const promptText = joinMessageText(req.message as Record<string, unknown> | undefined);
    if (!promptText) continue;

    const result = req.result as Record<string, unknown> | undefined;
    const resultMeta = result?.metadata as Record<string, unknown> | undefined;
    const model =
      typeof req.modelId === 'string' && req.modelId.trim()
        ? req.modelId.trim()
        : typeof resultMeta?.modelId === 'string' && resultMeta.modelId.trim()
          ? resultMeta.modelId.trim()
          : 'copilot/auto';

    events.push({
      id: `copilot:${sessionId}:${reqId}:user`,
      conversation: sessionId,
      platform,
      timestamp,
      kind: 'user',
      text: promptText,
      model,
    });

    const respParts = Array.isArray(req.response) ? req.response : [];
    const aiParts: string[] = [];
    for (const [pIdx, part] of respParts.entries()) {
      if (!part || typeof part !== 'object') continue;
      const p = part as Record<string, unknown>;
      if (p.kind === 'toolInvocationSerialized') {
        const toolName =
          typeof p.toolId === 'string' && p.toolId
            ? p.toolId
            : 'copilot_tool';
        events.push({
          id: `copilot:${sessionId}:${reqId}:tool:${pIdx}`,
          conversation: sessionId,
          platform,
          timestamp,
          kind: 'tool',
          tool: toolName,
          model,
        });
      } else if (typeof p.value === 'string' && (!p.kind || p.kind === 'markdownContent' || p.kind === 'thinking')) {
        aiParts.push(p.value);
      }
    }

    const aiText = aiParts.join(' ').trim();
    if (aiText) {
      events.push({
        id: `copilot:${sessionId}:${reqId}:assistant`,
        conversation: sessionId,
        platform,
        timestamp,
        kind: 'assistant',
        text: aiText,
        model,
      });
    }

    const modelState = req.modelState as Record<string, unknown> | undefined;
    if (result?.errorDetails || modelState?.value === 2) {
      events.push({
        id: `copilot:${sessionId}:${reqId}:error`,
        conversation: sessionId,
        platform,
        timestamp,
        kind: 'error',
        model,
      });
    }
  }

  return events;
}

/**
 * Extracts normalized events from GitHub Copilot CLI JSONL rows (`~/.copilot/session-state`).
 */
export function extractCopilotCliEvents(
  rows: Array<Record<string, unknown>>,
  fallbackConvId: string,
): ExtractedProviderEvent[] {
  const events: ExtractedProviderEvent[] = [];
  for (const [idx, ev] of rows.entries()) {
    const timestamp = toIsoTimestamp(ev.timestamp || ev.createdAt);
    if (!timestamp) continue;
    const data = (ev.data && typeof ev.data === 'object' ? (ev.data as Record<string, unknown>) : ev);
    const idBase = `copilot-cli:${fallbackConvId}:${typeof ev.id === 'string' ? ev.id : idx}`;

    if (ev.type === 'user.message' || ev.role === 'user') {
      const text = joinMessageText(data);
      if (text) {
        events.push({
          id: `${idBase}:user`,
          conversation: fallbackConvId,
          platform: 'GitHub Copilot CLI',
          timestamp,
          kind: 'user',
          text,
          model: 'copilot-cli',
        });
      }
    } else if (ev.type === 'assistant.message' || ev.role === 'assistant') {
      const text = joinMessageText(data);
      if (text) {
        events.push({
          id: `${idBase}:assistant`,
          conversation: fallbackConvId,
          platform: 'GitHub Copilot CLI',
          timestamp,
          kind: 'assistant',
          text,
          model: 'copilot-cli',
        });
      }
    } else if (ev.type === 'tool.execution_start' || ev.type === 'tool.execution_complete') {
      const toolName = typeof data.toolName === 'string' ? data.toolName : typeof data.name === 'string' ? data.name : 'copilot_cli_tool';
      if (ev.type === 'tool.execution_start') {
        events.push({
          id: `${idBase}:tool`,
          conversation: fallbackConvId,
          platform: 'GitHub Copilot CLI',
          timestamp,
          kind: 'tool',
          tool: toolName,
          model: 'copilot-cli',
        });
      }
      if (data.success === false || data.error) {
        events.push({
          id: `${idBase}:err`,
          conversation: fallbackConvId,
          platform: 'GitHub Copilot CLI',
          timestamp,
          kind: 'error',
          model: 'copilot-cli',
        });
      }
    }
  }
  return events;
}

/**
 * Checks whether an unknown JSON value looks like an official DeepSeek Web export (`conversations.json`).
 */
export function isDeepSeekExportShape(raw: unknown): boolean {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { conversations?: unknown }).conversations)
      ? ((raw as { conversations: unknown[] }).conversations)
      : raw && typeof raw === 'object' && 'mapping' in raw
        ? [raw]
        : [];
  if (!list.length) return false;
  return list.some(item => {
    if (!item || typeof item !== 'object') return false;
    const obj = item as Record<string, unknown>;
    if (!obj.mapping || typeof obj.mapping !== 'object') return false;
    return Object.values(obj.mapping as Record<string, unknown>).some(node => {
      if (!node || typeof node !== 'object') return false;
      const msg = (node as { message?: Record<string, unknown> }).message;
      if (!msg || typeof msg !== 'object') return false;
      return Array.isArray(msg.fragments) || (typeof msg.model === 'string' && /deepseek/i.test(msg.model));
    });
  });
}

/**
 * Extracts normalized events from official DeepSeek Web `conversations.json` exports
 * (`mapping` nodes with `fragments`: `REQUEST` / `THINK` / `RESPONSE` / `SEARCH`).
 */
export function extractDeepSeekEventsFromExport(
  raw: unknown,
  fallbackPrefix = 'deepseek',
): ExtractedProviderEvent[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { conversations?: unknown }).conversations)
      ? ((raw as { conversations: unknown[] }).conversations)
      : raw && typeof raw === 'object' && 'mapping' in raw
        ? [raw]
        : [];

  const events: ExtractedProviderEvent[] = [];

  for (const [cIdx, item] of list.entries()) {
    if (!item || typeof item !== 'object') continue;
    const conv = item as Record<string, unknown>;
    const convId = typeof conv.id === 'string' && conv.id ? conv.id : `${fallbackPrefix}-${cIdx}`;
    const convFallbackTs = toIsoTimestamp(conv.inserted_at || conv.created_at || conv.updated_at);
    const mapping = conv.mapping && typeof conv.mapping === 'object' ? (conv.mapping as Record<string, unknown>) : null;

    if (mapping) {
      const nodes = Object.entries(mapping);
      for (const [nodeKey, rawNode] of nodes) {
        if (!rawNode || typeof rawNode !== 'object') continue;
        const node = rawNode as Record<string, unknown>;
        const msg = node.message && typeof node.message === 'object' ? (node.message as Record<string, unknown>) : null;
        if (!msg) continue;

        const timestamp = toIsoTimestamp(msg.inserted_at || msg.created_at || msg.timestamp) || convFallbackTs;
        if (!timestamp) continue;

        const model = typeof msg.model === 'string' && msg.model.trim() ? msg.model.trim() : 'deepseek-chat';
        const nodeId = typeof node.id === 'string' && node.id ? node.id : nodeKey;
        const fragments = Array.isArray(msg.fragments) ? msg.fragments : [];

        if (fragments.length > 0) {
          const reqParts: string[] = [];
          const respParts: string[] = [];
          let searchCount = 0;

          for (const frag of fragments) {
            if (!frag || typeof frag !== 'object') continue;
            const f = frag as Record<string, unknown>;
            const fType = String(f.type || '').toUpperCase();
            const content = typeof f.content === 'string' ? f.content.trim() : '';
            if (fType === 'REQUEST' || fType === 'USER') {
              if (content) reqParts.push(content);
            } else if (fType === 'RESPONSE' || fType === 'THINK' || fType === 'ASSISTANT') {
              if (content) respParts.push(content);
            } else if (fType === 'SEARCH') {
              searchCount++;
            }
          }

          if (reqParts.length > 0) {
            events.push({
              id: `deepseek:${convId}:${nodeId}:user`,
              conversation: convId,
              platform: 'DeepSeek',
              timestamp,
              kind: 'user',
              text: reqParts.join('\n'),
              model,
            });
          }
          if (respParts.length > 0) {
            events.push({
              id: `deepseek:${convId}:${nodeId}:assistant`,
              conversation: convId,
              platform: 'DeepSeek',
              timestamp,
              kind: 'assistant',
              text: respParts.join('\n'),
              model,
            });
          }
          for (let s = 0; s < searchCount; s++) {
            events.push({
              id: `deepseek:${convId}:${nodeId}:tool:${s}`,
              conversation: convId,
              platform: 'DeepSeek',
              timestamp,
              kind: 'tool',
              tool: 'deepseek_web_search',
              model,
            });
          }
        } else {
          const role = String(msg.role || '').toLowerCase();
          const text = joinMessageText(msg);
          if (!text) continue;
          if (role === 'user') {
            events.push({
              id: `deepseek:${convId}:${nodeId}:user`,
              conversation: convId,
              platform: 'DeepSeek',
              timestamp,
              kind: 'user',
              text,
              model,
            });
          } else if (role === 'assistant' || role === 'model') {
            events.push({
              id: `deepseek:${convId}:${nodeId}:assistant`,
              conversation: convId,
              platform: 'DeepSeek',
              timestamp,
              kind: 'assistant',
              text,
              model,
            });
          }
        }
      }
    } else if (Array.isArray(conv.messages)) {
      for (const [mIdx, rawMsg] of conv.messages.entries()) {
        if (!rawMsg || typeof rawMsg !== 'object') continue;
        const msg = rawMsg as Record<string, unknown>;
        const timestamp = toIsoTimestamp(msg.inserted_at || msg.created_at || msg.timestamp) || convFallbackTs;
        if (!timestamp) continue;
        const text = joinMessageText(msg);
        if (!text) continue;
        const model = typeof msg.model === 'string' && msg.model.trim() ? msg.model.trim() : 'deepseek-chat';
        const role = String(msg.role || '').toLowerCase();
        if (role === 'user') {
          events.push({
            id: `deepseek:${convId}:${mIdx}:user`,
            conversation: convId,
            platform: 'DeepSeek',
            timestamp,
            kind: 'user',
            text,
            model,
          });
        } else if (role === 'assistant') {
          events.push({
            id: `deepseek:${convId}:${mIdx}:assistant`,
            conversation: convId,
            platform: 'DeepSeek',
            timestamp,
            kind: 'assistant',
            text,
            model,
          });
        }
      }
    }
  }

  return events;
}
