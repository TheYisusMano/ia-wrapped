export type Locale = 'es' | 'en' | 'pt';

export const SUPPORTED_LOCALES: readonly Locale[] = ['es', 'en', 'pt'];
export const DEFAULT_LOCALE: Locale = 'es';
export const LOCALE_COOKIE = 'ia-wrapped-lang';
export const LOCALE_STORAGE_KEY = 'ia-wrapped-lang';

/** Parse a raw locale token or query value, returning null when unrecognized. */
export function parseLocaleParam(value?: string | null): Locale | null {
  if (!value) return null;
  const cleaned = value.trim().toLowerCase();
  if (cleaned === 'en' || cleaned.startsWith('en-') || cleaned.startsWith('en_')) return 'en';
  if (cleaned === 'pt' || cleaned.startsWith('pt-') || cleaned.startsWith('pt_')) return 'pt';
  if (cleaned === 'es' || cleaned.startsWith('es-') || cleaned.startsWith('es_')) return 'es';
  return null;
}

/** Pick the highest-priority supported locale from an HTTP Accept-Language header. */
export function parseAcceptLanguage(header?: string | null): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(',')
    .map((entry, index) => {
      const [tagPart, ...params] = entry.trim().split(';');
      const locale = parseLocaleParam(tagPart);
      if (!locale) return null;
      const qParam = params.find(p => p.trim().toLowerCase().startsWith('q='));
      const parsedQ = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      const q = Number.isFinite(parsedQ) ? Math.max(0, Math.min(1, parsedQ)) : 0;
      if (q <= 0) return null;
      return { locale, q, index };
    })
    .filter((item): item is { locale: Locale; q: number; index: number } => item !== null)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked[0]?.locale ?? null;
}

/** Normalize any raw string or query value to a supported locale, falling back to Spanish. */
export function normalizeLocale(value?: string | null): Locale {
  return parseLocaleParam(value) ?? DEFAULT_LOCALE;
}

/** Pick the locale-specific value from an exhaustive ES/EN/PT map. */
export function pick<T>(locale: Locale, map: Record<Locale, T>): T {
  return map[locale] ?? map[DEFAULT_LOCALE];
}

/** Map a workspace locale to a full BCP-47 tag for Intl formatters. */
export function intlLocale(locale: Locale): string {
  if (locale === 'en') return 'en-US';
  if (locale === 'pt') return 'pt-BR';
  return 'es-ES';
}

/** Format an integer or decimal according to the active locale. */
export function fmtNumber(value: number, locale: Locale): string {
  return Number.isFinite(value) ? value.toLocaleString(intlLocale(locale)) : '0';
}

export const WEEKDAY_SHORT: Record<Locale, readonly string[]> = {
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  pt: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
};

export const WEEKDAY_LONG: Record<Locale, readonly string[]> = {
  es: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  pt: ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'],
};

/** Format a YYYY-MM month identifier into a localized month name. */
export function formatMonthName(
  month: string,
  locale: Locale,
  variant: 'short' | 'long' = 'short',
): string {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return month;
  const tag = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  const formatted = new Intl.DateTimeFormat(tag, {
    month: variant,
  }).format(new Date(Date.UTC(y, m - 1, 15)));
  return variant === 'short' ? formatted.replace(/\.$/, '') : formatted;
}

const ARCHETYPE_EN: Record<string, string> = {
  'Arquitecto Nocturno Full-Stack & Web3': 'Night-Shift Full-Stack & Web3 Architect',
  'Builder Nocturno': 'Night-Shift Builder',
  'Arquitecto Orquestador Full-Stack': 'Full-Stack Orchestrator Architect',
  'Director de Enjambres IA': 'AI Swarm Director',
  'Persistencia en modo debug': 'Debug-Mode Persistence',
  'Ingeniero AI-First': 'AI-First Engineer',
  'Constructor silencioso': 'Quiet Builder',
};

const ARCHETYPE_PT: Record<string, string> = {
  'Arquitecto Nocturno Full-Stack & Web3': 'Arquiteto Noturno Full-Stack & Web3',
  'Builder Nocturno': 'Builder Noturno',
  'Arquitecto Orquestador Full-Stack': 'Arquiteto Orquestrador Full-Stack',
  'Director de Enjambres IA': 'Diretor de Enxames de IA',
  'Persistencia en modo debug': 'Persistência em modo debug',
  'Ingeniero AI-First': 'Engenheiro AI-First',
  'Constructor silencioso': 'Construtor silencioso',
};

