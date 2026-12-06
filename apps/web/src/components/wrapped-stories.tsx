'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { domToPng } from 'modern-screenshot';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeArchetype,
  computeNightPct,
  computePeakHour,
  rewindCatalog,
  type RewindCatalogId,
  type WrappedPayload,
} from '@ai-wrapped/core';
import { RewindArt } from './rewind-art';
import { monthLabel, type Chapter } from './wrapped-chapters';
import { getMemeSticker } from '@/lib/meme-library';
import { GITHUB_REPO_URL } from '@/lib/utils';

export type CardFormat = 'story' | 'x' | 'post' | 'square';
export type RoastLevel = 'friendly' | 'spicy' | 'savage';
export type StoryRoast = Record<RoastLevel, string>;

export const CARD_FORMATS: Record<CardFormat, { width: number; height: number; scale: number; label: string; caption: string }> = {
  story: { width: 360, height: 640, scale: 3, label: 'Stories', caption: '1080 × 1920 · Stories' },
  x: { width: 600, height: 315, scale: 2, label: 'X / grupos', caption: '1200 × 630 · X / LinkedIn' },
  post: { width: 360, height: 450, scale: 3, label: 'Post 4:5', caption: '1080 × 1350 · Post' },
  square: { width: 360, height: 360, scale: 3, label: 'Cuadrado', caption: '1080 × 1080 · Cuadrado' },
};

export type StoryVisualKind =
  | 'prompts'
  | 'hora'
  | 'asistente'
  | 'mes'
  | 'semana'
  | 'caos'
  | 'github'
  | 'summary'
  | 'editorial'
  | 'rpg-sheet'
  | 'versus'
  | 'timeline-arc'
  | 'token-cloud'
  | 'cinema-ticket';

export type WrappedStory = {
  id: string;
  catalogId?: RewindCatalogId;
  badge?: string;
  label: string;
  title: string;
  value: string;
  unit: string;
  detail: string;
  editorial?: boolean;
  caption?: string;
  art?: 'orb' | 'wave' | 'bars' | 'moon';
  roast?: Partial<StoryRoast>;
  shareable?: boolean;
  layout?: 'poster' | 'terminal' | 'quote' | 'badge';
  theme?: 'lime' | 'lavender' | 'orange' | 'blue' | 'pink' | 'ink';
  visualKind?: StoryVisualKind;
};

export type StoryCollection = {
  curated: WrappedStory[];
  all: WrappedStory[];
  payload: WrappedPayload;
  chapters: Chapter[];
  year: number;
};

type CatalogVisualSpec = {
  visualKind: StoryVisualKind;
  layout: NonNullable<WrappedStory['layout']>;
  theme: NonNullable<WrappedStory['theme']>;
  badge: string;
};

const CATALOG_VISUALS: Record<RewindCatalogId, CatalogVisualSpec> = {
  personality: { visualKind: 'rpg-sheet', layout: 'badge', theme: 'lavender', badge: 'ARQUETIPO DEV' },
  'tech-age': { visualKind: 'rpg-sheet', layout: 'poster', theme: 'lime', badge: 'EDAD TECH' },
  'ai-soulmate': { visualKind: 'asistente', layout: 'badge', theme: 'pink', badge: 'MATCH IDEAL' },
  'love-language': { visualKind: 'token-cloud', layout: 'quote', theme: 'pink', badge: 'LENGUAJE DE AMOR' },
  'tech-zodiac': { visualKind: 'rpg-sheet', layout: 'badge', theme: 'lavender', badge: 'HORÓSCOPO DEV' },
  perfectionism: { visualKind: 'versus', layout: 'terminal', theme: 'ink', badge: 'MODO PULIDO' },
  collaboration: { visualKind: 'asistente', layout: 'poster', theme: 'blue', badge: 'CO-PILOTAJE' },
  evolution: { visualKind: 'mes', layout: 'poster', theme: 'lime', badge: 'EVOLUCIÓN' },
  'alter-ego': { visualKind: 'rpg-sheet', layout: 'badge', theme: 'orange', badge: 'ALTER EGO' },
  rpg: { visualKind: 'rpg-sheet', layout: 'badge', theme: 'lime', badge: 'FICHA RPG' },
  'best-prompt': { visualKind: 'cinema-ticket', layout: 'quote', theme: 'lime', badge: 'PROMPT DE ORO' },
  'worst-prompt': { visualKind: 'caos', layout: 'terminal', theme: 'orange', badge: 'DESASTRE EN VIVO' },
  'weirdest-prompt': { visualKind: 'cinema-ticket', layout: 'quote', theme: 'pink', badge: 'EXPEDIENTE X' },
  'favorite-word': { visualKind: 'token-cloud', layout: 'poster', theme: 'lavender', badge: 'PALABRA CLAVE' },
  'favorite-model': { visualKind: 'asistente', layout: 'poster', theme: 'pink', badge: 'MODELO ESTRELLA' },
  'longest-conversation': { visualKind: 'timeline-arc', layout: 'terminal', theme: 'ink', badge: 'HILO INFINITO' },
  'ai-argument': { visualKind: 'versus', layout: 'terminal', theme: 'orange', badge: 'DEBATE CON IA' },
  'survival-phrase': { visualKind: 'token-cloud', layout: 'quote', theme: 'lavender', badge: 'ESTRIBILLO' },
  'recurring-problem': { visualKind: 'caos', layout: 'terminal', theme: 'orange', badge: 'DÉJÀ VU' },
  'genius-moment': { visualKind: 'cinema-ticket', layout: 'badge', theme: 'lime', badge: 'CHISPAZO' },
  'peak-hour': { visualKind: 'hora', layout: 'poster', theme: 'blue', badge: 'HORA PICO' },
  weekday: { visualKind: 'semana', layout: 'poster', theme: 'blue', badge: 'DÍA REY' },
  'peak-month': { visualKind: 'mes', layout: 'poster', theme: 'lavender', badge: 'MES RÉCORD' },
  'ghost-month': { visualKind: 'mes', layout: 'poster', theme: 'ink', badge: 'MES FANTASMA' },
  marathon: { visualKind: 'timeline-arc', layout: 'badge', theme: 'orange', badge: 'MARATÓN' },
  midnight: { visualKind: 'hora', layout: 'poster', theme: 'blue', badge: 'TURNO NOCTURNO' },
  streak: { visualKind: 'timeline-arc', layout: 'badge', theme: 'lime', badge: 'RACHA ACTIVA' },
  'peak-day': { visualKind: 'timeline-arc', layout: 'poster', theme: 'orange', badge: 'PICO DIARIO' },
  weekend: { visualKind: 'semana', layout: 'poster', theme: 'blue', badge: 'FIN DE SEMANA' },
  'activity-universe': { visualKind: 'github', layout: 'poster', theme: 'ink', badge: 'MAPA ANUAL' },
  'star-repository': { visualKind: 'github', layout: 'badge', theme: 'lime', badge: 'REPO ESTRELLA' },
  'star-journey': { visualKind: 'github', layout: 'poster', theme: 'blue', badge: 'RUTA ESTELAR' },
  language: { visualKind: 'token-cloud', layout: 'poster', theme: 'blue', badge: 'STACK DOMINANTE' },
  'peak-commit-month': { visualKind: 'github', layout: 'poster', theme: 'lime', badge: 'MES DE COMMITS' },
  'quiet-commit-month': { visualKind: 'github', layout: 'poster', theme: 'ink', badge: 'PAUSA GIT' },
  'funny-commit': { visualKind: 'cinema-ticket', layout: 'quote', theme: 'orange', badge: 'COMMIT MEME' },
  collaborator: { visualKind: 'github', layout: 'badge', theme: 'lavender', badge: 'DUPLA GIT' },
  'open-source': { visualKind: 'github', layout: 'badge', theme: 'lime', badge: 'OPEN SOURCE' },
  'ghost-repository': { visualKind: 'github', layout: 'poster', theme: 'ink', badge: 'REPO OLVIDADO' },
  'pull-request': { visualKind: 'github', layout: 'badge', theme: 'blue', badge: 'PR DEL AÑO' },
  'toxic-bug': { visualKind: 'caos', layout: 'terminal', theme: 'orange', badge: 'BUG TÓXICO' },
  debugging: { visualKind: 'caos', layout: 'terminal', theme: 'ink', badge: 'POSTMORTEM' },
  'canon-event': { visualKind: 'cinema-ticket', layout: 'quote', theme: 'lavender', badge: 'EVENTO CANÓNICO' },
  villain: { visualKind: 'caos', layout: 'terminal', theme: 'orange', badge: 'JEFE FINAL' },
  redemption: { visualKind: 'versus', layout: 'badge', theme: 'lime', badge: 'REDENCIÓN' },
  'rabbit-hole': { visualKind: 'timeline-arc', layout: 'terminal', theme: 'pink', badge: 'RABBIT HOLE' },
  overengineering: { visualKind: 'versus', layout: 'terminal', theme: 'orange', badge: 'OVERENGINEERING' },
  'parallel-universe': { visualKind: 'cinema-ticket', layout: 'poster', theme: 'lavender', badge: 'MULTIVERSO' },
  movie: { visualKind: 'cinema-ticket', layout: 'poster', theme: 'pink', badge: 'EN CARTELERA' },
  prediction: { visualKind: 'cinema-ticket', layout: 'quote', theme: 'blue', badge: 'ORÁCULO' },
};

