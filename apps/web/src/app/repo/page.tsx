import Link from 'next/link';
import { HubShell } from '@/components/hub-shell';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import { GITHUB_REPO_URL } from '@/lib/utils';

const VSCODE_MCP_SNIPPET = `{
  "servers": {
    "ia-wrapped": {
      "type": "stdio",
      "command": "node",
      "args": ["--no-warnings", "/ruta/ia-wrapped/packages/mcp-server/dist/index.js"]
    }
  }
}`;

export default async function Instructions() {
  const locale = await getServerLocale();
  const copy = pick(locale, {
    es: {
      eyebrow: 'ABIERTO POR DENTRO. COMPARTIBLE POR FUERA.',
      titleTop: 'Tus datos salen de tu equipo.',
      titleBottom: 'Solo si tú quieres.',
      lead: 'Puedes probar el estudio en 1 clic, arrastrar tus logs o tu exportación de DeepSeek directo al navegador, copiar el prompt para que tu IA busque todo por ti, o usar la CLI / MCP open source.',
      webTitle: 'Opción rápida en la web (o con tu IA)',
      webTry: 'Probar estudio ahora ↗',
      webOpen: 'Abrir /upload',
      cliTitle: 'Con la CLI open source',
      compatTitle: 'Compatibilidad sin letra pequeña',
      compatItems: [
        ['GitHub Copilot', 'Lee sesiones de VS Code / Insiders / VSCodium (chatSessions/*.json y .jsonl incrementales + emptyWindowChatSessions) y Copilot CLI (~/.copilot/session-state).'],
        ['DeepSeek', 'Lee exportaciones oficiales conversations.json de DeepSeek Web (mapping REQUEST/THINK/RESPONSE/SEARCH) en el navegador (/upload) o por CLI (~/.deepseek o --deepseek ruta).'],
        ['Claude Code', 'Lee JSONL de ~/.claude/projects en CLI, navegador o vía prompt. Filtra resultados de herramientas, contexto automático y subagentes.'],
        ['Codex', 'Lee sesiones JSONL de ~/.codex/sessions en CLI, navegador o vía prompt. Filtra contexto inyectado y cuenta llamadas a herramientas.'],
        ['Cursor', 'Lee Composer y chat en state.vscdb (solo lectura) vía CLI o con el prompt para tu IA. Ignora registros sin fecha válida.'],
        ['Gemini CLI', 'Lee sesiones de ~/.gemini/tmp/**/chats/ en CLI, navegador o vía prompt.'],
        ['T3 Code', 'Lee SQLite en modo solo lectura vía CLI o vía prompt. Cuenta mensajes del usuario y enlaza sesiones nativas.'],
        ['Antigravity', 'Lee transcripciones Desktop, IDE, CLI y ACP en CLI, navegador o vía prompt. Prefiere transcript_full cuando existe.'],
        ['GitHub multi-cuenta', 'En la web puedes añadir una o varias cuentas (@personal + empresa) por usuario público o token read:user directo a GitHub. La misma cuenta no se duplica.'],
      ] as const,
      mcpSummary: 'Conectar como servidor MCP en VS Code (GitHub Copilot) y otros clientes',
      mcpManualLead: 'Configuración manual para',
      mcpOr: 'o',
      mcpAgentMode: 'en GitHub Copilot Agent Mode:',
      mcpTools: 'Herramientas MCP:',
      mcpOptional: '(acepta',
      mcpOptionalEnd: 'opcional) y',
      mcpExplicit: 'La publicación requiere una acción explícita; crear tarjetas no requiere publicar.',
    },
    en: {
      eyebrow: 'OPEN INSIDE. SHAREABLE OUTSIDE.',
      titleTop: 'Your data leaves your machine.',
      titleBottom: 'Only if you choose.',
      lead: 'Test the studio in 1 click, drag local logs or your DeepSeek export directly into the browser, copy the universal prompt for your AI to gather everything, or run the open-source CLI / MCP server.',
      webTitle: 'Fast web option (or with your AI)',
      webTry: 'Try studio now ↗',
      webOpen: 'Open /upload',
      cliTitle: 'With the open-source CLI',
      compatTitle: 'Compatibility without fine print',
      compatItems: [
        ['GitHub Copilot', 'Reads VS Code / Insiders / VSCodium sessions (chatSessions/*.json and incremental .jsonl + emptyWindowChatSessions) plus Copilot CLI (~/.copilot/session-state).'],
        ['DeepSeek', 'Reads official DeepSeek Web conversations.json exports (REQUEST/THINK/RESPONSE/SEARCH mapping) in the browser (/upload) or CLI (~/.deepseek or --deepseek path).'],
        ['Claude Code', 'Reads ~/.claude/projects JSONL via CLI, browser, or prompt. Filters out tool results, automatic context, and subagents.'],
        ['Codex', 'Reads ~/.codex/sessions JSONL via CLI, browser, or prompt. Filters injected context and counts tool calls.'],
        ['Cursor', 'Reads Composer and chat history from state.vscdb (read-only) via CLI or AI prompt. Skips records without valid timestamps.'],
        ['Gemini CLI', 'Reads ~/.gemini/tmp/**/chats/ sessions via CLI, browser, or prompt.'],
        ['T3 Code', 'Reads SQLite in read-only mode via CLI or prompt. Counts human prompts and links native sessions.'],
        ['Antigravity', 'Reads Desktop, IDE, CLI, and ACP transcripts via CLI, browser, or prompt. Prefers transcript_full when present.'],
        ['Multi-account GitHub', 'Add one or more accounts (@personal + work) on the web via public username or direct read:user token. Duplicate accounts are merged automatically.'],
      ] as const,
      mcpSummary: 'Connect as an MCP server in VS Code (GitHub Copilot) and other clients',
      mcpManualLead: 'Manual configuration for',
      mcpOr: 'or',
      mcpAgentMode: 'in GitHub Copilot Agent Mode:',
      mcpTools: 'MCP tools:',
      mcpOptional: '(accepts optional',
      mcpOptionalEnd: ') and',
      mcpExplicit: 'Publishing always requires an explicit action; generating cards never uploads automatically.',
    },
    pt: {
      eyebrow: 'ABERTO POR DENTRO. COMPARTILHÁVEL POR FORA.',
      titleTop: 'Seus dados saem da sua máquina.',
      titleBottom: 'Só se você quiser.',
      lead: 'Teste o estúdio em 1 clique, arraste logs locais ou sua exportação do DeepSeek direto para o navegador, copie o prompt universal para sua IA reunir tudo, ou use a CLI / MCP open source.',
      webTitle: 'Opção rápida na web (ou com sua IA)',
      webTry: 'Testar estúdio agora ↗',
      webOpen: 'Abrir /upload',
      cliTitle: 'Com a CLI open source',
      compatTitle: 'Compatibilidade sem letras miúdas',
      compatItems: [
        ['GitHub Copilot', 'Lê sessões do VS Code / Insiders / VSCodium (chatSessions/*.json e .jsonl incrementais + emptyWindowChatSessions) e Copilot CLI (~/.copilot/session-state).'],
        ['DeepSeek', 'Lê exportações oficiais conversations.json do DeepSeek Web (mapeamento REQUEST/THINK/RESPONSE/SEARCH) no navegador (/upload) ou pela CLI (~/.deepseek ou --deepseek caminho).'],
        ['Claude Code', 'Lê JSONL de ~/.claude/projects via CLI, navegador ou prompt. Filtra resultados de ferramentas, contexto automático e subagentes.'],
        ['Codex', 'Lê sessões JSONL de ~/.codex/sessions via CLI, navegador ou prompt. Filtra contexto injetado e conta chamadas de ferramentas.'],
        ['Cursor', 'Lê Composer e chats em state.vscdb (somente leitura) via CLI ou prompt para sua IA. Ignora registros sem data válida.'],
        ['Gemini CLI', 'Lê sessões de ~/.gemini/tmp/**/chats/ via CLI, navegador ou prompt.'],
        ['T3 Code', 'Lê SQLite em modo somente leitura via CLI ou prompt. Conta mensagens do usuário e vincula sessões nativas.'],
        ['Antigravity', 'Lê transcrições Desktop, IDE, CLI e ACP via CLI, navegador ou prompt. Prefere transcript_full quando existir.'],
        ['GitHub multi-conta', 'Na web você pode adicionar uma ou várias contas (@pessoal + empresa) por usuário público ou token read:user direto para o GitHub. Contas repetidas não duplicam.'],
      ] as const,
      mcpSummary: 'Conectar como servidor MCP no VS Code (GitHub Copilot) e outros clientes',
      mcpManualLead: 'Configuração manual para',
      mcpOr: 'ou',
      mcpAgentMode: 'no GitHub Copilot Agent Mode:',
      mcpTools: 'Ferramentas MCP:',
      mcpOptional: '(aceita',
      mcpOptionalEnd: 'opcional) e',
      mcpExplicit: 'A publicação sempre exige ação explícita; gerar cards não envia nada automaticamente.',
    },
  });

  return (
    <HubShell>
      <div className="page-heading">
        <p className="eyebrow">{copy.eyebrow}</p>
        <h1>
          {copy.titleTop}
          <br />
          {copy.titleBottom}
        </h1>
        <p>{copy.lead}</p>
      </div>

      <div className="upload-layout">
        <section className="panel">
          <h2>{copy.webTitle}</h2>
          {locale === 'es' ? (
            <p>
              Sin clonar nada: abre el estudio, arrastra logs de <code>GitHub Copilot</code>, <code>DeepSeek</code>{' '}
              (<code>conversations.json</code>), <code>Claude Code</code>, <code>Codex</code>, <code>Gemini CLI</code> o{' '}
              <code>Antigravity</code>, suma tus cuentas de GitHub, o copia el prompt universal para que tu propia IA
              genere y pegue el JSON.
            </p>
          ) : locale === 'pt' ? (
            <p>
              Sem clonar nada: abra o estúdio, arraste logs do <code>GitHub Copilot</code>, <code>DeepSeek</code>{' '}
              (<code>conversations.json</code>), <code>Claude Code</code>, <code>Codex</code>, <code>Gemini CLI</code> ou{' '}
              <code>Antigravity</code>, adicione suas contas do GitHub, ou copie o prompt universal para que sua própria
              IA gere e cole o JSON.
            </p>
          ) : (
            <p>
              Zero cloning: open the studio, drag logs from <code>GitHub Copilot</code>, <code>DeepSeek</code>{' '}
              (<code>conversations.json</code>), <code>Claude Code</code>, <code>Codex</code>, <code>Gemini CLI</code>, or{' '}
              <code>Antigravity</code>, add your GitHub accounts, or copy the universal prompt so your own AI builds and
              pastes the JSON.
            </p>
          )}
          <div className="actions">
            <Link href="/upload?demo=1" className="primary-action">
              {copy.webTry}
            </Link>
            <Link href="/upload" className="secondary-action">
              {copy.webOpen}
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>{copy.cliTitle}</h2>
          {locale === 'es' ? (
            <p>
              Node.js 22+ y npm. Lee automáticamente GitHub Copilot (VS Code y CLI), DeepSeek (<code>~/.deepseek</code> o{' '}
              <code>--deepseek</code>), Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3 Code (SQLite), Antigravity y{' '}
              <code>gh</code>:
            </p>
          ) : locale === 'pt' ? (
            <p>
              Node.js 22+ e npm. Lê automaticamente GitHub Copilot (VS Code e CLI), DeepSeek (<code>~/.deepseek</code> ou{' '}
              <code>--deepseek</code>), Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3 Code (SQLite), Antigravity e{' '}
              <code>gh</code>:
            </p>
          ) : (
            <p>
              Requires Node.js 22+ and npm. Automatically scans GitHub Copilot (VS Code &amp; CLI), DeepSeek (
              <code>~/.deepseek</code> or <code>--deepseek</code>), Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3
              Code (SQLite), Antigravity, and <code>gh</code>:
            </p>
          )}
          <pre className="code-block">{locale === 'es'
            ? `git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
npm run wrapped -- --year 2026 --environment "Mi PC"
# Con DeepSeek exportado o GitHub CLI:
npm run wrapped -- --year 2026 --environment "Mi PC" --deepseek ~/Downloads/conversations.json --github`
            : locale === 'pt'
            ? `git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
npm run wrapped -- --year 2026 --environment "Meu PC"
# Com DeepSeek exportado ou GitHub CLI:
npm run wrapped -- --year 2026 --environment "Meu PC" --deepseek ~/Downloads/conversations.json --github`
            : `git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
npm run wrapped -- --year 2026 --environment "My Laptop"
# With exported DeepSeek or GitHub CLI:
npm run wrapped -- --year 2026 --environment "My Laptop" --deepseek ~/Downloads/conversations.json --github`}</pre>
          {locale === 'es' ? (
            <p>
              Luego arrastra <code>wrapped_data.json</code> en{' '}
              <Link href="/upload" style={{ textDecoration: 'underline' }}>
                /upload
              </Link>
              .
            </p>
          ) : locale === 'pt' ? (
            <p>
              Depois arraste <code>wrapped_data.json</code> em{' '}
              <Link href="/upload" style={{ textDecoration: 'underline' }}>
                /upload
              </Link>
              .
            </p>
          ) : (
            <p>
              Then drop <code>wrapped_data.json</code> onto{' '}
              <Link href="/upload" style={{ textDecoration: 'underline' }}>
                /upload
              </Link>
              .
            </p>
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 24 }}>
        <h2>{copy.compatTitle}</h2>
        <ul className="coverage-list">
          {copy.compatItems.map(([name, note]) => (
            <li key={name}>
              <strong>{name}</strong>
              {note}
            </li>
          ))}
        </ul>

        <details className="disclosure">
          <summary>{copy.mcpSummary}</summary>
          <pre className="code-block">{locale === 'es'
            ? `npm run build:cli
# Autoconfigura VS Code (mcp.json), Copilot CLI, Antigravity, Cursor y Claude:
node packages/mcp-server/dist/cli.js install --vscode`
            : locale === 'pt'
            ? `npm run build:cli
# Autoconfigura VS Code (mcp.json), Copilot CLI, Antigravity, Cursor e Claude:
node packages/mcp-server/dist/cli.js install --vscode`
            : `npm run build:cli
# Auto-configure VS Code (mcp.json), Copilot CLI, Antigravity, Cursor, and Claude:
node packages/mcp-server/dist/cli.js install --vscode`}</pre>
          <p style={{ marginTop: 8 }}>
            {copy.mcpManualLead} <code>.vscode/mcp.json</code> {copy.mcpOr} <code>User/mcp.json</code>{' '}
            {copy.mcpAgentMode}
          </p>
          <pre className="code-block">{VSCODE_MCP_SNIPPET}</pre>
          <p>
            {copy.mcpTools} <code>detect_ai_sources</code>, <code>get_wrapped_metrics</code> {copy.mcpOptional}{' '}
            <code>deepseekPaths</code>
            {copy.mcpOptionalEnd} <code>publish_wrapped</code>. {copy.mcpExplicit}
          </p>
        </details>
      </section>
    </HubShell>
  );
}