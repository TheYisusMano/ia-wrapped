#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractLocalWrapped, detectAiSources, extractGitHub } from '@ai-wrapped/adapters';
import { startMcpServer } from './index.js';

const cmd = process.argv[2] || 'serve';

function installClientConfigs() {
  const home = os.homedir();
  const candidates = [
    path.join(home, '.gemini', 'config', 'mcp_config.json'),
    path.join(home, '.gemini', 'antigravity', 'mcp_config.json'),
    path.join(home, '.cursor', 'mcp.json'),
    path.join(home, '.claude.json'),
  ];

  const entry = {
    command: process.execPath,
    args: [path.resolve(process.argv[1]), 'serve'],
  };

  let updated = 0;
  for (const cfgPath of candidates) {
    const dir = path.dirname(cfgPath);
    if (!fs.existsSync(dir)) continue;
    let json: Record<string, unknown> = {};
    if (fs.existsSync(cfgPath)) {
      try { json = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { throw new Error(`Configuración JSON inválida: ${cfgPath}. No se modificó.`); }
    }
    const mcpServers = (json.mcpServers as Record<string, unknown>) || {};
    mcpServers['ai-wrapped'] = entry;
    json.mcpServers = mcpServers;
    fs.writeFileSync(cfgPath, JSON.stringify(json, null, 2), 'utf8');
    updated++;
    console.error(`Configured ai-wrapped MCP in ${cfgPath}`);
  }
  console.log(JSON.stringify({ installedIn: updated, sources: detectAiSources().filter(s => s.exists) }, null, 2));
}

if (cmd === 'install') {
  installClientConfigs();
 } else if (cmd === 'scan') {
  console.log(JSON.stringify(detectAiSources(), null, 2));
} else if (cmd === 'export') {
  const args = process.argv.slice(3);
  let out = 'wrapped_data.json';
  let environment = 'Mi equipo';
  let github = false;
  let year = new Date().getFullYear();
  let timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--github') github = true;
    else if (args[i] === '--environment') {
      environment = args[++i];
      if (!environment || environment.length > 40) throw new Error('--environment necesita un nombre de 1 a 40 caracteres');
    } else if (args[i] === '--year') year = Number(args[++i]);
    else if (args[i] === '--timezone') {
      timezone = args[++i];
      if (!timezone) throw new Error('--timezone necesita una zona IANA, por ejemplo America/Caracas');
    } else if (args[i] === '--out') {
      out = args[++i];
      if (!out) throw new Error('--out necesita una ruta');
    } else if (!args[i].startsWith('-')) out = args[i];
    else throw new Error(`Opción desconocida: ${args[i]}`);
  }
  const payload = extractLocalWrapped({ year, timezone, environment, anonymousMode: true });
  if (github) payload.github = extractGitHub(year);
  fs.writeFileSync(out, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
  console.log(`Wrapped ${year}: ${payload.pro.totals.humanPrompts} prompts · ${payload.pro.dateRange.totalActiveDays} días activos`);
  for (const source of payload.coverage?.sources || []) console.log(`  ${source.status}: ${source.name} (${source.files} archivos)`);
  console.log(`JSON sin textos de prompts: ${path.resolve(out)}`);
  if (!payload.pro.totals.humanPrompts) console.warn('No hay prompts en este año. Comprueba --year y las fuentes detectadas con scan.');
} else if (cmd === '--help' || cmd === 'help') {
  console.log('ai-wrapped-mcp export [archivo.json] [--year 2026] [--timezone America/Caracas] [--environment Mac] [--github]\nai-wrapped-mcp scan\nai-wrapped-mcp serve\nai-wrapped-mcp install');
} else {
  startMcpServer().catch(err => {
    console.error('MCP server failed:', err);
    process.exit(1);
  });
}