export const storyArt = (story: WrappedStory) =>
  story.art ?? (story.id === 'hora' ? 'moon' : story.id === 'caos' || story.editorial ? 'wave' : story.value && story.id !== 'final' ? 'bars' : 'orb');

export const storyTheme = (story: WrappedStory): NonNullable<WrappedStory['theme']> =>
  story.theme ??
  (story.id === 'hora'
    ? 'blue'
    : story.id === 'caos' || story.id === 'worst' || story.id === 'asistente'
      ? 'orange'
      : ['prompts', 'mes', 'funniest'].includes(story.id)
        ? 'lavender'
        : story.id === 'github'
          ? 'ink'
          : 'lime');

const STORY_DURATION = 7000;
const format = (value: number) => value.toLocaleString('es-ES');
const WEEKDAY_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

type RoastContext = {
  prompts: number;
  activeDays: number;
  streak: number;
  peakHour: number;
  nightPct: number;
  weekendPrompts: number;
  weekendPct: number;
  topPlatform: string;
  topPlatformPrompts: number;
  topModel: string;
  errors: number;
  toolCalls: number;
  longestSteps: number;
  ghContrib: number;
  phrase: string;
  year: number;
};

function buildRoastContext(payload: WrappedPayload): RoastContext {
  const { totals, dateRange, platforms, hourlyPrompts, dowPrompts, t3Models, topConversationsBySteps } = payload.pro;
  const peakHour = computePeakHour(hourlyPrompts);
  const nightPct = computeNightPct(hourlyPrompts);
  const weekendPrompts = dowPrompts[0] + dowPrompts[6];
  const weekendPct = totals.humanPrompts > 0 ? Math.round((weekendPrompts / totals.humanPrompts) * 100) : 0;
  const favPlatform = Object.entries(platforms).sort((a, b) => b[1].prompts - a[1].prompts)[0];
  const favModel = Object.entries(t3Models).sort((a, b) => b[1].runs - a[1].runs)[0];
  const longestSteps = topConversationsBySteps.reduce((m, s) => Math.max(m, s.stepCount), 0);
  return {
    prompts: totals.humanPrompts,
    activeDays: dateRange.totalActiveDays,
    streak: dateRange.maxStreak,
    peakHour,
    nightPct,
    weekendPrompts,
    weekendPct,
    topPlatform: favPlatform?.[0] ?? 'tu copiloto',
    topPlatformPrompts: favPlatform?.[1].prompts ?? 0,
    topModel: favModel?.[0] ?? 'el modelo de turno',
    errors: totals.errorSteps + totals.statusErrorSteps,
    toolCalls: totals.toolCalls,
    longestSteps,
    ghContrib: payload.github?.totalContributions ?? 0,
    phrase: payload.chaos?.catchphrases[0]?.label ?? 'arregla esto',
    year: payload.coverage?.year || Number(dateRange.lastDate?.slice(0, 4)) || new Date().getFullYear(),
  };
}

function buildMetricRoast(story: WrappedStory, ctx: RoastContext): Partial<StoryRoast> | undefined {
  const hourStr = `${String(ctx.peakHour).padStart(2, '0')}:00`;
  const byId: Record<string, StoryRoast> = {
    prompts: {
      friendly: `${format(ctx.prompts)} prompts en ${format(ctx.activeDays)} días: tú y tu teclado ya tienen relación formal.`,
      spicy: `${format(ctx.prompts)} veces abriste el chat antes que leer la documentación.`,
      savage: `${format(ctx.prompts)} prompts después, todavía juras que «solo le pedí un empujoncito al código».`,
    },
    hora: {
      friendly: `A las ${hourStr} tu cerebro y ${ctx.topPlatform} firmaban pacto de productividad.`,
      spicy: `${hourStr} y ${ctx.nightPct}% nocturno: el horario laboral es apenas una sugerencia estética.`,
      savage: `El ${ctx.nightPct}% de tus prompts salieron fuera de horario; tu almohada ya presentó renuncia.`,
    },
    racha: {
      friendly: `${format(ctx.streak)} días seguidos sin soltar el prompt. Constancia nivel commit diario.`,
      spicy: `${format(ctx.streak)} días al hilo hablando con una máquina antes que con humanos.`,
      savage: `${format(ctx.streak)} días de racha y ni uno para tocar pasto. Impresionante y preocupante.`,
    },
    mes: {
      friendly: `En tu mes pico no hubo descanso, solo café y contexto infinito.`,
      spicy: `Ese mes concentró más prompts que tus propósitos de enero juntos.`,
      savage: `Ese mes quemaste tokens como si el plan Pro fuera infinito y la fecha límite ayer.`,
    },
    asistente: {
      friendly: `${ctx.topPlatform} se ganó el sueldo doble con ${format(ctx.topPlatformPrompts)} prompts tuyos.`,
      spicy: `Le escribiste más a ${ctx.topPlatform} que a tu grupo de amigos en todo ${ctx.year}.`,
      savage: `${ctx.topPlatform} ya sabe más de tus bugs emocionales que tu terapeuta.`,
    },
    caos: {
      friendly: `${format(ctx.errors)} errores registrados: cada stack trace es carácter en formación.`,
      spicy: `«${ctx.phrase}» sonó tantas veces que debería venir con atajo de teclado.`,
      savage: `${format(ctx.errors)} tropiezos en logs y todavía juras que «en local sí compilaba».`,
    },
    github: {
      friendly: `${format(ctx.ghContrib)} cuadritos verdes en GitHub: al menos el grafo sí presume disciplina.`,
      spicy: `${format(ctx.ghContrib)} contribuciones, la mitad probablemente diciendo «fix typo» a medianoche.`,
      savage: `${format(ctx.ghContrib)} aportes en GitHub; lástima que Git no cuente los «git reset --hard» de pánico.`,
    },
    semana: {
      friendly: `Ese día era tu día oficial de «hoy sí sale el deploy».`,
      spicy: `Ese día te acordabas de todo lo que pateaste el resto de la semana.`,
      savage: `Un solo día cargando la productividad de toda la semana, como trabajo en grupo universitario.`,
    },
    sesiones: {
      friendly: `Cada hilo nuevo era un «empecemos limpio» lleno de esperanza.`,
      spicy: `Abriste tantos hilos nuevos porque ni tú querías leer el contexto del anterior.`,
      savage: `Abrir otro chat para huir del desastre del chat previo también cuenta como arquitectura.`,
    },
    herramientas: {
      friendly: `${format(ctx.toolCalls)} tool calls: la IA no solo opinó, también ejecutó.`,
      spicy: `${format(ctx.toolCalls)} llamadas a herramientas y tú solo mirabas la terminal pasar.`,
      savage: `${format(ctx.toolCalls)} tool calls ejecutadas mientras tú te hacías el que «estaba supervisando».`,
    },
    'longest-conversation': {
      friendly: `${format(ctx.longestSteps)} pasos en una sesión: la definición gráfica de «era un cambio chiquito».`,
      spicy: `${format(ctx.longestSteps)} pasos para no admitir en el paso 4 que tocaba empezar de cero.`,
      savage: `${format(ctx.longestSteps)} pasos en un solo hilo: eso ya no es debugging, es síndrome de Estocolmo.`,
    },
    weekend: {
      friendly: `${format(ctx.weekendPrompts)} prompts en fin de semana (${ctx.weekendPct}%): el código no sabe de sábados.`,
      spicy: `El ${ctx.weekendPct}% de tus prompts cayó en finde. El descanso es un mito urbano.`,
      savage: `Sábado y domingo metiendo prompts (${ctx.weekendPct}%): tus amigos salieron, tú hiciste deploy.`,
    },
    personality: {
      friendly: `Un arquetipo hecho a medida de tus horarios y tus manías con el código.`,
      spicy: `Tu historial te delató más rápido que un git blame en producción.`,
      savage: `Etiqueta elegante para no decir «vive a punta de café, prompts y fe en el CI».`,
    },
    worst: {
      friendly: `Hasta los prompts vagos enseñan: la próxima vez toca pasar contexto completo.`,
      spicy: `Pediste magia sin dar pistas y luego te sorprendiste con el resultado.`,
      savage: `Ese prompt tenía menos contexto que un ticket de Jira que dice «no funciona».`,
    },
    final: {
      friendly: `Sobreviviste a ${ctx.year} a punta de café, prompts y commits de madrugada.`,
      spicy: `${format(ctx.prompts)} prompts después, sobreviviste a tus propios deploys.`,
      savage: `Cerramos ${ctx.year}: muchos tokens quemados, cero arrepentimientos y el TODO intacto.`,
    },
  };

  return byId[story.id];
}

