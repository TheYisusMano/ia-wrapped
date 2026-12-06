# AI Wrapped

Tu año construyendo con IA, listo para compartir. Lee el historial que conservas en tus equipos, combina entornos y descarga tarjetas **1200 × 630 para X / grupos** o **1080 × 1920 para Stories**.

**Local primero. Sin cuenta. Sin textos de prompts en la exportación.**

## Probar en la web (sin instalar nada)

Quienes abren la web pueden probar todo al instante en `/upload`:

- **Ejemplo en 1 clic (`/upload?demo=1`):** carga dos entornos de ejemplo (Mac + VPS) y GitHub para probar deduplicación, Modo Pro/Caos, formato X/Stories y descarga de PNG.
- **Prompt universal para tu IA:** copia el prompt de `/upload` y pégaselo a Cursor, Claude Code, Codex, Gemini CLI, T3 Code u OpenCode para que busque todos tus historiales locales (incluidas bases SQLite y `gh`) sin subir prompts, y pega el JSON generado directo en la web.
- **Logs directos en el navegador:** arrastra archivos o carpetas `.jsonl`/`.json` de Claude Code, Codex, Gemini CLI o Antigravity (o archivos `wrapped*.json`). Todo se procesa localmente en la pestaña sin enviar prompts al servidor.
- **GitHub en la web:** escribe tu `@usuario` para sumar el calendario público del año (o usa opcionalmente un token `read:user` directo desde el navegador a `api.github.com` para incluir actividad privada y desglose).

## Generar el tuyo con la CLI (incluye T3 Code y `gh`)

Necesitas **Node.js 22+**, npm y logs locales de alguna herramienta compatible.

```bash
git clone https://github.com/TheYisusMano/ia-wrapped.git
cd ia-wrapped
npm install
npm run wrapped -- --year 2026 --environment "Mi Mac"
npm run dev
```

1. Abre **http://localhost:3000/upload**.
2. Selecciona `wrapped_data.json` (se procesa en el navegador; no se envía al servidor).
3. Revisa cobertura y fechas. Elige Pro o Caos y formato X o Stories.
4. Descarga el PNG. Copia el texto o abre el borrador de X y adjunta la imagen.

No hace falta instalar un MCP ni publicar tu perfil. La app no publica en X por ti.

## Combinar Mac, VPS y otros entornos

En cada equipo, usa el **mismo año y zona horaria**, un nombre reconocible y un archivo distinto:

```bash
npm run wrapped -- --year 2026 --timezone America/Caracas --environment "Mac" --out mac.json
# Ejecutar en el VPS, desde su clon del repo:
npm run wrapped -- --year 2026 --timezone America/Caracas --environment "VPS" --out vps.json
```

Lleva los archivos al mismo navegador y selecciónalos juntos. Puedes incluir o quitar entornos con los controles de la colección. **Guardar JSON** descarga la colección combinada para volver a abrirla.

La combinación reconstruye las métricas a partir de un índice de eventos con identificadores hash; no suma totales de snapshots. Copias con el mismo ID se cuentan una vez. Si un proveedor reescribe IDs o fechas, algunas copias pueden no reconocerse: el informe lo indica. El índice contiene fuente, día, hora, tipo y recuentos; no texto de prompts. Los JSON antiguos sin índice se pueden abrir individualmente, pero no combinar.

## GitHub opcional

