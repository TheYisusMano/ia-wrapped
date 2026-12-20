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
import { useI18n } from '@/components/i18n-provider';
import { trackEvent } from '@/lib/analytics';
import { fmtNumber, pick, translateArchetype, WEEKDAY_LONG, type Locale } from '@/lib/i18n';
import { RewindArt } from './rewind-art';
import { monthLabel, type Chapter } from './wrapped-chapters';
import { getMemeSticker } from '@/lib/meme-library';
import { buildShareUrl, GITHUB_REPO_URL } from '@/lib/utils';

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

const CATALOG_BADGE_EN: Partial<Record<RewindCatalogId, string>> = {
  personality: 'DEV ARCHETYPE',
  'tech-age': 'TECH AGE',
  'ai-soulmate': 'IDEAL MATCH',
  'love-language': 'LOVE LANGUAGE',
  'tech-zodiac': 'DEV HOROSCOPE',
  perfectionism: 'POLISH MODE',
  collaboration: 'CO-PILOTING',
  evolution: 'EVOLUTION',
  'alter-ego': 'ALTER EGO',
  rpg: 'RPG SHEET',
  'best-prompt': 'GOLDEN PROMPT',
  'worst-prompt': 'LIVE DISASTER',
  'weirdest-prompt': 'X-FILE',
  'favorite-word': 'KEYWORD',
  'favorite-model': 'STAR MODEL',
  'longest-conversation': 'ENDLESS THREAD',
  'ai-argument': 'AI DEBATE',
  'survival-phrase': 'CATCHPHRASE',
  'recurring-problem': 'DÉJÀ VU',
  'genius-moment': 'SPARK',
  'peak-hour': 'PEAK HOUR',
  weekday: 'POWER DAY',
  'peak-month': 'RECORD MONTH',
  'ghost-month': 'GHOST MONTH',
  marathon: 'MARATHON',
  midnight: 'NIGHT SHIFT',
  streak: 'ACTIVE STREAK',
  'peak-day': 'DAILY PEAK',
  weekend: 'WEEKEND',
  'activity-universe': 'ANNUAL MAP',
  'star-repository': 'STAR REPO',
  'star-journey': 'STAR ROUTE',
  language: 'TOP STACK',
  'peak-commit-month': 'COMMIT MONTH',
  'quiet-commit-month': 'GIT PAUSE',
  'funny-commit': 'MEME COMMIT',
  collaborator: 'GIT DUO',
  'open-source': 'OPEN SOURCE',
  'ghost-repository': 'FORGOTTEN REPO',
  'pull-request': 'PR OF THE YEAR',
  'toxic-bug': 'TOXIC BUG',
  debugging: 'POSTMORTEM',
  'canon-event': 'CANON EVENT',
  villain: 'FINAL BOSS',
  redemption: 'REDEMPTION',
  'rabbit-hole': 'RABBIT HOLE',
  overengineering: 'OVERENGINEERING',
  'parallel-universe': 'MULTIVERSE',
  movie: 'NOW PLAYING',
  prediction: 'ORACLE',
};

const CATALOG_BADGE_PT: Partial<Record<RewindCatalogId, string>> = {
  personality: 'ARQUÉTIPO DEV',
  'tech-age': 'IDADE TECH',
  'ai-soulmate': 'MATCH IDEAL',
  'love-language': 'LINGUAGEM DE AMOR',
  'tech-zodiac': 'HORÓSCOPO DEV',
  perfectionism: 'MODO POLIMENTO',
  collaboration: 'CO-PILOTAGEM',
  evolution: 'EVOLUÇÃO',
  'alter-ego': 'ALTER EGO',
  rpg: 'FICHA RPG',
  'best-prompt': 'PROMPT DE OURO',
  'worst-prompt': 'DESASTRE AO VIVO',
  'weirdest-prompt': 'ARQUIVO X',
  'favorite-word': 'PALAVRA-CHAVE',
  'favorite-model': 'MODELO ESTRELA',
  'longest-conversation': 'TÓPICO INFINITO',
  'ai-argument': 'DEBATE COM IA',
  'survival-phrase': 'REFRÃO',
  'recurring-problem': 'DÉJÀ VU',
  'genius-moment': 'ESTALO',
  'peak-hour': 'HORA DE PICO',
  weekday: 'DIA REI',
  'peak-month': 'MÊS RECORDE',
  'ghost-month': 'MÊS FANTASMA',
  marathon: 'MARATONA',
  midnight: 'TURNO NOTURNO',
  streak: 'SEQUÊNCIA ATIVA',
  'peak-day': 'PICO DIÁRIO',
  weekend: 'FIM DE SEMANA',
  'activity-universe': 'MAPA ANUAL',
  'star-repository': 'REPO ESTRELA',
  'star-journey': 'ROTA ESTELAR',
  language: 'STACK DOMINANTE',
  'peak-commit-month': 'MÊS DE COMMITS',
  'quiet-commit-month': 'PAUSA GIT',
  'funny-commit': 'COMMIT MEME',
  collaborator: 'DUPLA GIT',
  'open-source': 'OPEN SOURCE',
  'ghost-repository': 'REPO ESQUECIDO',
  'pull-request': 'PR DO ANO',
  'toxic-bug': 'BUG TÓXICO',
  debugging: 'POSTMORTEM',
  'canon-event': 'EVENTO CANÔNICO',
  villain: 'CHEFÃO FINAL',
  redemption: 'REDENÇÃO',
  'rabbit-hole': 'RABBIT HOLE',
  overengineering: 'OVERENGINEERING',
  'parallel-universe': 'MULTIVERSO',
  movie: 'EM CARTAZ',
  prediction: 'ORÁCULO',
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
const formatNum = (value: number, locale: Locale = 'es') => fmtNumber(value, locale);
const WEEKDAY_SHORT_BY_LOCALE: Record<Locale, readonly string[]> = {
  es: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  pt: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'],
};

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

function buildRoastContext(payload: WrappedPayload, locale: Locale): RoastContext {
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
    topPlatform: favPlatform?.[0] ?? (locale === 'en' ? 'your copilot' : locale === 'pt' ? 'seu copiloto' : 'tu copiloto'),
    topPlatformPrompts: favPlatform?.[1].prompts ?? 0,
    topModel: favModel?.[0] ?? (locale === 'en' ? "today's model" : locale === 'pt' ? 'o modelo da vez' : 'el modelo de turno'),
    errors: totals.errorSteps + totals.statusErrorSteps,
    toolCalls: totals.toolCalls,
    longestSteps,
    ghContrib: payload.github?.totalContributions ?? 0,
    phrase: payload.chaos?.catchphrases[0]?.label ?? (locale === 'en' ? 'fix this' : locale === 'pt' ? 'conserta isso' : 'arregla esto'),
    year: payload.coverage?.year || Number(dateRange.lastDate?.slice(0, 4)) || new Date().getFullYear(),
  };
}

