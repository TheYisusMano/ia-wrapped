import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { countCopilotSources } from './copilot.js';
import { countDeepSeekSources } from './deepseek.js';

export interface DetectedSource {
  id: string;
  name: string;
  path: string;
  exists: boolean;
  itemCount: number;
}

function countTranscripts(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let count = 0;
  try {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.existsSync(path.join(full, '.system_generated', 'logs', 'transcript_full.jsonl'))) count++;
      else if (fs.existsSync(path.join(full, '.system_generated', 'logs', 'transcript.jsonl'))) count++;
    }
  } catch {}
  return count;
}

function countFilesRecursive(dir: string, ext: string, maxDepth = 3): number {
  if (!fs.existsSync(dir) || maxDepth < 0) return 0;
  let total = 0;
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) total += countFilesRecursive(path.join(dir, entry.name), ext, maxDepth - 1);
      else if (entry.name.endsWith(ext)) total++;
    }
  } catch {}
  return total;
}

export function findT3AcpBase(homeDir = os.homedir()): string | null {
  const providersDir = path.join(homeDir, '.t3', 'userdata', 'providers', 'antigravity');
  if (!fs.existsSync(providersDir)) return null;
  try {
    for (const hashDir of fs.readdirSync(providersDir)) {
      const candidate = path.join(providersDir, hashDir, 'antigravity-acp');
      if (fs.existsSync(candidate)) return candidate;
    }
  } catch {}
  return null;
}

export function findCursorDbPaths(homeDir = os.homedir()): string[] {
  const candidates = [
    path.join(homeDir, 'Library', 'Application Support', 'Cursor', 'User', 'globalStorage', 'state.vscdb'),
    path.join(homeDir, '.config', 'Cursor', 'User', 'globalStorage', 'state.vscdb'),
    path.join(homeDir, 'AppData', 'Roaming', 'Cursor', 'User', 'globalStorage', 'state.vscdb'),
  ];
  return candidates.filter(p => fs.existsSync(p));
}

export function detectAiSources(homeDir = os.homedir()): DetectedSource[] {
  const acpBase = findT3AcpBase(homeDir);
  const t3Sqlite = path.join(homeDir, '.t3', 'userdata', 'statev2.sqlite');
  const cursorDbs = findCursorDbPaths(homeDir);

  const specs = [
    {
      id: 'antigravity-desktop',
      name: 'Antigravity Desktop',
      path: path.join(homeDir, '.gemini', 'antigravity', 'brain'),
      count: () => countTranscripts(path.join(homeDir, '.gemini', 'antigravity', 'brain')),
    },
    {
      id: 'antigravity-ide',
      name: 'Antigravity IDE',
      path: path.join(homeDir, '.gemini', 'antigravity-ide', 'brain'),
      count: () => countTranscripts(path.join(homeDir, '.gemini', 'antigravity-ide', 'brain')),
    },
    {
      id: 'antigravity-cli',
      name: 'Antigravity CLI',
      path: path.join(homeDir, '.gemini', 'antigravity-cli', 'brain'),
      count: () => countTranscripts(path.join(homeDir, '.gemini', 'antigravity-cli', 'brain')),
    },
    {
      id: 't3-code',
      name: 'T3 Code + Antigravity ACP',
      path: t3Sqlite,
      count: () => (acpBase ? countTranscripts(path.join(acpBase, 'brain')) : fs.existsSync(t3Sqlite) ? 1 : 0),
    },
    {
      id: 'claude-code',
      name: 'Claude Code',
      path: path.join(homeDir, '.claude', 'projects'),
      count: () => countFilesRecursive(path.join(homeDir, '.claude', 'projects'), '.jsonl'),
    },
    {
      id: 'codex-cli',
      name: 'Codex CLI',
      path: path.join(homeDir, '.codex', 'sessions'),
      count: () => countFilesRecursive(path.join(homeDir, '.codex', 'sessions'), '.jsonl'),
    },
    {
      id: 'gemini-cli',
      name: 'Gemini CLI',
      path: path.join(homeDir, '.gemini', 'tmp'),
      count: () => countFilesRecursive(path.join(homeDir, '.gemini', 'tmp'), '.jsonl') + countFilesRecursive(path.join(homeDir, '.gemini', 'tmp'), '.json'),
    },
    {
      id: 'cursor',
      name: 'Cursor',
      path: cursorDbs[0] || path.join(homeDir, 'Library', 'Application Support', 'Cursor', 'User', 'globalStorage', 'state.vscdb'),
      count: () => cursorDbs.length,
    },
  ];

  const copilotInfo = countCopilotSources(homeDir);
  const deepseekInfo = countDeepSeekSources(homeDir);
  const results = specs.map(s => ({
    id: s.id,
    name: s.name,
    path: s.path,
    exists: fs.existsSync(s.path),
    itemCount: s.count(),
  }));

  results.push(
    {
      id: 'vscode-copilot',
      name: 'GitHub Copilot (VS Code)',
      path: copilotInfo.vsCodePath,
      exists: copilotInfo.vsCodeExists,
      itemCount: copilotInfo.vsCodeCount,
    },
    {
      id: 'copilot-cli',
      name: 'GitHub Copilot CLI',
      path: copilotInfo.cliPath,
      exists: copilotInfo.cliExists,
      itemCount: copilotInfo.cliCount,
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      path: deepseekInfo.path,
      exists: deepseekInfo.exists,
      itemCount: deepseekInfo.itemCount,
    }
  );

  return results;
}