En la web puedes conectar tu perfil público por `@usuario` (solo contribuciones públicas y días activos) o consultar `api.github.com` directo desde el navegador con un token `read:user`. En la CLI, instala [GitHub CLI](https://cli.github.com/) y autentícala por su flujo habitual. Después:

```bash
gh auth status
npm run wrapped -- --year 2026 --environment "Mi Mac" --github
```

Se consulta la API de contribuciones de la cuenta autenticada: commits, PRs, issues, reviews y días activos. **No se extraen tokens ni nombres de repositorios privados.** Los recuentos pueden incluir actividad privada según tu configuración en GitHub. La tarjeta GitHub está separada: no atribuimos esas contribuciones a IA.

GitHub tiene su propia definición de contribución (no equivale a todos los commits de todos tus repos). Su calendario sigue las reglas de GitHub, mientras los logs de IA usan la zona elegida. Al combinar varios equipos (por ejemplo tu Mac, tu laptop personal y tu laptop de empresa), si aparece la **misma cuenta** de GitHub en dos equipos se conserva solo la captura más reciente (nunca se suma dos veces); si añades **cuentas distintas** (por ejemplo tu GitHub personal y el del trabajo), se combinan mostrando el desglose por cuenta y deduplicando los días activos por fecha.

Elegimos `gh` antes que OAuth web para que el proyecto se pueda clonar y usar sin configurar una GitHub App ni almacenar credenciales en un servidor. Un login web sería una extensión separada, no sustituye la extracción de logs de los equipos.

## Fuentes y límites

| Fuente | Qué se lee | Límites |
|---|---|---|
| Claude Code | `~/.claude/projects/**/*.jsonl` | Se filtran tool results, contexto automático y prompts de subagentes. Los formatos desconocidos pueden quedar fuera. |
| Codex | `~/.codex/sessions/**/*.jsonl` | Mensajes y herramientas, incluidos eventos `item_completed`; se excluyen instrucciones inyectadas conocidas. |
| T3 Code | `~/.t3/userdata/statev2.sqlite`, solo lectura | Prompts humanos explícitos y ejecuciones; se enlazan logs nativos cuando existe la referencia. |
| Antigravity | Brain Desktop / IDE / CLI / ACP | Se prefiere `transcript_full.jsonl`; errores contados una vez por paso. |
| Cursor | `state.vscdb` (`cursorDiskKV`), solo lectura | Composer/Chat vía CLI o prompt para tu IA; se excluyen registros sin fecha válida. |
| Gemini CLI | `~/.gemini/tmp/**/chats/session-*.{jsonl,json}` | Soportado en CLI, navegador y prompt para tu IA. |
| GitHub Copilot | `chatSessions/*.{json,jsonl}` en VS Code + `~/.copilot/session-state` | Soportado en CLI, MCP y navegador (`/upload`); soporta parches incrementales `.jsonl`. |
| DeepSeek | Exportación oficial `conversations.json` (`~/.deepseek` o `--deepseek`) | Lee nodos `mapping` (`REQUEST`, `THINK`, `RESPONSE`, `SEARCH`) en CLI y navegador (`/upload`). |
| GitHub | Contributions API vía `gh`, opcional | Captura de la cuenta, no causalidad con IA. |

- Los totales describen **los logs disponibles**, no necesariamente el año completo ni el historial eliminado.
- Un día activo requiere al menos un prompt humano. La racha cuenta días consecutivos en la zona elegida.
- Pasos significa mensajes, llamadas y errores observados. No es una medida de productividad.
- Modelos, duración y estados de runs solo se obtienen de T3. Duraciones concurrentes no son horas humanas.
- Errores de herramientas y runs fallidos se muestran separados: pueden describir el mismo incidente.
- Las frases del modo Caos provienen de una lista corta de expresiones comunes; no se exportan citas arbitrarias.
- No inventamos costes, tokens, horas ahorradas ni percentiles. Las demos se excluyen de referencias reales; no se muestran percentiles con menos de 20 perfiles reales declarados.
- Hasta 8 archivos por colección; 25 MB por archivo, 75 MB por lote. Para historiales más grandes, divide por año.

## MCP opcional

```bash
npm run build:cli
node packages/mcp-server/dist/cli.js scan
node packages/mcp-server/dist/cli.js install --vscode
node packages/mcp-server/dist/cli.js serve
```

Configura el comando `node` con la ruta absoluta de `packages/mcp-server/dist/cli.js` y argumento `serve` en tu cliente MCP. Herramientas: `detect_ai_sources`, `get_wrapped_metrics`, `publish_wrapped`. Prompt: `wrapped-dual`.

La publicación requiere una petición explícita del usuario. Las tarjetas locales no requieren publicación. La API de perfiles descarta el índice de eventos antes de guardar un perfil y no acepta afirmaciones de “verificado” del cliente.

## Desarrollo y comprobaciones

```bash
npm run typecheck
npm test
# Instalar Chromium para pruebas de interfaz, una sola vez:
npx playwright install chromium
npm run test:e2e
npm run build
```

Las pruebas cubren lectores, límites de año/zona, deduplicación entre equipos, snapshots GitHub, privacidad, importación sin POST al servidor, móvil y dimensiones de PNG.

## Despliegue

La generación/importación de tarjetas funciona en el navegador. Para servir la app:

```bash
npm run build
npm run start --workspace @ai-wrapped/web
```

Los perfiles públicos existentes y MCP usan almacenamiento local (`apps/web/.data/`) por defecto. Para un servicio público con persistencia configura Supabase con `apps/web/supabase/schema.sql`, `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` (solo servidor). En un servicio abierto, añade protección frente a abuso/rate limiting a la publicación: este repo no incorpora identidad verificada ni moderación. Las previews de enlaces Open Graph se generan en la app.

No se necesita Supabase para crear y compartir PNGs. No incluyas tus JSON ni `.data` en Git.

## Estructura

- `packages/core`: esquemas, saneamiento y combinación de entornos.
- `packages/adapters`: lectores locales y GitHub.
- `packages/mcp-server`: CLI y MCP.
- `apps/web`: importación privada, estudio de tarjetas y perfiles.

MIT · [TheYisusMano/ia-wrapped](https://github.com/TheYisusMano/ia-wrapped)

### Experiencia DEV//REWIND

DEV//REWIND conserva el formato Wrapped 1.0 y sus rutas. La sección opcional
`editorial.stories` acepta historias locales con `id`, `type`, `layout`, `theme`,
`title`, `body`, `confidence`, `score` y `shareable`. El esquema del paquete core
define los valores permitidos. Una historia editorial inválida se descarta sin
impedir la importación de las métricas. El navegador usa temas y diseños propios
y trata el contenido del archivo como texto. Una historia marcada como privada
puede verse en local, pero no se puede preparar para compartir. El filtro de texto
ayuda a ocultar credenciales y enlaces, pero no garantiza que detecte datos privados.

El reproductor ofrece reproducción opcional, teclado, gestos, ampliación y
sonidos sintetizados localmente. Las exportaciones PNG permiten ocultar el
alias y métricas concretas. El menú nativo para compartir depende del navegador;
en los demás casos se descarga el archivo.

La experiencia local funciona sin cuenta ni APIs de IA. El despliegue sigue
usando Next.js para las rutas públicas dinámicas y GitHub público. El catálogo
registra los 50 conceptos del documento, con datos requeridos y dirección visual
por concepto. El navegador calcula las historias que tienen métricas suficientes.
Otras, como el commit más gracioso, requieren una historia escrita en el JSON
del asistente. Usa `catalogId` para escoger un concepto y `roast` para aportar
variantes de humor optativas. La selección prioriza recomendaciones disponibles,
limita la repetición por categoría y conserva el cierre. El reproductor permite
abrir todas las historias elegibles si alguna quedó fuera.

Siguen pendientes la exportación estática, las escenas WebGL, la totalidad de
composiciones del documento y la exportación animada o por lotes.

### Prompt maestro 1.0.0

La pantalla de importación copia el prompt de extracción, análisis y guion
con el año, el equipo y la zona seleccionados. El formato DEV//REWIND 1.0.0
valida `metadata`, `sources`, `statistics`, `evidence`, `stories`, `summary`
y `qualityReport`. Lleva un bloque `wrapped` 1.0 para reutilizar las métricas
y los índices. No renombres un archivo Wrapped anterior a 1.0.0: se sigue
aceptando tal como fue generado.

Las historias referencian fuentes y evidencias por ID. Las cifras desconocidas
se dejan como `null` en `statistics`. El selector usa las historias destacadas,
sus puntuaciones y el catálogo visual. Bloquea la exportación individual cuando
la historia o su evidencia es sensible, o cuando procede de una fuente privada
o profesional. Las historias, los captions y el cierre se preparan localmente.
