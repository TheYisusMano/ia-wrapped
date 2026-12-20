<div align="center">

# AI Wrapped 2026 (`DEV//REWIND`)

**Your year building with AI — turned into shareable 3D cards, roasts, and cross-machine stats.**<br />
Local-first. Open source. Zero prompt text uploaded. No account required.

**[English](README.md) · [Español](README.es.md) · [Português](README.pt.md)**

[![Live Demo (EN)](https://img.shields.io/badge/Live_Demo-Try_in_1_Click-d4f879?style=for-the-badge&labelColor=141810)](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=en&utm_source=github&utm_medium=readme&utm_campaign=wrapped2026)
[![MIT License](https://img.shields.io/badge/License-MIT-eff5e4?style=for-the-badge&labelColor=141810)](LICENSE)
[![Node 22+](https://img.shields.io/badge/Node.js-22%2B-eff5e4?style=for-the-badge&labelColor=141810)](package.json)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-eff5e4?style=for-the-badge&labelColor=141810)](apps/web/package.json)

<br />

<img src="docs/preview-home-en.png" alt="AI Wrapped 2026 landing page preview" width="880" />

</div>

---

## Why this one?

Most "AI Wrapped" tools only read a single chat export or ask you to upload sensitive history to a server. **AI Wrapped** is built for developers who actually juggle multiple agents and machines all year:

- **Cross-machine deduplication:** merge logs from your Mac, VPS, and work laptop without double-counting events (hash index only — **zero prompt text** in the export).
- **8 tools + optional GitHub:** Claude Code, Codex, Cursor, Gemini CLI, T3 Code, Antigravity, GitHub Copilot, and DeepSeek — plus optional GitHub contributions kept clearly separate from AI stats.
- **Try in 1 click, zero install:** explore the full interactive demo at [`/upload?demo=1&lang=en`](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=en) before touching your own logs.
- **Export-ready cards:** download **1200 × 630** cards for X / LinkedIn, **1080 × 1920** for Stories / Reels, **1080 × 1350** (4:5), or **1080 × 1080** (Square), in Pro or Chaos/Roast mode.
- **Multilingual SSR & OG previews:** automatic `Accept-Language` detection, `?lang=en|es|pt` query support, clean `/en`, `/es`, `/pt` entry links, and localized Open Graph cards.

<p align="center">
  <img src="docs/preview-studio-en.png" alt="AI Wrapped interactive 3D card studio demo" width="880" />
</p>

---

## Try on the web (no install required)

Open **[ia-wrapped-eight.vercel.app/upload?lang=en](https://ia-wrapped-eight.vercel.app/upload?lang=en)** and pick your path:

1. **1-Click Demo (`/upload?demo=1&lang=en`):** loads synthetic Mac + VPS + GitHub data so you can test deduplication, Pro/Chaos mode, card formats, and PNG export right away.
2. **Universal AI Prompt:** copy the built-in prompt and paste it into Claude Code, Codex, Cursor, Gemini CLI, T3 Code, or OpenCode. It scans your local histories (including SQLite DBs and `gh`) without uploading prompt text, then you paste the resulting JSON into the browser.
3. **Browser Drop Zone:** drag `.jsonl`/`.json` files or folders from Claude Code, Codex, Gemini CLI, GitHub Copilot, DeepSeek (`conversations.json`), Antigravity, or exported `wrapped*.json` files. Everything runs locally in your tab.
4. **Optional GitHub Calendar:** enter your `@username` for public contributions (or use a `read:user` token straight from the browser to `api.github.com` for private activity and breakdown).

---

## Generate locally with the CLI (includes Cursor, T3 Code & `gh`)

Requires **Node.js 22+**, npm, and local logs from any supported tool.

```bash
git clone https://github.com/TheYisusMano/ia-wrapped.git
cd ia-wrapped
npm install
npm run wrapped -- --year 2026 --environment "My Mac"
npm run dev
```

1. Open **http://localhost:3000/upload?lang=en**.
2. Drop `wrapped_data.json` (parsed locally in your browser; never POSTed to any server).
3. Review coverage, pick Pro or Chaos mode, and choose X / Stories / Post / Square format.
4. Download the PNG, copy the image, or share the pre-filled caption.

### Merge Mac, VPS, and work laptops (deduplicated)

Use the **same `--year` and `--timezone`**, a recognizable label, and separate output files:

```bash
npm run wrapped -- --year 2026 --timezone UTC --environment "Mac" --out mac.json
# Run on your VPS:
npm run wrapped -- --year 2026 --timezone UTC --environment "VPS" --out vps.json
```

Drop both files together in the browser. Metrics are rebuilt from a hashed event index (never summed from snapshots), so duplicate event IDs are counted only once. The index stores source, date, hour, type, and counts — never prompt text.

### Optional GitHub CLI integration

```bash
gh auth status
npm run wrapped -- --year 2026 --environment "My Mac" --github
```

Reads your authenticated GitHub contributions calendar (commits, PRs, issues, reviews, active days) without extracting tokens or private repo names. Same account across multiple machines keeps only the latest snapshot; distinct accounts (e.g., personal + work) merge with per-account breakdown and deduplicated active dates. GitHub stats stay on their own card and are never attributed to AI.

---

## Supported sources & honest limits

| Source | What is read | Notes & limits |
| --- | --- | --- |
| **Claude Code** | `~/.claude/projects/**/*.jsonl` | Filters tool results, automatic context, and subagent prompts. |
| **Codex** | `~/.codex/sessions/**/*.jsonl` | Messages & tool calls (incl. `item_completed`); skips known injected instructions. |
| **T3 Code** | `~/.t3/userdata/statev2.sqlite` (read-only) | Explicit human prompts and runs; links native logs when referenced. |
| **Antigravity** | Desktop / IDE / CLI / ACP brain dirs | Prefers `transcript_full.jsonl`; counts errors once per step. |
| **Cursor** | `state.vscdb` (`cursorDiskKV`, read-only) | Composer/Chat via CLI or universal AI prompt; skips records without valid dates. |
| **Gemini CLI** | `~/.gemini/tmp/**/chats/session-*.{jsonl,json}` | Supported via CLI, browser drop, and universal prompt. |
| **GitHub Copilot** | VS Code `chatSessions/*.{json,jsonl}` + `~/.copilot/session-state` | CLI, MCP, and browser (`/upload`), including incremental `.jsonl` patches. |
| **DeepSeek** | Official `conversations.json` (`~/.deepseek` or `--deepseek`) | Reads `mapping` nodes (`REQUEST`, `THINK`, `RESPONSE`, `SEARCH`) in CLI and browser. |
| **GitHub** | Contributions API (`@user`, browser token, or `gh`) | Kept separate from AI stats; never implies AI causation. |

**Data honesty rules:**
- Totals reflect **available local logs**, not necessarily deleted history or the full year.
- An **active day** requires at least one human prompt. Streaks count consecutive days in the chosen timezone.
- We **never fabricate** costs, token totals, "hours saved", or percentiles (percentiles stay hidden with fewer than 20 real self-reported profiles; demos are always excluded).
- Up to 8 files per collection, 25 MB per file, 75 MB per batch.
- Chaos mode quips come from a curated list of common phrases — arbitrary quotes are not exported.

---

## Optional MCP server

```bash
npm run build:cli
node packages/mcp-server/dist/cli.js scan
node packages/mcp-server/dist/cli.js install --vscode
node packages/mcp-server/dist/cli.js serve
```

Tools exposed: `detect_ai_sources`, `get_wrapped_metrics`, `publish_wrapped`. Prompt: `wrapped-dual`. Publishing always requires explicit user action; generating local cards never publishes anything.

---

## Privacy-friendly analytics (optional)

By default, **zero third-party analytics scripts load** — keeping local and self-hosted deployments completely silent.

To measure visits, referrers, and anonymous funnel events (`demo_started`, `prompt_copied`, `json_imported`, `github_connected`, `card_exported`, `share_caption_copied`, `github_cta_clicked`), set **either** of these in your deployment environment (see [`apps/web/.env.example`](apps/web/.env.example)):

- **Umami Cloud / self-hosted (free tier includes custom events + shareable public dashboards):**
  - `NEXT_PUBLIC_UMAMI_WEBSITE_ID`
  - `NEXT_PUBLIC_UMAMI_SCRIPT_URL` *(defaults to `https://cloud.umami.is/script.js`)*
- **Plausible:**
  - `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`
  - `NEXT_PUBLIC_PLAUSIBLE_SCRIPT_URL` *(defaults to `https://plausible.io/js/script.tagged-events.js`)*

Events only include anonymous enums/counts (`locale`, `format`, `mode`, `filesCount`, `envCount`) — **never** prompt text, filenames, GitHub usernames, or JSON contents.

---

## Development & checks

```bash
npm run typecheck
npm test
# One-time Chromium setup for E2E tests:
npx playwright install chromium
npm run test:e2e
npm run build
```

E2E tests cover readers, year/timezone boundaries, cross-machine deduplication, GitHub snapshots, zero-POST local import privacy, mobile 320px/390px layout, fixed PNG dimensions, SSR locale detection (`?lang=`, `/en`, `Accept-Language`), and localized Open Graph PNG generation.

## Deployment

Card generation works fully in the browser. To run the web app:

```bash
npm run build
npm run start --workspace @ai-wrapped/web
```

- Set `NEXT_PUBLIC_SITE_URL` to your canonical domain so Open Graph metadata and share captions always use the right URL.
- Public opt-in profiles and MCP publishing use local disk (`apps/web/.data/`) by default. For hosted persistence, configure Supabase using `apps/web/supabase/schema.sql`, `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. On a public instance, add rate limiting/abuse protection before enabling open publishing.
- Never commit your generated JSON files or `.data/` folder to Git.

## Project structure

- `packages/core` — schemas, sanitization, and cross-environment merging
- `packages/adapters` — local AI tool readers and GitHub adapter
- `packages/mcp-server` — CLI exporter and MCP server
- `apps/web` — local-first importer, 3D DEV//REWIND card studio, SSR i18n, OG generator, and opt-in community views

---

## Shareable locale links

| Language | Landing page | 1-Click Demo |
| --- | --- | --- |
| English | [`/en`](https://ia-wrapped-eight.vercel.app/en) | [`/upload?demo=1&lang=en`](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=en) |
| Español | [`/es`](https://ia-wrapped-eight.vercel.app/es) | [`/upload?demo=1&lang=es`](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=es) |
| Português | [`/pt`](https://ia-wrapped-eight.vercel.app/pt) | [`/upload?demo=1&lang=pt`](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=pt) |

---

## DEV//REWIND & Master Prompt v1.0.0

- **`editorial.stories`:** optional local stories (`id`, `type`, `layout`, `theme`, `title`, `body`, `confidence`, `score`, `shareable`, optional `catalogId` and `roast`). Invalid stories are ignored without blocking metric import. Stories marked private stay local-only and cannot be exported.
- **Master Prompt v1.0.0:** `/upload` builds the extraction, analysis, and storytelling prompt for the selected year, machine label, and timezone. Validates `metadata`, `sources`, `statistics`, `evidence`, `stories`, `summary`, and `qualityReport` while embedding a `wrapped` 1.0 block for metric reuse. Legacy Wrapped exports remain supported.
- **Planned:** static export, WebGL scenes, additional catalog compositions, and animated/batch export.

---

If AI Wrapped made you laugh (or exposed your 3 AM debugging habit), consider giving it a ⭐ on GitHub or sharing your card!

Licensed under **[MIT](LICENSE)** · Built by [TheYisusMano](https://github.com/TheYisusMano)
