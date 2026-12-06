#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const origEmitWarning = process.emitWarning.bind(process);
process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
  const text = typeof warning === 'string' ? warning : warning?.message || '';
  if (/SQLite is an experimental feature/i.test(text)) return;
  return (origEmitWarning as (...a: unknown[]) => void)(warning, ...args);
}) as typeof process.emitWarning;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const localIndexJs = path.join(__dirname, 'index.js');

const cmd = process.argv[2] || 'serve';
const flags = new Set(process.argv.slice(2));

function writeJsonServerEntry(
  cfgPath: string,
  rootKey: 'mcpServers' | 'servers',
  entry: Record<string, unknown>,
): boolean {
  const dir = path.dirname(cfgPath);
  if (!fs.existsSync(dir)) return false;
  let json: Record<string, unknown> = {};
  if (fs.existsSync(cfgPath)) {
    try {
      json = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    } catch {
      throw new Error(`Configuración JSON inválida: ${cfgPath}. No se modificó.`);
    }
  }
  const map = (json[rootKey] as Record<string, unknown>) || {};
  map['ia-wrapped'] = entry;
  json[rootKey] = map;
  fs.writeFileSync(cfgPath, JSON.stringify(json, null, 2), 'utf8');
  console.error(`Configured ia-wrapped MCP in ${cfgPath}`);
  return true;
}

async function installClientConfigs() {
  const { detectAiSources, getVsCodeUserDirs } = await import('@ai-wrapped/adapters');
  const home = os.homedir();
  const useNpx = flags.has('--npx');
  const targetScript = fs.existsSync(localIndexJs) ? localIndexJs : path.resolve(process.argv[1]);
  const baseEntry = useNpx
    ? { command: 'npx', args: ['-y', 'ai-wrapped-mcp', 'serve'] }
    : { command: process.execPath, args: ['--no-warnings', targetScript, 'serve'] };
  const vsCodeEntry = { type: 'stdio', ...baseEntry };

  const mcpServersTargets = [
    path.join(home, '.gemini', 'config', 'mcp_config.json'),
    path.join(home, '.gemini', 'antigravity', 'mcp_config.json'),
    path.join(home, '.cursor', 'mcp.json'),
    path.join(home, '.claude.json'),
    path.join(home, '.copilot', 'mcp-config.json'),
  ];

  let updated = 0;
  for (const cfgPath of mcpServersTargets) {
    if (writeJsonServerEntry(cfgPath, 'mcpServers', baseEntry)) updated++;
  }

  for (const userDir of getVsCodeUserDirs(home)) {
    if (writeJsonServerEntry(path.join(userDir, 'mcp.json'), 'servers', vsCodeEntry)) updated++;
  }

  const workspaceVscode = path.join(process.cwd(), '.vscode');
  if (flags.has('--vscode') || fs.existsSync(workspaceVscode)) {
    fs.mkdirSync(workspaceVscode, { recursive: true });
    if (writeJsonServerEntry(path.join(workspaceVscode, 'mcp.json'), 'servers', vsCodeEntry)) updated++;
  }

  console.log(
    JSON.stringify(
      {
        mode: useNpx ? 'npx' : 'local-node',
        installedIn: updated,
        sources: detectAiSources().filter(s => s.exists),
      },
      null,
      2
    )
  );
}

async function main() {
  if (cmd === 'install') {
    await installClientConfigs();
  } else if (cmd === 'scan') {
    const { detectAiSources } = await import('@ai-wrapped/adapters');
    console.log(JSON.stringify(detectAiSources(), null, 2));
  } else if (cmd === 'export') {
    const { extractGitHub, extractLocalWrapped } = await import('@ai-wrapped/adapters');
    const args = process.argv.slice(3);
    let out = 'wrapped_data.json';
    let environment = 'Mi equipo';
    let github = false;
    let year = new Date().getFullYear();
    let timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const deepseekPaths: string[] = [];

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--github') github = true;
      else if (args[i] === '--environment') {
        environment = args[++i];
        if (!environment || environment.length > 40) throw new Error('--environment necesita un nombre de 1 a 40 caracteres');
      } else if (args[i] === '--year') year = Number(args[++i]);
      else if (args[i] === '--timezone') {
        timezone = args[++i];
        if (!timezone) throw new Error('--timezone necesita una zona IANA, por ejemplo America/Caracas');
      } else if (args[i] === '--deepseek') {
        const dsPath = args[++i];
        if (!dsPath) throw new Error('--deepseek necesita una ruta a conversations.json o carpeta');
        deepseekPaths.push(dsPath);
      } else if (args[i] === '--out') {
        out = args[++i];
        if (!out) throw new Error('--out necesita una ruta');
      } else if (!args[i].startsWith('-')) out = args[i];
      else throw new Error(`Opción desconocida: ${args[i]}`);
    }

    const payload = extractLocalWrapped({ year, timezone, environment, anonymousMode: true, deepseekPaths });
    if (github) payload.github = extractGitHub(year);
    fs.writeFileSync(out, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    console.log(`Wrapped ${year}: ${payload.pro.totals.humanPrompts} prompts · ${payload.pro.dateRange.totalActiveDays} días activos`);
    for (const source of payload.coverage?.sources || []) console.log(`  ${source.status}: ${source.name} (${source.files} archivos)`);
    console.log(`JSON sin textos de prompts: ${path.resolve(out)}`);
    if (!payload.pro.totals.humanPrompts) console.warn('No hay prompts en este año. Comprueba --year y las fuentes detectadas con scan.');
  } else if (cmd === '--help' || cmd === 'help') {
    console.log(
      'ai-wrapped-mcp export [archivo.json] [--year 2026] [--timezone America/Caracas] [--environment Mac] [--github] [--deepseek ruta]\n' +
        'ai-wrapped-mcp scan\n' +
        'ai-wrapped-mcp serve\n' +
        'ai-wrapped-mcp install [--vscode] [--npx]'
    );
  } else {
    const { startMcpServer } = await import('./index.js');
    await startMcpServer();
  }
}

main().catch(err => {
  console.error('MCP server failed:', err);
  process.exit(1);
});
