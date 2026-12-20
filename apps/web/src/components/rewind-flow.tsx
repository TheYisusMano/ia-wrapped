'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowDownRight, Check, Copy, FileJson, FolderOpen, Github, Loader2, Plus, RotateCcw, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  computeArchetype,
  extractSubmissionStats,
  mergeGitHubSnapshots,
  mergeWrappedEnvironments,
  normalizeWrappedInput,
  normalizeRewindImport,
  sanitizePayload,
  type SubmissionSummary,
  type WrappedPayload,
} from '@ai-wrapped/core';
import { HubShell } from '@/components/hub-shell';
import { AuraWrappedViewer } from '@/components/aura-wrapped-viewer';
import { useI18n } from '@/components/i18n-provider';
import { buildAiCollectorPrompt, parsePastedWrappedJson } from '@/lib/ai-prompt';
import { trackEvent } from '@/lib/analytics';
import { extractBrowserJsonlLogs, type BrowserLogFile } from '@/lib/browser-extractor';
import { buildInteractiveDemoBundle } from '@/lib/demo-bundle';
import { fetchGitHubWithTokenInBrowser, GITHUB_USERNAME_RE, type GitHubSummary } from '@/lib/github-web';
import { fmtNumber, pick, translateArchetype, type Locale } from '@/lib/i18n';
import { GITHUB_REPO_URL } from '@/lib/utils';

interface Imported {
  id: string;
  name: string;
  payload: WrappedPayload;
  selected: boolean;
  isDemo?: boolean;
}

async function readDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map(item => (item as DataTransferItem & { webkitGetAsEntry?: () => FileSystemEntry | null }).webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => Boolean(entry));

  if (!entries.length) return Array.from(dataTransfer.files);

  const collected: File[] = [];
  const walk = async (entry: FileSystemEntry, prefix = ''): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      if (prefix && !file.webkitRelativePath) {
        Object.defineProperty(file, 'webkitRelativePath', { value: `${prefix}${file.name}` });
      }
      if (/\.(json|jsonl)$/i.test(file.name)) collected.push(file);
      return;
    }
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      const readAll = async (): Promise<FileSystemEntry[]> => {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!batch.length) return [];
        return [...batch, ...(await readAll())];
      };
      for (const child of await readAll()) {
        await walk(child, `${prefix}${entry.name}/`);
      }
    }
  };

  for (const entry of entries) await walk(entry);
  return collected;
}

