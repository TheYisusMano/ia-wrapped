import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { computeArchetype, sanitizePayload } from '@ai-wrapped/core';
import { detectAiSources, extractLocalWrapped } from '@ai-wrapped/adapters';

const server = new McpServer({
  name: 'ai-wrapped-mcp',
  version: '0.1.0',
});

server.tool(
  'detect_ai_sources',
  'Escanea en modo solo-lectura las rutas locales de Antigravity, T3 Code, GitHub Copilot (VS Code y CLI), DeepSeek, Claude Code, Codex, Gemini CLI y Cursor.',
  {},
  async () => {
    const sources = detectAiSources();
    return {
      content: [{ type: 'text', text: JSON.stringify({ sources }, null, 2) }],
    };
  }
);

server.tool(
  'get_wrapped_metrics',
  'Extrae y sanitiza métricas locales (Modo Pro + Modo Caos) sin enviar logs crudos fuera del equipo.',
  {
    year: z.number().int().min(2000).max(2100).default(new Date().getFullYear()),
    timezone: z.string().default(Intl.DateTimeFormat().resolvedOptions().timeZone),
    anonymousMode: z.boolean().default(true),
    deepseekPaths: z.array(z.string()).optional(),
  },
  async ({ year, timezone, anonymousMode, deepseekPaths }) => {
    const payload = extractLocalWrapped({ year, timezone, anonymousMode, deepseekPaths });
    const archetype = computeArchetype(payload);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ archetype, payload }, null, 2),
        },
      ],
    };
  }
);

server.tool(
  'publish_wrapped',
  'Publica únicamente el resumen JSON ya sanitizado hacia el portal web de AI Wrapped (solo si el usuario lo confirma).',
  {
    webUrl: z.string().url().default('http://localhost:3000'),
    handle: z.string().min(2).max(40),
    machineLabel: z.string().min(1).max(40).default('Mi PC'),
    anonymousMode: z.boolean().default(true),
    includeInLeaderboard: z.boolean().default(false),
    year: z.number().int().min(2000).max(2100).default(new Date().getFullYear()),
    timezone: z.string().default(Intl.DateTimeFormat().resolvedOptions().timeZone),
  },
  async ({ webUrl, handle, machineLabel, anonymousMode, includeInLeaderboard, year, timezone }) => {
    const extracted = extractLocalWrapped({ year, timezone, anonymousMode });
    const cleanPayload = sanitizePayload(extracted, anonymousMode);
    const endpoint = `${webUrl.replace(/\/$/, '')}/api/submissions`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        handle,
        machineLabel,
        anonymousMode,
        includeInLeaderboard,
        verifiedMcp: true,
        payload: cleanPayload,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Error ${res.status}: ${JSON.stringify(data)}` }],
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  }
);

server.prompt(
  'wrapped-dual',
  'Genera el AI Wrapped en Modo Pro y Modo Caos usando las métricas locales sanitizadas.',
  async () => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: 'Ejecuta detect_ai_sources y luego get_wrapped_metrics para analizar mi año con la IA en Modo Pro y Modo Caos (0% inventado). Si quiero publicarlo en la web, pregúntame confirmación antes de llamar a publish_wrapped.',
        },
      },
    ],
  })
);

export async function startMcpServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('ai-wrapped-mcp server listening on stdio');
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('index.js')) {
  startMcpServer().catch(err => {
    console.error('Fatal MCP error:', err);
    process.exit(1);
  });
}
