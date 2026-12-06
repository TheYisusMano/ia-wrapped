import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  extractDeepSeekEventsFromExport,
  isDeepSeekExportShape,
  type ExtractedProviderEvent,
} from '@ai-wrapped/core';

function collectDeepSeekFiles(targetPath: string, depth = 2): string[] {
  if (!fs.existsSync(targetPath) || depth < 0) return [];
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    return targetPath.toLowerCase().endsWith('.json') || targetPath.toLowerCase().endsWith('.jsonl')
      ? [targetPath]
      : [];
  }
  const found: string[] = [];
  try {
    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
      const full = path.join(targetPath, entry.name);
      if (entry.isDirectory()) found.push(...collectDeepSeekFiles(full, depth - 1));
      else if (entry.isFile() && (entry.name.endsWith('.json') || entry.name.endsWith('.jsonl'))) {
        found.push(full);
      }
    }
  } catch {}
  return found;
}

export function findDeepSeekFiles(homeDir = os.homedir(), extraPaths: string[] = []): string[] {
  const defaultRoot = path.join(homeDir, '.deepseek');
  const envPath = process.env.DEEPSEEK_EXPORT_PATH;
  const roots = [
    defaultRoot,
    ...(envPath ? [envPath] : []),
    ...extraPaths,
  ];
  const seen = new Set<string>();
  const files: string[] = [];
  for (const r of roots) {
    if (!r) continue;
    for (const f of collectDeepSeekFiles(r)) {
      const abs = path.resolve(f);
      if (!seen.has(abs)) {
        seen.add(abs);
        files.push(abs);
      }
    }
  }
  return files;
}

export function countDeepSeekSources(homeDir = os.homedir(), extraPaths: string[] = []) {
  const defaultRoot = path.join(homeDir, '.deepseek');
  const files = findDeepSeekFiles(homeDir, extraPaths);
  return {
    path: files[0] || defaultRoot,
    exists: files.length > 0 || fs.existsSync(defaultRoot),
    itemCount: files.length,
  };
}

export function scanDeepSeekLocalEvents(homeDir = os.homedir(), extraPaths: string[] = []) {
  const files = findDeepSeekFiles(homeDir, extraPaths);
  const events: ExtractedProviderEvent[] = [];
  let errors = 0;

  for (const file of files) {
    try {
      const raw = fs.readFileSync(file, 'utf8').trim();
      if (!raw) continue;
      if (file.endsWith('.jsonl')) {
        const rows: unknown[] = [];
        for (const line of raw.split('\n')) {
          if (!line.trim()) continue;
          try {
            rows.push(JSON.parse(line));
          } catch {}
        }
        events.push(...extractDeepSeekEventsFromExport(rows, path.basename(file)));
      } else {
        const parsed = JSON.parse(raw);
        if (isDeepSeekExportShape(parsed) || Array.isArray(parsed) || (parsed && typeof parsed === 'object' && ('messages' in parsed || 'mapping' in parsed || 'conversations' in parsed))) {
          events.push(...extractDeepSeekEventsFromExport(parsed, path.basename(file, '.json')));
        }
      }
    } catch {
      errors++;
    }
  }

  return {
    events,
    files: files.length,
    errors,
  };
}
