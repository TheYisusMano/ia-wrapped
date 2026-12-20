'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { domToPng } from 'modern-screenshot';
import { ArrowUpRight, Check, Copy, Download, FileJson, Film, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { computeArchetype, computeNightPct, computePeakHour, type PercentileBreakdown, type SubmissionSummary } from '@ai-wrapped/core';
import { useI18n } from '@/components/i18n-provider';
import { trackEvent } from '@/lib/analytics';
import { fmtNumber, pick, translateArchetype, translatePayloadNote } from '@/lib/i18n';
import { getChapters, monthLabel, WrappedChapters } from './wrapped-chapters';
import { buildStories, storyArt, storyTheme, WrappedStories, type WrappedStory } from './wrapped-stories';
import { RewindArt } from './rewind-art';
import { buildShareUrl, GITHUB_REPO_URL } from '@/lib/utils';

const formats = {
  x: { width: 600, height: 315, scale: 2, caption: '1200 × 630 · X / LinkedIn' },
  story: { width: 360, height: 640, scale: 3, caption: '1080 × 1920 · Stories' },
  post: { width: 360, height: 450, scale: 3, caption: '1080 × 1350 · Post' },
  square: { width: 360, height: 360, scale: 3, caption: '1080 × 1080 · Square' },
} as const;

export function AuraWrappedViewer({ submission, percentiles, local = false, premiere = false }: { submission: SubmissionSummary; percentiles?: PercentileBreakdown; local?: boolean; premiere?: boolean }) {
  const { locale } = useI18n();
  const number = (n: number) => fmtNumber(n, locale);
  const { payload } = submission;
  const { totals: t, dateRange: range } = payload.pro;
  const year = payload.coverage?.year || submission.year;
  const [format, setFormat] = useState<keyof typeof formats>('x');
  const hasPrompts = t.humanPrompts > 0;
  const githubOnly = Boolean(payload.github && !hasPrompts);
  const [mood, setMood] = useState<'pro' | 'chaos' | 'github' | 'month' | 'highlight'>(githubOnly ? 'github' : 'pro');
  const chapters = useMemo(() => getChapters(payload, year), [payload, year]);
  const stories = useMemo(() => buildStories(payload, chapters, local, locale), [payload, chapters, local, locale]);
  const [selectedStory, setSelectedStory] = useState<WrappedStory>();
  const highlight = mood === 'highlight' ? selectedStory : undefined;
  const showStudio = hasPrompts || githubOnly || Boolean(highlight);
  const [shareMonth, setShareMonth] = useState('');
  const chapter = mood === 'month' ? chapters.find(row => row.month === shareMonth) : undefined;
  const [alias, setAlias] = useState(submission.anonymousMode ? 'builder' : submission.handle);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showAlias, setShowAlias] = useState(true);
  const [hiddenMetrics, setHiddenMetrics] = useState<string[]>([]);
  const [prepared, setPrepared] = useState<{ data: string; key: string; file?: File }>();
  const [copied, setCopied] = useState(false);
  const node = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(600);
  useEffect(() => { if (!frame.current) return; const observer = new ResizeObserver(entries => setAvailable(entries[0].contentRect.width)); observer.observe(frame.current); return () => observer.disconnect(); }, [showStudio]);
  const { width, height, scale: exportScale } = formats[format];
  const caption = format === 'square'
    ? locale === 'en' ? '1080 × 1080 · Square' : locale === 'pt' ? '1080 × 1080 · Quadrado' : '1080 × 1080 · Cuadrado'
    : formats[format].caption;
  const exportKey = JSON.stringify([format, mood, showAlias, alias, highlight?.id, highlight?.detail, shareMonth, hiddenMetrics]);
  const scale = Math.min(1, available / width);
  const peak = computePeakHour(payload.pro.hourlyPrompts);
  const night = computeNightPct(payload.pro.hourlyPrompts);
  const catchphrase = payload.chaos?.catchphrases[0];
  const archetype = translateArchetype(computeArchetype(payload), locale);
  const isPublicGitHub = payload.github?.mode === 'public';

  const copy = pick(locale, {
    es: {
      chapterTitle: (m: string) => `Mi capítulo de ${m}.`,
      ghPublicTitle: 'También dejaste huella.',
      ghPrivateTitle: 'También hubo commits.',
      chaosCatchphrase: (phrase: string) => `«${phrase}» y seguimos.`,
      chaosDefault: 'Compilar. Fallar. Repetir.',
      proNight: 'Un prompt más. Y cierro.',
      proDefault: 'Del prompt al commit.',
      promptS: 'prompt',
      promptP: 'prompts',
      activeDayS: 'día activo',
      activeDayP: 'días activos',
      contribS: 'contribución',
      contribP: 'contribuciones',
      dayS: 'día',
      dayP: 'días',
      envS: 'entorno',
      envP: 'entornos',
      shareHighlightQ: '¿Cómo fue tu año con IA? #AIWrapped',
      shareChapter: (m: string, p: string, d: string) =>
        `En ${m} hice ${p} en ${d}. ¿Cuál fue tu mes más intenso? #AIWrapped`,
      shareGh: (c: string, d: string) =>
        `Mi GitHub Wrapped ${year}: ${c} en ${d}. ¿Cómo fue el tuyo? #AIWrapped`,
      shareMain: (p: string, d: string, s: string, phrase?: string) =>
        `Mi AI Wrapped ${year}: ${p}, ${d} y una racha de ${s}. ${phrase ? `Mi frase: «${phrase}». ` : ''}¿Cómo fue el tuyo? #AIWrapped`,
      pngDownloaded: 'PNG descargado. Adjunta la imagen a tu publicación.',
      shareReady: 'Imagen lista. Pulsa Compartir PNG para elegir una aplicación.',
      pngError: 'No se pudo generar el PNG. Inténtalo de nuevo con esta pestaña abierta.',
      copiedMsg: 'Texto copiado. Pégalo junto a tu tarjeta.',
      copyError: 'No se pudo acceder al portapapeles. Puedes seleccionar el texto de abajo.',
      toolsLabel: 'llamadas a herramientas',
      ghTotalContrib: 'contribuciones · total',
      ghPublicContrib: 'contribuciones públicas',
      ghActiveDays: 'días activos · GitHub',
      ghAccountsCount: (n: number) => `${n} cuentas`,
      ghPublicProfile: 'perfil público',
      ghCalendar: 'calendario GitHub',
      ghCommits: 'commits · GitHub',
      ghActivity: 'actividad en GitHub',
      humanPrompts: 'prompts humanos',
      bestStreak: 'mejor racha',
      peakHour: 'hora pico',
      errorLogs: 'errores en logs',
      failedT3: 'runs fallidos · T3',
      noCatchphrase: 'sin frase recurrente',
      nightPrompts: 'prompts de 18 a 06 h',
      demoTopPrivacy: 'Demo · Datos ficticios',
      localTopPrivacy: 'Privado · Solo en esta sesión',
      editSources: 'Editar fuentes',
      eyebrowDemo: 'EJEMPLO · DATOS SINTÉTICOS',
      eyebrowLocal: 'TU WRAPPED · PRIVADO EN ESTA PESTAÑA',
      eyebrowShared: 'WRAPPED COMPARTIDO · DATOS DECLARADOS',
      headingTitle: 'Tu año tiene personalidad.',
      headingSubPrompts: 'Elige tu lado Pro o Caos, descarga la tarjeta y deja que tu grupo saque sus conclusiones.',
      headingSubOther: 'Explora lo que tus fuentes pudieron contar de este año.',
      noCoverageDemo: 'Esta demo muestra el diseño con datos ficticios. No representa a una persona real.',
      noCoverageOld:
        'JSON antiguo: no incluye cobertura por fuente ni método de deduplicación. Sus cifras pueden ser parciales. Vuelve a generar el archivo con la CLI actual.',
      footerSummary: 'Cobertura, privacidad y JSON',
      noMethod: 'El archivo no declara su método. No podemos comprobar la integridad del historial.',
      filesLabel: 'archivos',
      saveJson: 'Guardar JSON',
      createAnother: 'Crear otro Wrapped',
      statusLabels: { included: 'incluida', missing: 'sin registros', unsupported: 'sin soporte', error: 'parcial / error' },
      shareHeading: 'Comparte tu era developer.',
      shareSub: 'Elige el formato y revisa el póster antes de guardarlo.',
      previewAria: 'Vista previa de la tarjeta',
      previewCap: 'VISTA PREVIA',
      demoBadge: 'DEMO / FICTICIO',
      eyebrowMonth: 'MI MES CON IA',
      eyebrowPro: 'MI AÑO CON IA',
      eyebrowGh: 'MI AÑO EN GITHUB',
      eyebrowChaos: 'MODO CAOS',
      ghSub: 'Contribuciones de la cuenta · no atribuidas a IA',
      monthSub: 'Mi actividad registrada en este mes',
      noRecords: 'Sin registros',
      monthChapterFoot: 'Capítulo mensual de AI Wrapped',
      ghSourceFoot: 'Fuente: GitHub Contributions API',
      capture: 'captura',
      makeYours: 'Haz el tuyo ↗',
      previewWarnEditorial: 'Esta tarjeta incluye el resumen de tu asistente. Revisa el texto antes de compartirlo.',
      previewWarnClean: 'La tarjeta no incluye prompts, proyectos ni rutas de tu equipo.',
      aliasLabel: 'Tu alias en la tarjeta',
      cardLegend: 'La tarjeta',
      modePro: '↗ Modo Pro',
      modeChaos: '✳ Modo Caos',
      modeHighlight: 'Mi Story',
      modeMonth: 'Mes',
      formatLegend: 'El formato',
      fmtX: 'X / grupos',
      fmtPost: 'Post 4:5',
      fmtSquare: 'Cuadrado',
      exportOptSummary: 'Qué mostrar en el PNG',
      showAlias: 'Mostrar alias',
      showMetric: (lbl: string) => `Mostrar ${lbl}`,
      preparingPng: 'Preparando PNG…',
      downloadCard: 'Descargar tarjeta',
      fixedResHint: 'PNG en resolución fija. Sin marcas de botones.',
      sharePng: 'Compartir PNG',
      prepareShare: 'Preparar para compartir',
      copyText: 'Copiar texto',
      openX: 'Abrir X',
      xHint: 'X abre un borrador. Adjunta el PNG descargado antes de publicar.',
      dataEyebrow: 'LOS DATOS DETRÁS DEL FLEX',
      dataTitle: 'Una historia que puedes comprobar.',
      mHumanPrompts: 'Prompts humanos',
      mSessions: 'Sesiones principales',
      mDaysWithPrompts: 'Días con prompts',
      mLongestStreak: 'Racha más larga',
      chartHourTitle: '¿A qué hora se te ocurría otra cosa?',
      chartHourSub: 'Prompts por hora',
      chartHourAria: (p: number, c: number) => `Prompts por hora. Máximo a las ${p}:00 con ${c} prompts.`,
      chartToolsTitle: 'Tu mezcla de herramientas',
      chartToolsSub: 'Prompts por fuente después de deduplicar.',
      chartToolsEmpty: 'Este archivo no incluye desglose por fuente.',
      ghEyebrow: 'GITHUB · FUENTE INDEPENDIENTE',
      ghSectionTitle: 'También dejaste huella en el grafo.',
      ghConnected: (n: number, login: string) => `${n} cuentas conectadas (${login})`,
      ghPublicIncl: ' · incluye perfil público',
      ghContribs: 'Contribuciones',
      ghActive: 'Días activos',
      ghPublicNote:
        'Incluye calendario público de GitHub (sin actividad privada ni desglose en cuentas públicas). Conecta un token read:user en el navegador o usa --github en la CLI para ver commits, PRs, reviews y actividad privada.',
      ghPrivateNote:
        'Contribuciones según GitHub, no todos los commits de todos los repos. No demuestran uso de IA. Los totales pueden incluir contribuciones privadas si tu configuración de GitHub las muestra; no incluimos sus nombres.',
      methodSummary: 'Cobertura, método y límites',
      limit1: 'Los errores no prueban que un prompt los causó. Los runs fallidos de T3 pueden coincidir con errores de herramientas y no se suman.',
      limit2: 'Una hora pico es una franja local. «Nocturno» significa de 18:00 a 05:59.',
      limit3: 'No medimos productividad, dinero gastado ni tiempo ahorrado.',
      excludedText: (n: number) => `${n} registros excluidos por fecha fuera del año, fecha inválida o JSON incompleto.`,
      percentileText: (n: number) => `Referencias de comunidad: ${n} perfiles reales declarados. No mostramos percentiles con menos de 20 perfiles.`,
      generatedLabel: 'Generado:',
      localProcessNote: 'El archivo se procesa en tu navegador y no se envía al servidor.',
      publicProcessNote: 'Los datos de un perfil público son declarados, no certificados.',
      closingLine1: 'Ahora pásalo al grupo.',
      closingLine2: 'Siempre hay alguien con una racha más larga.',
    },
    en: {
      chapterTitle: (m: string) => `My ${m} chapter.`,
      ghPublicTitle: 'You also left your mark.',
      ghPrivateTitle: 'Commits happened too.',
      chaosCatchphrase: (phrase: string) => `“${phrase}” and we keep shipping.`,
      chaosDefault: 'Compile. Fail. Repeat.',
      proNight: 'One more prompt. Then sleep.',
      proDefault: 'From prompt to commit.',
      promptS: 'prompt',
      promptP: 'prompts',
      activeDayS: 'active day',
      activeDayP: 'active days',
      contribS: 'contribution',
      contribP: 'contributions',
      dayS: 'day',
      dayP: 'days',
      envS: 'machine',
      envP: 'machines',
      shareHighlightQ: 'How was your year with AI? #AIWrapped',
      shareChapter: (m: string, p: string, d: string) =>
        `In ${m} I sent ${p} across ${d}. What was your peak month? #AIWrapped`,
      shareGh: (c: string, d: string) =>
        `My ${year} GitHub Wrapped: ${c} across ${d}. How was yours? #AIWrapped`,
      shareMain: (p: string, d: string, s: string, phrase?: string) =>
        `My ${year} AI Wrapped: ${p}, ${d}, and a ${s} streak. ${phrase ? `Catchphrase: “${phrase}”. ` : ''}How was yours? #AIWrapped`,
      pngDownloaded: 'PNG downloaded. Attach the image to your post.',
      shareReady: 'Image ready. Press Share PNG to pick an app.',
      pngError: 'Could not generate PNG. Try again while this tab is open.',
      copiedMsg: 'Caption copied. Paste it alongside your card.',
      copyError: 'Clipboard unavailable. You can select the text below manually.',
      toolsLabel: 'tool calls',
      ghTotalContrib: 'total contributions',
      ghPublicContrib: 'public contributions',
      ghActiveDays: 'active days · GitHub',
      ghAccountsCount: (n: number) => `${n} accounts`,
      ghPublicProfile: 'public profile',
      ghCalendar: 'GitHub calendar',
      ghCommits: 'commits · GitHub',
      ghActivity: 'GitHub activity',
      humanPrompts: 'human prompts',
      bestStreak: 'longest streak',
      peakHour: 'peak hour',
      errorLogs: 'log errors',
      failedT3: 'failed runs · T3',
      noCatchphrase: 'no catchphrase found',
      nightPrompts: 'prompts from 6 PM–6 AM',
      demoTopPrivacy: 'Demo · Synthetic data',
      localTopPrivacy: 'Private · Browser session only',
      editSources: 'Edit sources',
      eyebrowDemo: 'SAMPLE · SYNTHETIC DATA',
      eyebrowLocal: 'YOUR WRAPPED · PRIVATE TO THIS TAB',
      eyebrowShared: 'SHARED WRAPPED · SELF-REPORTED DATA',
      headingTitle: 'Your year has personality.',
      headingSubPrompts: 'Pick Pro or Chaos mode, download your card, and let your team draw conclusions.',
      headingSubOther: 'Explore what your connected sources recorded this year.',
      noCoverageDemo: 'This demo previews the layout with synthetic metrics. It does not represent a real developer.',
      noCoverageOld:
        'Legacy JSON: source coverage and deduplication method are missing, so numbers may be partial. Re-export using the latest CLI.',
      footerSummary: 'Coverage, privacy & JSON',
      noMethod: 'This file does not declare a parsing method. History completeness cannot be verified.',
      filesLabel: 'files',
      saveJson: 'Save JSON',
      createAnother: 'Create another Wrapped',
      statusLabels: { included: 'included', missing: 'no records', unsupported: 'unsupported', error: 'partial / error' },
      shareHeading: 'Share your developer era.',
      shareSub: 'Pick an aspect ratio and inspect the poster before saving.',
      previewAria: 'Card preview',
      previewCap: 'PREVIEW',
      demoBadge: 'DEMO / SYNTHETIC',
      eyebrowMonth: 'MY MONTH WITH AI',
      eyebrowPro: 'MY YEAR WITH AI',
      eyebrowGh: 'MY YEAR ON GITHUB',
      eyebrowChaos: 'CHAOS MODE',
      ghSub: 'Account contributions · not attributed to AI',
      monthSub: 'My recorded activity this month',
      noRecords: 'No records',
      monthChapterFoot: 'Monthly AI Wrapped chapter',
      ghSourceFoot: 'Source: GitHub Contributions API',
      capture: 'snapshot',
      makeYours: 'Make yours ↗',
      previewWarnEditorial: 'This card includes a summary written by your assistant. Review before sharing.',
      previewWarnClean: 'This card contains zero prompts, projects, or local file paths.',
      aliasLabel: 'Alias shown on card',
      cardLegend: 'Card mode',
      modePro: '↗ Pro Mode',
      modeChaos: '✳ Chaos Mode',
      modeHighlight: 'My Story',
      modeMonth: 'Month',
      formatLegend: 'Aspect ratio',
      fmtX: 'X / socials',
      fmtPost: 'Post 4:5',
      fmtSquare: 'Square',
      exportOptSummary: 'What to include in PNG',
      showAlias: 'Show alias',
      showMetric: (lbl: string) => `Show ${lbl}`,
      preparingPng: 'Rendering PNG…',
      downloadCard: 'Download card',
      fixedResHint: 'Fixed-resolution PNG. Zero UI chrome.',
      sharePng: 'Share PNG',
      prepareShare: 'Prepare to share',
      copyText: 'Copy caption',
      openX: 'Open X',
      xHint: 'X opens a draft post. Attach your downloaded PNG before posting.',
      dataEyebrow: 'THE DATA BEHIND THE FLEX',
      dataTitle: 'A story you can verify.',
      mHumanPrompts: 'Human prompts',
      mSessions: 'Root sessions',
      mDaysWithPrompts: 'Days with prompts',
      mLongestStreak: 'Longest streak',
      chartHourTitle: 'When did inspiration strike?',
      chartHourSub: 'Prompts by hour',
      chartHourAria: (p: number, c: number) => `Prompts by hour. Peak at ${p}:00 with ${c} prompts.`,
      chartToolsTitle: 'Your tool stack mix',
      chartToolsSub: 'Prompts per source after deduplication.',
      chartToolsEmpty: 'This file does not include a per-source breakdown.',
      ghEyebrow: 'GITHUB · INDEPENDENT SOURCE',
      ghSectionTitle: 'You also left tracks on the graph.',
      ghConnected: (n: number, login: string) => `${n} connected accounts (${login})`,
      ghPublicIncl: ' · includes public profile',
      ghContribs: 'Contributions',
      ghActive: 'Active days',
      ghPublicNote:
        'Includes GitHub public calendar only (private activity and per-type breakdown are hidden). Add a read:user token in the browser or run --github in the CLI for commits, PRs, reviews, and private activity.',
      ghPrivateNote:
        'Contributions per GitHub API, not every local commit across all repos. They do not imply AI usage. Totals include private counts only if your GitHub profile enables them; repo names are never stored.',
      methodSummary: 'Coverage, method & limits',
      limit1: 'Log errors do not prove a prompt caused them. Failed T3 runs may overlap with tool errors and are tracked separately.',
      limit2: 'Peak hours use local time. "Night shift" covers 18:00 to 05:59.',
      limit3: 'We never estimate productivity, spend, or hours saved.',
      excludedText: (n: number) => `${n} records excluded due to out-of-year dates, invalid timestamps, or malformed JSON.`,
      percentileText: (n: number) => `Community baseline: ${n} real self-reported profiles. Percentiles require at least 20 profiles.`,
      generatedLabel: 'Generated:',
      localProcessNote: 'Processed entirely in your browser and never sent to the server.',
      publicProcessNote: 'Public profile stats are self-reported, not independently audited.',
      closingLine1: 'Now drop it in the group chat.',
      closingLine2: 'Someone always has a longer streak.',
    },
    pt: {
      chapterTitle: (m: string) => `Meu capítulo de ${m}.`,
      ghPublicTitle: 'Você também deixou marca.',
      ghPrivateTitle: 'Também teve commit.',
      chaosCatchphrase: (phrase: string) => `“${phrase}” e seguimos.`,
      chaosDefault: 'Compilar. Falhar. Repetir.',
      proNight: 'Mais um prompt. E eu vou dormir.',
      proDefault: 'Do prompt ao commit.',
      promptS: 'prompt',
      promptP: 'prompts',
      activeDayS: 'dia ativo',
      activeDayP: 'dias ativos',
      contribS: 'contribuição',
      contribP: 'contribuições',
      dayS: 'dia',
      dayP: 'dias',
      envS: 'ambiente',
      envP: 'ambientes',
      shareHighlightQ: 'Como foi seu ano com IA? #AIWrapped',
      shareChapter: (m: string, p: string, d: string) =>
        `Em ${m} enviei ${p} em ${d}. Qual foi seu mês mais intenso? #AIWrapped`,
      shareGh: (c: string, d: string) =>
        `Meu GitHub Wrapped ${year}: ${c} em ${d}. Como foi o seu? #AIWrapped`,
      shareMain: (p: string, d: string, s: string, phrase?: string) =>
        `Meu AI Wrapped ${year}: ${p}, ${d} e uma sequência de ${s}. ${phrase ? `Minha frase: “${phrase}”. ` : ''}Como foi o seu? #AIWrapped`,
      pngDownloaded: 'PNG baixado. Anexe a imagem à sua publicação.',
      shareReady: 'Imagem pronta. Toque em Compartilhar PNG para escolher o app.',
      pngError: 'Não foi possível gerar o PNG. Tente novamente com esta aba aberta.',
      copiedMsg: 'Texto copiado. Cole junto ao seu card.',
      copyError: 'Não foi possível acessar a área de transferência. Selecione o texto abaixo.',
      toolsLabel: 'chamadas de ferramentas',
      ghTotalContrib: 'contribuições · total',
      ghPublicContrib: 'contribuições públicas',
      ghActiveDays: 'dias ativos · GitHub',
      ghAccountsCount: (n: number) => `${n} contas`,
      ghPublicProfile: 'perfil público',
      ghCalendar: 'calendário GitHub',
      ghCommits: 'commits · GitHub',
      ghActivity: 'atividade no GitHub',
      humanPrompts: 'prompts humanos',
      bestStreak: 'melhor sequência',
      peakHour: 'hora de pico',
      errorLogs: 'erros nos logs',
      failedT3: 'runs com falha · T3',
      noCatchphrase: 'sem frase recorrente',
      nightPrompts: 'prompts das 18h às 06h',
      demoTopPrivacy: 'Demo · Dados fictícios',
      localTopPrivacy: 'Privado · Apenas nesta sessão',
      editSources: 'Editar fontes',
      eyebrowDemo: 'EXEMPLO · DADOS SINTÉTICOS',
      eyebrowLocal: 'SEU WRAPPED · PRIVADO NESTA ABA',
      eyebrowShared: 'WRAPPED COMPARTILHADO · DADOS DECLARADOS',
      headingTitle: 'Seu ano tem personalidade.',
      headingSubPrompts: 'Escolha o modo Pro ou Caos, baixe o card e deixe seu grupo tirar conclusões.',
      headingSubOther: 'Explore o que suas fontes conseguiram registrar deste ano.',
      noCoverageDemo: 'Esta demo mostra o layout com dados fictícios. Não representa uma pessoa real.',
      noCoverageOld:
        'JSON antigo: não inclui cobertura por fonte nem método de deduplicação. Os números podem ser parciais. Gere o arquivo novamente com a CLI atual.',
      footerSummary: 'Cobertura, privacidade e JSON',
      noMethod: 'O arquivo não declara o método. Não podemos verificar a integridade do histórico.',
      filesLabel: 'arquivos',
      saveJson: 'Salvar JSON',
      createAnother: 'Criar outro Wrapped',
      statusLabels: { included: 'incluída', missing: 'sem registros', unsupported: 'sem suporte', error: 'parcial / erro' },
      shareHeading: 'Compartilhe sua era developer.',
      shareSub: 'Escolha o formato e revise o pôster antes de salvar.',
      previewAria: 'Prévia do card',
      previewCap: 'PRÉVIA',
      demoBadge: 'DEMO / FICTÍCIO',
      eyebrowMonth: 'MEU MÊS COM IA',
      eyebrowPro: 'MEU ANO COM IA',
      eyebrowGh: 'MEU ANO NO GITHUB',
      eyebrowChaos: 'MODO CAOS',
      ghSub: 'Contribuições da conta · não atribuídas à IA',
      monthSub: 'Minha atividade registrada neste mês',
      noRecords: 'Sem registros',
      monthChapterFoot: 'Capítulo mensal do AI Wrapped',
      ghSourceFoot: 'Fonte: GitHub Contributions API',
      capture: 'captura',
      makeYours: 'Faça o seu ↗',
      previewWarnEditorial: 'Este card inclui um resumo escrito pelo seu assistente. Revise antes de compartilhar.',
      previewWarnClean: 'O card não inclui prompts, projetos nem caminhos locais da sua máquina.',
      aliasLabel: 'Seu alias no card',
      cardLegend: 'O card',
      modePro: '↗ Modo Pro',
      modeChaos: '✳ Modo Caos',
      modeHighlight: 'Meu Story',
      modeMonth: 'Mês',
      formatLegend: 'O formato',
      fmtX: 'X / grupos',
      fmtPost: 'Post 4:5',
      fmtSquare: 'Quadrado',
      exportOptSummary: 'O que mostrar no PNG',
      showAlias: 'Mostrar alias',
      showMetric: (lbl: string) => `Mostrar ${lbl}`,
      preparingPng: 'Preparando PNG…',
      downloadCard: 'Baixar card',
      fixedResHint: 'PNG em resolução fixa. Sem marcas de botões.',
      sharePng: 'Compartilhar PNG',
      prepareShare: 'Preparar para compartilhar',
      copyText: 'Copiar texto',
      openX: 'Abrir X',
      xHint: 'O X abre um rascunho. Anexe o PNG baixado antes de publicar.',
      dataEyebrow: 'OS DADOS POR TRÁS DO FLEX',
      dataTitle: 'Uma história que você pode conferir.',
      mHumanPrompts: 'Prompts humanos',
      mSessions: 'Sessões principais',
      mDaysWithPrompts: 'Dias com prompts',
      mLongestStreak: 'Maior sequência',
      chartHourTitle: 'Que horas vinham mais ideias?',
      chartHourSub: 'Prompts por hora',
      chartHourAria: (p: number, c: number) => `Prompts por hora. Pico às ${p}:00 com ${c} prompts.`,
      chartToolsTitle: 'Seu mix de ferramentas',
      chartToolsSub: 'Prompts por fonte após deduplicação.',
      chartToolsEmpty: 'Este arquivo não inclui detalhamento por fonte.',
      ghEyebrow: 'GITHUB · FONTE INDEPENDENTE',
      ghSectionTitle: 'Você também deixou marca no gráfico.',
      ghConnected: (n: number, login: string) => `${n} contas conectadas (${login})`,
      ghPublicIncl: ' · inclui perfil público',
      ghContribs: 'Contribuições',
      ghActive: 'Dias ativos',
      ghPublicNote:
        'Inclui apenas o calendário público do GitHub (sem atividade privada nem detalhamento em contas públicas). Conecte um token read:user no navegador ou use --github na CLI para ver commits, PRs, reviews e atividade privada.',
      ghPrivateNote:
        'Contribuições segundo o GitHub, não todos os commits de todos os repositórios. Não comprovam uso de IA. Os totais podem incluir contribuições privadas se sua configuração do GitHub exibi-las; nunca incluímos seus nomes.',
      methodSummary: 'Cobertura, método e limites',
      limit1: 'Erros nos logs não provam que um prompt os causou. Runs com falha do T3 podem coincidir com erros de ferramentas e são contados separadamente.',
      limit2: 'Horário de pico usa hora local. «Noturno» significa de 18:00 a 05:59.',
      limit3: 'Não medimos produtividade, dinheiro gasto nem tempo economizado.',
      excludedText: (n: number) => `${n} registros excluídos por data fora do ano, timestamp inválido ou JSON incompleto.`,
      percentileText: (n: number) => `Referências da comunidade: ${n} perfis reais declarados. Não exibimos percentis com menos de 20 perfis.`,
      generatedLabel: 'Gerado:',
      localProcessNote: 'O arquivo é processado no seu navegador e nunca enviado ao servidor.',
      publicProcessNote: 'Dados de um perfil público são autodeclarados, não certificados.',
      closingLine1: 'Agora manda no grupo.',
      closingLine2: 'Sempre tem alguém com uma sequência maior.',
    },
  });

  const activeMonth = chapter ? monthLabel(chapter.month, locale) : '';
  const title = highlight?.title ?? (chapter ? copy.chapterTitle(activeMonth) : mood === 'github' ? (isPublicGitHub ? copy.ghPublicTitle : copy.ghPrivateTitle) : mood === 'chaos' ? catchphrase ? copy.chaosCatchphrase(catchphrase.label) : copy.chaosDefault : night >= 55 ? copy.proNight : copy.proDefault);
  const plural = (n: number, singular: string, pluralWord: string) => `${number(n)} ${n === 1 ? singular : pluralWord}`;
  const text =
    highlight
      ? `${highlight.caption ?? `${highlight.title} ${highlight.editorial ? highlight.detail : `${highlight.value} · ${highlight.unit}.`}`} ${copy.shareHighlightQ}`
      : chapter
      ? copy.shareChapter(activeMonth, plural(chapter.prompts ?? 0, copy.promptS, copy.promptP), plural(chapter.activeDays, copy.activeDayS, copy.activeDayP))
      : mood === 'github' && payload.github
      ? copy.shareGh(plural(payload.github.totalContributions, copy.contribS, copy.contribP), plural(payload.github.activeDays, copy.activeDayS, copy.activeDayP))
      : copy.shareMain(plural(t.humanPrompts, copy.promptS, copy.promptP), plural(range.totalActiveDays, copy.activeDayS, copy.activeDayP), plural(range.maxStreak, copy.dayS, copy.dayP), mood === 'chaos' ? catchphrase?.label : undefined);
  const shareUrl = !local && !submission.isDemo && typeof window !== 'undefined' && !['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
    ? window.location.href
    : buildShareUrl(locale, year);
  function downloadPng(data: string, filename: string) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = data;
    link.click();
  }
  const filename = `ai-wrapped-${year}-${format}-${mood}.png`;
  async function download(share = false) {
    if (share && prepared?.key === exportKey && prepared.file && navigator.canShare?.({ files: [prepared.file] })) {
      try {
        await navigator.share({ files: [prepared.file], title });
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        downloadPng(prepared.data, filename);
        setMessage(copy.pngDownloaded);
      }
      return;
    }
    if (!node.current || busy) return;
    setBusy(true); setMessage('');
    try {
      await document.fonts.ready;
      const data = await domToPng(node.current, { scale: exportScale, width, height, backgroundColor: '#141810', style: { transform: 'none' } });
      if (share) {
        const blob = await (await fetch(data)).blob();
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          setPrepared({ data, file, key: exportKey });
          setMessage(copy.shareReady);
          return;
        }
      }
      downloadPng(data, filename);
      trackEvent('card_exported', {
        locale,
        viewer: 'poster',
        format,
        mode: mood,
        action: share ? 'share' : 'download',
      });
      setMessage(copy.pngDownloaded);
    } catch { setMessage(copy.pngError); }
    finally { setBusy(false); }
  }
  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(`${text}\n${shareUrl}`);
      trackEvent('share_caption_copied', { locale, viewer: 'poster' });
      setCopied(true);
      setMessage(copy.copiedMsg);
    }
    catch { setMessage(copy.copyError); }
  }
  function downloadData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `wrapped-${year}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const githubAccounts = payload.githubAccounts?.length ? payload.githubAccounts : payload.github ? [payload.github] : [];
  function shareChapter(month: string) {
    setShareMonth(month);
    setMood('month');
    setMessage('');
    frame.current?.closest('section')?.focus({ preventScroll: true });
    frame.current?.closest('section')?.scrollIntoView({ block: 'start' });
  }
  function shareStory(story: WrappedStory) {
    setSelectedStory(story);
    setMood('highlight');
    setFormat('story');
    setMessage('');
    requestAnimationFrame(() => {
      const preview = frame.current?.closest('section');
      preview?.focus({ preventScroll: true });
      preview?.scrollIntoView({ block: 'start' });
    });
  }
  const mainMetrics = highlight
    ? highlight.value ? [[highlight.value, highlight.unit]] : []
    : chapter
    ? [[number(chapter.prompts ?? 0), 'prompts'], [number(chapter.activeDays), copy.activeDayP], [number(chapter.toolCalls), copy.toolsLabel]]
    : mood === 'github' && payload.github
    ? (isPublicGitHub
      ? [[number(payload.github.totalContributions), githubAccounts.length > 1 ? copy.ghTotalContrib : copy.ghPublicContrib], [plural(payload.github.activeDays, copy.dayS, copy.dayP), copy.ghActiveDays], [githubAccounts.length > 1 ? copy.ghAccountsCount(githubAccounts.length) : `@${payload.github.login}`, githubAccounts.length > 1 ? payload.github.login : copy.ghPublicProfile], [String(payload.github.year), copy.ghCalendar]]
      : [[number(payload.github.commits), copy.ghCommits], [number(payload.github.pullRequests), 'pull requests'], [number(payload.github.reviews), 'reviews'], [plural(payload.github.activeDays, copy.dayS, copy.dayP), copy.ghActivity]])
    : mood === 'pro'
      ? [[number(t.humanPrompts), copy.humanPrompts], [number(t.toolCalls), copy.toolsLabel], [plural(range.maxStreak, copy.dayS, copy.dayP), copy.bestStreak], [`${String(peak).padStart(2, '0')}:00`, copy.peakHour]]
      : [[number(t.errorSteps + t.statusErrorSteps), copy.errorLogs], t.t3Runs > 0 || (payload.chaos?.scopeSummary.t3FailedRuns || 0) > 0 ? [String(payload.chaos?.scopeSummary.t3FailedRuns || 0), copy.failedT3] : [number(t.toolCalls), copy.toolsLabel], [catchphrase ? `${catchphrase.count}×` : '—', catchphrase ? `«${catchphrase.label}»` : copy.noCatchphrase], [`${night}%`, copy.nightPrompts]];
  const visibleMetrics = mainMetrics.filter(([, label]) => !hiddenMetrics.includes(label));

  return <div className={premiere ? 'wrapped-view rewind-premiere-view' : 'wrapped-view'}>
    {premiere ? (
      <div className="rewind-topbar">
        <span className="premiere-edition"><Film size={14} aria-hidden="true" /> AI WRAPPED · {year}</span>
        <span className="premiere-privacy">{submission.isDemo ? copy.demoTopPrivacy : <><LockKeyhole size={13} aria-hidden="true" /> {copy.localTopPrivacy}</>}</span>
        <Link className="text-action" href="/upload">{copy.editSources} <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    ) : (
    <div className="page-heading"><p className="eyebrow">{submission.isDemo ? copy.eyebrowDemo : local ? copy.eyebrowLocal : copy.eyebrowShared}</p><h1>{copy.headingTitle}</h1><p>{hasPrompts ? copy.headingSubPrompts : copy.headingSubOther}</p></div>)}
    {!payload.coverage && <p className="notice">{submission.isDemo ? copy.noCoverageDemo : copy.noCoverageOld}</p>}
    <WrappedStories
      collection={stories}
      showStudio={showStudio}
      guided={premiere}
      alias={alias}
      isDemo={submission.isDemo}
      local={local}
      onShare={premiere ? undefined : shareStory}
    />
    {premiere ? (
      <div className="rewind-compact-footer">
        <details className="disclosure">
          <summary>{copy.footerSummary}</summary>
          <p>{payload.coverage?.method || copy.noMethod}</p>
          {payload.coverage && (
            <ul className="coverage-list">
              {payload.coverage.sources.map(s => (
                <li key={s.name}>
                  <strong>{s.name} <span className={`source-status ${s.status}`}>{copy.statusLabels[s.status]}</span></strong>
                  {s.files} {copy.filesLabel} · {translatePayloadNote(s.note, locale)}
                </li>
              ))}
            </ul>
          )}
          <div className="actions">
            <button className="text-action" onClick={downloadData}><FileJson size={16}/> {copy.saveJson}</button>
            <Link className="text-action" href="/upload">{copy.createAnother} <ArrowUpRight size={15}/></Link>
          </div>
        </details>
      </div>
    ) : <>
    {showStudio && <>
    <div className="rewind-share-heading"><h2>{copy.shareHeading}</h2><p>{copy.shareSub}</p></div>
    <div className="studio-layout"><section id="tarjeta" className="studio-preview" tabIndex={-1} aria-label={copy.previewAria}><div className="preview-caption"><span>{copy.previewCap}</span><span>{caption}</span></div><div ref={frame} className="card-stage"><div key={`${format}-${mood}-${shareMonth}-${highlight?.id ?? ''}`} className="studio-card-entry" style={{ width: width * scale, height: height * scale, position: 'relative', margin: 'auto' }}><div ref={node} className={`share-card ${format} ${mood}${highlight ? ` highlight-${highlight.id} rewind-theme-${storyTheme(highlight)} rewind-layout-${highlight.layout ?? 'poster'}` : ''}`} style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
      {highlight ? <div className="rewind-export-art"><RewindArt kind={storyArt(highlight)} /></div> : <div className="wrapped-print-pattern share-print-pattern" aria-hidden="true" />}
      <div className="share-top"><span>ai<span className="share-wordmark">wrapped</span><b>{year}</b></span><span>{submission.isDemo ? copy.demoBadge : showAlias ? `@${alias || 'builder'}` : 'REWIND'}</span></div>
      <div className="share-content"><div className="share-title"><div className="share-mark" aria-hidden="true">{mood === 'pro' ? '↗' : '✳'}</div><p>{highlight?.label ?? (chapter ? copy.eyebrowMonth : mood === 'pro' ? copy.eyebrowPro : mood === 'github' ? copy.eyebrowGh : copy.eyebrowChaos)}</p><h2>{title}</h2><span className="share-archetype">{highlight?.detail ?? (mood === 'github' ? copy.ghSub : chapter ? copy.monthSub : archetype)}</span></div>{visibleMetrics.length > 0 && <div className="share-metrics">{visibleMetrics.map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>}</div>
      <div className="share-footer"><div><strong>{highlight ? `DEV//REWIND · ${year}` : chapter ? `${activeMonth} · ${year}` : mood === 'github' ? `${payload.github?.year} · ${copy.capture} ${payload.github?.fetchedAt.slice(0,10)}` : `${range.firstDate || copy.noRecords} → ${range.lastDate || '—'}`}</strong><span>{highlight ? highlight.label : chapter ? copy.monthChapterFoot : mood === 'github' ? copy.ghSourceFoot : `${plural(range.totalActiveDays, copy.activeDayS, copy.activeDayP)} · ${plural(payload.environments?.length || 1, copy.envS, copy.envP)}`}</span></div><span>{copy.makeYours}<br/><b>{GITHUB_REPO_URL.replace(/^https?:\/\//, '')}</b></span></div>
    </div></div></div><p className="preview-footnote"><ShieldCheck size={13}/> {highlight?.editorial ? copy.previewWarnEditorial : copy.previewWarnClean}</p></section>
    <aside className="studio-controls"><div><label className="field-label" htmlFor="alias">{copy.aliasLabel}</label><input id="alias" className="field" maxLength={24} value={alias} onChange={e => setAlias(e.target.value.replace(/[^\p{L}\p{N}._-]/gu,''))}/></div>{(!githubOnly || selectedStory) && <fieldset><legend>{copy.cardLegend}</legend><div className="segmented">{hasPrompts && <><button aria-pressed={mood === 'pro'} onClick={()=>setMood('pro')}>{copy.modePro}</button><button aria-pressed={mood === 'chaos'} onClick={()=>setMood('chaos')}>{copy.modeChaos}</button></>}{selectedStory && <button aria-pressed={mood === 'highlight'} onClick={() => setMood('highlight')}>{copy.modeHighlight}</button>}{shareMonth && <button aria-pressed={mood === 'month'} onClick={() => setMood('month')}>{copy.modeMonth}</button>}{payload.github && <button aria-pressed={mood === 'github'} onClick={()=>setMood('github')}>GitHub</button>}</div></fieldset>}<fieldset><legend>{copy.formatLegend}</legend><div className="segmented"><button aria-pressed={format === 'x'} onClick={()=>setFormat('x')}>{copy.fmtX}</button><button aria-pressed={format === 'story'} onClick={()=>setFormat('story')}>Stories</button><button aria-pressed={format === 'post'} onClick={() => setFormat('post')}>{copy.fmtPost}</button><button aria-pressed={format === 'square'} onClick={() => setFormat('square')}>{copy.fmtSquare}</button></div></fieldset>
      <details className="disclosure">
        <summary>{copy.exportOptSummary}</summary>
        <label className="export-option"><input type="checkbox" checked={showAlias} onChange={event => setShowAlias(event.target.checked)} /> {copy.showAlias}</label>
        {mainMetrics.map(([, label]) => <label className="export-option" key={label}><input type="checkbox" checked={!hiddenMetrics.includes(label)} onChange={event => setHiddenMetrics(event.target.checked ? hiddenMetrics.filter(item => item !== label) : [...hiddenMetrics, label])} /> {copy.showMetric(label)}</label>)}
      </details>
      <button className="primary-action" onClick={() => void download()} disabled={busy}>{busy ? <Loader2 size={17} className="animate-spin"/> : <Download size={17}/>} {busy ? copy.preparingPng : copy.downloadCard}</button><p className="fine-print">{copy.fixedResHint}</p>
      <button type="button" className="secondary-action" disabled={busy} onClick={() => void download(true)}>{prepared?.key === exportKey ? copy.sharePng : copy.prepareShare}</button>
      <div className="share-copy"><p>{text}</p><div className="actions"><button className="text-action" onClick={copyCaption}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copy.copyText}</button><a className="text-action" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer">{copy.openX} <ArrowUpRight size={15}/></a></div><small>{copy.xHint}</small></div><p role="status" aria-live="polite" className="export-status">{message}</p>
    </aside></div></>}
    {hasPrompts && <WrappedChapters payload={payload} chapters={chapters} local={local} onShare={shareChapter} />}
    <section className="data-section" id="hallazgos" tabIndex={-1}><div className="data-heading"><div><p className="eyebrow">{copy.dataEyebrow}</p><h2 className="section-title">{copy.dataTitle}</h2></div><button className="text-action" onClick={downloadData}><FileJson size={16}/> {copy.saveJson}</button></div>{hasPrompts && <><div className="metric-grid">{[[number(t.humanPrompts),copy.mHumanPrompts],[number(t.rootConversations),copy.mSessions],[number(range.totalActiveDays),copy.mDaysWithPrompts],[plural(range.maxStreak, copy.dayS, copy.dayP),copy.mLongestStreak]].map(([v,l])=><div key={l}><strong>{v}</strong><span>{l}</span></div>)}</div>
    <div className="charts-grid"><div className="panel"><h3>{copy.chartHourTitle}</h3><p>{copy.chartHourSub} · {payload.timezone}</p><div className="hour-chart" role="img" aria-label={copy.chartHourAria(peak, payload.pro.hourlyPrompts[peak])}>{payload.pro.hourlyPrompts.map((n,h)=><div key={h} title={`${h}:00 · ${n} prompts`}><i style={{height:`${n / Math.max(...payload.pro.hourlyPrompts,1)*110}px`}}/><span>{h%6===0 ? `${h}h` : ''}</span></div>)}</div></div><div className="panel"><h3>{copy.chartToolsTitle}</h3><p>{copy.chartToolsSub}</p><div className="source-bars">{Object.entries(payload.pro.platforms).sort((a,b)=>b[1].prompts-a[1].prompts).map(([name,stats])=><div key={name}><span>{name}</span><b>{number(stats.prompts)}</b><i style={{width:`${stats.prompts/Math.max(t.humanPrompts,1)*100}%`}}/></div>)}{!Object.keys(payload.pro.platforms).length && <p>{copy.chartToolsEmpty}</p>}</div></div></div></>}
    {payload.github && <section className="panel github-section"><p className="eyebrow">{copy.ghEyebrow}</p><h3 className="section-title">{copy.ghSectionTitle}</h3><p>{githubAccounts.length > 1 ? copy.ghConnected(githubAccounts.length, payload.github.login) : `@${payload.github.login}`} · {payload.github.year} · {copy.capture} {payload.github.fetchedAt.slice(0,10)}{isPublicGitHub ? copy.ghPublicIncl : ''}</p><div className="metric-grid">{(isPublicGitHub ? [[payload.github.totalContributions,copy.ghContribs],[payload.github.activeDays,copy.ghActive]] : [[payload.github.commits,'Commits'],[payload.github.pullRequests,'Pull requests'],[payload.github.reviews,'Reviews'],[payload.github.activeDays,copy.ghActive]]).map(([v,l])=><div key={l}><strong>{number(Number(v))}</strong><span>{l}</span></div>)}</div>{githubAccounts.length > 1 && <ul className="coverage-list">{githubAccounts.map(acc => <li key={acc.login}><strong>@{acc.login}</strong>{number(acc.totalContributions)} {copy.contribP} · {plural(acc.activeDays, copy.activeDayS, copy.activeDayP)}{acc.mode === 'public' ? ` · ${copy.ghPublicProfile}` : ` · ${number(acc.commits)} commits · ${acc.pullRequests} PRs`}</li>)}</ul>}<p>{isPublicGitHub ? copy.ghPublicNote : copy.ghPrivateNote}</p></section>}
    <details className="disclosure"><summary>{copy.methodSummary}</summary><p>{payload.coverage?.method || copy.noMethod}</p><ul className="coverage-list">{payload.coverage?.sources.map(s=><li key={s.name}><strong>{s.name} <span className={`source-status ${s.status}`}>{copy.statusLabels[s.status]}</span></strong>{s.files} {copy.filesLabel} · {translatePayloadNote(s.note, locale)}</li>)}</ul><ul>{payload.coverage?.warnings.map(w=><li key={w}>{translatePayloadNote(w, locale)}</li>)}<li>{copy.limit1}</li><li>{copy.limit2}</li><li>{copy.limit3}</li></ul>{payload.coverage && <p>{copy.excludedText(payload.coverage.excludedRecords)}</p>}{percentiles && <p>{copy.percentileText(percentiles.sampleSize)}</p>}<p>{copy.generatedLabel} {payload.generatedAt}. {local ? copy.localProcessNote : copy.publicProcessNote}</p></details>
    </section><div className="closing-cta"><p>{copy.closingLine1}<br/><strong>{copy.closingLine2}</strong></p><Link className="secondary-action" href="/upload">{copy.createAnother} <ArrowUpRight size={17}/></Link></div>
    </>}
  </div>;
}