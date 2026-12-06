export type Locale = 'es' | 'en';

export const SUPPORTED_LOCALES: readonly Locale[] = ['es', 'en'];
export const DEFAULT_LOCALE: Locale = 'es';
export const LOCALE_COOKIE = 'ia-wrapped-lang';
export const LOCALE_STORAGE_KEY = 'ia-wrapped-lang';

/** Normalize any raw string or query value to a supported locale, falling back to Spanish. */
export function normalizeLocale(value?: string | null): Locale {
  if (!value) return DEFAULT_LOCALE;
  const cleaned = value.trim().toLowerCase();
  if (cleaned === 'en' || cleaned.startsWith('en-') || cleaned.startsWith('en_')) return 'en';
  if (cleaned === 'es' || cleaned.startsWith('es-') || cleaned.startsWith('es_')) return 'es';
  return DEFAULT_LOCALE;
}

/** Pick the locale-specific value from an exhaustive ES/EN map. */
export function pick<T>(locale: Locale, map: Record<Locale, T>): T {
  return map[locale] ?? map[DEFAULT_LOCALE];
}

/** Map a workspace locale to a full BCP-47 tag for Intl formatters. */
export function intlLocale(locale: Locale): string {
  return locale === 'en' ? 'en-US' : 'es-ES';
}

/** Format an integer or decimal according to the active locale. */
export function fmtNumber(value: number, locale: Locale): string {
  return Number.isFinite(value) ? value.toLocaleString(intlLocale(locale)) : '0';
}

export const WEEKDAY_SHORT: Record<Locale, readonly string[]> = {
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

export const WEEKDAY_LONG: Record<Locale, readonly string[]> = {
  es: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

/** Format a YYYY-MM month identifier into a localized month name. */
export function formatMonthName(
  month: string,
  locale: Locale,
  variant: 'short' | 'long' = 'short',
): string {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m) return month;
  const formatted = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es', {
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

/** Translate a core archetype label into the active locale while preserving unknown custom titles. */
export function translateArchetype(archetype: string | undefined, locale: Locale): string {
  if (!archetype) return '';
  if (locale === 'es') return archetype;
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

/** Translate common payload source scope descriptions when rendering in English. */
export function translateSourceScope(scope: string, locale: Locale): string {
  if (locale === 'es') return scope;
  if (SOURCE_SCOPE_EN[scope]) return SOURCE_SCOPE_EN[scope];
  const commitsMatch = scope.match(/^(\d[\d,.]*) commits · historial local$/);
  if (commitsMatch) return `${commitsMatch[1]} commits · local history`;
  const soloMatch = scope.match(/^Solo tus mensajes · (.+)$/);
  if (soloMatch) return `Your messages only · ${soloMatch[1]}`;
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

/** Translate known payload warnings/notes/assumptions for UI display. */
export function translatePayloadNote(note: string, locale: Locale): string {
  if (locale === 'es') return note;
  if (NOTE_EN[note]) return NOTE_EN[note];
  const ghPublicMatch = note.match(
    /^GitHub @([^:]+): (\d+) contribuciones públicas en (\d+)\.$/,
  );
  if (ghPublicMatch) {
    return `GitHub @${ghPublicMatch[1]}: ${ghPublicMatch[2]} public contributions in ${ghPublicMatch[3]}.`;
  }
  const repoMatch = note.match(
    /^Este historial agrupa logs locales de (\d+) fuentes y (\d+) sesiones en (\d+)\.$/,
  );
  if (repoMatch) {
    return `This history aggregates local logs from ${repoMatch[1]} sources and ${repoMatch[2]} sessions in ${repoMatch[3]}.`;
  }
  return note;
}