/** Translate a core archetype label into the active locale while preserving unknown custom titles. */
export function translateArchetype(archetype: string | undefined, locale: Locale): string {
  if (!archetype) return '';
  if (locale === 'es') return archetype;
  if (locale === 'pt') return ARCHETYPE_PT[archetype] ?? archetype;
  return ARCHETYPE_EN[archetype] ?? archetype;
}

const SOURCE_SCOPE_EN: Record<string, string> = {
  'Logs locales · solo tu historial': 'Local logs · history only',
  'Solo tú en el historial': 'Your prompts in history',
  'Chats exportados': 'Exported chats',
  'Historial de conversaciones': 'Conversation history',
  'Sesiones locales': 'Local sessions',
  'Sesiones del agente': 'Agent sessions',
  'Conversaciones en ChatGPT': 'ChatGPT conversations',
  'Conversaciones en Claude': 'Claude conversations',
  'Conversaciones en DeepSeek': 'DeepSeek conversations',
  'Chats de Copilot en VS Code': 'VS Code Copilot chats',
  'Sesiones de Copilot CLI': 'Copilot CLI sessions',
  'Prompts enviados en CLI': 'CLI prompts sent',
  'Chats locales en tu IDE': 'Local IDE chats',
  'Solo prompts sin texto completo': 'Prompts only (no raw text)',
  'Contribuciones públicas (sin privado)': 'Public contributions (no private repos)',
};

const SOURCE_SCOPE_PT: Record<string, string> = {
  'Logs locales · solo tu historial': 'Logs locais · apenas seu histórico',
  'Solo tú en el historial': 'Apenas seus prompts no histórico',
  'Chats exportados': 'Chats exportados',
  'Historial de conversaciones': 'Histórico de conversas',
  'Sesiones locales': 'Sessões locais',
  'Sesiones del agente': 'Sessões do agente',
  'Conversaciones en ChatGPT': 'Conversas no ChatGPT',
  'Conversaciones en Claude': 'Conversas no Claude',
  'Conversaciones en DeepSeek': 'Conversas no DeepSeek',
  'Chats de Copilot en VS Code': 'Chats do Copilot no VS Code',
  'Sesiones de Copilot CLI': 'Sessões do Copilot CLI',
  'Prompts enviados en CLI': 'Prompts enviados na CLI',
  'Chats locales en tu IDE': 'Chats locais na sua IDE',
  'Solo prompts sin texto completo': 'Apenas prompts (sem texto completo)',
  'Contribuciones públicas (sin privado)': 'Contribuições públicas (sem privados)',
};

/** Translate common payload source scope descriptions when rendering in non-default locales. */
export function translateSourceScope(scope: string, locale: Locale): string {
  if (locale === 'es') return scope;
  const dict = locale === 'pt' ? SOURCE_SCOPE_PT : SOURCE_SCOPE_EN;
  if (dict[scope]) return dict[scope];
  const commitsMatch = scope.match(/^(\d[\d,.]*) commits · historial local$/);
  if (commitsMatch) {
    return locale === 'pt'
      ? `${commitsMatch[1]} commits · histórico local`
      : `${commitsMatch[1]} commits · local history`;
  }
  const soloMatch = scope.match(/^Solo tus mensajes · (.+)$/);
  if (soloMatch) {
    return locale === 'pt'
      ? `Apenas suas mensagens · ${soloMatch[1]}`
      : `Your messages only · ${soloMatch[1]}`;
  }
  return scope;
}

