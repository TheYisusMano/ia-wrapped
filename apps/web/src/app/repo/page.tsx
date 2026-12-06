import Link from 'next/link';
import { HubShell } from '@/components/hub-shell';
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

export default function Instructions() {
  return (
    <HubShell>
      <div className="page-heading">
        <p className="eyebrow">ABIERTO POR DENTRO. COMPARTIBLE POR FUERA.</p>
        <h1>
          Tus datos salen de tu equipo.
          <br />
          Solo si tú quieres.
        </h1>
        <p>
          Puedes probar el estudio en 1 clic, arrastrar tus logs o tu exportación de DeepSeek directo al navegador,
          copiar el prompt para que tu IA busque todo por ti, o usar la CLI / MCP open source.
        </p>
      </div>

      <div className="upload-layout">
        <section className="panel">
          <h2>Opción rápida en la web (o con tu IA)</h2>
          <p>
            Sin clonar nada: abre el estudio, arrastra logs de <code>GitHub Copilot</code>, <code>DeepSeek</code>{' '}
            (<code>conversations.json</code>), <code>Claude Code</code>, <code>Codex</code>, <code>Gemini CLI</code> o{' '}
            <code>Antigravity</code>, suma tus cuentas de GitHub, o copia el prompt universal para que tu propia IA
            genere y pegue el JSON.
          </p>
          <div className="actions">
            <Link href="/upload?demo=1" className="primary-action">
              Probar estudio ahora ↗
            </Link>
            <Link href="/upload" className="secondary-action">
              Abrir /upload
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>Con la CLI open source</h2>
          <p>
            Node.js 22+ y npm. Lee automáticamente GitHub Copilot (VS Code y CLI), DeepSeek (<code>~/.deepseek</code> o{' '}
            <code>--deepseek</code>), Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3 Code (SQLite), Antigravity y{' '}
            <code>gh</code>:
          </p>
          <pre className="code-block">{`git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
npm run wrapped -- --year 2026 --environment "Mi PC"
# Con DeepSeek exportado o GitHub CLI:
npm run wrapped -- --year 2026 --environment "Mi PC" --deepseek ~/Downloads/conversations.json --github`}</pre>
          <p>
            Luego arrastra <code>wrapped_data.json</code> en{' '}
            <Link href="/upload" style={{ textDecoration: 'underline' }}>
              /upload
            </Link>
            .
          </p>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 24 }}>
        <h2>Compatibilidad sin letra pequeña</h2>
        <ul className="coverage-list">
          {[
            [
              'GitHub Copilot',
              'Lee sesiones de VS Code / Insiders / VSCodium (chatSessions/*.json y .jsonl incrementales + emptyWindowChatSessions) y Copilot CLI (~/.copilot/session-state).',
            ],
            [
              'DeepSeek',
              'Lee exportaciones oficiales conversations.json de DeepSeek Web (mapping REQUEST/THINK/RESPONSE/SEARCH) en el navegador (/upload) o por CLI (~/.deepseek o --deepseek ruta).',
            ],
            [
              'Claude Code',
              'Lee JSONL de ~/.claude/projects en CLI, navegador o vía prompt. Filtra resultados de herramientas, contexto automático y subagentes.',
            ],
            [
              'Codex',
              'Lee sesiones JSONL de ~/.codex/sessions en CLI, navegador o vía prompt. Filtra contexto inyectado y cuenta llamadas a herramientas.',
            ],
            [
              'Cursor',
              'Lee Composer y chat en state.vscdb (solo lectura) vía CLI o con el prompt para tu IA. Ignora registros sin fecha válida.',
            ],
            ['Gemini CLI', 'Lee sesiones de ~/.gemini/tmp/**/chats/ en CLI, navegador o vía prompt.'],
            [
              'T3 Code',
              'Lee SQLite en modo solo lectura vía CLI o vía prompt. Cuenta mensajes del usuario y enlaza sesiones nativas.',
            ],
            [
              'Antigravity',
              'Lee transcripciones Desktop, IDE, CLI y ACP en CLI, navegador o vía prompt. Prefiere transcript_full cuando existe.',
            ],
            [
              'GitHub multi-cuenta',
              'En la web puedes añadir una o varias cuentas (@personal + empresa) por usuario público o token read:user directo a GitHub. La misma cuenta no se duplica.',
            ],
          ].map(([name, note]) => (
            <li key={name}>
              <strong>{name}</strong>
              {note}
            </li>
          ))}
        </ul>

        <details className="disclosure">
          <summary>Conectar como servidor MCP en VS Code (GitHub Copilot) y otros clientes</summary>
          <pre className="code-block">{`npm run build:cli
# Autoconfigura VS Code (mcp.json), Copilot CLI, Antigravity, Cursor y Claude:
node packages/mcp-server/dist/cli.js install --vscode`}</pre>
          <p style={{ marginTop: 8 }}>
            Configuración manual para <code>.vscode/mcp.json</code> o <code>User/mcp.json</code> en GitHub Copilot Agent
            Mode:
          </p>
          <pre className="code-block">{VSCODE_MCP_SNIPPET}</pre>
          <p>
            Herramientas MCP: <code>detect_ai_sources</code>, <code>get_wrapped_metrics</code> (acepta{' '}
            <code>deepseekPaths</code> opcional) y <code>publish_wrapped</code>. La publicación requiere una acción
            explícita; crear tarjetas no requiere publicar.
          </p>
        </details>
      </section>
    </HubShell>
  );
}
