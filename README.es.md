<div align="center">

# AI Wrapped 2026 (`DEV//REWIND`)

**Tu año construyendo con IA — convertido en tarjetas 3D, memes, roasts y métricas multi-equipo.**<br />
Local primero. Open source. Sin cuenta. Sin textos de prompts en la exportación.

**[English](README.md) · [Español](README.es.md) · [Português](README.pt.md)**

[![Probar Demo](https://img.shields.io/badge/Demo_en_vivo-Probar_en_1_clic-d4f879?style=for-the-badge&labelColor=141810)](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=es&utm_source=github&utm_medium=readme_es&utm_campaign=wrapped2026)
[![MIT](https://img.shields.io/badge/Licencia-MIT-eff5e4?style=for-the-badge&labelColor=141810)](LICENSE)
[![Node 22+](https://img.shields.io/badge/Node.js-22%2B-eff5e4?style=for-the-badge&labelColor=141810)](package.json)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-eff5e4?style=for-the-badge&labelColor=141810)](apps/web/package.json)

<br />

<img src="docs/preview-home-es.png" alt="Vista previa de AI Wrapped 2026 en español" width="880" />

</div>

---

## Probar en la web (sin instalar nada)

Abre **[ia-wrapped-eight.vercel.app/upload?lang=es](https://ia-wrapped-eight.vercel.app/upload?lang=es)** y elige cómo empezar:

- **Ejemplo en 1 clic (`/upload?demo=1&lang=es`):** carga dos entornos de ejemplo (Mac + VPS) y GitHub para probar deduplicación, Modo Pro/Caos, formato X/Stories y descarga de PNG.
- **Prompt universal para tu IA:** copia el prompt de `/upload` y pégaselo a Cursor, Claude Code, Codex, Gemini CLI, T3 Code u OpenCode para que busque todos tus historiales locales (incluidas bases SQLite y `gh`) sin subir prompts, y pega el JSON generado directo en la web.
- **Logs directos en el navegador:** arrastra archivos o carpetas `.jsonl`/`.json` de Claude Code, Codex, Gemini CLI, GitHub Copilot, DeepSeek (`conversations.json`) o Antigravity (o archivos `wrapped*.json`). Todo se procesa localmente en la pestaña sin enviar prompts al servidor.
- **GitHub en la web:** escribe tu `@usuario` para sumar el calendario público del año (o usa opcionalmente un token `read:user` directo desde el navegador a `api.github.com` para incluir actividad privada y desglose).

## Generar el tuyo con la CLI (incluye Cursor, T3 Code y `gh`)

Necesitas **Node.js 22+**, npm y logs locales de alguna herramienta compatible.

```bash
git clone https://github.com/TheYisusMano/ia-wrapped.git
cd ia-wrapped
npm install
npm run wrapped -- --year 2026 --environment "Mi Mac"
npm run dev
```

1. Abre **http://localhost:3000/upload?lang=es**.
2. Selecciona `wrapped_data.json` (se procesa en el navegador; no se envía al servidor).
3. Revisa cobertura y fechas. Elige Pro o Caos y formato X, Stories, Post 4:5 o Cuadrado.
4. Descarga el PNG, copia la imagen o comparte el texto (el enlace incluido lleva al app en el idioma activo).

## Combinar Mac, VPS y otros entornos

En cada equipo, usa el **mismo año y zona horaria**, un nombre reconocible y un archivo distinto:

```bash
npm run wrapped -- --year 2026 --timezone America/Caracas --environment "Mac" --out mac.json
# Ejecutar en el VPS, desde su clon del repo:
npm run wrapped -- --year 2026 --timezone America/Caracas --environment "VPS" --out vps.json
```

Lleva los archivos al mismo navegador y selecciónalos juntos. La combinación reconstruye las métricas a partir de un índice de eventos con identificadores hash; no suma totales de snapshots. Copias con el mismo ID se cuentan una vez. El índice contiene fuente, día, hora, tipo y recuentos; nunca texto de prompts.

## GitHub opcional

En la web puedes conectar tu perfil público por `@usuario` o usar un token `read:user` directo desde tu navegador a `api.github.com`. En la CLI, con [GitHub CLI](https://cli.github.com/) autenticada:

```bash
gh auth status
npm run wrapped -- --year 2026 --environment "Mi Mac" --github
```

La tarjeta GitHub se mantiene separada: no atribuimos esas contribuciones a IA. Si aparece la **misma cuenta** en dos equipos se conserva la captura más reciente; si añades **cuentas distintas** (personal + trabajo) se combinan con desglose por cuenta y días activos deduplicados.

## Fuentes y límites

| Fuente | Qué se lee | Límites |
| --- | --- | --- |
| Claude Code | `~/.claude/projects/**/*.jsonl` | Se filtran tool results, contexto automático y prompts de subagentes. |
| Codex | `~/.codex/sessions/**/*.jsonl` | Mensajes y herramientas, incluidos eventos `item_completed`; se excluyen instrucciones inyectadas conocidas. |
| T3 Code | `~/.t3/userdata/statev2.sqlite`, solo lectura | Prompts humanos explícitos y ejecuciones; se enlazan logs nativos cuando existe la referencia. |
| Antigravity | Brain Desktop / IDE / CLI / ACP | Se prefiere `transcript_full.jsonl`; errores contados una vez por paso. |
| Cursor | `state.vscdb` (`cursorDiskKV`), solo lectura | Composer/Chat vía CLI o prompt para tu IA; se excluyen registros sin fecha válida. |
| Gemini CLI | `~/.gemini/tmp/**/chats/session-*.{jsonl,json}` | Soportado en CLI, navegador y prompt para tu IA. |
| GitHub Copilot | `chatSessions/*.{json,jsonl}` en VS Code + `~/.copilot/session-state` | Soportado en CLI, MCP y navegador (`/upload`); soporta parches incrementales `.jsonl`. |
| DeepSeek | Exportación oficial `conversations.json` (`~/.deepseek` o `--deepseek`) | Lee nodos `mapping` (`REQUEST`, `THINK`, `RESPONSE`, `SEARCH`) en CLI y navegador. |
| GitHub | Contributions API vía `gh`, `@usuario` o token | Captura de la cuenta, no causalidad con IA. |

- Los totales describen **los logs disponibles**, no necesariamente el año completo ni el historial eliminado.
- Un día activo requiere al menos un prompt humano. La racha cuenta días consecutivos en la zona elegida.
- No inventamos costes, tokens, horas ahorradas ni percentiles (ocultos con menos de 20 perfiles reales; las demos no cuentan).
- Hasta 8 archivos por colección; 25 MB por archivo, 75 MB por lote.

## Idiomas y vistas previas Open Graph

La web detecta el idioma en el servidor por este orden: `?lang=es|en|pt` → cookie `ia-wrapped-lang` → cabecera `Accept-Language` → `es`. También incluye rutas directas `/es`, `/en` y `/pt` (conservando parámetros UTM) y genera tarjetas Open Graph `1200 × 630` localizadas en `/api/og?lang=...`.

## Analítica opcional sin cookies

Por defecto **no se carga ningún script de terceros**. Para medir vistas y embudo anónimo (`demo_started`, `prompt_copied`, `json_imported`, `github_connected`, `card_exported`, `share_caption_copied`, `github_cta_clicked`) configura en Vercel/hosting las variables de [`apps/web/.env.example`](apps/web/.env.example):

- **Umami Cloud / self-hosted** (recomendado: eventos personalizados y dashboard público gratis): `NEXT_PUBLIC_UMAMI_WEBSITE_ID` (+ `NEXT_PUBLIC_UMAMI_SCRIPT_URL` opcional).
- **Plausible:** `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` (+ `NEXT_PUBLIC_PLAUSIBLE_SCRIPT_URL` opcional).

Nunca se envían textos de prompts, nombres de archivo, usuarios de GitHub ni datos del JSON.

## MCP opcional

```bash
npm run build:cli
node packages/mcp-server/dist/cli.js scan
node packages/mcp-server/dist/cli.js install --vscode
node packages/mcp-server/dist/cli.js serve
```

Herramientas: `detect_ai_sources`, `get_wrapped_metrics`, `publish_wrapped`. Prompt: `wrapped-dual`. La publicación requiere petición explícita del usuario.

## Desarrollo y comprobaciones

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

## Estructura

- `packages/core`: esquemas, saneamiento y combinación de entornos.
- `packages/adapters`: lectores locales y GitHub.
- `packages/mcp-server`: CLI y MCP.
- `apps/web`: importación privada, estudio de tarjetas 3D, i18n SSR, OG dinámico y perfiles.

---

### DEV//REWIND y Prompt maestro 1.0.0

- **`editorial.stories`:** historias locales opcionales con `id`, `type`, `layout`, `theme`, `title`, `body`, `confidence`, `score`, `shareable`, `catalogId` y `roast`. Las historias marcadas como privadas solo se ven en local y no se exportan.
- **Prompt maestro 1.0.0:** `/upload` genera el prompt con año, equipo y zona seleccionados. Valida `metadata`, `sources`, `statistics`, `evidence`, `stories`, `summary` y `qualityReport`, manteniendo compatibilidad con JSONs `wrapped` 1.0 anteriores.

MIT · [TheYisusMano/ia-wrapped](https://github.com/TheYisusMano/ia-wrapped)
