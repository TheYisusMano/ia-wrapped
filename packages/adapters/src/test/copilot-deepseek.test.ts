import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { replayCopilotJsonl } from '@ai-wrapped/core';
import { detectAiSources, extractLocalWrapped } from '../index.js';

test('replayCopilotJsonl reconstructs incremental VS Code session state safely', () => {
  const lines = [
    JSON.stringify({ kind: 0, v: { version: 3, sessionId: 'sess-1', creationDate: 1764000000000, requests: [] } }),
    JSON.stringify({ kind: 1, k: ['customTitle'], v: 'Fix SQL query' }),
    JSON.stringify({ kind: 1, k: ['__proto__', 'polluted'], v: true }),
    JSON.stringify({
      kind: 2,
      k: ['requests'],
      v: [{ requestId: 'r1', timestamp: 1764000500000, modelId: 'copilot/auto', message: { text: 'explain this index' }, response: [] }],
    }),
    JSON.stringify({
      kind: 2,
      k: ['requests', 0, 'response'],
      v: [
        { kind: 'toolInvocationSerialized', toolId: 'copilot_readFile' },
        { value: 'Here is why the composite index helps performance.' },
      ],
    }),
  ].join('\n');

  const state = replayCopilotJsonl(lines);
  assert.equal(state.customTitle, 'Fix SQL query');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.ok(Array.isArray(state.requests) && state.requests.length === 1);
});

test('extractLocalWrapped extracts GitHub Copilot (VS Code & CLI) and DeepSeek without leaking prompt text', () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-wrapped-copilot-ds-'));
  try {
    // 1. VS Code Copilot (.json + .jsonl)
    const csDir = path.join(tmpHome, '.config', 'Code', 'User', 'workspaceStorage', 'ws-abc', 'chatSessions');
    fs.mkdirSync(csDir, { recursive: true });
    fs.writeFileSync(
      path.join(csDir, 'legacy.json'),
      JSON.stringify({
        sessionId: 'cop-json-1',
        creationDate: Date.parse('2026-11-10T15:00:00Z'),
        requests: [
          {
            requestId: 'req-1',
            timestamp: Date.parse('2026-11-10T15:05:00Z'),
            message: { text: 'secreto privado copilot json' },
            response: [
              { kind: 'toolInvocationSerialized', toolId: 'copilot_editFile' },
              { value: 'Tests unitarios listos y verificados.' },
            ],
            result: { metadata: { modelId: 'gpt-4o-copilot' } },
          },
        ],
      }),
      'utf8'
    );

    fs.writeFileSync(
      path.join(csDir, 'live.jsonl'),
      [
        JSON.stringify({ kind: 0, v: { version: 3, sessionId: 'cop-jsonl-2', creationDate: Date.parse('2026-11-11T16:00:00Z'), requests: [] } }),
        JSON.stringify({
          kind: 2,
          k: ['requests'],
          v: [
            {
              requestId: 'req-2',
              timestamp: Date.parse('2026-11-11T16:10:00Z'),
              modelId: 'copilot/deepseek-r1',
              message: { text: 'sigue' },
              response: [
                { kind: 'thinking', value: 'Checking tsconfig' },
                { kind: 'toolInvocationSerialized', toolId: 'copilot_runCommand' },
                { value: 'Fixed alias.' },
              ],
            },
          ],
        }),
      ].join('\n'),
      'utf8'
    );

    // 2. Copilot CLI
    const cliDir = path.join(tmpHome, '.copilot', 'session-state', 'cli-sess-1');
    fs.mkdirSync(cliDir, { recursive: true });
    fs.writeFileSync(
      path.join(cliDir, 'events.jsonl'),
      [
        JSON.stringify({ type: 'user.message', id: 'u1', timestamp: '2026-11-12T18:00:00Z', data: { content: 'list open PRs' } }),
        JSON.stringify({ type: 'tool.execution_start', id: 't1', timestamp: '2026-11-12T18:00:05Z', data: { toolName: 'github_list_prs' } }),
      ].join('\n'),
      'utf8'
    );

    // 3. DeepSeek conversations.json export
    const dsDir = path.join(tmpHome, '.deepseek');
    fs.mkdirSync(dsDir, { recursive: true });
    fs.writeFileSync(
      path.join(dsDir, 'conversations.json'),
      JSON.stringify([
        {
          id: 'ds-conv-1',
          inserted_at: '2026-11-14T20:00:00Z',
          mapping: {
            '1': {
              id: '1',
              message: {
                inserted_at: '2026-11-14T20:01:00Z',
                model: 'deepseek-reasoner',
                fragments: [
                  { type: 'REQUEST', content: 'secreto privado deepseek' },
                  { type: 'THINK', content: 'Analizando complejidad O(n log n)...' },
                  { type: 'SEARCH', content: 'binary indexed tree' },
                  { type: 'RESPONSE', content: 'Usa un Fenwick tree para resolverlo.' },
                ],
              },
            },
          },
        },
      ]),
      'utf8'
    );

    const sources = detectAiSources(tmpHome);
    assert.equal(sources.find(s => s.id === 'vscode-copilot')?.itemCount, 2);
    assert.equal(sources.find(s => s.id === 'copilot-cli')?.exists, true);
    assert.equal(sources.find(s => s.id === 'deepseek')?.itemCount, 1);

    const wrapped = extractLocalWrapped({
      homeDir: tmpHome,
      year: 2026,
      timezone: 'UTC',
      anonymousMode: true,
    });

    assert.equal(wrapped.pro.totals.humanPrompts, 4);
    assert.equal(wrapped.pro.platforms['GitHub Copilot (VS Code)']?.prompts, 2);
    assert.equal(wrapped.pro.platforms['GitHub Copilot CLI']?.prompts, 1);
    assert.equal(wrapped.pro.platforms['DeepSeek']?.prompts, 1);
    assert.ok(wrapped.pro.topTools.some(([t]) => t === 'deepseek_web_search'));
    assert.ok(wrapped.pro.topTools.some(([t]) => t === 'copilot_editFile'));

    const serialized = JSON.stringify(wrapped);
    assert.equal(serialized.includes('secreto privado copilot json'), false);
    assert.equal(serialized.includes('secreto privado deepseek'), false);
    assert.equal(wrapped.coverage?.includesText, false);
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});
