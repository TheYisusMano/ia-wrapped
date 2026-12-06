import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  extractCopilotCliEvents,
  extractCopilotEventsFromSession,
  replayCopilotJsonl,
  type ExtractedProviderEvent,
} from '@ai-wrapped/core';

export function getVsCodeUserDirs(homeDir = os.homedir()): string[] {
  const candidates: string[] = [];
  const appData =
    process.env.APPDATA && homeDir === os.homedir()
      ? process.env.APPDATA
      : path.join(homeDir, 'AppData', 'Roaming');

  const baseDirs = [
    appData,
    path.join(homeDir, 'Library', 'Application Support'),
    path.join(homeDir, '.config'),
  ];

  const appNames = ['Code', 'Code - Insiders', 'VSCodium'];
  const seen = new Set<string>();
  for (const base of baseDirs) {
    for (const app of appNames) {
      const userDir = path.join(base, app, 'User');
      if (!seen.has(userDir) && fs.existsSync(userDir)) {
        seen.add(userDir);
        candidates.push(userDir);
      }
    }
  }
  return candidates;
}

export function getCopilotSessionDirs(homeDir = os.homedir()): { vsCodeDirs: string[]; cliDir: string | null } {
  const vsCodeDirs: string[] = [];
  for (const userDir of getVsCodeUserDirs(homeDir)) {
    const wsRoot = path.join(userDir, 'workspaceStorage');
    if (fs.existsSync(wsRoot)) {
      try {
        for (const wsId of fs.readdirSync(wsRoot)) {
          const cs = path.join(wsRoot, wsId, 'chatSessions');
          if (fs.existsSync(cs)) vsCodeDirs.push(cs);
        }
      } catch {}
    }
    const emptyWin = path.join(userDir, 'globalStorage', 'emptyWindowChatSessions');
    if (fs.existsSync(emptyWin)) vsCodeDirs.push(emptyWin);
  }

  const cliStateDir = path.join(homeDir, '.copilot', 'session-state');
  return {
    vsCodeDirs,
    cliDir: fs.existsSync(cliStateDir) ? cliStateDir : null,
  };
}

export function countCopilotSources(homeDir = os.homedir()) {
  const { vsCodeDirs, cliDir } = getCopilotSessionDirs(homeDir);
  let vsCodeCount = 0;
  for (const dir of vsCodeDirs) {
    try {
      for (const f of fs.readdirSync(dir)) {
        if (f.endsWith('.json') || f.endsWith('.jsonl')) vsCodeCount++;
      }
    } catch {}
  }

  let cliCount = 0;
  const cliRoot = path.join(homeDir, '.copilot');
  if (cliDir) {
    try {
      cliCount = fs.readdirSync(cliDir).length;
    } catch {}
  }
  if (cliCount === 0) {
    const cliLogs = path.join(cliRoot, 'logs');
    if (fs.existsSync(cliLogs)) {
      try {
        cliCount = fs.readdirSync(cliLogs).filter(f => f.endsWith('.log') || f.endsWith('.jsonl')).length;
      } catch {}
    }
  }

  const userDirs = getVsCodeUserDirs(homeDir);
  return {
    vsCodePath: vsCodeDirs[0] || userDirs[0] || path.join(homeDir, 'AppData', 'Roaming', 'Code', 'User'),
    vsCodeExists: userDirs.length > 0 && vsCodeDirs.length > 0,
    vsCodeCount,
    cliPath: cliRoot,
    cliExists: fs.existsSync(cliRoot),
    cliCount,
  };
}

export function scanCopilotLocalEvents(homeDir = os.homedir()) {
  const { vsCodeDirs, cliDir } = getCopilotSessionDirs(homeDir);
  const vsBySession = new Map<string, ExtractedProviderEvent[]>();
  let vsCodeFiles = 0;
  let vsCodeErrors = 0;

  for (const dir of vsCodeDirs) {
    let files: string[] = [];
    try {
      files = fs.readdirSync(dir);
    } catch {
      vsCodeErrors++;
      continue;
    }
    for (const file of files) {
      if (!file.endsWith('.json') && !file.endsWith('.jsonl')) continue;
      vsCodeFiles++;
      const fp = path.join(dir, file);
      const baseId = path.basename(file, path.extname(file));
      try {
        const raw = fs.readFileSync(fp, 'utf8');
        const state = file.endsWith('.jsonl')
          ? replayCopilotJsonl(raw)
          : (JSON.parse(raw) as Record<string, unknown>);
        const sessionKey = typeof state.sessionId === 'string' && state.sessionId ? state.sessionId : baseId;
        const events = extractCopilotEventsFromSession(state, baseId, 'GitHub Copilot (VS Code)');
        const prev = vsBySession.get(sessionKey);
        if (!prev || events.length > prev.length) {
          vsBySession.set(sessionKey, events);
        }
      } catch {
        vsCodeErrors++;
      }
    }
  }

  const cliEvents: ExtractedProviderEvent[] = [];
  let cliFiles = 0;
  let cliErrors = 0;

  if (cliDir) {
    try {
      for (const entry of fs.readdirSync(cliDir, { withFileTypes: true })) {
        const full = path.join(cliDir, entry.name);
        const targets: string[] = [];
        if (entry.isFile() && entry.name.endsWith('.jsonl')) {
          targets.push(full);
        } else if (entry.isDirectory()) {
          const evFile = path.join(full, 'events.jsonl');
          if (fs.existsSync(evFile)) targets.push(evFile);
        }
        for (const t of targets) {
          cliFiles++;
          try {
            const rows: Array<Record<string, unknown>> = [];
            for (const line of fs.readFileSync(t, 'utf8').split('\n')) {
              if (!line.trim()) continue;
              try {
                rows.push(JSON.parse(line));
              } catch {}
            }
            cliEvents.push(...extractCopilotCliEvents(rows, entry.name));
          } catch {
            cliErrors++;
          }
        }
      }
    } catch {
      cliErrors++;
    }
  }

  return {
    vsCodeEvents: [...vsBySession.values()].flat(),
    vsCodeFiles,
    vsCodeErrors,
    cliEvents,
    cliFiles,
    cliErrors,
  };
}