const NOTE_EN: Record<string, string> = {
  'Datos sintéticos de ejemplo.': 'Synthetic sample dataset.',
  'Ejemplo interactivo con datos sintéticos para probar el estudio, la deduplicación y el exportador PNG.':
    'Interactive synthetic sample to test the studio, deduplication, and PNG exporter.',
  'Conjunto de ejemplo sintético con identificadores deduplicables entre entornos.':
    'Synthetic sample bundle with deduplicable cross-machine IDs.',
  'Leído localmente en el navegador (.jsonl) sin subir archivos al servidor.':
    'Parsed locally in the browser without uploading files to any server.',
  'Solo cuentas de GitHub conectadas en el navegador.':
    'Browser-connected GitHub accounts only.',
  'Vista de solo GitHub. Añade archivos .json o logs .jsonl arriba cuando quieras sumar tu actividad con IA.':
    'GitHub-only view. Add .json or .jsonl logs above whenever you want to merge AI activity.',
  'Con GitHub privado verás tus PRs, reviews y commits en tiempo real.':
    'Connect private GitHub to unlock real-time PRs, reviews, and commits.',
  'Esta herramienta mezcla logs locales reales con resúmenes declarados por tu agente.':
    'This tool combines real local logs with summaries generated by your agent.',
  'Faltan logs completos de tool calls en Codex; las rachas reflejan días con actividad registrada.':
    'Full tool call logs are missing in Codex; streaks reflect days with recorded activity.',
  'Esta demostración mezcla métricas sintéticas para probar el flujo completo sin subir archivos.':
    'This demo uses synthetic metrics so you can explore the full flow without uploading files.',
  'Historial parcial exportado sin timestamps en algunos hilos.':
    'Partial history export missing timestamps on some threads.',
};

const NOTE_PT: Record<string, string> = {
  'Datos sintéticos de ejemplo.': 'Dados sintéticos de exemplo.',
  'Ejemplo interactivo con datos sintéticos para probar el estudio, la deduplicación y el exportador PNG.':
    'Exemplo interativo com dados sintéticos para testar o estúdio, a deduplicação e o exportador PNG.',
  'Conjunto de ejemplo sintético con identificadores deduplicables entre entornos.':
    'Conjunto sintético com identificadores deduplicáveis entre ambientes.',
  'Leído localmente en el navegador (.jsonl) sin subir archivos al servidor.':
    'Lido localmente no navegador sem enviar arquivos para nenhum servidor.',
  'Solo cuentas de GitHub conectadas en el navegador.':
    'Apenas contas do GitHub conectadas no navegador.',
  'Vista de solo GitHub. Añade archivos .json o logs .jsonl arriba cuando quieras sumar tu actividad con IA.':
    'Visão apenas do GitHub. Adicione arquivos .json ou logs .jsonl acima para somar sua atividade com IA.',
  'Con GitHub privado verás tus PRs, reviews y commits en tiempo real.':
    'Com o GitHub privado você verá seus PRs, reviews e commits em tempo real.',
  'Esta herramienta mezcla logs locales reales con resúmenes declarados por tu agente.':
    'Esta ferramenta combina logs locais reais com resumos declarados pelo seu agente.',
  'Faltan logs completos de tool calls en Codex; las rachas reflejan días con actividad registrada.':
    'Faltam logs completos de tool calls no Codex; as sequências refletem dias com atividade registrada.',
  'Esta demostración mezcla métricas sintéticas para probar el flujo completo sin subir archivos.':
    'Esta demonstração usa métricas sintéticas para testar o fluxo completo sem enviar arquivos.',
  'Historial parcial exportado sin timestamps en algunos hilos.':
    'Histórico parcial exportado sem timestamps em algumas conversas.',
};

/** Translate known payload warnings/notes/assumptions for UI display. */
export function translatePayloadNote(note: string, locale: Locale): string {
  if (locale === 'es') return note;
  const dict = locale === 'pt' ? NOTE_PT : NOTE_EN;
  if (dict[note]) return dict[note];
  const ghPublicMatch = note.match(
    /^GitHub @([^:]+): (\d+) contribuciones públicas en (\d+)\.$/,
  );
  if (ghPublicMatch) {
    return locale === 'pt'
      ? `GitHub @${ghPublicMatch[1]}: ${ghPublicMatch[2]} contribuições públicas em ${ghPublicMatch[3]}.`
      : `GitHub @${ghPublicMatch[1]}: ${ghPublicMatch[2]} public contributions in ${ghPublicMatch[3]}.`;
  }
  const repoMatch = note.match(
    /^Este historial agrupa logs locales de (\d+) fuentes y (\d+) sesiones en (\d+)\.$/,
  );
  if (repoMatch) {
    return locale === 'pt'
      ? `Este histórico agrupa logs locais de ${repoMatch[1]} fontes e ${repoMatch[2]} sessões em ${repoMatch[3]}.`
      : `This history aggregates local logs from ${repoMatch[1]} sources and ${repoMatch[2]} sessions in ${repoMatch[3]}.`;
  }
  return note;
}