async function pickDirectoryFiles(locale: Locale): Promise<File[]> {
  const picker = (window as Window & { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
  if (!picker) {
    throw new Error(
      locale === 'en'
        ? 'Your browser does not allow picking folders directly. Drag the folder here or select .json/.jsonl files.'
        : locale === 'pt'
          ? 'Seu navegador não permite escolher pastas diretamente. Arraste a pasta aqui ou selecione arquivos .json/.jsonl.'
          : 'Tu navegador no permite elegir carpetas directamente. Arrastra la carpeta o selecciona archivos .json/.jsonl.'
    );
  }
  const dirHandle = await picker();
  const collected: File[] = [];
  const walk = async (handle: FileSystemDirectoryHandle, prefix = ''): Promise<void> => {
    for await (const [name, entry] of (handle as unknown as AsyncIterable<[string, FileSystemHandle]>)) {
      if (entry.kind === 'file' && /\.(json|jsonl)$/i.test(name)) {
        const file = await (entry as FileSystemFileHandle).getFile();
        Object.defineProperty(file, 'webkitRelativePath', { value: `${prefix}${name}` });
        collected.push(file);
      } else if (entry.kind === 'directory') {
        await walk(entry as FileSystemDirectoryHandle, `${prefix}${name}/`);
      }
    }
  };
  await walk(dirHandle, `${dirHandle.name}/`);
  return collected;
}

export function RewindFlow() {
  const { locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const resultsPage = pathname === '/rewind';
  const wantsDemo = params.get('demo') === '1';
  const demoLoaded = useRef(false);
  const [revealRequested, setRevealRequested] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [imports, setImports] = useState<Imported[]>([]);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const importHeading = useRef<HTMLHeadingElement>(null);
  const focusImportHeading = useRef(false);
  const [importStep, setImportStep] = useState<'prompt' | 'files'>('prompt');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [envName, setEnvName] = useState(() => (locale === 'en' ? 'My machine' : locale === 'pt' ? 'Meu computador' : 'Mi equipo'));
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [timezone, setTimezone] = useState('UTC');
  const [ghUser, setGhUser] = useState('');
  const [ghToken, setGhToken] = useState('');
  const [ghLoading, setGhLoading] = useState(false);
  const [ghError, setGhError] = useState('');
  const [extraGithubAccounts, setExtraGithubAccounts] = useState<GitHubSummary[]>([]);
  const [removedGithubLogins, setRemovedGithubLogins] = useState<string[]>([]);
  const [githubOnlyView, setGithubOnlyView] = useState(false);
  const [canPickFolder, setCanPickFolder] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const pasteInputRef = useRef<HTMLTextAreaElement>(null);
  const [hasPastedText, setHasPastedText] = useState(false);

  useEffect(() => {
    setEnvName(current => {
      if (current !== 'Mi equipo' && current !== 'My machine' && current !== 'Meu computador') return current;
      if (locale === 'en') return 'My machine';
      if (locale === 'pt') return 'Meu computador';
      return 'Mi equipo';
    });
  }, [locale]);

  const copy = pick(locale, {
    es: {
      ghOnlyMachine: 'Solo GitHub',
      ghOnlyArchetype: 'Builder en GitHub',
      ghOnlyNote: 'Solo cuentas de GitHub conectadas en el navegador.',
      ghOnlyWarn: 'Vista de solo GitHub. Añade archivos .json o logs .jsonl arriba cuando quieras sumar tu actividad con IA.',
      ghOnlyMethod: 'Consulta directa de cuentas de GitHub en la web.',
      thisMachine: 'Este equipo',
      mergeErr: 'No se pudieron combinar los entornos.',
      invalidFileType: 'Selecciona archivos .json generados por la CLI o logs .jsonl (Claude Code, Codex, Copilot o Antigravity).',
      batchLimit: 'Importa menos de 75 MB por lote.',
      fileLimit: (name: string) => `${name}: supera 25 MB. Exporta un solo año.`,
      envLimit: 'Puedes combinar hasta 8 entornos por colección. Quita uno para añadir otro.',
      emptyPayload: (name: string) => `${name}: no contiene prompts, actividad de GitHub ni historias elegibles. Comprueba el año y las fuentes.`,
      noHumanPrompts: (y: number, tz: string, count: number) =>
        `No se encontraron prompts humanos para ${y} (${tz}) en los ${count} archivos de logs.`,
      browserNameFallback: 'Navegador',
      invalidJsonSyntax: 'El archivo no es JSON válido. Elige el archivo generado por la CLI o logs .jsonl.',
      unsupportedFmt: 'Formato no compatible. Vuelve a exportar con la CLI actual.',
      emptyFolder: 'No se encontraron archivos .json o .jsonl dentro de esa carpeta.',
      readFolderErr: 'No se pudo leer la carpeta.',
      ghUserInvalid: 'Escribe un usuario válido de GitHub (ej. TheYisusMano).',
      ghFetchErr: 'No se pudo consultar GitHub.',
      ghTokenErr: 'No se pudo leer GitHub con ese token.',
      copyCliErr: 'No se pudo copiar. Selecciona los comandos manualmente.',
      copyPromptErr: 'No se pudo copiar el prompt. Ábrelo abajo y cópialo manualmente.',
      pastedTooBig: 'El JSON supera 25 MB. Exporta un solo año o divide los entornos en varios archivos.',
      pastedEmpty: 'El JSON pegado no contiene prompts, actividad de GitHub ni historias elegibles.',
      pastedGeneratedFallback: 'Generado por IA',
      pastedInvalidSyntax: 'El texto pegado no es JSON válido. Pega el JSON completo (con o sin bloque ```json).',
      pastedUnsupported: 'El JSON pegado no coincide con el formato Wrapped.',
      filePickerAria: 'Archivos de métricas Wrapped',
      ghUserLabel: 'Usuario de GitHub',
      ghUserPlaceholder: 'Tu usuario de GitHub',
      ghReading: 'Leyendo…',
      ghConnect: 'Conectar GitHub',
      ghPublic: 'público',
      ghComplete: 'completo',
      ghRemoveAria: (login: string) => `Quitar cuenta @${login}`,
      ghPrivateSummary: '¿Quieres incluir actividad privada y desglose (commits, PRs, reviews)?',
      ghPrivateNote: 'El token se envía directo desde tu navegador a api.github.com; nunca toca nuestro servidor ni se guarda.',
      ghTokenLabel: 'Token de GitHub',
      ghTokenPlaceholder: 'Token fine-grained o classic (read:user)',
      ghReadToken: 'Leer con token',
      readingBrowser: 'Leyendo archivos en este navegador…',
      collEyebrow: 'TU COLECCIÓN · SOLO EN ESTA PESTAÑA',
      collTitleImports: 'Un año. Todos tus entornos.',
      collTitleGh: 'Tus cuentas de GitHub.',
      viewRewind: 'Ver mi Rewind',
      addFiles: 'Añadir archivos',
      addFolder: 'Añadir carpeta',
      startOver: 'Empezar de nuevo',
      undeclaredYear: 'Año no declarado',
      promptS: 'prompt',
      promptP: 'prompts',
      removeItemAria: (label: string) => `Quitar ${label}`,
      envHint: 'Activa o desactiva entornos para recalcular todo sin duplicados. Guardar JSON exporta la colección combinada.',
      selectOneEnv: 'Selecciona al menos un entorno.',
      loadingDemo: 'Cargando la demo…',
      emptyRewindTitle: 'Tu Rewind empieza con tus datos.',
      emptyRewindDesc: 'Importa un archivo para ver tu recorrido. Los resultados privados viven en esta sesión y no se guardan en la URL.',
      importDataBtn: 'Importar datos',
      viewDemoBtn: 'Ver la demo',
      stepLabel: 'PASO',
      promptTitle1: 'Recupera tus',
      promptTitle2: 'memorias digitales.',
      filesTitle1: 'Trae todo',
      filesTitle2: 'tu universo.',
      setupTitle: 'Instrucciones para tu asistente',
      setupDesc: 'Copia las instrucciones y envíaselas a tu asistente. Te devolverá un JSON con tus datos e historias.',
      envLabel: 'Nombre de este equipo',
      yearLabel: 'Año',
      copiedPromptBtn: 'Prompt copiado',
      copyPromptBtn: 'Copiar instrucciones',
      copiedPromptSr: 'Instrucciones copiadas al portapapeles.',
      viewFullPrompt: 'Ver instrucciones completas',
      receiveTitle: 'Archivos locales',
      receiveDesc: 'Trae uno o varios archivos. La app los lee en esta pestaña.',
      dropReading: 'Leyendo archivos…',
      dropHover: 'Suelta los archivos aquí',
      dropIdle: 'Arrastra tus archivos JSON',
      dropReadingSub: 'Estamos preparando tus datos',
      dropIdleSub: 'O haz clic para elegirlos',
      pasteLabel: 'Pega aquí el JSON que te devolvió tu asistente:',
      pastePlaceholder: 'Pega el JSON completo aquí',
      createWrappedBtn: 'Crear mi Wrapped',
      haveJsonBtn: 'Ya tengo mi JSON',
      backPromptBtn: 'Volver al prompt',
      tryDemoBtn: 'Probar la demo',
      moreTitle: 'Más formas de añadir datos',
      moreSub: 'Archivos, carpetas y GitHub',
      localBadge: 'ARCHIVOS LOCALES',
      importFolderTitle: 'Importa archivos o carpetas',
      dropEmptyErr: 'No se encontraron archivos .json o .jsonl en lo que soltaste.',
      dropZoneTitle: 'Arrastra archivos .json, .jsonl o carpetas',
      dropZoneBody: 'Acepta wrapped_data.json, exportaciones de DeepSeek (conversations.json) o logs nativos de Copilot, Claude Code, Codex, Antigravity y Gemini CLI.',
      chooseFiles: 'Elegir archivos',
      chooseFolder: 'Elegir carpeta',
      privacyNote: (tz: string) => `Se procesan en esta pestaña (${tz}). Ningún prompt sale de tu navegador.`,
      whereLogsSummary: '¿Dónde están mis logs? (Mac, Linux y Windows)',
      macHiddenNote: 'En Mac, las carpetas que empiezan con punto están ocultas: pulsa',
      macHiddenMid: 'en el selector para verlas, o ábrelas rápido con',
      optBadge: 'OPCIONAL',
      addGhTitle: 'Añade tu GitHub',
      addGhSub: 'Conecta una o varias cuentas para incluir tus contribuciones.',
      accReadyOne: 'Cuenta lista',
      accReadyMany: (n: number) => `${n} cuentas listas`,
      viewGhCardBtn: 'Ver tarjeta de GitHub ahora ↗',
      combineDemoBtn: 'Combinar con ejemplo de IA',
      cliSummary: '¿Prefieres ejecutar la CLI open source directamente en tus equipos?',
      cliCopied: 'Comandos copiados',
      cliCopy: 'Copiar comandos',
      cliGuideLink: 'Ver guía completa y cobertura por herramienta ↗',
    },
    en: {
      ghOnlyMachine: 'GitHub only',
      ghOnlyArchetype: 'GitHub Builder',
      ghOnlyNote: 'Browser-connected GitHub accounts only.',
      ghOnlyWarn: 'GitHub-only view. Add .json or .jsonl logs above whenever you want to merge AI activity.',
      ghOnlyMethod: 'Direct browser query of GitHub accounts.',
      thisMachine: 'This machine',
      mergeErr: 'Could not merge environments.',
      invalidFileType: 'Select CLI-generated .json files or native .jsonl/.json logs (Claude Code, Codex, Copilot, DeepSeek, or Antigravity).',
      batchLimit: 'Keep each import batch under 75 MB.',
      fileLimit: (name: string) => `${name}: exceeds 25 MB. Export a single year.`,
      envLimit: 'You can merge up to 8 machines per collection. Remove one before adding another.',
      emptyPayload: (name: string) => `${name}: contains no prompts, GitHub activity, or eligible stories. Check the selected year and sources.`,
      noHumanPrompts: (y: number, tz: string, count: number) =>
        `No human prompts found for ${y} (${tz}) across ${count} log files.`,
      browserNameFallback: 'Browser',
      invalidJsonSyntax: 'File is not valid JSON. Pick the CLI output file or native .jsonl/.json logs.',
      unsupportedFmt: 'Unsupported file format. Re-export using the latest CLI.',
      emptyFolder: 'No .json or .jsonl files found inside that folder.',
      readFolderErr: 'Could not read folder.',
      ghUserInvalid: 'Enter a valid GitHub username (e.g. TheYisusMano).',
      ghFetchErr: 'Could not query GitHub.',
      ghTokenErr: 'Could not read GitHub using that token.',
      copyCliErr: 'Could not copy. Please select the commands manually.',
      copyPromptErr: 'Could not copy the prompt. Open it below and copy manually.',
      pastedTooBig: 'JSON exceeds 25 MB. Export a single year or split machines across files.',
      pastedEmpty: 'The pasted JSON contains no prompts, GitHub activity, or eligible stories.',
      pastedGeneratedFallback: 'AI-generated',
      pastedInvalidSyntax: 'Pasted text is not valid JSON. Paste the complete JSON object (with or without ```json fences).',
      pastedUnsupported: 'Pasted JSON does not match the Wrapped schema.',
      filePickerAria: 'Wrapped metrics files',
      ghUserLabel: 'GitHub username',
      ghUserPlaceholder: 'Your GitHub username',
      ghReading: 'Loading…',
      ghConnect: 'Connect GitHub',
      ghPublic: 'public',
      ghComplete: 'full',
      ghRemoveAria: (login: string) => `Remove @${login}`,
      ghPrivateSummary: 'Want to include private activity and breakdowns (commits, PRs, reviews)?',
      ghPrivateNote: 'Your token goes straight from your browser to api.github.com; it never touches our server or gets stored.',
      ghTokenLabel: 'GitHub token',
      ghTokenPlaceholder: 'Fine-grained or classic token (read:user)',
      ghReadToken: 'Fetch with token',
      readingBrowser: 'Reading files inside your browser…',
      collEyebrow: 'YOUR COLLECTION · THIS TAB ONLY',
      collTitleImports: 'One year. All your machines.',
      collTitleGh: 'Your GitHub accounts.',
      viewRewind: 'View my Rewind',
      addFiles: 'Add files',
      addFolder: 'Add folder',
      startOver: 'Start over',
      undeclaredYear: 'Year unspecified',
      promptS: 'prompt',
      promptP: 'prompts',
      removeItemAria: (label: string) => `Remove ${label}`,
      envHint: 'Toggle machines on or off to recalculate without duplicates. Save JSON exports the merged bundle.',
      selectOneEnv: 'Select at least one machine.',
      loadingDemo: 'Loading demo…',
      emptyRewindTitle: 'Your Rewind starts with your logs.',
      emptyRewindDesc: 'Import a file to launch your deck. Private results live inside this tab and are never saved in the URL.',
      importDataBtn: 'Import data',
      viewDemoBtn: 'View demo',
      stepLabel: 'STEP',
      promptTitle1: 'Recover your',
      promptTitle2: 'digital memories.',
      filesTitle1: 'Bring your',
      filesTitle2: 'entire universe.',
      setupTitle: 'Instructions for your assistant',
      setupDesc: 'Copy these instructions and send them to your AI assistant. It will return a JSON file with your stats and stories.',
      envLabel: 'Machine name',
      yearLabel: 'Year',
      copiedPromptBtn: 'Prompt copied',
      copyPromptBtn: 'Copy instructions',
      copiedPromptSr: 'Instructions copied to clipboard.',
      viewFullPrompt: 'View full instructions',
      receiveTitle: 'Local files',
      receiveDesc: 'Drop one or more files. The app parses everything right in this tab.',
      dropReading: 'Reading files…',
      dropHover: 'Drop files here',
      dropIdle: 'Drag your JSON files here',
      dropReadingSub: 'Preparing your dataset',
      dropIdleSub: 'Or click to browse',
      pasteLabel: 'Paste the JSON returned by your assistant here:',
      pastePlaceholder: 'Paste the full JSON here',
      createWrappedBtn: 'Create my Wrapped',
      haveJsonBtn: 'I already have my JSON',
      backPromptBtn: 'Back to prompt',
      tryDemoBtn: 'Try the demo',
      moreTitle: 'More ways to import data',
      moreSub: 'Files, folders, and GitHub',
      localBadge: 'LOCAL FILES',
      importFolderTitle: 'Import files or folders',
      dropEmptyErr: 'No .json or .jsonl files were found in what you dropped.',
      dropZoneTitle: 'Drag .json, .jsonl files, or folders',
      dropZoneBody: 'Supports wrapped_data.json, DeepSeek exports (conversations.json), and native logs from Copilot, Claude Code, Codex, Antigravity, and Gemini CLI.',
      chooseFiles: 'Choose files',
      chooseFolder: 'Choose folder',
      privacyNote: (tz: string) => `Processed right inside this tab (${tz}). Zero prompts ever leave your browser.`,
      whereLogsSummary: 'Where are my logs? (Mac, Linux & Windows)',
      macHiddenNote: 'On Mac, dot-folders are hidden by default: press',
      macHiddenMid: 'in the file picker to reveal them, or open via',
      optBadge: 'OPTIONAL',
      addGhTitle: 'Add your GitHub',
      addGhSub: 'Connect one or more accounts to include your contribution graph.',
      accReadyOne: 'Account ready',
      accReadyMany: (n: number) => `${n} accounts ready`,
      viewGhCardBtn: 'View GitHub card now ↗',
      combineDemoBtn: 'Combine with AI sample',
      cliSummary: 'Prefer running the open-source CLI directly on your machines?',
      cliCopied: 'Commands copied',
      cliCopy: 'Copy commands',
      cliGuideLink: 'View full guide & per-tool coverage ↗',
    },
    pt: {
      ghOnlyMachine: 'Apenas GitHub',
      ghOnlyArchetype: 'Builder no GitHub',
      ghOnlyNote: 'Apenas contas do GitHub conectadas no navegador.',
      ghOnlyWarn: 'Visão apenas do GitHub. Adicione arquivos .json ou logs .jsonl acima para somar sua atividade com IA.',
      ghOnlyMethod: 'Consulta direta das contas do GitHub pela web.',
      thisMachine: 'Esta máquina',
      mergeErr: 'Não foi possível combinar os ambientes.',
      invalidFileType: 'Selecione arquivos .json gerados pela CLI ou logs .jsonl (Claude Code, Codex, Copilot ou Antigravity).',
      batchLimit: 'Importe menos de 75 MB por lote.',
      fileLimit: (name: string) => `${name}: passa de 25 MB. Exporte apenas um ano.`,
      envLimit: 'Você pode combinar até 8 ambientes por coleção. Remova um antes de adicionar outro.',
      emptyPayload: (name: string) => `${name}: não contém prompts, atividade do GitHub nem histórias elegíveis. Verifique o ano e as fontes.`,
      noHumanPrompts: (y: number, tz: string, count: number) =>
        `Nenhum prompt humano encontrado para ${y} (${tz}) nos ${count} arquivos de logs.`,
      browserNameFallback: 'Navegador',
      invalidJsonSyntax: 'O arquivo não é um JSON válido. Escolha o arquivo gerado pela CLI ou logs .jsonl/.json.',
      unsupportedFmt: 'Formato incompatível. Exporte novamente com a CLI atual.',
      emptyFolder: 'Nenhum arquivo .json ou .jsonl foi encontrado nessa pasta.',
      readFolderErr: 'Não foi possível ler a pasta.',
      ghUserInvalid: 'Digite um usuário válido do GitHub (ex. TheYisusMano).',
      ghFetchErr: 'Não foi possível consultar o GitHub.',
      ghTokenErr: 'Não foi possível ler o GitHub com esse token.',
      copyCliErr: 'Não foi possível copiar. Selecione os comandos manualmente.',
      copyPromptErr: 'Não foi possível copiar o prompt. Abra abaixo e copie manualmente.',
      pastedTooBig: 'O JSON passa de 25 MB. Exporte um único ano ou divida os ambientes em vários arquivos.',
      pastedEmpty: 'O JSON colado não contém prompts, atividade do GitHub nem histórias elegíveis.',
      pastedGeneratedFallback: 'Gerado por IA',
      pastedInvalidSyntax: 'O texto colado não é JSON válido. Cole o JSON completo (com ou sem bloco ```json).',
      pastedUnsupported: 'O JSON colado não corresponde ao formato Wrapped.',
      filePickerAria: 'Arquivos de métricas Wrapped',
      ghUserLabel: 'Usuário do GitHub',
      ghUserPlaceholder: 'Seu usuário do GitHub',
      ghReading: 'Lendo…',
      ghConnect: 'Conectar GitHub',
      ghPublic: 'público',
      ghComplete: 'completo',
      ghRemoveAria: (login: string) => `Remover conta @${login}`,
      ghPrivateSummary: 'Quer incluir atividade privada e detalhamento (commits, PRs, reviews)?',
      ghPrivateNote: 'O token vai direto do seu navegador para api.github.com; nunca toca nosso servidor nem fica salvo.',
      ghTokenLabel: 'Token do GitHub',
      ghTokenPlaceholder: 'Token fine-grained ou classic (read:user)',
      ghReadToken: 'Ler com token',
      readingBrowser: 'Lendo arquivos neste navegador…',
      collEyebrow: 'SUA COLEÇÃO · APENAS NESTA ABA',
      collTitleImports: 'Um ano. Todos os seus ambientes.',
      collTitleGh: 'Suas contas do GitHub.',
      viewRewind: 'Ver meu Rewind',
      addFiles: 'Adicionar arquivos',
      addFolder: 'Adicionar pasta',
      startOver: 'Recomeçar',
      undeclaredYear: 'Ano não declarado',
      promptS: 'prompt',
      promptP: 'prompts',
      removeItemAria: (label: string) => `Remover ${label}`,
      envHint: 'Ative ou desative ambientes para recalcular tudo sem duplicatas. Salvar JSON exporta a coleção combinada.',
      selectOneEnv: 'Selecione pelo menos um ambiente.',
      loadingDemo: 'Carregando a demo…',
      emptyRewindTitle: 'Seu Rewind começa com seus dados.',
      emptyRewindDesc: 'Importe um arquivo para ver sua retrospectiva. Os resultados privados vivem nesta sessão e nunca são salvos na URL.',
      importDataBtn: 'Importar dados',
      viewDemoBtn: 'Ver a demo',
      stepLabel: 'PASSO',
      promptTitle1: 'Recupere suas',
      promptTitle2: 'memórias digitais.',
      filesTitle1: 'Traga todo',
      filesTitle2: 'o seu universo.',
      setupTitle: 'Instruções para seu assistente',
      setupDesc: 'Copie as instruções e envie para seu assistente. Ele devolverá um JSON com seus dados e histórias.',
      envLabel: 'Nome deste computador',
      yearLabel: 'Ano',
      copiedPromptBtn: 'Prompt copiado',
      copyPromptBtn: 'Copiar instruções',
      copiedPromptSr: 'Instruções copiadas para a área de transferência.',
      viewFullPrompt: 'Ver instruções completas',
      receiveTitle: 'Arquivos locais',
      receiveDesc: 'Envie um ou vários arquivos. O app lê tudo nesta aba.',
      dropReading: 'Lendo arquivos…',
      dropHover: 'Solte os arquivos aqui',
      dropIdle: 'Arraste seus arquivos JSON',
      dropReadingSub: 'Preparando seus dados',
      dropIdleSub: 'Ou clique para escolher',
      pasteLabel: 'Cole aqui o JSON devolvido pelo seu assistente:',
      pastePlaceholder: 'Cole o JSON completo aqui',
      createWrappedBtn: 'Criar meu Wrapped',
      haveJsonBtn: 'Já tenho meu JSON',
      backPromptBtn: 'Voltar ao prompt',
      tryDemoBtn: 'Testar a demo',
      moreTitle: 'Mais formas de adicionar dados',
      moreSub: 'Arquivos, pastas e GitHub',
      localBadge: 'ARQUIVOS LOCAIS',
      importFolderTitle: 'Importe arquivos ou pastas',
      dropEmptyErr: 'Nenhum arquivo .json ou .jsonl foi encontrado no que você soltou.',
      dropZoneTitle: 'Arraste arquivos .json, .jsonl ou pastas',
      dropZoneBody: 'Aceita wrapped_data.json, exportações do DeepSeek (conversations.json) ou logs nativos de Copilot, Claude Code, Codex, Antigravity e Gemini CLI.',
      chooseFiles: 'Escolher arquivos',
      chooseFolder: 'Escolher pasta',
      privacyNote: (tz: string) => `Processados nesta aba (${tz}). Nenhum prompt sai do navegador.`,
      whereLogsSummary: 'Onde estão meus logs? (Mac, Linux e Windows)',
      macHiddenNote: 'No Mac, pastas que começam com ponto ficam ocultas: pressione',
      macHiddenMid: 'no seletor para vê-las, ou abra rápido com',
      optBadge: 'OPCIONAL',
      addGhTitle: 'Adicione seu GitHub',
      addGhSub: 'Conecte uma ou mais contas para incluir suas contribuições.',
      accReadyOne: 'Conta pronta',
      accReadyMany: (n: number) => `${n} contas prontas`,
      viewGhCardBtn: 'Ver card do GitHub agora ↗',
      combineDemoBtn: 'Combinar com exemplo de IA',
      cliSummary: 'Prefere rodar a CLI open source diretamente nas suas máquinas?',
      cliCopied: 'Comandos copiados',
      cliCopy: 'Copiar comandos',
      cliGuideLink: 'Ver guia completo e cobertura por ferramenta ↗',
    },
  });

  const aiPrompt = useMemo(
    () => buildAiCollectorPrompt({ environment: envName, year, timezone, locale }),
    [envName, year, timezone, locale]
  );

  const cliCommand = locale === 'en'
    ? `git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
# On each machine (keep the same --year and --timezone):
npm run wrapped -- --year ${year} --environment "${envName || 'My Mac'}" --github --out mac.json
npm run wrapped -- --year ${year} --environment "Work Laptop" --github --deepseek ~/Downloads/conversations.json --out work.json`
    : locale === 'pt'
    ? `git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
# Em cada máquina (mantenha o mesmo --year e --timezone):
npm run wrapped -- --year ${year} --environment "${envName || 'Meu Mac'}" --github --out mac.json
npm run wrapped -- --year ${year} --environment "Notebook Trabalho" --github --deepseek ~/Downloads/conversations.json --out trabalho.json`
    : `git clone ${GITHUB_REPO_URL}.git
cd ia-wrapped && npm install
# En cada equipo (usa el mismo --year y --timezone):
npm run wrapped -- --year ${year} --environment "${envName || 'Mi Mac'}" --github --out mac.json
npm run wrapped -- --year ${year} --environment "Laptop empresa" --github --deepseek ~/Downloads/conversations.json --out empresa.json`;

  useEffect(() => {
    try {
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    } catch {
      setTimezone('UTC');
    }
    setCanPickFolder(typeof (window as Window & { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function');
    if (input.current?.files?.length) {
      void read(input.current.files);
    }
  }, []);

  useEffect(() => {
    if (!wantsDemo) {
      demoLoaded.current = false;
      return;
    }
    if (!demoLoaded.current) {
      demoLoaded.current = true;
      loadDemo();
    }
  }, [wantsDemo]);

  function loadDemo() {
    demoLoaded.current = true;
    setRevealRequested(true);
    setError('');
    setGhError('');
    setGithubOnlyView(false);
    setRemovedGithubLogins([]);
    const bundle = buildInteractiveDemoBundle();
    trackEvent('demo_started', { locale });
    setImports(bundle.map(item => ({ id: crypto.randomUUID(), name: item.name, payload: item.payload, selected: true, isDemo: true })));
  }

  useEffect(() => {
    if (!focusImportHeading.current) return;
    focusImportHeading.current = false;
    importHeading.current?.focus({ preventScroll: true });
    importHeading.current?.scrollIntoView({ block: 'start' });
  }, [importStep]);

  function goToImportStep(step: 'prompt' | 'files') {
    focusImportHeading.current = true;
    setImportStep(step);
  }

  function resetAll() {
    setRevealRequested(false);
    if (pathname !== '/upload') router.push('/upload');
    setImports([]);
    setImportStep('prompt');
    if (pasteInputRef.current) pasteInputRef.current.value = '';
    setHasPastedText(false);
    setGhToken('');
    setExtraGithubAccounts([]);
    setRemovedGithubLogins([]);
    setGithubOnlyView(false);
    setError('');
    setGhError('');
  }

  function upsertGithubAccount(account: GitHubSummary) {
    const key = account.login.trim().toLowerCase();
    setRemovedGithubLogins(prev => prev.filter(l => l !== key));
    setExtraGithubAccounts(prev => [...prev.filter(a => a.login.trim().toLowerCase() !== key), account]);
  }

  function removeGithubAccount(login: string) {
    const key = login.trim().toLowerCase();
    setExtraGithubAccounts(prev => {
      const next = prev.filter(a => a.login.trim().toLowerCase() !== key);
      if (!next.length) setGithubOnlyView(false);
      return next;
    });
    setRemovedGithubLogins(prev => (prev.includes(key) ? prev : [...prev, key]));
  }

  const combined = useMemo(() => {
    const selected = imports.filter(i => i.selected);
    if (!selected.length) {
      if (githubOnlyView && extraGithubAccounts.length > 0) {
        const ghMerged = mergeGitHubSnapshots(extraGithubAccounts);
        const payload = sanitizePayload(
          normalizeWrappedInput({
            schemaVersion: '1.0',
            generatedAt: new Date().toISOString(),
            timezone,
            hostUser: 'dev',
            github: ghMerged.github,
            githubAccounts: ghMerged.githubAccounts,
            coverage: {
              year,
              sources: [{ name: 'GitHub', status: 'included', files: ghMerged.githubAccounts.length, note: copy.ghOnlyNote }],
              warnings: [copy.ghOnlyWarn],
              excludedRecords: 0,
              includesText: false,
              method: copy.ghOnlyMethod,
            },
            pro: {
              dateRange: { firstDate: '', lastDate: '', totalActiveDays: 0, maxStreak: 0 },
              totals: { rootConversations: 0, humanPrompts: 0, totalSteps: 0, toolCalls: 0, userWords: 0, totalAiWords: 0 },
              hourlyPrompts: Array(24).fill(0),
              dowPrompts: Array(7).fill(0),
            },
          }),
          true
        );
        const submission: SubmissionSummary = {
          id: 'local',
          slug: 'local',
          handle: ghMerged.githubAccounts[0]?.login || 'builder',
          machineLabel: copy.ghOnlyMachine,
          anonymousMode: true,
          includeInLeaderboard: false,
          verifiedMcp: false,
          isDemo: false,
          year,
          archetype: copy.ghOnlyArchetype,
          sourceHash: 'local',
          createdAt: payload.generatedAt,
          stats: extractSubmissionStats(payload),
          payload,
        };
        return { submission, error: '', githubAccounts: ghMerged.githubAccounts };
      }
      return { submission: null, error: '', githubAccounts: extraGithubAccounts };
    }
    try {
      const merged = mergeWrappedEnvironments(selected.map(i => i.payload));
      const editorial = selected.map(item => item.payload.editorial).filter(Boolean);
      if (editorial.length) {
        merged.editorial = {
          closing: editorial.length === 1 ? editorial[0]?.closing : undefined,
          stories: editorial.flatMap(item => item?.stories ?? []).slice(0, 50),
          recommendedStories: [...new Set(editorial.flatMap(item => item?.recommendedStories ?? []))],
          worst: editorial.find(item => item?.worst)?.worst,
          best: editorial.find(item => item?.best)?.best,
          funniest: editorial.find(item => item?.funniest)?.funniest,
        };
      }
      const allDemo = selected.every(i => i.isDemo);
      const fromImports =
        allDemo && extraGithubAccounts.length > 0
          ? []
          : merged.githubAccounts?.length
            ? merged.githubAccounts
            : merged.github
              ? [merged.github]
              : [];
      const activePool = [...fromImports, ...extraGithubAccounts].filter(
        a => !removedGithubLogins.includes(a.login.trim().toLowerCase())
      );
      const ghMerged = mergeGitHubSnapshots(activePool);
      const payload: WrappedPayload = {
        ...merged,
        github: ghMerged.github,
        ...(ghMerged.githubAccounts.length ? { githubAccounts: ghMerged.githubAccounts } : { githubAccounts: undefined }),
      };
      const submission: SubmissionSummary = {
        id: 'local',
        slug: 'local',
        handle: ghMerged.githubAccounts[0]?.login || (allDemo ? 'demo-builder' : 'builder'),
        machineLabel: payload.environment?.label || copy.thisMachine,
        anonymousMode: true,
        includeInLeaderboard: false,
        verifiedMcp: false,
        isDemo: allDemo && extraGithubAccounts.length === 0,
        year: payload.coverage?.year || Number(payload.pro.dateRange.lastDate.slice(0, 4)) || year,
        archetype: translateArchetype(computeArchetype(payload), locale),
        sourceHash: 'local',
        createdAt: payload.generatedAt,
        stats: extractSubmissionStats(payload),
        payload,
      };
      return { submission, error: '', githubAccounts: ghMerged.githubAccounts };
    } catch (e) {
      return {
        submission: null,
        error: e instanceof Error ? e.message : copy.mergeErr,
        githubAccounts: extraGithubAccounts,
      };
    }
  }, [imports, extraGithubAccounts, removedGithubLogins, githubOnlyView, timezone, year, locale, copy]);

  useEffect(() => {
    if (!revealRequested) return;
    setRevealRequested(false);
    if (!combined.submission) return;
    const target = combined.submission.isDemo ? '/rewind?demo=1' : '/rewind';
    if (!resultsPage || wantsDemo !== combined.submission.isDemo) router.push(target);
  }, [combined.submission, resultsPage, revealRequested, router, wantsDemo]);

  async function read(files: FileList | File[]) {
    setError('');
    setLoading(true);
    try {
      const list = Array.from(files);
      const jsonFiles = list.filter(f => f.name.toLowerCase().endsWith('.json'));
      const jsonlFiles = list.filter(f => f.name.toLowerCase().endsWith('.jsonl'));
      if (!jsonFiles.length && !jsonlFiles.length) {
        throw new Error(copy.invalidFileType);
      }

      const maxBatch = 75 * 1024 * 1024;
      if (list.reduce((n, f) => n + f.size, 0) > maxBatch) {
        throw new Error(copy.batchLimit);
      }

      const added: Imported[] = [];
      const rawLogs: BrowserLogFile[] = [];

      if (jsonFiles.length) {
        for (const file of jsonFiles) {
          if (file.size > 25 * 1024 * 1024) throw new Error(copy.fileLimit(file.name));
          const text = await file.text();
          const parsedJson = JSON.parse(text);
          const isDeepSeekShape =
            (Array.isArray(parsedJson) && parsedJson.some(x => x && typeof x === 'object' && 'mapping' in x)) ||
            (parsedJson && typeof parsedJson === 'object' && !('pro' in parsedJson) && ('mapping' in parsedJson || Array.isArray((parsedJson as any).conversations)));
          const isCopilotJsonShape =
            Boolean(parsedJson && typeof parsedJson === 'object' && Array.isArray((parsedJson as any).requests) && !('pro' in parsedJson));
          const looksLikeNativeSession =
            isDeepSeekShape ||
            isCopilotJsonShape ||
            Array.isArray(parsedJson) ||
            (parsedJson && typeof parsedJson === 'object' && Array.isArray((parsedJson as any).messages) && !(parsedJson as any).pro);
          if (looksLikeNativeSession) {
            rawLogs.push({
              name: file.name,
              path: file.webkitRelativePath || file.name,
              text,
            });
            continue;
          }
          if (imports.length + added.length + 1 > 8) {
            throw new Error(copy.envLimit);
          }
          const payload = sanitizePayload(normalizeRewindImport(parsedJson), true, true);
          if (!payload.pro.totals.humanPrompts && !payload.github && !payload.editorial?.stories?.length) {
            throw new Error(copy.emptyPayload(file.name));
          }
          added.push({ id: crypto.randomUUID(), name: file.name, payload, selected: true, isDemo: false });
        }
      }

      if (jsonlFiles.length) {
        for (const file of jsonlFiles) {
          rawLogs.push({
            name: file.name,
            path: file.webkitRelativePath || file.name,
            text: await file.text(),
          });
        }
      }

      if (rawLogs.length) {
        if (imports.length + added.length + 1 > 8) {
          throw new Error(copy.envLimit);
        }
        const parsed = await extractBrowserJsonlLogs(rawLogs, {
          environment: envName,
          year,
          timezone,
        });
        if (!parsed.pro.totals.humanPrompts) {
          throw new Error(copy.noHumanPrompts(year, timezone, rawLogs.length));
        }
        added.push({
          id: crypto.randomUUID(),
          name: `${envName || copy.browserNameFallback} (${rawLogs.length} logs)`,
          payload: parsed,
          selected: true,
          isDemo: false,
        });
      }

      setRevealRequested(true);
      trackEvent('json_imported', {
        locale,
        method: 'file',
        filesCount: list.length,
        envCount: imports.length + added.length,
      });
      setImports(prev => [...prev, ...added]);
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? copy.invalidJsonSyntax
          : e instanceof Error && !e.message.startsWith('[')
            ? e.message
            : copy.unsupportedFmt
      );
    } finally {
      setLoading(false);
      if (input.current) input.current.value = '';
    }
  }

  async function handleFolderPick() {
    setError('');
    try {
      const files = await pickDirectoryFiles(locale);
      if (files.length) await read(files);
      else setError(copy.emptyFolder);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : copy.readFolderErr);
    }
  }

  async function connectPublicGitHub() {
    setGhError('');
    const clean = ghUser.trim().replace(/^@/, '');
    if (!GITHUB_USERNAME_RE.test(clean)) {
      setGhError(copy.ghUserInvalid);
      return;
    }
    setGhLoading(true);
    try {
      const targetYear = combined.submission?.year || year;
      const res = await fetch(`/api/github?username=${encodeURIComponent(clean)}&year=${targetYear}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || copy.ghFetchErr);
      upsertGithubAccount(data);
      trackEvent('github_connected', { locale, mode: 'public' });
      setGhUser('');
    } catch (e) {
      setGhError(e instanceof Error ? e.message : copy.ghFetchErr);
    } finally {
      setGhLoading(false);
    }
  }

  async function connectTokenGitHub() {
    setGhError('');
    setGhLoading(true);
    try {
      const targetYear = combined.submission?.year || year;
      const summary = await fetchGitHubWithTokenInBrowser(ghToken, targetYear);
      upsertGithubAccount(summary);
      trackEvent('github_connected', { locale, mode: 'token' });
      setGhToken('');
    } catch (e) {
      setGhError(e instanceof Error ? e.message : copy.ghTokenErr);
    } finally {
      setGhLoading(false);
    }
  }

  async function copyCli() {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopied(true);
    } catch {
      setError(copy.copyCliErr);
    }
  }

  async function copyAiPrompt() {
    try {
      await navigator.clipboard.writeText(aiPrompt);
      trackEvent('prompt_copied', { locale });
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 3000);
    } catch {
      setError(copy.copyPromptErr);
    }
  }

  function importPastedJson() {
    setError('');
    try {
      const rawText = pasteInputRef.current?.value ?? '';
      if (imports.length + 1 > 8) {
        throw new Error(copy.envLimit);
      }
      if (new Blob([rawText]).size > 25 * 1024 * 1024) {
        throw new Error(copy.pastedTooBig);
      }
      const raw = parsePastedWrappedJson(rawText);
      const payload = sanitizePayload(normalizeRewindImport(raw), true, true);
      if (!payload.pro.totals.humanPrompts && !payload.github && !payload.editorial?.stories?.length) {
        throw new Error(copy.pastedEmpty);
      }
      const label = payload.environment?.label || envName || copy.pastedGeneratedFallback;
      setRevealRequested(true);
      trackEvent('json_imported', {
        locale,
        method: 'paste',
        filesCount: 1,
        envCount: imports.length + 1,
      });
      setImports(prev => [...prev, { id: crypto.randomUUID(), name: `${label}.json`, payload, selected: true, isDemo: false }]);
      if (pasteInputRef.current) pasteInputRef.current.value = '';
      setHasPastedText(false);
      setGithubOnlyView(false);
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? copy.pastedInvalidSyntax
          : e instanceof Error && !e.message.startsWith('[')
            ? e.message
            : copy.pastedUnsupported
      );
    }
  }

  const picker = (
    <input
      ref={input}
      className="sr-only"
      type="file"
      multiple
      accept=".json,.jsonl,application/json"
      aria-label={copy.filePickerAria}
      onChange={e => {
        if (e.target.files?.length) void read(e.target.files);
      }}
    />
  );

  const githubBox = (
    <div className="github-connect">
      <div className="github-connect-row">
        <label className="sr-only" htmlFor="gh-user">{copy.ghUserLabel}</label>
        <input
          id="gh-user"
          className="field"
          placeholder={copy.ghUserPlaceholder}
          value={ghUser}
          onChange={e => setGhUser(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void connectPublicGitHub();
            }
          }}
        />
        <button className="secondary-action" type="button" disabled={ghLoading} onClick={() => void connectPublicGitHub()}>
          <Github size={16} />
          {ghLoading ? copy.ghReading : copy.ghConnect}
        </button>
      </div>
      {combined.githubAccounts.length > 0 && (
        <div className="gh-chip-list">
          {combined.githubAccounts.map(acc => (
            <span key={acc.login} className="gh-chip">
              <Github size={13} />
              <span>
                @{acc.login} · {fmtNumber(acc.totalContributions, locale)} ({acc.mode === 'public' ? copy.ghPublic : copy.ghComplete})
              </span>
              <button type="button" aria-label={copy.ghRemoveAria(acc.login)} onClick={() => removeGithubAccount(acc.login)}>
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      {ghError && <p className="notice error" role="alert">{ghError}</p>}
      <details className="disclosure">
        <summary>{copy.ghPrivateSummary}</summary>
        <p className="fine-print">{copy.ghPrivateNote}</p>
        <div className="github-connect-row" style={{ marginTop: 10 }}>
          <label className="sr-only" htmlFor="gh-token">{copy.ghTokenLabel}</label>
          <input
            id="gh-token"
            type="password"
            className="field"
            placeholder={copy.ghTokenPlaceholder}
            value={ghToken}
            onChange={e => setGhToken(e.target.value)}
          />
          <button className="secondary-action" type="button" disabled={ghLoading} onClick={() => void connectTokenGitHub()}>
            {copy.ghReadToken}
          </button>
        </div>
      </details>
    </div>
  );

  return (
    <HubShell>
      {picker}
      {loading && <p className="notice upload-progress" role="status">
        <Loader2 size={16} aria-hidden="true" /> {copy.readingBrowser}
      </p>}
      {resultsPage && combined.submission && (
        <AuraWrappedViewer
          key={`${imports.filter(i => i.selected).map(i => i.id).join(':')}:${combined.githubAccounts.map(a => `${a.login}@${a.fetchedAt}`).join('|')}`}
          submission={combined.submission}
          local
          premiere
        />
      )}
      {imports.length > 0 || githubOnlyView ? (
        <>
          <section className="environment-panel panel">
            <div className="data-heading">
              <div>
                <p className="eyebrow">{copy.collEyebrow}</p>
                <h2>{imports.length > 0 ? copy.collTitleImports : copy.collTitleGh}</h2>
              </div>
              <div className="actions" style={{ margin: 0 }}>
                {!resultsPage && combined.submission && <Link className="primary-action" href="/rewind">{copy.viewRewind} <ArrowDownRight size={16} aria-hidden="true" /></Link>}
                <button className="secondary-action" disabled={loading} onClick={() => input.current?.click()}>
                  <Plus size={16} /> {copy.addFiles}
                </button>
                {canPickFolder && (
                  <button className="secondary-action" disabled={loading} onClick={() => void handleFolderPick()}>
                    <FolderOpen size={16} /> {copy.addFolder}
                  </button>
                )}
                <button className="text-action" type="button" onClick={resetAll}>
                  <RotateCcw size={15} /> {copy.startOver}
                </button>
              </div>
            </div>
            {imports.length > 0 && (
              <>
                <div className="environment-list">
                  {imports.map(item => (
                    <div key={item.id} className="environment-item">
                      <label>
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={() => setImports(prev => prev.map(i => (i.id === item.id ? { ...i, selected: !i.selected } : i)))}
                        />
                        <span>
                          <strong>{item.payload.environment?.label || item.name}</strong>
                          <small>
                            {item.payload.coverage?.year || copy.undeclaredYear} · {fmtNumber(item.payload.pro.totals.humanPrompts, locale)}{' '}
                            {item.payload.pro.totals.humanPrompts === 1 ? copy.promptS : copy.promptP} · {item.payload.timezone}
                          </small>
                        </span>
                      </label>
                      <button
                        aria-label={copy.removeItemAria(item.payload.environment?.label || item.name)}
                        onClick={() => setImports(prev => prev.filter(i => i.id !== item.id))}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="fine-print">{copy.envHint}</p>
              </>
            )}
            <div className="github-attach-bar">{githubBox}</div>
          </section>
          {error && <p className="notice error" role="alert">{error}</p>}
          {combined.error && <p className="notice error" role="alert">{combined.error}</p>}
          {!combined.submission && !combined.error && <p className="notice">{copy.selectOneEnv}</p>}
        </>
      ) : resultsPage ? (
        <section className="rewind-empty panel">
          <h1>{wantsDemo ? copy.loadingDemo : copy.emptyRewindTitle}</h1>
          {!wantsDemo && <>
            <p>{copy.emptyRewindDesc}</p>
            <Link href="/upload" className="primary-action">{copy.importDataBtn}</Link>
            <Link href="/rewind?demo=1" className="text-action">{copy.viewDemoBtn}</Link>
          </>}
        </section>
      ) : (
        <>
          <div className="rewind-import-flow">
            <div className="rewind-flow-progress" aria-hidden="true"><span /><span data-current={importStep === 'files'} /></div>
            <p className="eyebrow">{copy.stepLabel} {importStep === 'prompt' ? '01' : '02'} / 02</p>
            <h1 ref={importHeading} tabIndex={-1}>{importStep === 'prompt' ? <>{copy.promptTitle1}<br /><em>{copy.promptTitle2}</em></> : <>{copy.filesTitle1}<br /><em>{copy.filesTitle2}</em></>}</h1>
            {error && <p className="notice error upload-error" role="alert">{error}</p>}
            <div className="rewind-import-workbench" key={importStep}>
            {importStep === 'prompt' ? <section className="rewind-import-panel rewind-import-setup" aria-labelledby="import-setup-title">
              <h2 id="import-setup-title">{copy.setupTitle}</h2>
              <p>{copy.setupDesc}</p>
              <div className="env-inputs">
                <div>
                  <label className="field-label" htmlFor="env-name">{copy.envLabel}</label>
                  <input id="env-name" className="field" maxLength={40} value={envName} onChange={e => setEnvName(e.target.value)} />
                </div>
                <div>
                  <label className="field-label" htmlFor="env-year">{copy.yearLabel}</label>
                  <input id="env-year" type="number" className="field" min={2000} max={2100} value={year}
                    onChange={e => setYear(Number(e.target.value) || new Date().getFullYear())} />
                </div>
              </div>
              <button className="primary-action rewind-copy-prompt" type="button" onClick={() => void copyAiPrompt()}>
                <span className="rewind-copy-icon" data-copied={promptCopied}>
                  <Copy size={17} aria-hidden="true" /><Check size={17} aria-hidden="true" />
                </span>
                {promptCopied ? copy.copiedPromptBtn : copy.copyPromptBtn}
              </button>
              <span className="sr-only" role="status">{promptCopied ? copy.copiedPromptSr : ''}</span>
              <details className="disclosure">
                <summary>{copy.viewFullPrompt}</summary>
                <pre className="code-block">{aiPrompt}</pre>
              </details>
            </section> : <section className="rewind-import-panel rewind-import-receive" aria-labelledby="import-receive-title">
              <h2 id="import-receive-title">{copy.receiveTitle}</h2>
              <p>{copy.receiveDesc}</p>
              <button type="button" className={`rewind-import-drop${dragging ? ' is-dragging' : ''}`}
                disabled={loading}
                onClick={() => input.current?.click()}
                onDragOver={event => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={event => {
                  event.preventDefault();
                  setDragging(false);
                  if (!loading && event.dataTransfer.files.length) void read(Array.from(event.dataTransfer.files));
                }}>
                <span className="rewind-drop-icon">
                  {loading ? <Loader2 size={25} className="rewind-drop-spinner" aria-hidden="true" /> : <FileJson size={25} aria-hidden="true" />}
                </span>
                <strong>{loading ? copy.dropReading : dragging ? copy.dropHover : copy.dropIdle}</strong>
                <span>{loading ? copy.dropReadingSub : copy.dropIdleSub}</span>
              </button>
              <div className="rewind-paste">
                <label className="field-label" htmlFor="paste-json">{copy.pasteLabel}</label>
                <textarea
                  ref={pasteInputRef}
                  id="paste-json"
                  className="field json-textarea"
                  rows={3}
                  placeholder={copy.pastePlaceholder}
                  onInput={e => setHasPastedText(e.currentTarget.value.trim().length > 0)}
                />
                <button className="secondary-action" type="button" disabled={loading || !hasPastedText} onClick={importPastedJson}>
                  {copy.createWrappedBtn} <ArrowDownRight size={16} aria-hidden="true" />
                </button>
              </div>
            </section>}
          </div>

            <div className="rewind-flow-actions">
              {importStep === 'prompt' ? (
                <button className="secondary-action" type="button" onClick={() => goToImportStep('files')}>{copy.haveJsonBtn} <ArrowDownRight size={16} aria-hidden="true" /></button>
              ) : (
                <button className="secondary-action" type="button" onClick={() => goToImportStep('prompt')}>{copy.backPromptBtn}</button>
              )}
              <button className="text-action demo-link" type="button" onClick={loadDemo}><Sparkles size={16} aria-hidden="true" /> {copy.tryDemoBtn}</button>
            </div>
          </div>

          <details className="upload-more">
            <summary>{copy.moreTitle} <span>{copy.moreSub}</span></summary>
          <div className="upload-layout upload-alternatives">
            <section className="panel">
              <span className="badge-label">{copy.localBadge}</span>
              <h2 style={{ marginTop: 18 }}>{copy.importFolderTitle}</h2>
              <div
                className={`drop-zone ${dragging ? 'dragging' : ''}`}
                onDragOver={e => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => {
                  e.preventDefault();
                  setDragging(false);
                  void readDroppedFiles(e.dataTransfer).then(files => {
                    if (files.length) return read(files);
                    setError(copy.dropEmptyErr);
                  });
                }}
              >
                <FileJson size={30} />
                <h3>{copy.dropZoneTitle}</h3>
                <p>{copy.dropZoneBody}</p>
                <div className="actions" style={{ margin: '10px 0 0', justifyContent: 'center' }}>
                  <button className="secondary-action" type="button" disabled={loading} onClick={() => input.current?.click()}>
                    <FolderOpen size={16} />
                    {loading ? copy.dropReading : copy.chooseFiles}
                  </button>
                  {canPickFolder && (
                    <button className="secondary-action" type="button" disabled={loading} onClick={() => void handleFolderPick()}>
                      {copy.chooseFolder}
                    </button>
                  )}
                </div>
              </div>
              <p className="fine-print">
                <ShieldCheck size={15} /> {copy.privacyNote(timezone)}
              </p>
              <details className="disclosure">
                <summary>{copy.whereLogsSummary}</summary>
                <p style={{ marginTop: 8 }}>
                  {copy.macHiddenNote} <code>Cmd + Shift + .</code> {copy.macHiddenMid} <code>open ~/.claude/projects ~/.codex/sessions ~/.gemini/tmp</code>.
                </p>
                {locale === 'en' ? (
                  <ul>
                    <li><strong>Claude Code:</strong> <code>~/.claude/projects</code></li>
                    <li><strong>Codex:</strong> <code>~/.codex/sessions</code></li>
                    <li><strong>Gemini CLI:</strong> <code>~/.gemini/tmp</code> (<code>chats</code> folder)</li>
                    <li><strong>Antigravity:</strong> <code>~/.gemini/antigravity/brain</code> or <code>antigravity-cli/brain</code></li>
                    <li><strong>GitHub Copilot:</strong> <code>chatSessions/*.json|jsonl</code> under <code>Code/User/workspaceStorage</code> or <code>~/.copilot/session-state</code></li>
                    <li><strong>DeepSeek Web:</strong> official <code>conversations.json</code> export (or run <code>--deepseek path</code> via CLI)</li>
                    <li><strong>Cursor / T3 Code:</strong> use the AI prompt or CLI (they read local SQLite databases).</li>
                  </ul>
                ) : locale === 'pt' ? (
                  <ul>
                    <li><strong>Claude Code:</strong> <code>~/.claude/projects</code></li>
                    <li><strong>Codex:</strong> <code>~/.codex/sessions</code></li>
                    <li><strong>Gemini CLI:</strong> <code>~/.gemini/tmp</code> (pasta <code>chats</code>)</li>
                    <li><strong>Antigravity:</strong> <code>~/.gemini/antigravity/brain</code> ou <code>antigravity-cli/brain</code></li>
                    <li><strong>GitHub Copilot:</strong> <code>chatSessions/*.json|jsonl</code> em <code>Code/User/workspaceStorage</code> ou <code>~/.copilot/session-state</code></li>
                    <li><strong>DeepSeek Web:</strong> sua exportação oficial <code>conversations.json</code> (ou use <code>--deepseek caminho</code> na CLI)</li>
                    <li><strong>Cursor / T3 Code:</strong> use o prompt para sua IA ou a CLI (leem SQLite local).</li>
                  </ul>
                ) : (
                  <ul>
                    <li><strong>Claude Code:</strong> <code>~/.claude/projects</code></li>
                    <li><strong>Codex:</strong> <code>~/.codex/sessions</code></li>
                    <li><strong>Gemini CLI:</strong> <code>~/.gemini/tmp</code> (carpeta <code>chats</code>)</li>
                    <li><strong>Antigravity:</strong> <code>~/.gemini/antigravity/brain</code> o <code>antigravity-cli/brain</code></li>
                    <li><strong>GitHub Copilot:</strong> <code>chatSessions/*.json|jsonl</code> en <code>Code/User/workspaceStorage</code> o <code>~/.copilot/session-state</code></li>
                    <li><strong>DeepSeek Web:</strong> tu exportación oficial <code>conversations.json</code> (o usa <code>--deepseek ruta</code> en la CLI)</li>
                    <li><strong>Cursor / T3 Code:</strong> usa el prompt para tu IA o la CLI (leen SQLite local).</li>
                  </ul>
                )}
              </details>
            </section>

            <section className="panel">
              <span className="badge-label">{copy.optBadge}</span>
              <h2 style={{ marginTop: 18 }}>{copy.addGhTitle}</h2>
              <p>{copy.addGhSub}</p>
              {githubBox}
              {extraGithubAccounts.length > 0 && (
                <div className="notice" style={{ marginTop: 14 }}>
                  <p style={{ margin: 0 }}>
                    {extraGithubAccounts.length === 1 ? copy.accReadyOne : copy.accReadyMany(extraGithubAccounts.length)}:{' '}
                    <strong>{extraGithubAccounts.map(a => `@${a.login}`).join(' + ')}</strong>.
                  </p>
                  <div className="actions" style={{ margin: '10px 0 0' }}>
                    <button className="primary-action" type="button" onClick={() => { setRevealRequested(true); setGithubOnlyView(true); }}>
                      {copy.viewGhCardBtn}
                    </button>
                    <button className="text-action" type="button" onClick={loadDemo}>
                      {copy.combineDemoBtn}
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
          </details>

          <details className="panel disclosure" style={{ marginTop: 18 }}>
            <summary><strong>{copy.cliSummary}</strong></summary>
            {locale === 'en' ? (
              <p style={{ marginTop: 10 }}>
                Automatically reads GitHub Copilot, DeepSeek, Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3 Code (SQLite), Antigravity, and <code>gh</code>. Generate a <code>.json</code> on each machine with matching <code>--year</code> and <code>--timezone</code>, then drop them all above:
              </p>
            ) : locale === 'pt' ? (
              <p style={{ marginTop: 10 }}>
                Lê automaticamente GitHub Copilot, DeepSeek, Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3 Code (SQLite), Antigravity e <code>gh</code>. Gere um <code>.json</code> em cada máquina com o mesmo <code>--year</code> e <code>--timezone</code> e envie todos acima:
              </p>
            ) : (
              <p style={{ marginTop: 10 }}>
                Lee automáticamente GitHub Copilot, DeepSeek, Claude Code, Codex, Cursor (SQLite), Gemini CLI, T3 Code (SQLite), Antigravity y <code>gh</code>. Genera un <code>.json</code> en cada máquina con el mismo <code>--year</code> y <code>--timezone</code> y súbelos todos arriba:
              </p>
            )}
            <pre className="code-block">{cliCommand}</pre>
            <button className="text-action" type="button" onClick={copyCli}>
              <Copy size={14} />
              {copied ? copy.cliCopied : copy.cliCopy}
            </button>
            <div style={{ marginTop: 8 }}>
              <Link className="text-action" href="/repo">{copy.cliGuideLink}</Link>
            </div>
          </details>
        </>
      )}
    </HubShell>
  );
}