const CATALOG_ROASTS: Partial<Record<RewindCatalogId, (ctx: RoastContext) => StoryRoast>> = {
  'peak-day': () => ({
    friendly: 'Tu teclado pidió vacaciones el día siguiente y con justa razón.',
    spicy: 'Más prompts en 24 horas que mensajes de texto en toda la semana.',
    savage: 'Negociaste tu supervivencia a punta de Enter y café.',
  }),
  'toxic-bug': () => ({
    friendly: 'Ese bug no era difícil, solo tenía apego emocional a tu repo.',
    spicy: '15 intentos al mismo fallo: la definición clínica de esperar otro resultado.',
    savage: 'Ese bug ya pagaba renta en tu repositorio y tú seguías empujando commits con «fix ahora sí».',
  }),
  redemption: () => ({
    friendly: 'De caer en el CI a cerrar con pruebas limpias: gran arco de personaje.',
    spicy: 'Te costó sudor y varios deploys rotos, pero al fin leíste el error completo.',
    savage: 'Redención aprobada, aunque git recuerda cada lágrima antes del parche.',
  }),
  'ai-argument': () => ({
    friendly: 'Discutir con la IA también cuenta como code review intenso.',
    spicy: 'Le llevaste la contraria al modelo hasta que uno de los dos se quedó sin tokens.',
    savage: 'Peleando por texto con un autocompletado glorificado mientras el bug seguía intacto.',
  }),
  'rabbit-hole': () => ({
    friendly: 'Entraste por un detalle menor y saliste con un máster inesperado.',
    spicy: 'Ibas a arreglar algo en 5 minutos y terminaste depurando drivers a las tantas.',
    savage: 'Tres horas en un agujero de conejo para algo que se resolvía leyendo el README.',
  }),
  overengineering: () => ({
    friendly: 'Si algo vale la pena hacerse, vale la pena orquestarlo con arquitectura extra.',
    spicy: 'Mataste un mosquito con un clúster de subagentes.',
    savage: 'Tres capas de abstracción y subagentes para una tarea que cabía en 12 líneas.',
  }),
  midnight: ctx => ({
    friendly: 'El silencio de la noche y el brillo del monitor: tu hábitat natural.',
    spicy: `${ctx.nightPct}% nocturno: cuando el resto duerme, tú peleas con Docker.`,
    savage: 'Tu ciclo circadiano se rindió; ya solo respondes al rojo del stderr.',
  }),
  marathon: () => ({
    friendly: 'Resistencia pura: ni el timeout pudo con esa sesión.',
    spicy: 'Una sesión tan larga que cambió de fecha mientras seguía ejecutando.',
    savage: 'Dejaste corriendo a la IA tanto tiempo que casi termina tu carrera por ti.',
  }),
  rpg: () => ({
    friendly: 'Subiste de nivel a base de side quests y deploys nocturnos.',
    spicy: 'Mucho punto en carisma de prompt, poco en leer la documentación oficial.',
    savage: 'Build de cristal: 99 en velocidad de deploy, 2 en escribir tests antes de pushear.',
  }),
  'tech-zodiac': () => ({
    friendly: 'Ascendente en terminal oscura, luna en «ahora sí compila».',
    spicy: 'No crees en el horóscopo, pero sí en reiniciar el servidor a ver si se arregla.',
    savage: 'Tu signo explica por qué culpas a caché cuando el bug es tuyo.',
  }),
  'canon-event': () => ({
    friendly: 'Momento que te formó como developer para bien o para meme.',
    spicy: 'Todos necesitamos un susto así para aprender a hacer backup.',
    savage: 'Evento canónico certificado: desde ese día miras dos veces antes de dar Enter.',
  }),
  villain: () => ({
    friendly: 'Todo buen developer necesita un enemigo técnico que lo haga crecer.',
    spicy: 'Tu verdadero villano fue configurar dependencias sin fijar versiones.',
    savage: 'Ese villano te quitó más horas de sueño que las entregas de fin de trimestre.',
  }),
  movie: () => ({
    friendly: 'Tiene drama, suspenso y una escena poscréditos con git status.',
    spicy: 'Película indie de bajo presupuesto: 90% pantalla negra de terminal y gritos internos.',
    savage: 'Candidata al Óscar en «Mejor comedia involuntaria en producción».',
  }),
  prediction: ctx => ({
    friendly: `El ${ctx.year + 1} promete menos fricción y mejores prompts desde el primer intento.`,
    spicy: `En ${ctx.year + 1} seguirás diciendo «esto en 10 minutos queda» y tardando 3 horas.`,
    savage: `Predicción ${ctx.year + 1}: más agentes, mismos typos en los commits de madrugada.`,
  }),
};

function buildCatalogRoast(story: WrappedStory, ctx: RoastContext): Partial<StoryRoast> | undefined {
  return story.catalogId ? CATALOG_ROASTS[story.catalogId]?.(ctx) : undefined;
}

function ensureStoryRoast(story: WrappedStory, payload: WrappedPayload, used: Set<string>): WrappedStory {
  const ctx = buildRoastContext(payload);
  const generated = story.catalogId ? buildCatalogRoast(story, ctx) : buildMetricRoast(story, ctx);
  const candidate = story.roast?.spicy || story.roast?.savage || story.roast?.friendly || generated?.spicy || generated?.savage || generated?.friendly;
  if (!candidate || used.has(candidate)) {
    return { ...story, roast: undefined };
  }
  used.add(candidate);
  return {
    ...story,
    roast: { spicy: candidate },
  };
}

