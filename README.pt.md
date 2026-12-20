<div align="center">

# AI Wrapped 2026 (`DEV//REWIND`)

**Seu ano construindo com IA — transformado em cards 3D, memes, roasts e métricas multi-máquina.**<br />
Local primeiro. Open source. Sem conta. Nenhum texto de prompt sai da sua máquina.

**[English](README.md) · [Español](README.es.md) · [Português](README.pt.md)**

[![Testar Demo](https://img.shields.io/badge/Demo_ao_vivo-Testar_em_1_clique-d4f879?style=for-the-badge&labelColor=141810)](https://ia-wrapped-eight.vercel.app/upload?demo=1&lang=pt&utm_source=github&utm_medium=readme_pt&utm_campaign=wrapped2026)
[![MIT](https://img.shields.io/badge/Licença-MIT-eff5e4?style=for-the-badge&labelColor=141810)](LICENSE)
[![Node 22+](https://img.shields.io/badge/Node.js-22%2B-eff5e4?style=for-the-badge&labelColor=141810)](package.json)

<br />

<img src="docs/preview-home-en.png" alt="Prévia do AI Wrapped 2026" width="880" />

</div>

---

## Testar na web (sem instalar nada)

Abra **[ia-wrapped-eight.vercel.app/upload?lang=pt](https://ia-wrapped-eight.vercel.app/upload?lang=pt)**:

- **Demo em 1 clique (`/upload?demo=1&lang=pt`):** dados sintéticos (Mac + VPS + GitHub) para testar deduplicação, Modo Pro/Caos e exportação PNG (`1200 × 630`, `1080 × 1920`, `1080 × 1350` e `1080 × 1080`).
- **Prompt universal para sua IA:** copie o prompt em `/upload` e cole no Cursor, Claude Code, Codex, Gemini CLI, T3 Code ou OpenCode para gerar seu JSON local sem enviar prompts.
- **Arrastar logs no navegador:** suporte local para `.jsonl`/`.json` de Claude Code, Codex, Gemini CLI, GitHub Copilot, DeepSeek (`conversations.json`) e Antigravity.
- **GitHub opcional:** adicione seu `@usuario` público (ou token `read:user` direto do navegador para `api.github.com`).

## CLI local (inclui Cursor, T3 Code e `gh`)

```bash
git clone https://github.com/TheYisusMano/ia-wrapped.git
cd ia-wrapped
npm install
npm run wrapped -- --year 2026 --environment "Meu PC"
npm run dev
```

Depois abra **http://localhost:3000/upload?lang=pt** e carregue `wrapped_data.json`.

## Idiomas e previews Open Graph

Detecção automática no servidor: `?lang=pt|en|es` → cookie `ia-wrapped-lang` → `Accept-Language` → `es`. Links diretos `/pt`, `/en` e `/es` preservam UTMs e geram imagens Open Graph `1200 × 630` localizadas em `/api/og?lang=...`.

## Documentação completa

Consulte [README.md](README.md) (EN) ou [README.es.md](README.es.md) (ES) para a tabela completa de fontes, servidor MCP, analítica opcional (Umami/Plausible sem cookies), testes e deploy.

MIT · [TheYisusMano/ia-wrapped](https://github.com/TheYisusMano/ia-wrapped)