function buildMetricRoast(story: WrappedStory, ctx: RoastContext, locale: Locale): Partial<StoryRoast> | undefined {
  const hourStr = `${String(ctx.peakHour).padStart(2, '0')}:00`;
  const f = (n: number) => formatNum(n, locale);
  if (locale === 'en') {
    const byIdEn: Record<string, StoryRoast> = {
      prompts: {
        friendly: `${f(ctx.prompts)} prompts across ${f(ctx.activeDays)} days: you and your keyboard are officially committed.`,
        spicy: `${f(ctx.prompts)} times you opened the chat before opening the docs.`,
        savage: `${f(ctx.prompts)} prompts later and you still claim you "only asked AI for a tiny nudge."`,
      },
      hora: {
        friendly: `At ${hourStr}, your brain and ${ctx.topPlatform} signed a productivity treaty.`,
        spicy: `${hourStr} and ${ctx.nightPct}% night activity: business hours are purely decorative.`,
        savage: `${ctx.nightPct}% of your prompts fired after hours; your pillow has officially resigned.`,
      },
      racha: {
        friendly: `${f(ctx.streak)} days straight without skipping a prompt. Daily-commit discipline.`,
        spicy: `${f(ctx.streak)} days in a row talking to a machine before humans.`,
        savage: `A ${f(ctx.streak)}-day streak and zero days spent touching grass. Impressive and slightly concerning.`,
      },
      mes: {
        friendly: `In your peak month there was no chill — just espresso and endless context windows.`,
        spicy: `That single month held more prompts than all your January resolutions combined.`,
        savage: `You burned through tokens that month like the Pro tier was unlimited and the deadline was yesterday.`,
      },
      asistente: {
        friendly: `${ctx.topPlatform} earned overtime pay with ${f(ctx.topPlatformPrompts)} prompts from you.`,
        spicy: `You texted ${ctx.topPlatform} more than your friend group all ${ctx.year}.`,
        savage: `${ctx.topPlatform} knows more about your emotional bugs than your therapist.`,
      },
      caos: {
        friendly: `${f(ctx.errors)} logged errors: every stack trace builds character.`,
        spicy: `“${ctx.phrase}” showed up so often it deserves its own keyboard shortcut.`,
        savage: `${f(ctx.errors)} tumbles in the logs and you still swear “it compiled on localhost.”`,
      },
      github: {
        friendly: `${f(ctx.ghContrib)} green squares on GitHub: at least the contribution graph flexes discipline.`,
        spicy: `${f(ctx.ghContrib)} contributions — half of them probably “fix typo” at midnight.`,
        savage: `${f(ctx.ghContrib)} GitHub events; too bad Git doesn’t graph panic “git reset --hard” commands.`,
      },
      semana: {
        friendly: `That weekday was your official “today the deploy ships” day.`,
        spicy: `That day carried every task you kicked down the road all week.`,
        savage: `One single day carrying a whole week’s velocity, just like college group projects.`,
      },
      sesiones: {
        friendly: `Every fresh thread was a hopeful “let’s start clean this time.”`,
        spicy: `You opened so many threads because even you refused to read the previous context.`,
        savage: `Opening a brand-new chat to flee the wreckage of the last chat counts as system design.`,
      },
      herramientas: {
        friendly: `${f(ctx.toolCalls)} tool calls: your AI didn’t just chat, it shipped commands.`,
        spicy: `${f(ctx.toolCalls)} tool calls while you stared heroically at the terminal scroll.`,
        savage: `${f(ctx.toolCalls)} tool calls executed while you called it “human-in-the-loop supervision.”`,
      },
      'longest-conversation': {
        friendly: `${f(ctx.longestSteps)} steps in one session: the textbook definition of “it’s just a quick tweak.”`,
        spicy: `${f(ctx.longestSteps)} steps rather than admitting at step 4 you should have started over.`,
        savage: `${f(ctx.longestSteps)} steps in a single thread: that’s no longer debugging, that’s Stockholm syndrome.`,
      },
      weekend: {
        friendly: `${f(ctx.weekendPrompts)} weekend prompts (${ctx.weekendPct}%): code doesn’t check the calendar.`,
        spicy: `${ctx.weekendPct}% of your prompts landed on the weekend. Rest is an urban legend.`,
        savage: `Shipping prompts Saturday and Sunday (${ctx.weekendPct}%): your friends went outside, you pushed to prod.`,
      },
      personality: {
        friendly: `An archetype tailored from your schedule and your coding quirks.`,
        spicy: `Your logs snitched on you faster than a git blame in production.`,
        savage: `A polite label for “runs on caffeine, prompts, and blind faith in CI.”`,
      },
      worst: {
        friendly: `Even vague prompts teach a lesson: pass real context next time.`,
        spicy: `You asked for magic with zero clues and acted shocked at the diff.`,
        savage: `That prompt had less context than a Jira ticket reading “it’s broken.”`,
      },
      final: {
        friendly: `You survived ${ctx.year} powered by coffee, prompts, and 2 AM commits.`,
        spicy: `${f(ctx.prompts)} prompts later, you survived your own deployments.`,
        savage: `Wrapping up ${ctx.year}: millions of tokens spent, zero regrets, and the TODO file still untouched.`,
      },
    };
    return byIdEn[story.id];
  }

  if (locale === 'pt') {
    const byIdPt: Record<string, StoryRoast> = {
      prompts: {
        friendly: `${f(ctx.prompts)} prompts em ${f(ctx.activeDays)} dias: você e seu teclado já assumiram relacionamento sério.`,
        spicy: `${f(ctx.prompts)} vezes em que você abriu o chat antes de ler a documentação.`,
        savage: `${f(ctx.prompts)} prompts depois e você ainda jura que «só pediu uma ajudinha pro código».`,
      },
      hora: {
        friendly: `Às ${hourStr}, seu cérebro e o ${ctx.topPlatform} fecharam um acordo de produtividade.`,
        spicy: `${hourStr} e ${ctx.nightPct}% noturno: horário comercial virou mera sugestão estética.`,
        savage: `${ctx.nightPct}% dos seus prompts saíram fora de hora; seu travesseiro pediu demissão.`,
      },
      racha: {
        friendly: `${f(ctx.streak)} dias seguidos sem largar o prompt. Disciplina nível commit diário.`,
        spicy: `${f(ctx.streak)} dias seguidos falando com uma máquina antes de falar com humanos.`,
        savage: `${f(ctx.streak)} dias de sequência e nenhum para tocar na grama. Impressionante e preocupante.`,
      },
      mes: {
        friendly: `No seu mês de pico não houve descanso — só café e janela de contexto infinita.`,
        spicy: `Aquele mês concentrou mais prompts que todas as suas metas de janeiro juntas.`,
        savage: `Você queimou tokens naquele mês como se o plano Pro fosse ilimitado e o prazo fosse ontem.`,
      },
      asistente: {
        friendly: `O ${ctx.topPlatform} mereceu hora extra com ${f(ctx.topPlatformPrompts)} prompts seus.`,
        spicy: `Você mandou mais mensagem pro ${ctx.topPlatform} que pro seu grupo de amigos em ${ctx.year}.`,
        savage: `O ${ctx.topPlatform} já sabe mais dos seus bugs emocionais que seu terapeuta.`,
      },
      caos: {
        friendly: `${f(ctx.errors)} erros registrados: cada stack trace forma caráter.`,
        spicy: `«${ctx.phrase}» apareceu tantas vezes que merecia atalho de teclado próprio.`,
        savage: `${f(ctx.errors)} tropeços nos logs e você ainda jura que «na minha máquina compilava».`,
      },
      github: {
        friendly: `${f(ctx.ghContrib)} quadradinhos verdes no GitHub: pelo menos o gráfico ostenta disciplina.`,
        spicy: `${f(ctx.ghContrib)} contribuições, metade provavelmente dizendo «fix typo» de madrugada.`,
        savage: `${f(ctx.ghContrib)} eventos no GitHub; pena que o Git não conte os «git reset --hard» de pânico.`,
      },
      semana: {
        friendly: `Esse dia era seu dia oficial de «hoje o deploy sai».`,
        spicy: `Esse dia carregou tudo o que você empurrou com a barriga o resto da semana.`,
        savage: `Um único dia carregando a produtividade da semana inteira, igual trabalho em grupo da faculdade.`,
      },
      sesiones: {
        friendly: `Cada conversa nova era um «vamos recomeçar limpo» cheio de esperança.`,
        spicy: `Você abriu tantos chats novos porque nem você queria ler o contexto do anterior.`,
        savage: `Abrir outro chat para fugir do desastre do chat anterior também conta como arquitetura.`,
      },
      herramientas: {
        friendly: `${f(ctx.toolCalls)} tool calls: a IA não só opinou, também executou.`,
        spicy: `${f(ctx.toolCalls)} chamadas de ferramentas enquanto você só assistia ao terminal rolar.`,
        savage: `${f(ctx.toolCalls)} tool calls executadas enquanto você fingia que «estava supervisionando».`,
      },
      'longest-conversation': {
        friendly: `${f(ctx.longestSteps)} passos numa sessão: a definição exata de «era só um ajustezinho».`,
        spicy: `${f(ctx.longestSteps)} passos para não admitir no passo 4 que era melhor começar do zero.`,
        savage: `${f(ctx.longestSteps)} passos numa única thread: isso já não é debugging, é síndrome de Estocolmo.`,
      },
      weekend: {
        friendly: `${f(ctx.weekendPrompts)} prompts no fim de semana (${ctx.weekendPct}%): código não olha calendário.`,
        spicy: `${ctx.weekendPct}% dos seus prompts caíram no finde. Descanso virou lenda urbana.`,
        savage: `Subindo prompt sábado e domingo (${ctx.weekendPct}%): seus amigos saíram, você fez deploy.`,
      },
      personality: {
        friendly: `Um arquétipo sob medida pelos seus horários e manias no código.`,
        spicy: `Seu histórico te entregou mais rápido que um git blame em produção.`,
        savage: `Rótulo elegante para não dizer «vive à base de café, prompts e fé no CI».`,
      },
      worst: {
        friendly: `Até prompts vagos ensinam: na próxima vale passar contexto completo.`,
        spicy: `Você pediu mágica sem dar pistas e depois se assustou com o diff.`,
        savage: `Esse prompt tinha menos contexto que um card do Jira escrito «não funciona».`,
      },
      final: {
        friendly: `Você sobreviveu a ${ctx.year} movido a café, prompts e commits de madrugada.`,
        spicy: `${f(ctx.prompts)} prompts depois, você sobreviveu aos próprios deploys.`,
        savage: `Fechando ${ctx.year}: milhões de tokens queimados, zero arrependimentos e o TODO intacto.`,
      },
    };
    return byIdPt[story.id];
  }

  const byId: Record<string, StoryRoast> = {
    prompts: {
      friendly: `${f(ctx.prompts)} prompts en ${f(ctx.activeDays)} días: tú y tu teclado ya tienen relación formal.`,
      spicy: `${f(ctx.prompts)} veces abriste el chat antes que leer la documentación.`,
      savage: `${f(ctx.prompts)} prompts después, todavía juras que «solo le pedí un empujoncito al código».`,
    },
    hora: {
      friendly: `A las ${hourStr} tu cerebro y ${ctx.topPlatform} firmaban pacto de productividad.`,
      spicy: `${hourStr} y ${ctx.nightPct}% nocturno: el horario laboral es apenas una sugerencia estética.`,
      savage: `El ${ctx.nightPct}% de tus prompts salieron fuera de horario; tu almohada ya presentó renuncia.`,
    },
    racha: {
      friendly: `${f(ctx.streak)} días seguidos sin soltar el prompt. Constancia nivel commit diario.`,
      spicy: `${f(ctx.streak)} días al hilo hablando con una máquina antes que con humanos.`,
      savage: `${f(ctx.streak)} días de racha y ni uno para tocar pasto. Impresionante y preocupante.`,
    },
    mes: {
      friendly: `En tu mes pico no hubo descanso, solo café y contexto infinito.`,
      spicy: `Ese mes concentró más prompts que tus propósitos de enero juntos.`,
      savage: `Ese mes quemaste tokens como si el plan Pro fuera infinito y la fecha límite ayer.`,
    },
    asistente: {
      friendly: `${ctx.topPlatform} se ganó el sueldo doble con ${f(ctx.topPlatformPrompts)} prompts tuyos.`,
      spicy: `Le escribiste más a ${ctx.topPlatform} que a tu grupo de amigos en todo ${ctx.year}.`,
      savage: `${ctx.topPlatform} ya sabe más de tus bugs emocionales que tu terapeuta.`,
    },
    caos: {
      friendly: `${f(ctx.errors)} errores registrados: cada stack trace es carácter en formación.`,
      spicy: `«${ctx.phrase}» sonó tantas veces que debería venir con atajo de teclado.`,
      savage: `${f(ctx.errors)} tropiezos en logs y todavía juras que «en local sí compilaba».`,
    },
    github: {
      friendly: `${f(ctx.ghContrib)} cuadritos verdes en GitHub: al menos el grafo sí presume disciplina.`,
      spicy: `${f(ctx.ghContrib)} contribuciones, la mitad probablemente diciendo «fix typo» a medianoche.`,
      savage: `${f(ctx.ghContrib)} aportes en GitHub; lástima que Git no cuente los «git reset --hard» de pánico.`,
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
      friendly: `${f(ctx.toolCalls)} tool calls: la IA no solo opinó, también ejecutó.`,
      spicy: `${f(ctx.toolCalls)} llamadas a herramientas y tú solo mirabas la terminal pasar.`,
      savage: `${f(ctx.toolCalls)} tool calls ejecutadas mientras tú te hacías el que «estaba supervisando».`,
    },
    'longest-conversation': {
      friendly: `${f(ctx.longestSteps)} pasos en una sesión: la definición gráfica de «era un cambio chiquito».`,
      spicy: `${f(ctx.longestSteps)} pasos para no admitir en el paso 4 que tocaba empezar de cero.`,
      savage: `${f(ctx.longestSteps)} pasos en un solo hilo: eso ya no es debugging, es síndrome de Estocolmo.`,
    },
    weekend: {
      friendly: `${f(ctx.weekendPrompts)} prompts en fin de semana (${ctx.weekendPct}%): el código no sabe de sábados.`,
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
      spicy: `${f(ctx.prompts)} prompts después, sobreviviste a tus propios deploys.`,
      savage: `Cerramos ${ctx.year}: muchos tokens quemados, cero arrepentimientos y el TODO intacto.`,
    },
  };

  return byId[story.id];
}