export function buildStories(payload: WrappedPayload, chapters: Chapter[], local = false): StoryCollection {
  const { totals, dateRange, platforms, hourlyPrompts } = payload.pro;
  const year = payload.coverage?.year || Number(dateRange.lastDate.slice(0, 4)) || new Date().getFullYear();
  const stories: WrappedStory[] = [];

  if (totals.humanPrompts > 0) {
    stories.push({
      id: 'prompts',
      badge: 'EL AÑO EN PROMPTS',
      label: 'El año en prompts',
      title: 'Todo empezó con una pregunta.',
      value: format(totals.humanPrompts),
      unit: 'prompts humanos',
      detail: `En ${format(dateRange.totalActiveDays)} días con actividad. Alguno habrá empezado con «una cosita rápida».`,
      visualKind: 'prompts',
      theme: 'lavender',
    });
  }

  const peak = computePeakHour(hourlyPrompts);
  if (hourlyPrompts[peak] > 0) {
    const afterHours = peak < 6 || peak >= 18;
    stories.push({
      id: 'hora',
      badge: 'RADAR 24H',
      label: 'Tu hora pico',
      title: afterHours ? 'El famoso «uno más y me duermo».' : 'Tu horario de oficina tenía copiloto.',
      value: `${String(peak).padStart(2, '0')}:00`,
      unit: 'hora pico',
      detail: `${format(hourlyPrompts[peak])} prompts registrados en esa franja · ${payload.timezone}.`,
      visualKind: 'hora',
      theme: 'blue',
    });
  }

  if (dateRange.maxStreak > 0) {
    stories.push({
      id: 'racha',
      badge: 'CONSTANCIA',
      label: 'La racha',
      title: 'Volviste. Y volviste.',
      value: format(dateRange.maxStreak),
      unit: dateRange.maxStreak === 1 ? 'día de racha' : 'días de racha',
      detail: 'Tu tramo más largo con al menos un prompt cada día. A ver quién de tu grupo lo supera.',
      layout: 'badge',
      theme: 'lime',
    });
  }

  const month = chapters.reduce<Chapter | undefined>((best, row) => ((row.prompts ?? 0) > (best?.prompts ?? 0) ? row : best), undefined);
  if (month?.prompts) {
    stories.push({
      id: 'mes',
      badge: 'CAPÍTULO ESTRELLA',
      label: 'El capítulo principal',
      title: `La temporada de ${monthLabel(month.month)}.`,
      value: format(month.prompts),
      unit: 'prompts en tu mes más activo',
      detail: `${format(month.activeDays)} días activos. Si tu año fuera una serie, este sería el capítulo doble.`,
      visualKind: 'mes',
      theme: 'lavender',
    });
  }

  const favorite = Object.entries(platforms).sort((a, b) => b[1].prompts - a[1].prompts)[0];
  if (favorite?.[1].prompts) {
    stories.push({
      id: 'asistente',
      badge: 'TU STACK DE IA',
      label: 'El reparto',
      title: 'Siempre llamabas a alguien.',
      value: format(favorite[1].prompts),
      unit: `prompts en ${favorite[0]}`,
      detail: 'Fue la herramienta que recibió más prompts en tus datos.',
      visualKind: 'asistente',
      theme: 'orange',
    });
  }

  const phrase = payload.chaos?.catchphrases[0];
  const errors = totals.errorSteps + totals.statusErrorSteps;
  if (phrase || errors > 0) {
    stories.push({
      id: 'caos',
      badge: 'MODO CAOS',
      label: 'La escena poscréditos',
      title: phrase ? `«${phrase.label}», el estribillo del año.` : 'También hubo tomas falsas.',
      value: format(phrase?.count ?? errors),
      unit: phrase ? 'apariciones registradas' : 'errores en el historial',
      detail: phrase ? 'El guion cambiaba. La frase, no tanto.' : 'Un registro de error no dice quién tuvo la culpa. El compilador se reserva su versión.',
      visualKind: 'caos',
      layout: 'terminal',
      theme: 'orange',
    });
  }

  if (payload.github) {
    stories.push({
      id: 'github',
      badge: 'GITHUB · SEPARADO',
      label: 'El grafo',
      title: 'El cuadradito verde también tuvo su año.',
      value: format(payload.github.totalContributions),
      unit: 'contribuciones de GitHub',
      detail: `${format(payload.github.activeDays)} días activos en GitHub · no atribuidas a IA.`,
      visualKind: 'github',
      theme: 'ink',
    });
  }

  const weekday = payload.pro.dowPrompts.indexOf(Math.max(...payload.pro.dowPrompts));
  if (payload.pro.dowPrompts[weekday] > 0) {
    const day = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][weekday];
    stories.push({
      id: 'semana',
      badge: 'RITMO SEMANAL',
      label: 'Tu día favorito',
      title: `El ${day} tenía turno doble.`,
      value: format(payload.pro.dowPrompts[weekday]),
      unit: `prompts en ${day}`,
      detail: 'Es el día de la semana con más prompts registrados, sumando todo el año.',
      visualKind: 'semana',
      theme: 'blue',
    });
  }

  const extra: Array<[string, number, string, string, string]> = [
    ['sesiones', totals.rootConversations, 'conversaciones principales', 'Abrir otro hilo también cuenta.', 'Sesiones principales registradas en las fuentes importadas.'],
    ['herramientas', totals.toolCalls, 'llamadas a herramientas', 'La IA salió del chat.', 'Incluye las llamadas registradas por los asistentes.'],
    ['palabras', totals.userWords, 'palabras en tus prompts', 'Una novela, pero con contexto.', 'Palabras contadas en tus mensajes registrados.'],
    ['runs', totals.t3Runs, 'ejecuciones de T3', 'El orquestador pidió refuerzos.', 'Ejecuciones registradas por T3 Code.'],
    ['entornos', payload.environments?.length ?? 0, 'entornos combinados', 'El universo se expandió.', 'Entornos declarados en esta colección.'],
  ];
  for (const [id, value, unit, title, detail] of extra) {
    if (value > 0) stories.push({ id, label: 'Otra cara del año', title, value: format(value), unit, detail });
  }

  const models = Object.entries(payload.pro.t3Models).sort((a, b) => b[1].runs - a[1].runs || a[0].localeCompare(b[0]));
  if (models[0]?.[1].runs) {
    stories.push({
      id: 'favorite-model',
      badge: 'MODELO #1',
      label: 'Tu modelo más usado',
      title: models[0][0],
      value: format(models[0][1].runs),
      unit: 'ejecuciones registradas',
      detail: 'Es el modelo con más ejecuciones en los registros de T3 disponibles.',
      layout: 'badge',
      art: 'bars',
      theme: 'pink',
    });
  }

  const longest = payload.pro.topConversationsBySteps.reduce((max, session) => Math.max(max, session.stepCount), 0);
  if (longest > 0) {
    stories.push({
      id: 'longest-conversation',
      badge: 'MARATÓN',
      label: 'El hilo interminable',
      title: 'Esto iba a ser rápido.',
      value: format(longest),
      unit: 'pasos en la sesión más extensa',
      detail: 'Máximo entre las sesiones que incluye tu exportación.',
      visualKind: 'timeline-arc',
      layout: 'terminal',
      theme: 'ink',
    });
  }

  const weekend = payload.pro.dowPrompts[0] + payload.pro.dowPrompts[6];
  if (weekend > 0) {
    stories.push({
      id: 'weekend',
      badge: 'FINDE',
      label: 'Fin de semana',
      title: 'El sábado también tenía pendientes.',
      value: format(weekend),
      unit: 'prompts en sábado y domingo',
      detail: 'Actividad de fin de semana en tu zona horaria.',
      visualKind: 'semana',
      theme: 'blue',
    });
  }

  const daily = new Map<string, number>();
  for (const event of payload.eventIndex ?? []) {
    if (event.kind === 'user') daily.set(event.day, (daily.get(event.day) ?? 0) + 1);
  }
  const busiestDay = [...daily].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (busiestDay && busiestDay[1] > 1) {
    stories.push({
      id: 'peak-day',
      badge: 'RÉCORD DIARIO',
      label: 'Tu día más activo',
      title: 'Ese día pediste refuerzos.',
      value: format(busiestDay[1]),
      unit: 'prompts en un solo día',
      detail: busiestDay[0],
      visualKind: 'timeline-arc',
      theme: 'blue',
    });
  }

  if (totals.humanPrompts > 0) {
    stories.push({
      id: 'personality',
      badge: 'ARQUETIPO',
      label: 'Tu arquetipo',
      title: computeArchetype(payload),
      value: '',
      unit: '',
      detail: 'Un arquetipo lúdico basado en las métricas de tu historial.',
      visualKind: 'rpg-sheet',
      layout: 'badge',
      theme: 'lavender',
    });
  }

  const summaryStory: WrappedStory | undefined =
    stories.length > 0 && (totals.humanPrompts > 0 || payload.github)
      ? {
          id: 'final',
          badge: 'PÓSTER FINAL',
          label: 'Tu póster final',
          title: totals.humanPrompts > 0 ? computeArchetype(payload) : 'También dejaste huella.',
          value: totals.humanPrompts > 0 ? format(totals.humanPrompts) : format(payload.github?.totalContributions ?? 0),
          unit: totals.humanPrompts > 0 ? 'prompts humanos' : 'contribuciones GitHub',
          detail:
            totals.humanPrompts > 0
              ? `${format(dateRange.totalActiveDays)} días activos · ${format(dateRange.maxStreak)} días de racha.`
              : 'Contribuciones de la cuenta · no atribuidas a IA.',
          visualKind: 'summary',
          layout: 'poster',
          theme: 'lime',
        }
      : undefined;

  const editorial = local ? payload.editorial : undefined;
  const labels = { worst: 'Un prompt que salió mal', best: 'Un prompt que valió la pena', funniest: 'El momento más gracioso' };
  const moments = (['worst', 'best', 'funniest'] as const).flatMap(id => {
    const moment = editorial?.[id];
    return moment
      ? [
          {
            id,
            badge: id === 'worst' ? 'TOMA FALSA' : id === 'best' ? 'OBRA MAESTRA' : 'COMEDIA',
            label: labels[id],
            title: moment.title,
            value: '',
            unit: '',
            detail: moment.summary,
            editorial: true,
            visualKind: (id === 'worst' ? 'caos' : 'cinema-ticket') as StoryVisualKind,
            layout: id === 'worst' ? ('terminal' as const) : ('quote' as const),
          },
        ]
      : [];
  });

  const imported = (editorial?.stories ?? [])
    .flatMap(story => (story ? [story] : []))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const selected: WrappedStory[] = [];
  const seen = new Set<string>();
  const storyTypes = new Map<string, string>();
  for (const story of imported) {
    if (seen.has(story.id)) continue;
    seen.add(story.id);
    const definition = story.catalogId ? rewindCatalog[story.catalogId] : undefined;
    const catalogVisual = story.catalogId ? CATALOG_VISUALS[story.catalogId] : undefined;
    const id = `imported-${story.id}`;
    storyTypes.set(id, definition?.[0] ?? story.type);
    selected.push({
      id,
      catalogId: story.catalogId,
      badge: catalogVisual?.badge,
      label:
        story.confidence === 'interpretation'
          ? 'Interpretación de tu asistente'
          : story.evidenceConfidence === 'partial'
            ? 'Evidencia parcial'
            : story.evidenceConfidence === 'estimated'
              ? 'Estimación del asistente'
              : definition?.[1] ?? 'Historia del año',
      title: story.title,
      detail: story.body,
      value: '',
      unit: '',
      editorial: true,
      visualKind: catalogVisual?.visualKind ?? 'editorial',
      shareable: story.shareable,
      layout: catalogVisual?.layout ?? definition?.[3] ?? story.layout,
      art: definition?.[4],
      theme: story.theme ?? catalogVisual?.theme,
      roast: story.roast,
      caption: story.caption,
    });
  }

  const available = [...moments, ...selected, ...stories];
  const byId = new Map(available.map(story => [story.id, story]));
  const preferred = [...new Set(editorial?.recommendedStories)].flatMap(id => {
    const story = byId.get(id);
    if (!story) return [];
    byId.delete(id);
    return [story];
  });

  const closing = editorial?.closing;
  const finale: WrappedStory | undefined = closing && summaryStory
    ? {
        ...summaryStory,
        badge: 'CIERRE DE TEMPORADA',
        label: 'El cierre de tu asistente',
        title: closing.title,
        detail: closing.summary,
        editorial: true,
        shareable: false,
      }
    : closing
      ? {
          id: 'final',
          badge: 'CIERRE DE TEMPORADA',
          label: 'El cierre de tu asistente',
          title: closing.title,
          value: '',
          unit: '',
          detail: closing.summary,
          editorial: true,
          shareable: false,
          layout: 'badge',
          theme: 'lime',
          visualKind: 'editorial',
        }
      : summaryStory;

  const candidates = [...preferred, ...byId.values()];
  const perType = new Map<string, number>();
  const filtered = candidates.filter(story => {
    const type = storyTypes.get(story.id);
    if (!type) return true;
    const count = perType.get(type) ?? 0;
    perType.set(type, count + 1);
    return count < 4;
  });

  // Ensure core telemetry cards (prompts, hora, github) also appear in the curated deck
  // even when 49 imported editorial stories are present
  const coreIds = ['prompts', 'hora', 'github'];
  const curatedBase = filtered.slice(0, finale ? 17 : 18);
  const curatedIds = new Set(curatedBase.map(s => s.id));
  for (const cid of coreIds) {
    const coreCard = byId.get(cid);
    if (coreCard && !curatedIds.has(cid) && curatedBase.length >= 4) {
      curatedBase.splice(curatedBase.length - 1, 1, coreCard);
      curatedIds.add(cid);
    }
  }

  const usedCurated = new Set<string>();
  const usedAll = new Set<string>();
  const enrichedCurated = (finale ? [...curatedBase, finale] : curatedBase).map(s => ensureStoryRoast(s, payload, usedCurated));
  const enrichedAll = (finale ? [...candidates, finale] : candidates).map(s => ensureStoryRoast(s, payload, usedAll));

  return {
    curated: enrichedCurated,
    all: enrichedAll,
    payload,
    chapters,
    year,
  };
}