const CATALOG_ROASTS_ES: Partial<Record<RewindCatalogId, (ctx: RoastContext) => StoryRoast>> = {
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

const CATALOG_ROASTS_EN: Partial<Record<RewindCatalogId, (ctx: RoastContext) => StoryRoast>> = {
  'peak-day': () => ({
    friendly: 'Your keyboard requested PTO the next day, rightfully earned.',
    spicy: 'More prompts in 24 hours than texts sent all week.',
    savage: 'You negotiated survival one Enter key and espresso at a time.',
  }),
  'toxic-bug': () => ({
    friendly: 'That bug wasn’t hard, it just formed an emotional attachment to your repo.',
    spicy: '15 tries on the same error: textbook definition of expecting a different outcome.',
    savage: 'That bug was living rent-free in your repo while you pushed “fix for real” commits.',
  }),
  redemption: () => ({
    friendly: 'From failing CI to green tests: top-tier character arc.',
    spicy: 'Took sweat and three broken builds, yet you finally read the full stack trace.',
    savage: 'Redemption granted, though Git remembers every tear before the hotfix.',
  }),
  'ai-argument': () => ({
    friendly: 'Debating an AI counts as intense peer code review.',
    spicy: 'You argued with the model until one of you ran out of context.',
    savage: 'Beefing via text with a spicy autocomplete while the bug stayed unbothered.',
  }),
  'rabbit-hole': () => ({
    friendly: 'Walked in for a one-line tweak, walked out with an unexpected masterclass.',
    spicy: 'Meant to take 5 minutes; ended up debugging low-level adapters after midnight.',
    savage: 'Three hours deep in a rabbit hole for something written on line 3 of the README.',
  }),
  overengineering: () => ({
    friendly: 'If something is worth doing, it’s worth orchestrating with extra layers.',
    spicy: 'Swatted a housefly with an entire fleet of subagents.',
    savage: 'Three abstraction layers and workers for a task that fit in 12 lines.',
  }),
  midnight: ctx => ({
    friendly: 'Quiet midnight air and monitor glow: your natural habitat.',
    spicy: `${ctx.nightPct}% night shift: while everyone sleeps, you wrestle Docker.`,
    savage: 'Your circadian rhythm surrendered; you only respond to red stderr now.',
  }),
  marathon: () => ({
    friendly: 'Pure endurance — not even a timeout could stop that session.',
    spicy: 'A thread so long the calendar date flipped mid-run.',
    savage: 'Left the AI running so long it almost finished your degree too.',
  }),
  rpg: () => ({
    friendly: 'Leveled up through side quests and midnight deploys.',
    spicy: 'Max stats in prompt charisma, min stats in reading official docs.',
    savage: 'Glass-cannon build: 99 in deploy speed, 2 in writing tests before push.',
  }),
  'tech-zodiac': () => ({
    friendly: 'Dark-terminal rising, moon in “builds on my machine.”',
    spicy: 'Claims not to believe in astrology, yet restarts dev server hoping it fixes the bug.',
    savage: 'Your sign explains why you blame browser cache for your own typo.',
  }),
  'canon-event': () => ({
    friendly: 'A defining moment that shaped your engineering lore.',
    spicy: 'Everyone needs one scare like that to finally enable backups.',
    savage: 'Certified canon event: you now double-check twice before hitting Enter.',
  }),
  villain: () => ({
    friendly: 'Every developer needs a worthy technical nemesis.',
    spicy: 'Your true villain was unpinned dependency versions.',
    savage: 'That antagonist stole more sleep than Q4 deadlines.',
  }),
  movie: () => ({
    friendly: 'Drama, suspense, and a post-credits scene starring git status.',
    spicy: 'Low-budget indie film: 90% black terminal screen and internal screaming.',
    savage: 'Academy Award nominee for Best Accidental Production Comedy.',
  }),
  prediction: ctx => ({
    friendly: `${ctx.year + 1} promises less friction and cleaner first-try prompts.`,
    spicy: `In ${ctx.year + 1} you’ll still say “10-minute task” and spend 3 hours on it.`,
    savage: `${ctx.year + 1} forecast: smarter agents, exact same midnight commit typos.`,
  }),
};

const CATALOG_ROASTS_PT: Partial<Record<RewindCatalogId, (ctx: RoastContext) => StoryRoast>> = {
  'peak-day': () => ({
    friendly: 'Seu teclado pediu férias no dia seguinte e com toda razão.',
    spicy: 'Mais prompts em 24 horas do que mensagens enviadas na semana inteira.',
    savage: 'Você negociou sua sobrevivência na base do Enter e café.',
  }),
  'toxic-bug': () => ({
    friendly: 'Esse bug não era difícil, só criou apego emocional ao seu repo.',
    spicy: '15 tentativas no mesmo erro: a definição clínica de esperar outro resultado.',
    savage: 'Esse bug já pagava aluguel no repositório e você empurrando commits de «agora vai».',
  }),
  redemption: () => ({
    friendly: 'De cair no CI a fechar com testes verdes: grande arco de personagem.',
    spicy: 'Custou suor e vários builds quebrados, mas você enfim leu o stack trace inteiro.',
    savage: 'Redenção aprovada, embora o git lembre de cada lágrima antes do hotfix.',
  }),
  'ai-argument': () => ({
    friendly: 'Discutir com a IA também conta como code review intenso.',
    spicy: 'Você bateu boca com o modelo até um dos dois ficar sem contexto.',
    savage: 'Brigando por texto com um autocomplete turbinado enquanto o bug seguia intacto.',
  }),
  'rabbit-hole': () => ({
    friendly: 'Entrou por um ajuste mínimo e saiu com um doutorado inesperado.',
    spicy: 'Era coisa de 5 minutos; terminou depurando adapter tarde da noite.',
    savage: 'Três horas numa toca do coelho para algo que estava escrito na linha 3 do README.',
  }),
  overengineering: () => ({
    friendly: 'Se algo vale a pena ser feito, vale orquestrar com camadas extras.',
    spicy: 'Matou um mosquito usando um enxame inteiro de subagentes.',
    savage: 'Três camadas de abstração e workers para uma tarefa que cabia em 12 linhas.',
  }),
  midnight: ctx => ({
    friendly: 'Silêncio da madrugada e brilho do monitor: seu habitat natural.',
    spicy: `${ctx.nightPct}% noturno: enquanto todos dormem, você luta com Docker.`,
    savage: 'Seu ciclo circadiano desistiu; agora você só reage ao vermelho do stderr.',
  }),
  marathon: () => ({
    friendly: 'Resistência pura: nem o timeout derrubou essa sessão.',
    spicy: 'Uma thread tão longa que o calendário virou de dia durante a execução.',
    savage: 'Deixou a IA rodando tanto tempo que ela quase terminou sua faculdade por você.',
  }),
  rpg: () => ({
    friendly: 'Subiu de nível na base de side quests e deploys de madrugada.',
    spicy: 'Muito ponto em carisma de prompt, pouco em ler a documentação oficial.',
    savage: 'Build canhão de vidro: 99 em velocidade de deploy, 2 em escrever testes antes do push.',
  }),
  'tech-zodiac': () => ({
    friendly: 'Ascendente em terminal escuro, lua em «na minha máquina compila».',
    spicy: 'Não acredita em horóscopo, mas reinicia o servidor esperando o bug sumir.',
    savage: 'Seu signo explica por que você culpa o cache do navegador pelos próprios erros.',
  }),
  'canon-event': () => ({
    friendly: 'Momento decisivo que moldou sua história como developer.',
    spicy: 'Todo mundo precisa de um susto desses para aprender a fazer backup.',
    savage: 'Evento canônico certificado: desde esse dia você confere duas vezes antes do Enter.',
  }),
  villain: () => ({
    friendly: 'Todo developer precisa de um bom nêmesis técnico para evoluir.',
    spicy: 'Seu verdadeiro vilão foi deixar dependências sem versão fixa.',
    savage: 'Esse antagonista roubou mais horas de sono que entrega de fim de trimestre.',
  }),
  movie: () => ({
    friendly: 'Tem drama, suspense e cena pós-créditos com git status.',
    spicy: 'Filme indie de baixo orçamento: 90% tela preta de terminal e gritos internos.',
    savage: 'Indicado ao Oscar de «Melhor Comédia Involuntária em Produção».',
  }),
  prediction: ctx => ({
    friendly: `${ctx.year + 1} promete menos atrito e prompts melhores logo de primeira.`,
    spicy: `Em ${ctx.year + 1} você ainda vai dizer «isso leva 10 minutos» e gastar 3 horas.`,
    savage: `Previsão ${ctx.year + 1}: agentes mais espertos, mesmos typos nos commits da madrugada.`,
  }),
};

function buildCatalogRoast(story: WrappedStory, ctx: RoastContext, locale: Locale): Partial<StoryRoast> | undefined {
  if (!story.catalogId) return undefined;
  if (locale === 'en') return CATALOG_ROASTS_EN[story.catalogId]?.(ctx);
  if (locale === 'pt') return CATALOG_ROASTS_PT[story.catalogId]?.(ctx);
  return CATALOG_ROASTS_ES[story.catalogId]?.(ctx);
}

function ensureStoryRoast(story: WrappedStory, payload: WrappedPayload, used: Set<string>, locale: Locale): WrappedStory {
  const ctx = buildRoastContext(payload, locale);
  const generated = story.catalogId ? buildCatalogRoast(story, ctx, locale) : buildMetricRoast(story, ctx, locale);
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

export function buildStories(
  payload: WrappedPayload,
  chapters: Chapter[],
  local = false,
  locale: Locale = 'es',
): StoryCollection {
  const { totals, dateRange, platforms, hourlyPrompts } = payload.pro;
  const year = payload.coverage?.year || Number(dateRange.lastDate.slice(0, 4)) || new Date().getFullYear();
  const stories: WrappedStory[] = [];
  const f = (n: number) => formatNum(n, locale);

  const copy = pick(locale, {
    es: {
      promptsBadge: 'EL AÑO EN PROMPTS',
      promptsLabel: 'El año en prompts',
      promptsTitle: 'Todo empezó con una pregunta.',
      promptsUnit: 'prompts humanos',
      promptsDetail: `En ${f(dateRange.totalActiveDays)} días con actividad. Alguno habrá empezado con «una cosita rápida».`,
      horaBadge: 'RADAR 24H',
      horaLabel: 'Tu hora pico',
      horaAfterTitle: 'El famoso «uno más y me duermo».',
      horaOfficeTitle: 'Tu horario de oficina tenía copiloto.',
      horaUnit: 'hora pico',
      horaDetail: (count: number) => `${f(count)} prompts registrados en esa franja · ${payload.timezone}.`,
      rachaBadge: 'CONSTANCIA',
      rachaLabel: 'La racha',
      rachaTitle: 'Volviste. Y volviste.',
      rachaUnit: dateRange.maxStreak === 1 ? 'día de racha' : 'días de racha',
      rachaDetail: 'Tu tramo más largo con al menos un prompt cada día. A ver quién de tu grupo lo supera.',
      mesBadge: 'CAPÍTULO ESTRELLA',
      mesLabel: 'El capítulo principal',
      mesTitle: (m: string) => `La temporada de ${m}.`,
      mesUnit: 'prompts en tu mes más activo',
      mesDetail: (d: number) => `${f(d)} días activos. Si tu año fuera una serie, este sería el capítulo doble.`,
      asistenteBadge: 'TU STACK DE IA',
      asistenteLabel: 'El reparto',
      asistenteTitle: 'Siempre llamabas a alguien.',
      asistenteUnit: (tool: string) => `prompts en ${tool}`,
      asistenteDetail: 'Fue la herramienta que recibió más prompts en tus datos.',
      caosBadge: 'MODO CAOS',
      caosLabel: 'La escena poscréditos',
      caosTitlePhrase: (p: string) => `«${p}», el estribillo del año.`,
      caosTitleErr: 'También hubo tomas falsas.',
      caosUnitPhrase: 'apariciones registradas',
      caosUnitErr: 'errores en el historial',
      caosDetailPhrase: 'El guion cambiaba. La frase, no tanto.',
      caosDetailErr: 'Un registro de error no dice quién tuvo la culpa. El compilador se reserva su versión.',
      ghBadge: 'GITHUB · SEPARADO',
      ghLabel: 'El grafo',
      ghTitle: 'El cuadradito verde también tuvo su año.',
      ghUnit: 'contribuciones de GitHub',
      ghDetail: (d: number) => `${f(d)} días activos en GitHub · no atribuidas a IA.`,
      semanaBadge: 'RITMO SEMANAL',
      semanaLabel: 'Tu día favorito',
      semanaTitle: (day: string) => `El ${day} tenía turno doble.`,
      semanaUnit: (day: string) => `prompts en ${day}`,
      semanaDetail: 'Es el día de la semana con más prompts registrados, sumando todo el año.',
      extraLabel: 'Otra cara del año',
      extra: [
        ['sesiones', totals.rootConversations, 'conversaciones principales', 'Abrir otro hilo también cuenta.', 'Sesiones principales registradas en las fuentes importadas.'],
        ['herramientas', totals.toolCalls, 'llamadas a herramientas', 'La IA salió del chat.', 'Incluye las llamadas registradas por los asistentes.'],
        ['palabras', totals.userWords, 'palabras en tus prompts', 'Una novela, pero con contexto.', 'Palabras contadas en tus mensajes registrados.'],
        ['runs', totals.t3Runs, 'ejecuciones de T3', 'El orquestador pidió refuerzos.', 'Ejecuciones registradas por T3 Code.'],
        ['entornos', payload.environments?.length ?? 0, 'entornos combinados', 'El universo se expandió.', 'Entornos declarados en esta colección.'],
      ] as Array<[string, number, string, string, string]>,
      modelBadge: 'MODELO #1',
      modelLabel: 'Tu modelo más usado',
      modelUnit: 'ejecuciones registradas',
      modelDetail: 'Es el modelo con más ejecuciones en los registros de T3 disponibles.',
      longestBadge: 'MARATÓN',
      longestLabel: 'El hilo interminable',
      longestTitle: 'Esto iba a ser rápido.',
      longestUnit: 'pasos en la sesión más extensa',
      longestDetail: 'Máximo entre las sesiones que incluye tu exportación.',
      weekendBadge: 'FINDE',
      weekendLabel: 'Fin de semana',
      weekendTitle: 'El sábado también tenía pendientes.',
      weekendUnit: 'prompts en sábado y domingo',
      weekendDetail: 'Actividad de fin de semana en tu zona horaria.',
      peakDayBadge: 'RÉCORD DIARIO',
      peakDayLabel: 'Tu día más activo',
      peakDayTitle: 'Ese día pediste refuerzos.',
      peakDayUnit: 'prompts en un solo día',
      archetypeBadge: 'ARQUETIPO',
      archetypeLabel: 'Tu arquetipo',
      archetypeDetail: 'Un arquetipo lúdico basado en las métricas de tu historial.',
      finalBadge: 'PÓSTER FINAL',
      finalLabel: 'Tu póster final',
      finalGhTitle: 'También dejaste huella.',
      finalGhUnit: 'contribuciones GitHub',
      finalPromptDetail: `${f(dateRange.totalActiveDays)} días activos · ${f(dateRange.maxStreak)} días de racha.`,
      finalGhDetail: 'Contribuciones de la cuenta · no atribuidas a IA.',
      moments: { worst: 'Un prompt que salió mal', best: 'Un prompt que valió la pena', funniest: 'El momento más gracioso' },
      momentBadges: { worst: 'TOMA FALSA', best: 'OBRA MAESTRA', funniest: 'COMEDIA' },
      confInterp: 'Interpretación de tu asistente',
      confPartial: 'Evidencia parcial',
      confEst: 'Estimación del asistente',
      defaultEditorialLabel: 'Historia del año',
      closingBadge: 'CIERRE DE TEMPORADA',
      closingLabel: 'El cierre de tu asistente',
    },
    en: {
      promptsBadge: 'THE YEAR IN PROMPTS',
      promptsLabel: 'Your year in prompts',
      promptsTitle: 'It all started with one prompt.',
      promptsUnit: 'human prompts',
      promptsDetail: `Across ${f(dateRange.totalActiveDays)} active days. Half of them probably started with "just a quick tweak."`,
      horaBadge: '24H RADAR',
      horaLabel: 'Your peak hour',
      horaAfterTitle: 'The classic "one more and I sleep."',
      horaOfficeTitle: 'Your workday ran with a copilot.',
      horaUnit: 'peak hour',
      horaDetail: (count: number) => `${f(count)} prompts logged during that hour · ${payload.timezone}.`,
      rachaBadge: 'CONSISTENCY',
      rachaLabel: 'The streak',
      rachaTitle: 'You came back. Again.',
      rachaUnit: dateRange.maxStreak === 1 ? 'day streak' : 'day streak',
      rachaDetail: 'Your longest unbroken run with at least one prompt per day. Challenge your group chat.',
      mesBadge: 'FEATURED CHAPTER',
      mesLabel: 'Peak chapter',
      mesTitle: (m: string) => `The ${m} arc.`,
      mesUnit: 'prompts in your peak month',
      mesDetail: (d: number) => `${f(d)} active days. If your year were a show, this would be the two-part finale.`,
      asistenteBadge: 'YOUR AI STACK',
      asistenteLabel: 'Lead cast',
      asistenteTitle: 'Always someone on speed dial.',
      asistenteUnit: (tool: string) => `prompts in ${tool}`,
      asistenteDetail: 'This was the assistant that received the most prompts in your logs.',
      caosBadge: 'CHAOS MODE',
      caosLabel: 'Post-credits scene',
      caosTitlePhrase: (p: string) => `“${p}”, catchphrase of the year.`,
      caosTitleErr: 'Bloopers happened too.',
      caosUnitPhrase: 'recorded hits',
      caosUnitErr: 'logged errors',
      caosDetailPhrase: 'The script changed. That phrase did not.',
      caosDetailErr: 'An error step doesn’t prove blame. The compiler pleads the fifth.',
      ghBadge: 'GITHUB · SEPARATE',
      ghLabel: 'The graph',
      ghTitle: 'Green squares had their year too.',
      ghUnit: 'GitHub contributions',
      ghDetail: (d: number) => `${f(d)} active days on GitHub · not attributed to AI.`,
      semanaBadge: 'WEEKLY RHYTHM',
      semanaLabel: 'Favorite day',
      semanaTitle: (day: string) => `${day} ran overtime.`,
      semanaUnit: (day: string) => `prompts on ${day}s`,
      semanaDetail: 'The weekday with your highest total prompt volume all year.',
      extraLabel: 'Another angle',
      extra: [
        ['sesiones', totals.rootConversations, 'root conversations', 'New chat windows count too.', 'Primary sessions tracked across imported sources.'],
        ['herramientas', totals.toolCalls, 'tool calls', 'Your AI left the chat box.', 'Tool invocations recorded by your assistants.'],
        ['palabras', totals.userWords, 'prompt words written', 'A short novel, mostly stack traces.', 'Words counted inside your recorded prompts.'],
        ['runs', totals.t3Runs, 'T3 runs', 'The orchestrator called backup.', 'Agent runs recorded by T3 Code.'],
        ['entornos', payload.environments?.length ?? 0, 'combined machines', 'The universe expanded.', 'Distinct environments merged into this bundle.'],
      ] as Array<[string, number, string, string, string]>,
      modelBadge: 'MODEL #1',
      modelLabel: 'Top model',
      modelUnit: 'recorded runs',
      modelDetail: 'Most-executed model across available T3 logs.',
      longestBadge: 'MARATHON',
      longestLabel: 'Endless thread',
      longestTitle: 'This was meant to be quick.',
      longestUnit: 'steps in longest session',
      longestDetail: 'Highest step count across exported sessions.',
      weekendBadge: 'WEEKEND',
      weekendLabel: 'Weekend shift',
      weekendTitle: 'Saturday had open tasks too.',
      weekendUnit: 'Saturday & Sunday prompts',
      weekendDetail: 'Weekend activity in your local timezone.',
      peakDayBadge: 'DAILY RECORD',
      peakDayLabel: 'Peak day',
      peakDayTitle: 'That day called for backup.',
      peakDayUnit: 'prompts in a single day',
      archetypeBadge: 'ARCHETYPE',
      archetypeLabel: 'Your archetype',
      archetypeDetail: 'A playful persona inferred from your activity metrics.',
      finalBadge: 'FINAL POSTER',
      finalLabel: 'Your final poster',
      finalGhTitle: 'You also left tracks.',
      finalGhUnit: 'GitHub contributions',
      finalPromptDetail: `${f(dateRange.totalActiveDays)} active days · ${f(dateRange.maxStreak)}-day streak.`,
      finalGhDetail: 'Account contributions · not attributed to AI.',
      moments: { worst: 'A prompt that went sideways', best: 'A prompt that paid off', funniest: 'Funniest moment' },
      momentBadges: { worst: 'BLOOPERS', best: 'MASTERPIECE', funniest: 'COMEDY' },
      confInterp: "Assistant's interpretation",
      confPartial: 'Partial evidence',
      confEst: "Assistant's estimate",
      defaultEditorialLabel: 'Story of the year',
      closingBadge: 'SEASON FINALE',
      closingLabel: "Your assistant's sign-off",
    },
    pt: {
      promptsBadge: 'O ANO EM PROMPTS',
      promptsLabel: 'O ano em prompts',
      promptsTitle: 'Tudo começou com uma pergunta.',
      promptsUnit: 'prompts humanos',
      promptsDetail: `Em ${f(dateRange.totalActiveDays)} dias com atividade. Metade deve ter começado com «só uma coisinha rápida».`,
      horaBadge: 'RADAR 24H',
      horaLabel: 'Sua hora de pico',
      horaAfterTitle: 'O famoso «só mais um e vou dormir».',
      horaOfficeTitle: 'Seu horário comercial tinha copiloto.',
      horaUnit: 'hora de pico',
      horaDetail: (count: number) => `${f(count)} prompts registrados nessa faixa · ${payload.timezone}.`,
      rachaBadge: 'CONSTÂNCIA',
      rachaLabel: 'A sequência',
      rachaTitle: 'Você voltou. E voltou.',
      rachaUnit: dateRange.maxStreak === 1 ? 'dia seguido' : 'dias seguidos',
      rachaDetail: 'Seu maior período com pelo menos um prompt por dia. Quero ver quem do grupo supera.',
      mesBadge: 'CAPÍTULO ESTRELA',
      mesLabel: 'O capítulo principal',
      mesTitle: (m: string) => `A temporada de ${m}.`,
      mesUnit: 'prompts no seu mês mais ativo',
      mesDetail: (d: number) => `${f(d)} dias ativos. Se seu ano fosse uma série, esse seria o episódio duplo.`,
      asistenteBadge: 'SEU STACK DE IA',
      asistenteLabel: 'Elenco principal',
      asistenteTitle: 'Sempre tinha alguém na escuta.',
      asistenteUnit: (tool: string) => `prompts no ${tool}`,
      asistenteDetail: 'Foi a ferramenta que mais recebeu prompts nos seus dados.',
      caosBadge: 'MODO CAOS',
      caosLabel: 'A cena pós-créditos',
      caosTitlePhrase: (p: string) => `«${p}», o refrão do ano.`,
      caosTitleErr: 'Também teve erro de gravação.',
      caosUnitPhrase: 'aparições registradas',
      caosUnitErr: 'erros no histórico',
      caosDetailPhrase: 'O roteiro mudava. A frase, nem tanto.',
      caosDetailErr: 'Um erro no log não aponta culpado. O compilador prefere ficar em silêncio.',
      ghBadge: 'GITHUB · SEPARADO',
      ghLabel: 'O gráfico',
      ghTitle: 'O quadradinho verde também brilhou.',
      ghUnit: 'contribuições no GitHub',
      ghDetail: (d: number) => `${f(d)} dias ativos no GitHub · não atribuídas à IA.`,
      semanaBadge: 'RITMO SEMANAL',
      semanaLabel: 'Seu dia favorito',
      semanaTitle: (day: string) => `${day} fez hora extra.`,
      semanaUnit: (day: string) => `prompts na ${day}`,
      semanaDetail: 'O dia da semana com mais prompts registrados somando o ano todo.',
      extraLabel: 'Outro lado do ano',
      extra: [
        ['sesiones', totals.rootConversations, 'conversas principais', 'Abrir outro chat também conta.', 'Sessões principais registradas nas fontes importadas.'],
        ['herramientas', totals.toolCalls, 'chamadas de ferramentas', 'A IA saiu da caixa de chat.', 'Inclui chamadas registradas pelos assistentes.'],
        ['palabras', totals.userWords, 'palavras nos seus prompts', 'Um romance, mas com stack trace.', 'Palavras contadas nas suas mensagens registradas.'],
        ['runs', totals.t3Runs, 'execuções de T3', 'O orquestrador chamou reforços.', 'Execuções registradas pelo T3 Code.'],
        ['entornos', payload.environments?.length ?? 0, 'ambientes combinados', 'O universo se expandiu.', 'Ambientes distintos combinados nesta coleção.'],
      ] as Array<[string, number, string, string, string]>,
      modelBadge: 'MODELO #1',
      modelLabel: 'Seu modelo mais usado',
      modelUnit: 'execuções registradas',
      modelDetail: 'É o modelo com mais execuções nos registros disponíveis do T3.',
      longestBadge: 'MARATONA',
      longestLabel: 'O tópico sem fim',
      longestTitle: 'Isso ia ser rapidinho.',
      longestUnit: 'passos na sessão mais longa',
      longestDetail: 'Máximo entre as sessões incluídas na sua exportação.',
      weekendBadge: 'FIMDE',
      weekendLabel: 'Fim de semana',
      weekendTitle: 'Sábado também tinha pendência.',
      weekendUnit: 'prompts no sábado e domingo',
      weekendDetail: 'Atividade de fim de semana no seu fuso horário.',
      peakDayBadge: 'RECORDE DIÁRIO',
      peakDayLabel: 'Seu dia mais ativo',
      peakDayTitle: 'Nesse dia você pediu reforço.',
      peakDayUnit: 'prompts em um único dia',
      archetypeBadge: 'ARQUÉTIPO',
      archetypeLabel: 'Seu arquétipo',
      archetypeDetail: 'Um arquétipo divertido calculado a partir das suas métricas.',
      finalBadge: 'PÔSTER FINAL',
      finalLabel: 'Seu pôster final',
      finalGhTitle: 'Você também deixou marca.',
      finalGhUnit: 'contribuições GitHub',
      finalPromptDetail: `${f(dateRange.totalActiveDays)} dias ativos · ${f(dateRange.maxStreak)} dias seguidos.`,
      finalGhDetail: 'Contribuições da conta · não atribuídas à IA.',
      moments: { worst: 'Um prompt que deu ruim', best: 'Um prompt que valeu a pena', funniest: 'Momento mais engraçado' },
      momentBadges: { worst: 'ERRO DE GRAVAÇÃO', best: 'OBRA-PRIMA', funniest: 'COMÉDIA' },
      confInterp: 'Interpretação do assistente',
      confPartial: 'Evidência parcial',
      confEst: 'Estimativa do assistente',
      defaultEditorialLabel: 'História do ano',
      closingBadge: 'ENCERRAMENTO',
      closingLabel: 'Encerramento do assistente',
    },
  });

  if (totals.humanPrompts > 0) {
    stories.push({
      id: 'prompts',
      badge: copy.promptsBadge,
      label: copy.promptsLabel,
      title: copy.promptsTitle,
      value: f(totals.humanPrompts),
      unit: copy.promptsUnit,
      detail: copy.promptsDetail,
      visualKind: 'prompts',
      theme: 'lavender',
    });
  }

  const peak = computePeakHour(hourlyPrompts);
  if (hourlyPrompts[peak] > 0) {
    const afterHours = peak < 6 || peak >= 18;
    stories.push({
      id: 'hora',
      badge: copy.horaBadge,
      label: copy.horaLabel,
      title: afterHours ? copy.horaAfterTitle : copy.horaOfficeTitle,
      value: `${String(peak).padStart(2, '0')}:00`,
      unit: copy.horaUnit,
      detail: copy.horaDetail(hourlyPrompts[peak]),
      visualKind: 'hora',
      theme: 'blue',
    });
  }

  if (dateRange.maxStreak > 0) {
    stories.push({
      id: 'racha',
      badge: copy.rachaBadge,
      label: copy.rachaLabel,
      title: copy.rachaTitle,
      value: f(dateRange.maxStreak),
      unit: copy.rachaUnit,
      detail: copy.rachaDetail,
      layout: 'badge',
      theme: 'lime',
    });
  }

  const month = chapters.reduce<Chapter | undefined>((best, row) => ((row.prompts ?? 0) > (best?.prompts ?? 0) ? row : best), undefined);
  if (month?.prompts) {
    stories.push({
      id: 'mes',
      badge: copy.mesBadge,
      label: copy.mesLabel,
      title: copy.mesTitle(monthLabel(month.month, locale)),
      value: f(month.prompts),
      unit: copy.mesUnit,
      detail: copy.mesDetail(month.activeDays),
      visualKind: 'mes',
      theme: 'lavender',
    });
  }

  const favorite = Object.entries(platforms).sort((a, b) => b[1].prompts - a[1].prompts)[0];
  if (favorite?.[1].prompts) {
    stories.push({
      id: 'asistente',
      badge: copy.asistenteBadge,
      label: copy.asistenteLabel,
      title: copy.asistenteTitle,
      value: f(favorite[1].prompts),
      unit: copy.asistenteUnit(favorite[0]),
      detail: copy.asistenteDetail,
      visualKind: 'asistente',
      theme: 'orange',
    });
  }

  const phrase = payload.chaos?.catchphrases[0];
  const errors = totals.errorSteps + totals.statusErrorSteps;
  if (phrase || errors > 0) {
    stories.push({
      id: 'caos',
      badge: copy.caosBadge,
      label: copy.caosLabel,
      title: phrase ? copy.caosTitlePhrase(phrase.label) : copy.caosTitleErr,
      value: f(phrase?.count ?? errors),
      unit: phrase ? copy.caosUnitPhrase : copy.caosUnitErr,
      detail: phrase ? copy.caosDetailPhrase : copy.caosDetailErr,
      visualKind: 'caos',
      layout: 'terminal',
      theme: 'orange',
    });
  }

  if (payload.github) {
    stories.push({
      id: 'github',
      badge: copy.ghBadge,
      label: copy.ghLabel,
      title: copy.ghTitle,
      value: f(payload.github.totalContributions),
      unit: copy.ghUnit,
      detail: copy.ghDetail(payload.github.activeDays),
      visualKind: 'github',
      theme: 'ink',
    });
  }

  const weekday = payload.pro.dowPrompts.indexOf(Math.max(...payload.pro.dowPrompts));
  if (payload.pro.dowPrompts[weekday] > 0) {
    const dayNames = locale === 'en'
      ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      : locale === 'pt'
        ? ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
        : ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const day = dayNames[weekday] ?? WEEKDAY_LONG[locale][0];
    stories.push({
      id: 'semana',
      badge: copy.semanaBadge,
      label: copy.semanaLabel,
      title: copy.semanaTitle(day),
      value: f(payload.pro.dowPrompts[weekday]),
      unit: copy.semanaUnit(day),
      detail: copy.semanaDetail,
      visualKind: 'semana',
      theme: 'blue',
    });
  }

  for (const [id, value, unit, title, detail] of copy.extra) {
    if (value > 0) stories.push({ id, label: copy.extraLabel, title, value: f(value), unit, detail });
  }

  const models = Object.entries(payload.pro.t3Models).sort((a, b) => b[1].runs - a[1].runs || a[0].localeCompare(b[0]));
  if (models[0]?.[1].runs) {
    stories.push({
      id: 'favorite-model',
      badge: copy.modelBadge,
      label: copy.modelLabel,
      title: models[0][0],
      value: f(models[0][1].runs),
      unit: copy.modelUnit,
      detail: copy.modelDetail,
      layout: 'badge',
      art: 'bars',
      theme: 'pink',
    });
  }

  const longest = payload.pro.topConversationsBySteps.reduce((max, session) => Math.max(max, session.stepCount), 0);
  if (longest > 0) {
    stories.push({
      id: 'longest-conversation',
      badge: copy.longestBadge,
      label: copy.longestLabel,
      title: copy.longestTitle,
      value: f(longest),
      unit: copy.longestUnit,
      detail: copy.longestDetail,
      visualKind: 'timeline-arc',
      layout: 'terminal',
      theme: 'ink',
    });
  }

  const weekend = payload.pro.dowPrompts[0] + payload.pro.dowPrompts[6];
  if (weekend > 0) {
    stories.push({
      id: 'weekend',
      badge: copy.weekendBadge,
      label: copy.weekendLabel,
      title: copy.weekendTitle,
      value: f(weekend),
      unit: copy.weekendUnit,
      detail: copy.weekendDetail,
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
      badge: copy.peakDayBadge,
      label: copy.peakDayLabel,
      title: copy.peakDayTitle,
      value: f(busiestDay[1]),
      unit: copy.peakDayUnit,
      detail: busiestDay[0],
      visualKind: 'timeline-arc',
      theme: 'blue',
    });
  }

  if (totals.humanPrompts > 0) {
    stories.push({
      id: 'personality',
      badge: copy.archetypeBadge,
      label: copy.archetypeLabel,
      title: translateArchetype(computeArchetype(payload), locale),
      value: '',
      unit: '',
      detail: copy.archetypeDetail,
      visualKind: 'rpg-sheet',
      layout: 'badge',
      theme: 'lavender',
    });
  }

  const summaryStory: WrappedStory | undefined =
    stories.length > 0 && (totals.humanPrompts > 0 || payload.github)
      ? {
          id: 'final',
          badge: copy.finalBadge,
          label: copy.finalLabel,
          title: totals.humanPrompts > 0 ? translateArchetype(computeArchetype(payload), locale) : copy.finalGhTitle,
          value: totals.humanPrompts > 0 ? f(totals.humanPrompts) : f(payload.github?.totalContributions ?? 0),
          unit: totals.humanPrompts > 0 ? copy.promptsUnit : copy.finalGhUnit,
          detail: totals.humanPrompts > 0 ? copy.finalPromptDetail : copy.finalGhDetail,
          visualKind: 'summary',
          layout: 'poster',
          theme: 'lime',
        }
      : undefined;

  const editorial = local ? payload.editorial : undefined;
  const moments = (['worst', 'best', 'funniest'] as const).flatMap(id => {
    const moment = editorial?.[id];
    return moment
      ? [
          {
            id,
            badge: copy.momentBadges[id],
            label: copy.moments[id],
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
    const badge = story.catalogId
      ? locale === 'en'
        ? CATALOG_BADGE_EN[story.catalogId] ?? catalogVisual?.badge
        : locale === 'pt'
          ? CATALOG_BADGE_PT[story.catalogId] ?? catalogVisual?.badge
          : catalogVisual?.badge
      : undefined;
    const id = `imported-${story.id}`;
    storyTypes.set(id, definition?.[0] ?? story.type);
    selected.push({
      id,
      catalogId: story.catalogId,
      badge,
      label:
        story.confidence === 'interpretation'
          ? copy.confInterp
          : story.evidenceConfidence === 'partial'
            ? copy.confPartial
            : story.evidenceConfidence === 'estimated'
              ? copy.confEst
              : locale === 'en' || locale === 'pt'
                ? copy.defaultEditorialLabel
                : definition?.[1] ?? copy.defaultEditorialLabel,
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
        badge: copy.closingBadge,
        label: copy.closingLabel,
        title: closing.title,
        detail: closing.summary,
        editorial: true,
        shareable: false,
      }
    : closing
      ? {
          id: 'final',
          badge: copy.closingBadge,
          label: copy.closingLabel,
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
  const enrichedCurated = (finale ? [...curatedBase, finale] : curatedBase).map(s => ensureStoryRoast(s, payload, usedCurated, locale));
  const enrichedAll = (finale ? [...candidates, finale] : candidates).map(s => ensureStoryRoast(s, payload, usedAll, locale));

  return {
    curated: enrichedCurated,
    all: enrichedAll,
    payload,
    chapters,
    year,
  };
}

function rangeOrZero(n: number, locale: Locale) {
  return formatNum(n || 0, locale);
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
  const { locale } = useI18n();
  const format = (n: number) => formatNum(n, locale);
  const { totals, dateRange, hourlyPrompts, dowPrompts, platforms } = payload.pro;
  const peak = computePeakHour(hourlyPrompts);
  const night = computeNightPct(hourlyPrompts);
  const kind = story.visualKind;
  const copy = pick(locale, {
    es: {
      activeDays: 'días activos',
      bestStreak: 'mejor racha',
      envS: 'entorno',
      envP: 'entornos',
      nightPct: (n: number) => `${n}% nocturno`,
      days: 'días',
      rpgStats: { night: 'NOCTURNIDAD', persist: 'PERSISTENCIA', tool: 'TOOL-FU', chaos: 'CAOS' },
      vsHuman: 'HUMANO',
      vsBefore: 'ANTES',
      vsAiSteps: 'IA / PASOS',
      vsAfter: 'DESPUÉS',
      fails: 'fallos',
      steps: 'pasos',
      tlStart: 'INICIO',
      tlStreak: 'RACHA',
      tlActive: 'ACTIVOS',
      words: 'palabras',
      edition: 'EDICIÓN',
      officialSel: 'SELECCIÓN OFICIAL',
      humanPrompts: 'prompts humanos',
      peakHour: 'hora pico',
      errorLogs: 'errores en logs',
      nightLabel: 'nocturno',
      mainCopilot: 'Copiloto principal:',
    },
    en: {
      activeDays: 'active days',
      bestStreak: 'best streak',
      envS: 'machine',
      envP: 'machines',
      nightPct: (n: number) => `${n}% night shift`,
      days: 'days',
      rpgStats: { night: 'NIGHT SHIFT', persist: 'ENDURANCE', tool: 'TOOL-FU', chaos: 'CHAOS' },
      vsHuman: 'HUMAN',
      vsBefore: 'BEFORE',
      vsAiSteps: 'AI / STEPS',
      vsAfter: 'AFTER',
      fails: 'errors',
      steps: 'steps',
      tlStart: 'START',
      tlStreak: 'STREAK',
      tlActive: 'ACTIVE',
      words: 'words',
      edition: 'EDITION',
      officialSel: 'OFFICIAL SELECTION',
      humanPrompts: 'human prompts',
      peakHour: 'peak hour',
      errorLogs: 'log errors',
      nightLabel: 'night shift',
      mainCopilot: 'Primary copilot:',
    },
    pt: {
      activeDays: 'dias ativos',
      bestStreak: 'maior sequência',
      envS: 'ambiente',
      envP: 'ambientes',
      nightPct: (n: number) => `${n}% noturno`,
      days: 'dias',
      rpgStats: { night: 'NOTURNO', persist: 'PERSISTÊNCIA', tool: 'TOOL-FU', chaos: 'CAOS' },
      vsHuman: 'HUMANO',
      vsBefore: 'ANTES',
      vsAiSteps: 'IA / PASSOS',
      vsAfter: 'DEPOIS',
      fails: 'falhas',
      steps: 'passos',
      tlStart: 'INÍCIO',
      tlStreak: 'SEQUÊNCIA',
      tlActive: 'ATIVOS',
      words: 'palavras',
      edition: 'EDIÇÃO',
      officialSel: 'SELEÇÃO OFICIAL',
      humanPrompts: 'prompts humanos',
      peakHour: 'hora de pico',
      errorLogs: 'erros nos logs',
      nightLabel: 'noturno',
      mainCopilot: 'Copiloto principal:',
    },
  });

  if (kind === 'prompts') {
    const envs = payload.environments?.length || 1;
    return (
      <div className="card-viz card-viz-prompts" aria-hidden="true">
        <div className="card-orb-ring" />
        <div className="card-chip-row">
          <span><b>{format(dateRange.totalActiveDays)}</b> {copy.activeDays}</span>
          <span><b>{format(dateRange.maxStreak)}d</b> {copy.bestStreak}</span>
          <span><b>{format(totals.toolCalls)}</b> tools</span>
          <span><b>{envs}</b> {envs === 1 ? copy.envS : copy.envP}</span>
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
          <span>{copy.nightPct(night)}</span>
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
                <span>{monthLabel(ch.month, locale).slice(0, 3)}</span>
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
              <span>{WEEKDAY_SHORT_BY_LOCALE[locale][idx]}</span>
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
          <span><b>{format(gh.activeDays)}</b> {copy.days}</span>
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
      [copy.rpgStats.night, nightScore],
      [copy.rpgStats.persist, persistScore],
      [copy.rpgStats.tool, toolScore],
      [copy.rpgStats.chaos, chaosScore],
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
          <span>{isAi ? copy.vsHuman : copy.vsBefore}</span>
          <strong>{isAi ? `${format(totals.humanPrompts)} prompts` : `${format(errs)} ${copy.fails}`}</strong>
        </div>
        <em>VS</em>
        <div>
          <span>{isAi ? copy.vsAiSteps : copy.vsAfter}</span>
          <strong>{isAi ? `${format(totals.totalSteps)} ${copy.steps}` : `${format(totals.toolCalls)} tools`}</strong>
        </div>
      </div>
    );
  }

  if (kind === 'timeline-arc') {
    const steps = [
      [copy.tlStart, dateRange.firstDate || '—'],
      [copy.tlStreak, `${format(dateRange.maxStreak)}d`],
      [copy.tlActive, `${format(dateRange.totalActiveDays)}d`],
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
    const chips = phrases.length > 0 ? phrases : langs.length > 0 ? langs : [`${format(totals.userWords)} ${copy.words}`, `${format(totals.humanPrompts)} prompts`];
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
          <span>{copy.edition} {payload.coverage?.year || new Date().getFullYear()}</span>
          <span>●</span>
          <span>{story.badge ?? copy.officialSel}</span>
        </div>
        <div className="card-chip-row">
          <span><b>{format(totals.humanPrompts)}</b> prompts</span>
          <span><b>{format(dateRange.totalActiveDays)}</b> {copy.days}</span>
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
          [format(totals.humanPrompts), copy.humanPrompts],
          [format(totals.toolCalls), 'tool calls'],
          [`${rangeOrZero(dateRange.maxStreak, locale)}d`, copy.bestStreak],
          [`${String(peak).padStart(2, '0')}:00`, copy.peakHour],
        ]
      : [
          [format(totals.errorSteps + totals.statusErrorSteps), copy.errorLogs],
          [format(totals.toolCalls), 'tool calls'],
          [phrase ? `${phrase.count}×` : `${dateRange.totalActiveDays}d`, phrase ? `«${phrase.label}»` : copy.activeDays],
          [`${night}%`, copy.nightLabel],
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
        {topPlatform && <p className="card-summary-foot">{copy.mainCopilot} <b>{topPlatform}</b> · {dateRange.firstDate || '—'} → {dateRange.lastDate || '—'}</p>}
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
  const { locale } = useI18n();
  const theme = storyTheme(story);
  const layout = story.layout ?? 'poster';
  const kind = story.visualKind ?? 'default';
  const sticker = getMemeSticker(story.catalogId ?? story.id, index);
  const { placement: rawPlacement, size, tilt } = getStickerPlacement(story, index, roastLine);
  const placement = exportMode && rawPlacement === 'header-right' ? 'detail-right' : rawPlacement;
  const displayTitle =
    kind === 'summary' && summaryMood === 'chaos'
      ? payload.chaos?.catchphrases[0]
        ? locale === 'en'
          ? `“${payload.chaos.catchphrases[0].label}” and we ship.`
          : locale === 'pt'
            ? `«${payload.chaos.catchphrases[0].label}» e seguimos.`
            : `«${payload.chaos.catchphrases[0].label}» y seguimos.`
        : locale === 'en'
          ? 'Compile. Fail. Repeat.'
          : locale === 'pt'
            ? 'Compilar. Falhar. Repetir.'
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
  const { locale } = useI18n();
  const copy = pick(locale, {
    es: {
      shareQuestion: '¿Cómo fue tu año con IA? #AIWrapped',
      pngAttached: 'PNG descargado. Adjúntalo a tu publicación.',
      shareReady: 'Imagen lista. Pulsa Compartir PNG para elegir una aplicación.',
      pngHighRes: 'PNG descargado en alta resolución. Listo para compartir.',
      pngFailed: 'No se pudo generar el PNG. Inténtalo de nuevo.',
      imgCopied: 'Imagen copiada al portapapeles. Pégala directo en X, Discord o Slack.',
      imgNoClip: 'Tu navegador no permite copiar imágenes; descargamos el PNG.',
      imgFailed: 'No se pudo copiar la imagen. Usa Descargar tarjeta.',
      txtCopied: 'Texto copiado. Pégalo junto a tu tarjeta.',
      txtFailed: 'No se pudo copiar al portapapeles.',
      collectionLabel: 'Colección',
      curatedOpt: 'Selección',
      allOpt: 'Todas',
      chooseStoryAria: 'Elegir Story',
      storyOfAria: (pos: number, label: string) => `Story ${pos}: ${label}`,
      srStatus: (pos: number, len: number, title: string) => `Story ${pos} de ${len}: ${title}`,
      prevBtn: 'Anterior',
      restartTitle: 'Reiniciar',
      pauseBtn: 'Pausar',
      playBtn: 'Reproducir',
      muteBtn: 'Silenciar',
      soundBtn: 'Sonido',
      expandBtn: 'Ampliar',
      nextBtn: 'Siguiente',
      privateNote: 'Tu asistente marcó esta historia como privada.',
      reviewNote: 'Resumen escrito por tu asistente. Revísalo antes de compartirlo.',
      moodAria: 'Estilo de resumen',
      proBtn: '↗ Modo Pro',
      chaosBtn: '✳ Modo Caos',
      formatAria: 'Formato de descarga',
      fmtLabels: { story: 'Stories', x: 'X / grupos', post: 'Post 4:5', square: 'Cuadrado' },
      renderingPng: 'Generando PNG…',
      downloadCard: (dims: string) => `Descargar tarjeta (${dims})`,
      imgCopiedBtn: 'Imagen copiada',
      copyImgBtn: 'Copiar imagen',
      sharePngBtn: 'Compartir PNG',
      shareBtn: 'Compartir',
      copyTxtBtn: 'Copiar texto',
      openX: 'Abrir X',
      editPoster: 'Editar en póster',
      aliasLabel: 'Alias:',
      aliasAria: 'Tu alias en la tarjeta',
      exportHint: 'Sin prompts privados ni rutas locales en el PNG.',
      eyebrow: 'TU REWIND EN TARJETAS',
      heading: 'El año en Stories.',
      dialogAria: 'Reproductor de Stories',
      closeBtn: 'Cerrar',
    },
    en: {
      shareQuestion: 'How was your year with AI? #AIWrapped',
      pngAttached: 'PNG downloaded. Attach it to your post.',
      shareReady: 'Image ready. Press Share PNG to pick an app.',
      pngHighRes: 'High-res PNG downloaded. Ready to share.',
      pngFailed: 'Could not generate PNG. Please try again.',
      imgCopied: 'Image copied to clipboard. Paste it directly into X, Discord, or Slack.',
      imgNoClip: 'Your browser cannot copy images; downloaded the PNG instead.',
      imgFailed: 'Could not copy image. Use Download card instead.',
      txtCopied: 'Caption copied. Paste it alongside your card.',
      txtFailed: 'Could not access clipboard.',
      collectionLabel: 'Deck',
      curatedOpt: 'Curated',
      allOpt: 'All',
      chooseStoryAria: 'Select Story',
      storyOfAria: (pos: number, label: string) => `Story ${pos}: ${label}`,
      srStatus: (pos: number, len: number, title: string) => `Story ${pos} of ${len}: ${title}`,
      prevBtn: 'Previous',
      restartTitle: 'Restart',
      pauseBtn: 'Pause',
      playBtn: 'Play',
      muteBtn: 'Mute',
      soundBtn: 'Sound',
      expandBtn: 'Expand',
      nextBtn: 'Next',
      privateNote: 'Your assistant marked this story as private.',
      reviewNote: 'Written by your assistant. Review carefully before sharing.',
      moodAria: 'Summary mood',
      proBtn: '↗ Pro Mode',
      chaosBtn: '✳ Chaos Mode',
      formatAria: 'Download aspect ratio',
      fmtLabels: { story: 'Stories', x: 'X / socials', post: 'Post 4:5', square: 'Square' },
      renderingPng: 'Rendering PNG…',
      downloadCard: (dims: string) => `Download card (${dims})`,
      imgCopiedBtn: 'Image copied',
      copyImgBtn: 'Copy image',
      sharePngBtn: 'Share PNG',
      shareBtn: 'Share',
      copyTxtBtn: 'Copy caption',
      openX: 'Open X',
      editPoster: 'Edit in poster studio',
      aliasLabel: 'Alias:',
      aliasAria: 'Alias shown on card',
      exportHint: 'No private prompts or local paths in the PNG.',
      eyebrow: 'YOUR REWIND IN CARDS',
      heading: 'Your year in Stories.',
      dialogAria: 'Stories Player',
      closeBtn: 'Close',
    },
    pt: {
      shareQuestion: 'Como foi seu ano com IA? #AIWrapped',
      pngAttached: 'PNG baixado. Anexe à sua publicação.',
      shareReady: 'Imagem pronta. Toque em Compartilhar PNG para escolher o app.',
      pngHighRes: 'PNG baixado em alta resolução. Pronto para compartilhar.',
      pngFailed: 'Não foi possível gerar o PNG. Tente novamente.',
      imgCopied: 'Imagem copiada para a área de transferência. Cole direto no X, Discord ou Slack.',
      imgNoClip: 'Seu navegador não permite copiar imagens; baixamos o PNG.',
      imgFailed: 'Não foi possível copiar a imagem. Use Baixar card.',
      txtCopied: 'Texto copiado. Cole junto ao seu card.',
      txtFailed: 'Não foi possível copiar para a área de transferência.',
      collectionLabel: 'Coleção',
      curatedOpt: 'Seleção',
      allOpt: 'Todas',
      chooseStoryAria: 'Escolher Story',
      storyOfAria: (pos: number, label: string) => `Story ${pos}: ${label}`,
      srStatus: (pos: number, len: number, title: string) => `Story ${pos} de ${len}: ${title}`,
      prevBtn: 'Anterior',
      restartTitle: 'Reiniciar',
      pauseBtn: 'Pausar',
      playBtn: 'Reproduzir',
      muteBtn: 'Silenciar',
      soundBtn: 'Som',
      expandBtn: 'Ampliar',
      nextBtn: 'Próximo',
      privateNote: 'Seu assistente marcou esta história como privada.',
      reviewNote: 'Resumo escrito pelo seu assistente. Revise antes de compartilhar.',
      moodAria: 'Estilo do resumo',
      proBtn: '↗ Modo Pro',
      chaosBtn: '✳ Modo Caos',
      formatAria: 'Formato de download',
      fmtLabels: { story: 'Stories', x: 'X / grupos', post: 'Post 4:5', square: 'Quadrado' },
      renderingPng: 'Gerando PNG…',
      downloadCard: (dims: string) => `Baixar card (${dims})`,
      imgCopiedBtn: 'Imagem copiada',
      copyImgBtn: 'Copiar imagem',
      sharePngBtn: 'Compartilhar PNG',
      shareBtn: 'Compartilhar',
      copyTxtBtn: 'Copiar texto',
      openX: 'Abrir X',
      editPoster: 'Editar no pôster',
      aliasLabel: 'Alias:',
      aliasAria: 'Seu alias no card',
      exportHint: 'Sem prompts privados nem caminhos locais no PNG.',
      eyebrow: 'SEU REWIND EM CARDS',
      heading: 'Seu ano em Stories.',
      dialogAria: 'Player de Stories',
      closeBtn: 'Fechar',
    },
  });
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
    return `${story.caption ?? `${story.title} ${story.value ? `${story.value} ${story.unit}.` : story.detail}`} ${copy.shareQuestion}`;
  }, [story, copy.shareQuestion]);

  const shareUrl =
    !local && !isDemo && typeof window !== 'undefined' && !['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
      ? window.location.href
      : buildShareUrl(locale, collection.year);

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
        setExportMsg(copy.pngAttached);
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
          trackEvent('card_exported', {
            locale,
            viewer: 'stories',
            format: exportFormat,
            mode: summaryMood,
            action: 'share',
          });
          setExportMsg(copy.shareReady);
          return;
        }
      }
      triggerDownload(data, filename);
      trackEvent('card_exported', {
        locale,
        viewer: 'stories',
        format: exportFormat,
        mode: summaryMood,
        action: 'download',
      });
      setExportMsg(copy.pngHighRes);
    } catch {
      setExportMsg(copy.pngFailed);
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
        trackEvent('card_exported', {
          locale,
          viewer: 'stories',
          format: exportFormat,
          mode: summaryMood,
          action: 'copy_image',
        });
        setCopiedImage(true);
        setExportMsg(copy.imgCopied);
        setTimeout(() => setCopiedImage(false), 2500);
      } else {
        triggerDownload(data, filename);
        setExportMsg(copy.imgNoClip);
      }
    } catch {
      setExportMsg(copy.imgFailed);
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
      trackEvent('share_caption_copied', { locale, viewer: 'stories' });
      setCopied(true);
      setExportMsg(copy.txtCopied);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setExportMsg(copy.txtFailed);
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
            {copy.collectionLabel}
            <select
              className="field"
              value={Number(showAll)}
              onChange={event => {
                setShowAll(event.target.value === '1');
                setIndex(0);
                setPlaying(false);
              }}
            >
              <option value="0">{copy.curatedOpt} · {collection.curated.length}</option>
              <option value="1">{copy.allOpt} · {collection.all.length}</option>
            </select>
          </label>
        </div>
      )}

      <div className="story-progress" role="group" aria-label={copy.chooseStoryAria}>
        {stories.map((item, position) => (
          <button
            key={item.id}
            type="button"
            aria-current={position === safeIndex ? 'step' : undefined}
            aria-label={copy.storyOfAria(position + 1, item.label)}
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
        {copy.srStatus(safeIndex + 1, stories.length, story.title)}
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
          <ArrowLeft size={16} aria-hidden="true" /> {copy.prevBtn}
        </button>
        <div className="story-transport">
          <button type="button" onClick={() => { setIndex(0); setPlaying(false); }} title={copy.restartTitle}>
            <RotateCcw size={14} aria-hidden="true" /> {copy.restartTitle}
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
            {playing ? copy.pauseBtn : copy.playBtn}
          </button>
          <button type="button" aria-pressed={Boolean(audio)} onClick={toggleAudio}>
            {audio ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
            {audio ? copy.muteBtn : copy.soundBtn}
          </button>
          {!expanded && (
            <button type="button" onClick={() => setExpanded(true)}>
              <Maximize size={14} aria-hidden="true" /> {copy.expandBtn}
            </button>
          )}
        </div>
        <button type="button" className="secondary-action" disabled={safeIndex === stories.length - 1} onClick={() => step(1)}>
          {copy.nextBtn} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      {showStudio && (
        <div className="card-share-dock">
          {story.editorial && (
            <p className="story-review-note">
              <ShieldCheck size={14} aria-hidden="true" />{' '}
              {story.shareable === false ? copy.privateNote : copy.reviewNote}
            </p>
          )}

          <div className="card-share-controls">
            {hasSummaryToggle && (
              <div className="segmented" role="group" aria-label={copy.moodAria}>
                <button type="button" aria-pressed={summaryMood === 'pro'} onClick={() => setSummaryMood('pro')}>
                  {copy.proBtn}
                </button>
                <button type="button" aria-pressed={summaryMood === 'chaos'} onClick={() => setSummaryMood('chaos')}>
                  {copy.chaosBtn}
                </button>
              </div>
            )}

            <div className="segmented" role="group" aria-label={copy.formatAria}>
              {(Object.keys(CARD_FORMATS) as CardFormat[]).map(key => (
                <button key={key} type="button" aria-pressed={exportFormat === key} onClick={() => setExportFormat(key)}>
                  {copy.fmtLabels[key]}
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
              {busy ? copy.renderingPng : copy.downloadCard(fmt.caption.split(' · ')[0])}
            </button>
            <button
              type="button"
              className="secondary-action"
              disabled={busy || story.shareable === false}
              onClick={() => void copyImageToClipboard()}
            >
              {copiedImage ? <Check size={15} aria-hidden="true" /> : <ImageIcon size={15} aria-hidden="true" />}
              {copiedImage ? copy.imgCopiedBtn : copy.copyImgBtn}
            </button>
            <button
              type="button"
              className="secondary-action"
              disabled={busy || story.shareable === false}
              onClick={() => void exportCard(true)}
            >
              <Share2 size={15} aria-hidden="true" />
              {prepared?.key === exportKey ? copy.sharePngBtn : copy.shareBtn}
            </button>
            <button type="button" className="text-action" disabled={story.shareable === false} onClick={() => void copyCaption()}>
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copy.copyTxtBtn}
            </button>
            {story.shareable !== false && (
              <a
                className="text-action"
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
              >
                {copy.openX} <ArrowUpRight size={15} aria-hidden="true" />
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
                <Sparkles size={14} aria-hidden="true" /> {copy.editPoster}
              </button>
            )}
          </div>

          <div className="card-share-meta">
            <label className="card-alias-inline">
              <span>{copy.aliasLabel}</span>
              <input
                className="field"
                maxLength={24}
                value={alias}
                onChange={e => setAlias(e.target.value.replace(/[^\p{L}\p{N}._-]/gu, ''))}
                aria-label={copy.aliasAria}
              />
            </label>
            <span className="card-export-hint">{copy.exportHint}</span>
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
          {guided && <p className="eyebrow">{copy.eyebrow}</p>}
          <h2 id="result-stories-heading">{copy.heading}</h2>
        </div>
      </div>
      {expanded ? (
        <dialog ref={dialog} className="rewind-dialog" aria-label={copy.dialogAria} onClose={() => setExpanded(false)}>
          <button type="button" className="secondary-action rewind-close" onClick={() => dialog.current?.close()}>
            {copy.closeBtn}
          </button>
          {player}
        </dialog>
      ) : (
        player
      )}
    </section>
  );
}