function rangeOrZero(n: number) {
  return format(n || 0);
}

function CardTelemetry({
  story,
  payload,
  chapters,
  summaryMood,
}: {
  story: WrappedStory;
  payload: WrappedPayload;
  chapters: Chapter[];
  summaryMood: 'pro' | 'chaos';
}) {
  const { totals, dateRange, hourlyPrompts, dowPrompts, platforms } = payload.pro;
  const peak = computePeakHour(hourlyPrompts);
  const night = computeNightPct(hourlyPrompts);
  const kind = story.visualKind;

  if (kind === 'prompts') {
    const envs = payload.environments?.length || 1;
    return (
      <div className="card-viz card-viz-prompts" aria-hidden="true">
        <div className="card-orb-ring" />
        <div className="card-chip-row">
          <span><b>{format(dateRange.totalActiveDays)}</b> días activos</span>
          <span><b>{format(dateRange.maxStreak)}d</b> mejor racha</span>
          <span><b>{format(totals.toolCalls)}</b> tools</span>
          <span><b>{envs}</b> {envs === 1 ? 'entorno' : 'entornos'}</span>
        </div>
      </div>
    );
  }

  if (kind === 'hora') {
    const maxHour = Math.max(...hourlyPrompts, 1);
    return (
      <div className="card-viz card-viz-bars" aria-hidden="true">
        <div className="card-bars-track">
          {hourlyPrompts.map((count, hour) => (
            <div key={hour} className={`card-bar-col${hour === peak ? ' is-peak' : ''}`}>
              <i style={{ height: `${Math.max(8, Math.round((count / maxHour) * 100))}%` }} />
            </div>
          ))}
        </div>
        <div className="card-bars-axis">
          <span>00h</span>
          <span>06h</span>
          <span>12h</span>
          <span>18h</span>
          <span>{night}% nocturno</span>
        </div>
      </div>
    );
  }

  if (kind === 'mes') {
    const maxMonth = Math.max(...chapters.map(c => c.prompts ?? 0), 1);
    const peakMonth = chapters.reduce<Chapter | undefined>((best, row) => ((row.prompts ?? 0) > (best?.prompts ?? 0) ? row : best), undefined);
    return (
      <div className="card-viz card-viz-bars" aria-hidden="true">
        <div className="card-bars-track is-12">
          {chapters.map(ch => {
            const val = ch.prompts ?? 0;
            const isPeak = peakMonth?.month === ch.month && val > 0;
            return (
              <div key={ch.month} className={`card-bar-col${isPeak ? ' is-peak' : ''}`}>
                <i style={{ height: `${Math.max(val > 0 ? 12 : 5, Math.round((val / maxMonth) * 100))}%` }} />
                <span>{monthLabel(ch.month).slice(0, 3)}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (kind === 'semana') {
    const maxDay = Math.max(...dowPrompts, 1);
    const peakDay = dowPrompts.indexOf(Math.max(...dowPrompts));
    return (
      <div className="card-viz card-viz-bars" aria-hidden="true">
        <div className="card-bars-track is-7">
          {dowPrompts.map((val, idx) => (
            <div key={idx} className={`card-bar-col${idx === peakDay ? ' is-peak' : ''}`}>
              <i style={{ height: `${Math.max(val > 0 ? 14 : 6, Math.round((val / maxDay) * 100))}%` }} />
              <span>{WEEKDAY_SHORT[idx]}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'asistente') {
    const sorted = Object.entries(platforms).sort((a, b) => b[1].prompts - a[1].prompts).slice(0, 4);
    const total = Math.max(totals.humanPrompts, 1);
    if (!sorted.length) {
      return (
        <div className="card-viz card-viz-prompts" aria-hidden="true">
          <div className="card-chip-row">
            <span><b>{format(totals.humanPrompts)}</b> prompts</span>
            <span><b>{format(totals.toolCalls)}</b> tools</span>
          </div>
        </div>
      );
    }
    return (
      <div className="card-viz card-viz-stack" aria-hidden="true">
        {sorted.map(([name, stats], i) => {
          const pct = Math.max(4, Math.round((stats.prompts / total) * 100));
          return (
            <div key={name} className={`card-stack-row${i === 0 ? ' is-lead' : ''}`}>
              <div className="card-stack-meta">
                <span>{name}</span>
                <b>{format(stats.prompts)} · {pct}%</b>
              </div>
              <div className="card-stack-bar"><i style={{ width: `${pct}%` }} /></div>
            </div>
          );
        })}
      </div>
    );
  }

  if (kind === 'caos') {
    const errs = totals.errorSteps + totals.statusErrorSteps;
    const phrase = payload.chaos?.catchphrases[0];
    return (
      <div className="card-viz card-viz-terminal" aria-hidden="true">
        <div className="card-term-chrome"><i /><i /><i /><span>stderr.log</span></div>
        <div className="card-term-lines">
          <div><span>$ errors</span><b>{format(errs)}</b></div>
          <div><span>$ tool_calls</span><b>{format(totals.toolCalls)}</b></div>
          <div><span>$ night_shift</span><b>{night}% (18h–06h)</b></div>
          {phrase && <div><span>$ mantra</span><b>«{phrase.label}» ×{phrase.count}</b></div>}
        </div>
      </div>
    );
  }

  if (kind === 'github' && payload.github) {
    const gh = payload.github;
    const isPublic = gh.mode === 'public';
    const cells = 42;
    const activeSet = new Set(gh.activeDates ?? []);
    const filled = Math.min(cells, Math.max(3, Math.round((gh.activeDays / 365) * cells)));
    return (
      <div className="card-viz card-viz-github" aria-hidden="true">
        <div className="card-gh-grid">
          {Array.from({ length: cells }, (_, i) => {
            const level = activeSet.size > 0
              ? (i % 3 === 0 || i < filled ? ((i * 7 + gh.activeDays) % 4) + 1 : 0)
              : (i < filled ? ((i * 5 + gh.totalContributions) % 4) + 1 : 0);
            return <i key={i} className={`gh-lv-${level}`} />;
          })}
        </div>
        <div className="card-chip-row">
          <span><b>@{gh.login}</b></span>
          <span><b>{format(gh.activeDays)}</b> días</span>
          {!isPublic && <span><b>{format(gh.commits)}</b> commits</span>}
          {!isPublic && <span><b>{format(gh.pullRequests)}</b> PRs</span>}
        </div>
      </div>
    );
  }

  if (kind === 'rpg-sheet') {
    const nightScore = Math.min(99, Math.max(15, night + 20));
    const persistScore = Math.min(99, Math.max(20, dateRange.maxStreak * 12));
    const toolScore = Math.min(99, Math.max(25, Math.round(Math.log10(Math.max(10, totals.toolCalls)) * 24)));
    const chaosScore = Math.min(99, Math.max(12, (totals.errorSteps + totals.statusErrorSteps) * 4));
    const stats = [
      ['NOCTURNIDAD', nightScore],
      ['PERSISTENCIA', persistScore],
      ['TOOL-FU', toolScore],
      ['CAOS', chaosScore],
    ] as const;
    return (
      <div className="card-viz card-viz-rpg" aria-hidden="true">
        {stats.map(([lbl, val]) => (
          <div key={lbl} className="card-stack-row">
            <div className="card-stack-meta">
              <span>{lbl}</span>
              <b>{val}/99</b>
            </div>
            <div className="card-stack-bar"><i style={{ width: `${val}%` }} /></div>
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'versus') {
    const errs = totals.errorSteps + totals.statusErrorSteps;
    const isAi = story.catalogId === 'ai-argument' || story.catalogId === 'overengineering';
    return (
      <div className="card-viz card-viz-versus" aria-hidden="true">
        <div>
          <span>{isAi ? 'HUMANO' : 'ANTES'}</span>
          <strong>{isAi ? `${format(totals.humanPrompts)} prompts` : `${format(errs)} fallos`}</strong>
        </div>
        <em>VS</em>
        <div>
          <span>{isAi ? 'IA / PASOS' : 'DESPUÉS'}</span>
          <strong>{isAi ? `${format(totals.totalSteps)} pasos` : `${format(totals.toolCalls)} tools`}</strong>
        </div>
      </div>
    );
  }

  if (kind === 'timeline-arc') {
    const steps = [
      ['INICIO', dateRange.firstDate || '—'],
      ['RACHA', `${format(dateRange.maxStreak)}d`],
      ['ACTIVOS', `${format(dateRange.totalActiveDays)}d`],
    ];
    return (
      <div className="card-viz card-viz-timeline" aria-hidden="true">
        <div className="card-timeline-track">
          {steps.map(([lbl, val]) => (
            <div key={lbl} className="card-timeline-node">
              <i />
              <span>{lbl}</span>
              <b>{val}</b>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'token-cloud') {
    const phrases = (payload.chaos?.catchphrases ?? []).slice(0, 3).map(p => `«${p.label}» ×${p.count}`);
    const langs = Object.entries(platforms).slice(0, 3).map(([k, v]) => `${k} · ${format(v.prompts)}`);
    const chips = phrases.length > 0 ? phrases : langs.length > 0 ? langs : [`${format(totals.userWords)} palabras`, `${format(totals.humanPrompts)} prompts`];
    return (
      <div className="card-viz card-viz-tokens" aria-hidden="true">
        <div className="card-chip-row">
          {chips.map(chip => <span key={chip}><b>{chip}</b></span>)}
        </div>
      </div>
    );
  }

  if (kind === 'cinema-ticket') {
    return (
      <div className="card-viz card-viz-ticket" aria-hidden="true">
        <div className="card-ticket-row">
          <span>EDICIÓN {payload.coverage?.year || new Date().getFullYear()}</span>
          <span>●</span>
          <span>{story.badge ?? 'SELECCIÓN OFICIAL'}</span>
        </div>
        <div className="card-chip-row">
          <span><b>{format(totals.humanPrompts)}</b> prompts</span>
          <span><b>{format(dateRange.totalActiveDays)}</b> días</span>
          <span><b>{format(totals.toolCalls)}</b> tools</span>
        </div>
      </div>
    );
  }

  if (kind === 'summary') {
    const phrase = payload.chaos?.catchphrases[0];
    const topPlatform = Object.entries(platforms).sort((a, b) => b[1].prompts - a[1].prompts)[0]?.[0];
    const items = summaryMood === 'pro'
      ? [
          [format(totals.humanPrompts), 'prompts humanos'],
          [format(totals.toolCalls), 'tool calls'],
          [`${rangeOrZero(dateRange.maxStreak)}d`, 'mejor racha'],
          [`${String(peak).padStart(2, '0')}:00`, 'hora pico'],
        ]
      : [
          [format(totals.errorSteps + totals.statusErrorSteps), 'errores en logs'],
          [format(totals.toolCalls), 'tool calls'],
          [phrase ? `${phrase.count}×` : `${dateRange.totalActiveDays}d`, phrase ? `«${phrase.label}»` : 'días activos'],
          [`${night}%`, 'nocturno'],
        ];
    return (
      <div className="card-viz card-viz-summary" aria-hidden="true">
        <div className="card-summary-grid">
          {items.map(([val, lbl]) => (
            <div key={lbl}>
              <strong>{val}</strong>
              <span>{lbl}</span>
            </div>
          ))}
        </div>
        {topPlatform && <p className="card-summary-foot">Copiloto principal: <b>{topPlatform}</b> · {dateRange.firstDate || '—'} → {dateRange.lastDate || '—'}</p>}
      </div>
    );
  }

  return (
    <div className="story-art-stage">
      <RewindArt kind={storyArt(story)} />
    </div>
  );
}

const STICKER_PLACEMENTS = ['header-right', 'detail-right', 'viz-side', 'detail-left'] as const;
type StickerPlacement = (typeof STICKER_PLACEMENTS)[number];

function getStickerPlacement(story: WrappedStory, index: number, roastLine?: string): {
  placement: StickerPlacement;
  size: 'sm' | 'md' | 'lg';
  tilt: string;
} {
  const textLen = story.title.length + story.detail.length + (roastLine?.length ?? 0);
  const size: 'sm' | 'md' | 'lg' = textLen < 140 ? 'lg' : textLen < 220 ? 'md' : 'sm';
  const placement = STICKER_PLACEMENTS[(index + (story.title.length % 4)) % STICKER_PLACEMENTS.length];
  const tilts = ['-4deg', '3.5deg', '-2.5deg', '4.5deg'];
  const tilt = tilts[(index + story.id.length) % tilts.length];
  return { placement, size, tilt };
}

function StoryCardSurface({
  story,
  index,
  total,
  payload,
  chapters,
  year,
  alias,
  isDemo,
  roastLine,
  summaryMood,
  formatMode,
  cardRef,
  exportMode = false,
}: {
  story: WrappedStory;
  index: number;
  total: number;
  payload: WrappedPayload;
  chapters: Chapter[];
  year: number;
  alias: string;
  isDemo: boolean;
  roastLine?: string;
  summaryMood: 'pro' | 'chaos';
  formatMode?: CardFormat;
  cardRef?: React.RefObject<HTMLElement | null>;
  exportMode?: boolean;
}) {
  const theme = storyTheme(story);
  const layout = story.layout ?? 'poster';
  const kind = story.visualKind ?? 'default';
  const sticker = getMemeSticker(story.catalogId ?? story.id, index);
  const { placement: rawPlacement, size, tilt } = getStickerPlacement(story, index, roastLine);
  const placement = exportMode && rawPlacement === 'header-right' ? 'detail-right' : rawPlacement;
  const displayTitle =
    kind === 'summary' && summaryMood === 'chaos'
      ? payload.chaos?.catchphrases[0]
        ? `«${payload.chaos.catchphrases[0].label}» y seguimos.`
        : 'Compilar. Fallar. Repetir.'
      : story.title;

  const stickerEl = (
    <img
      src={sticker.src}
      alt=""
      className={`card-meme-sticker sticker-size-${size} sticker-pos-${placement}`}
      style={{ '--sticker-tilt': tilt } as React.CSSProperties}
      aria-hidden="true"
    />
  );

  const headlineEl = (
    <div className="story-headline">
      {story.badge && <span className="story-badge-pill">{story.badge}</span>}
      {story.value && kind !== 'summary' && (
        <div className="story-stat">
          <strong>{story.value}</strong>
          <p>{story.unit}</p>
        </div>
      )}
      <h3>{displayTitle}</h3>
    </div>
  );

  const vizEl = <CardTelemetry story={story} payload={payload} chapters={chapters} summaryMood={summaryMood} />;

  const detailEl = (
    <p className="story-detail">
      {story.detail}
      {roastLine && <span className="story-punchline"> {roastLine}</span>}
    </p>
  );

  return (
    <article
      ref={cardRef}
      className={`result-story result-story-${story.id} rewind-theme-${theme} rewind-layout-${layout} card-kind-${kind}${exportMode && formatMode ? ` is-export-card is-format-${formatMode}` : ''}`}
    >
      <div className="card-mesh-bg" aria-hidden="true" />
      <div className="card-glare" aria-hidden="true" />
      {!exportMode && (
        <div className="card-3d-emblem" aria-hidden="true">
          <div className="card-3d-plane is-back" />
          <div className="card-3d-plane is-mid" />
          <div className="card-3d-ring" />
        </div>
      )}
      <div className="story-top-row">
        <p className="story-label">
          <span>{story.label}</span>
          <span>{exportMode ? (isDemo ? 'DEMO' : `@${alias || 'builder'}`) : `${index + 1}/${total}`}</span>
        </p>
      </div>

      <div className="story-center">
        {placement === 'header-right' ? (
          <div className="story-slot-split is-header-split">
            {headlineEl}
            {stickerEl}
          </div>
        ) : headlineEl}

        {placement === 'viz-side' ? (
          <div className="story-slot-split is-viz-split">
            {vizEl}
            {stickerEl}
          </div>
        ) : vizEl}

        {placement === 'detail-left' || placement === 'detail-right' ? (
          <div className={`story-slot-split is-detail-split${placement === 'detail-left' ? ' is-sticker-first' : ''}`}>
            {placement === 'detail-left' && stickerEl}
            {detailEl}
            {placement === 'detail-right' && stickerEl}
          </div>
        ) : detailEl}
      </div>

      <div className="story-footer-row">
        <span className="story-signature">AI WRAPPED · {year}</span>
        <span className="story-repo-tag">{GITHUB_REPO_URL.replace(/^https?:\/\//, '')}</span>
      </div>
    </article>
  );
}

export function WrappedStories({
  collection,
  showStudio,
  guided = false,
  alias: initialAlias = 'builder',
  isDemo = false,
  local = true,
  onShare,
}: {
  collection: StoryCollection;
  showStudio: boolean;
  guided?: boolean;
  alias?: string;
  isDemo?: boolean;
  local?: boolean;
  onShare?: (story: WrappedStory) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const stories = showAll ? collection.all : collection.curated;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pausedByHover, setPausedByHover] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [summaryMood, setSummaryMood] = useState<'pro' | 'chaos'>('pro');
  const [exportFormat, setExportFormat] = useState<CardFormat>('story');
  const [alias, setAlias] = useState(initialAlias);
  const [busy, setBusy] = useState(false);
  const [exportMsg, setExportMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [prepared, setPrepared] = useState<{ data: string; key: string; file?: File }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const exportNodeRef = useRef<HTMLElement>(null);
  const startX = useRef<number | null>(null);
  const [audio, setAudio] = useState<AudioContext>();

  const safeIndex = Math.min(index, Math.max(0, stories.length - 1));
  const story = stories[safeIndex];
  const roastLine = story?.roast?.spicy;

  useEffect(() => {
    setAlias(initialAlias);
  }, [initialAlias]);

  useEffect(() => {
    if (!playing || pausedByHover) return;
    const timer = window.setTimeout(() => {
      if (safeIndex + 1 < stories.length) setIndex(safeIndex + 1);
      else setPlaying(false);
    }, STORY_DURATION);
    return () => window.clearTimeout(timer);
  }, [playing, pausedByHover, safeIndex, stories.length]);

  useEffect(() => {
    if (!audio) return;
    const now = audio.currentTime;
    const tones = [0, 4, 7, 12].map((offset, i) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = now + i * 0.15;
      oscillator.type = 'sine';
      oscillator.frequency.value = 220 * Math.pow(2, (offset + (safeIndex % 5)) / 12);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.29);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.3);
      return oscillator;
    });
    return () => tones.forEach(tone => tone.disconnect());
  }, [audio, safeIndex]);

  function step(offset: number) {
    setExportMsg('');
    setIndex(current => Math.min(stories.length - 1, Math.max(0, current + offset)));
  }

  function toggleAudio() {
    if (audio) {
      setAudio(undefined);
    } else if (typeof AudioContext !== 'undefined') {
      const context = new AudioContext();
      void context.resume();
      setAudio(context);
    }
  }

  useEffect(
    () => () => {
      if (audio && audio.state !== 'closed') void audio.close();
    },
    [audio]
  );

  useEffect(() => {
    if (expanded) dialog.current?.showModal();
  }, [expanded]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 10;
    const ry = (px - 0.5) * 12;
    stageRef.current.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    stageRef.current.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    stageRef.current.style.setProperty('--gx', `${Math.round(px * 100)}%`);
    stageRef.current.style.setProperty('--gy', `${Math.round(py * 100)}%`);
  }

  function handlePointerLeave() {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--rx', '0deg');
    stageRef.current.style.setProperty('--ry', '0deg');
    stageRef.current.style.setProperty('--gx', '50%');
    stageRef.current.style.setProperty('--gy', '25%');
  }

  const shareText = useMemo(() => {
    if (!story) return '';
    return `${story.caption ?? `${story.title} ${story.value ? `${story.value} ${story.unit}.` : story.detail}`} ¿Cómo fue tu año con IA? #AIWrapped`;
  }, [story]);

  const shareUrl =
    !local && !isDemo && typeof window !== 'undefined' && !['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
      ? window.location.href
      : GITHUB_REPO_URL;

  const fmt = CARD_FORMATS[exportFormat];
  const exportKey = JSON.stringify([exportFormat, story?.id, summaryMood, alias]);
  const filename = `ai-wrapped-${collection.year}-${exportFormat}-${story?.id ?? 'card'}.png`;

  async function renderPngDataUrl() {
    if (!exportNodeRef.current) return null;
    await document.fonts.ready;
    return domToPng(exportNodeRef.current, {
      scale: fmt.scale,
      width: fmt.width,
      height: fmt.height,
      backgroundColor: '#111118',
      style: { transform: 'none' },
    });
  }

  async function exportCard(share = false) {
    if (!story || story.shareable === false) return;
    if (share && prepared?.key === exportKey && prepared.file && navigator.canShare?.({ files: [prepared.file] })) {
      try {
        await navigator.share({ files: [prepared.file], title: story.title });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        triggerDownload(prepared.data, filename);
        setExportMsg('PNG descargado. Adjúntalo a tu publicación.');
      }
      return;
    }
    if (!exportNodeRef.current || busy) return;
    setBusy(true);
    setExportMsg('');
    try {
      const data = await renderPngDataUrl();
      if (!data) return;
      if (share) {
        const blob = await (await fetch(data)).blob();
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          setPrepared({ data, file, key: exportKey });
          setExportMsg('Imagen lista. Pulsa Compartir PNG para elegir una aplicación.');
          return;
        }
      }
      triggerDownload(data, filename);
      setExportMsg('PNG descargado en alta resolución. Listo para compartir.');
    } catch {
      setExportMsg('No se pudo generar el PNG. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function copyImageToClipboard() {
    if (!story || story.shareable === false || busy) return;
    setBusy(true);
    setExportMsg('');
    try {
      const data = await renderPngDataUrl();
      if (!data) return;
      const blob = await (await fetch(data)).blob();
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedImage(true);
        setExportMsg('Imagen copiada al portapapeles. Pégala directo en X, Discord o Slack.');
        setTimeout(() => setCopiedImage(false), 2500);
      } else {
        triggerDownload(data, filename);
        setExportMsg('Tu navegador no permite copiar imágenes; descargamos el PNG.');
      }
    } catch {
      setExportMsg('No se pudo copiar la imagen. Usa Descargar tarjeta.');
    } finally {
      setBusy(false);
    }
  }

  function triggerDownload(data: string, name: string) {
    const link = document.createElement('a');
    link.download = name;
    link.href = data;
    link.click();
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      setExportMsg('Texto copiado. Pégalo junto a tu tarjeta.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setExportMsg('No se pudo copiar al portapapeles.');
    }
  }

  if (!story) return null;

  const hasSummaryToggle = story.visualKind === 'summary' && collection.payload.pro.totals.humanPrompts > 0;

  const player = (
    <div
      className="story-carousel"
      onMouseEnter={() => setPausedByHover(true)}
      onMouseLeave={() => setPausedByHover(false)}
      onFocus={() => setPausedByHover(true)}
      onBlur={() => setPausedByHover(false)}
      onKeyDown={event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          step(event.key === 'ArrowRight' ? 1 : -1);
        }
      }}
    >
      {collection.all.length > collection.curated.length && (
        <div className="story-toolbar">
          <label className="rewind-roast-option">
            Colección
            <select
              className="field"
              value={Number(showAll)}
              onChange={event => {
                setShowAll(event.target.value === '1');
                setIndex(0);
                setPlaying(false);
              }}
            >
              <option value="0">Selección · {collection.curated.length}</option>
              <option value="1">Todas · {collection.all.length}</option>
            </select>
          </label>
        </div>
      )}

      <div className="story-progress" role="group" aria-label="Elegir Story">
        {stories.map((item, position) => (
          <button
            key={item.id}
            type="button"
            aria-current={position === safeIndex ? 'step' : undefined}
            aria-label={`Story ${position + 1}: ${item.label}`}
            onClick={() => {
              setExportMsg('');
              setIndex(position);
            }}
          >
            {playing && !pausedByHover && position === safeIndex && (
              <span className="rewind-progress-fill" aria-hidden="true" style={{ animationDuration: `${STORY_DURATION}ms` }} />
            )}
          </button>
        ))}
      </div>

      <p className="sr-only" role="status">
        Story {safeIndex + 1} de {stories.length}: {story.title}
      </p>

      <div
        ref={stageRef}
        className="result-story-stage"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onTouchStart={event => {
          startX.current = event.touches[0].clientX;
        }}
        onTouchEnd={event => {
          if (startX.current === null) return;
          const distance = event.changedTouches[0].clientX - startX.current;
          if (Math.abs(distance) >= 50) step(distance < 0 ? 1 : -1);
          startX.current = null;
        }}
      >
        <StoryCardSurface
          key={story.id}
          story={story}
          index={safeIndex}
          total={stories.length}
          payload={collection.payload}
          chapters={collection.chapters}
          year={collection.year}
          alias={alias}
          isDemo={isDemo}
          roastLine={roastLine}
          summaryMood={summaryMood}
        />
      </div>

      <div className="story-navigation">
        <button type="button" className="secondary-action" disabled={safeIndex === 0} onClick={() => step(-1)}>
          <ArrowLeft size={16} aria-hidden="true" /> Anterior
        </button>
        <div className="story-transport">
          <button type="button" onClick={() => { setIndex(0); setPlaying(false); }} title="Reiniciar">
            <RotateCcw size={14} aria-hidden="true" /> Reiniciar
          </button>
          <button
            type="button"
            aria-pressed={playing}
            onClick={() => {
              if (safeIndex === stories.length - 1 && !playing) setIndex(0);
              setPlaying(!playing);
            }}
          >
            {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {playing ? 'Pausar' : 'Reproducir'}
          </button>
          <button type="button" aria-pressed={Boolean(audio)} onClick={toggleAudio}>
            {audio ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
            {audio ? 'Silenciar' : 'Sonido'}
          </button>
          {!expanded && (
            <button type="button" onClick={() => setExpanded(true)}>
              <Maximize size={14} aria-hidden="true" /> Ampliar
            </button>
          )}
        </div>
        <button type="button" className="secondary-action" disabled={safeIndex === stories.length - 1} onClick={() => step(1)}>
          Siguiente <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      {showStudio && (
        <div className="card-share-dock">
          {story.editorial && (
            <p className="story-review-note">
              <ShieldCheck size={14} aria-hidden="true" />{' '}
              {story.shareable === false
                ? 'Tu asistente marcó esta historia como privada.'
                : 'Resumen escrito por tu asistente. Revísalo antes de compartirlo.'}
            </p>
          )}

          <div className="card-share-controls">
            {hasSummaryToggle && (
              <div className="segmented" role="group" aria-label="Estilo de resumen">
                <button type="button" aria-pressed={summaryMood === 'pro'} onClick={() => setSummaryMood('pro')}>
                  ↗ Modo Pro
                </button>
                <button type="button" aria-pressed={summaryMood === 'chaos'} onClick={() => setSummaryMood('chaos')}>
                  ✳ Modo Caos
                </button>
              </div>
            )}

            <div className="segmented" role="group" aria-label="Formato de descarga">
              {(Object.entries(CARD_FORMATS) as Array<[CardFormat, (typeof CARD_FORMATS)[CardFormat]]>).map(([key, item]) => (
                <button key={key} type="button" aria-pressed={exportFormat === key} onClick={() => setExportFormat(key)}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card-share-actions">
            <button
              type="button"
              className="primary-action"
              disabled={busy || story.shareable === false}
              onClick={() => void exportCard(false)}
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} aria-hidden="true" />}
              {busy ? 'Generando PNG…' : `Descargar tarjeta (${fmt.caption.split(' · ')[0]})`}
            </button>
            <button
              type="button"
              className="secondary-action"
              disabled={busy || story.shareable === false}
              onClick={() => void copyImageToClipboard()}
            >
              {copiedImage ? <Check size={15} aria-hidden="true" /> : <ImageIcon size={15} aria-hidden="true" />}
              {copiedImage ? 'Imagen copiada' : 'Copiar imagen'}
            </button>
            <button
              type="button"
              className="secondary-action"
              disabled={busy || story.shareable === false}
              onClick={() => void exportCard(true)}
            >
              <Share2 size={15} aria-hidden="true" />
              {prepared?.key === exportKey ? 'Compartir PNG' : 'Compartir'}
            </button>
            <button type="button" className="text-action" disabled={story.shareable === false} onClick={() => void copyCaption()}>
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} Copiar texto
            </button>
            {story.shareable !== false && (
              <a
                className="text-action"
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
              >
                Abrir X <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}
            {onShare && (
              <button
                type="button"
                className="text-action"
                disabled={story.shareable === false}
                onClick={() => {
                  setPlaying(false);
                  dialog.current?.close();
                  if (expanded) requestAnimationFrame(() => onShare(story));
                  else onShare(story);
                }}
              >
                <Sparkles size={14} aria-hidden="true" /> Editar en póster
              </button>
            )}
          </div>

          <div className="card-share-meta">
            <label className="card-alias-inline">
              <span>Alias:</span>
              <input
                className="field"
                maxLength={24}
                value={alias}
                onChange={e => setAlias(e.target.value.replace(/[^\p{L}\p{N}._-]/gu, ''))}
                aria-label="Tu alias en la tarjeta"
              />
            </label>
            <span className="card-export-hint">Sin prompts privados ni rutas locales en el PNG.</span>
          </div>

          {exportMsg && (
            <p role="status" aria-live="polite" className="export-status">
              {exportMsg}
            </p>
          )}
        </div>
      )}

      {showStudio && (
        <div className="card-export-stage" aria-hidden="true">
          <div style={{ width: fmt.width, height: fmt.height }}>
            <StoryCardSurface
              cardRef={exportNodeRef}
              story={story}
              index={safeIndex}
              total={stories.length}
              payload={collection.payload}
              chapters={collection.chapters}
              year={collection.year}
              alias={alias}
              isDemo={isDemo}
              roastLine={roastLine}
              summaryMood={summaryMood}
              formatMode={exportFormat}
              exportMode
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <section className="result-stories" id="lectura" tabIndex={-1} aria-labelledby="result-stories-heading">
      <div className="story-editorial">
        <div>
          {guided && <p className="eyebrow">TU REWIND EN TARJETAS</p>}
          <h2 id="result-stories-heading">El año en Stories.</h2>
        </div>
      </div>
      {expanded ? (
        <dialog ref={dialog} className="rewind-dialog" aria-label="Reproductor de Stories" onClose={() => setExpanded(false)}>
          <button type="button" className="secondary-action rewind-close" onClick={() => dialog.current?.close()}>
            Cerrar
          </button>
          {player}
        </dialog>
      ) : (
        player
      )}
    </section>
  );
}
