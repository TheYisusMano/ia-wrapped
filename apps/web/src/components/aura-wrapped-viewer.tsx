'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { domToPng } from 'modern-screenshot';
import { ArrowUpRight, Check, Copy, Download, FileJson, Film, Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { computeArchetype, computeNightPct, computePeakHour, type PercentileBreakdown, type SubmissionSummary } from '@ai-wrapped/core';
import { getChapters, monthLabel, WrappedChapters } from './wrapped-chapters';
import { buildStories, storyArt, storyTheme, WrappedStories, type WrappedStory } from './wrapped-stories';
import { RewindArt } from './rewind-art';
import { GITHUB_REPO_URL } from '@/lib/utils';

const formats = {
  x: { width: 600, height: 315, scale: 2, caption: '1200 × 630 · X / LinkedIn' },
  story: { width: 360, height: 640, scale: 3, caption: '1080 × 1920 · Stories' },
  post: { width: 360, height: 450, scale: 3, caption: '1080 × 1350 · Post' },
  square: { width: 360, height: 360, scale: 3, caption: '1080 × 1080 · Cuadrado' },
} as const;

const number = (n: number) => n.toLocaleString('es-ES');
export function AuraWrappedViewer({ submission, percentiles, local = false, premiere = false }: { submission: SubmissionSummary; percentiles?: PercentileBreakdown; local?: boolean; premiere?: boolean }) {
  const { payload } = submission;
  const { totals: t, dateRange: range } = payload.pro;
  const year = payload.coverage?.year || submission.year;
  const [format, setFormat] = useState<keyof typeof formats>('x');
  const hasPrompts = t.humanPrompts > 0;
  const githubOnly = Boolean(payload.github && !hasPrompts);
  const [mood, setMood] = useState<'pro' | 'chaos' | 'github' | 'month' | 'highlight'>(githubOnly ? 'github' : 'pro');
  const chapters = useMemo(() => getChapters(payload, year), [payload, year]);
  const stories = useMemo(() => buildStories(payload, chapters, local), [payload, chapters, local]);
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
  const { width, height, scale: exportScale, caption } = formats[format];
  const exportKey = JSON.stringify([format, mood, showAlias, alias, highlight?.id, highlight?.detail, shareMonth, hiddenMetrics]);
  const scale = Math.min(1, available / width);
  const peak = computePeakHour(payload.pro.hourlyPrompts);
  const night = computeNightPct(payload.pro.hourlyPrompts);
  const catchphrase = payload.chaos?.catchphrases[0];
  const archetype = computeArchetype(payload);
  const isPublicGitHub = payload.github?.mode === 'public';
  const title = highlight?.title ?? (chapter ? `Mi capítulo de ${monthLabel(chapter.month)}.` : mood === 'github' ? (isPublicGitHub ? 'También dejaste huella.' : 'También hubo commits.') : mood === 'chaos' ? catchphrase ? `«${catchphrase.label}» y seguimos.` : 'Compilar. Fallar. Repetir.' : night >= 55 ? 'Un prompt más. Y cierro.' : 'Del prompt al commit.');
  const plural = (n: number, singular: string, pluralWord: string) => `${number(n)} ${n === 1 ? singular : pluralWord}`;
  const text =
    highlight
      ? `${highlight.caption ?? `${highlight.title} ${highlight.editorial ? highlight.detail : `${highlight.value} · ${highlight.unit}.`}`} ¿Cómo fue tu año con IA? #AIWrapped`
      : chapter
      ? `En ${monthLabel(chapter.month)} hice ${plural(chapter.prompts ?? 0, 'prompt', 'prompts')} en ${plural(chapter.activeDays, 'día activo', 'días activos')}. ¿Cuál fue tu mes más intenso? #AIWrapped`
      : mood === 'github' && payload.github
      ? `Mi GitHub Wrapped ${year}: ${plural(payload.github.totalContributions, 'contribución', 'contribuciones')} en ${plural(payload.github.activeDays, 'día activo', 'días activos')}. ¿Cómo fue el tuyo? #AIWrapped`
      : `Mi AI Wrapped ${year}: ${plural(t.humanPrompts, 'prompt', 'prompts')}, ${plural(range.totalActiveDays, 'día activo', 'días activos')} y una racha de ${plural(range.maxStreak, 'día', 'días')}. ${mood === 'chaos' && catchphrase ? `Mi frase: «${catchphrase.label}». ` : ''}¿Cómo fue el tuyo? #AIWrapped`;
  const shareUrl = !local && !submission.isDemo && typeof window !== 'undefined' && !['localhost','127.0.0.1','::1'].includes(window.location.hostname) ? window.location.href : GITHUB_REPO_URL;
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
        setMessage('PNG descargado. Adjunta la imagen a tu publicación.');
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
          setMessage('Imagen lista. Pulsa Compartir PNG para elegir una aplicación.');
          return;
        }
      }
      downloadPng(data, filename);
      setMessage('PNG descargado. Adjunta la imagen a tu publicación.');
    } catch { setMessage('No se pudo generar el PNG. Inténtalo de nuevo con esta pestaña abierta.'); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(`${text}\n${shareUrl}`); setCopied(true); setMessage('Texto copiado. Pégalo junto a tu tarjeta.'); }
    catch { setMessage('No se pudo acceder al portapapeles. Puedes seleccionar el texto de abajo.'); }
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
    ? [[number(chapter.prompts ?? 0), 'prompts'], [number(chapter.activeDays), 'días activos'], [number(chapter.toolCalls), 'llamadas a herramientas']]
    : mood === 'github' && payload.github
    ? (isPublicGitHub
      ? [[number(payload.github.totalContributions), githubAccounts.length > 1 ? 'contribuciones · total' : 'contribuciones públicas'], [`${payload.github.activeDays} ${payload.github.activeDays === 1 ? 'día' : 'días'}`, 'días activos · GitHub'], [githubAccounts.length > 1 ? `${githubAccounts.length} cuentas` : `@${payload.github.login}`, githubAccounts.length > 1 ? payload.github.login : 'perfil público'], [String(payload.github.year), 'calendario GitHub']]
      : [[number(payload.github.commits), 'commits · GitHub'], [number(payload.github.pullRequests), 'pull requests'], [number(payload.github.reviews), 'reviews'], [`${payload.github.activeDays} ${payload.github.activeDays === 1 ? 'día' : 'días'}`, 'actividad en GitHub']])
    : mood === 'pro'
      ? [[number(t.humanPrompts), 'prompts humanos'], [number(t.toolCalls), 'llamadas a herramientas'], [`${range.maxStreak} ${range.maxStreak === 1 ? 'día' : 'días'}`, 'mejor racha'], [`${String(peak).padStart(2, '0')}:00`, 'hora pico']]
      : [[number(t.errorSteps + t.statusErrorSteps), 'errores en logs'], t.t3Runs > 0 || (payload.chaos?.scopeSummary.t3FailedRuns || 0) > 0 ? [String(payload.chaos?.scopeSummary.t3FailedRuns || 0), 'runs fallidos · T3'] : [number(t.toolCalls), 'llamadas a herramientas'], [catchphrase ? `${catchphrase.count}×` : '—', catchphrase ? `«${catchphrase.label}»` : 'sin frase recurrente'], [`${night}%`, 'prompts de 18 a 06 h']];
  const visibleMetrics = mainMetrics.filter(([, label]) => !hiddenMetrics.includes(label));
  return <div className={premiere ? 'wrapped-view rewind-premiere-view' : 'wrapped-view'}>
    {premiere ? (
      <div className="rewind-topbar">
        <span className="premiere-edition"><Film size={14} aria-hidden="true" /> AI WRAPPED · {year}</span>
        <span className="premiere-privacy">{submission.isDemo ? 'Demo · Datos ficticios' : <><LockKeyhole size={13} aria-hidden="true" /> Privado · Solo en esta sesión</>}</span>
        <Link className="text-action" href="/upload">Editar fuentes <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    ) : (
    <div className="page-heading"><p className="eyebrow">{submission.isDemo ? 'EJEMPLO · DATOS SINTÉTICOS' : local ? 'TU WRAPPED · PRIVADO EN ESTA PESTAÑA' : 'WRAPPED COMPARTIDO · DATOS DECLARADOS'}</p><h1>Tu año tiene personalidad.</h1><p>{hasPrompts ? 'Elige tu lado Pro o Caos, descarga la tarjeta y deja que tu grupo saque sus conclusiones.' : 'Explora lo que tus fuentes pudieron contar de este año.'}</p></div>)}
    {!payload.coverage && <p className="notice">{submission.isDemo ? 'Esta demo muestra el diseño con datos ficticios. No representa a una persona real.' : 'JSON antiguo: no incluye cobertura por fuente ni método de deduplicación. Sus cifras pueden ser parciales. Vuelve a generar el archivo con la CLI actual.'}</p>}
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
          <summary>Cobertura, privacidad y JSON</summary>
          <p>{payload.coverage?.method || 'El archivo no declara su método. No podemos comprobar la integridad del historial.'}</p>
          {payload.coverage && (
            <ul className="coverage-list">
              {payload.coverage.sources.map(s => (
                <li key={s.name}>
                  <strong>{s.name} <span className={`source-status ${s.status}`}>{({included:'incluida',missing:'sin registros',unsupported:'sin soporte',error:'parcial / error'})[s.status]}</span></strong>
                  {s.files} archivos · {s.note}
                </li>
              ))}
            </ul>
          )}
          <div className="actions">
            <button className="text-action" onClick={downloadData}><FileJson size={16}/> Guardar JSON</button>
            <Link className="text-action" href="/upload">Crear otro Wrapped <ArrowUpRight size={15}/></Link>
          </div>
        </details>
      </div>
    ) : <>
    {showStudio && <>
    <div className="rewind-share-heading"><h2>Comparte tu era developer.</h2><p>Elige el formato y revisa el póster antes de guardarlo.</p></div>
    <div className="studio-layout"><section id="tarjeta" className="studio-preview" tabIndex={-1} aria-label="Vista previa de la tarjeta"><div className="preview-caption"><span>VISTA PREVIA</span><span>{caption}</span></div><div ref={frame} className="card-stage"><div key={`${format}-${mood}-${shareMonth}-${highlight?.id ?? ''}`} className="studio-card-entry" style={{ width: width * scale, height: height * scale, position: 'relative', margin: 'auto' }}><div ref={node} className={`share-card ${format} ${mood}${highlight ? ` highlight-${highlight.id} rewind-theme-${storyTheme(highlight)} rewind-layout-${highlight.layout ?? 'poster'}` : ''}`} style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
      {highlight ? <div className="rewind-export-art"><RewindArt kind={storyArt(highlight)} /></div> : <div className="wrapped-print-pattern share-print-pattern" aria-hidden="true" />}
      <div className="share-top"><span>ai<span className="share-wordmark">wrapped</span><b>{year}</b></span><span>{submission.isDemo ? 'DEMO / FICTICIO' : showAlias ? `@${alias || 'builder'}` : 'REWIND'}</span></div>
      <div className="share-content"><div className="share-title"><div className="share-mark" aria-hidden="true">{mood === 'pro' ? '↗' : '✳'}</div><p>{highlight?.label ?? (chapter ? 'MI MES CON IA' : mood === 'pro' ? 'MI AÑO CON IA' : mood === 'github' ? 'MI AÑO EN GITHUB' : 'MODO CAOS')}</p><h2>{title}</h2><span className="share-archetype">{highlight?.detail ?? (mood === 'github' ? 'Contribuciones de la cuenta · no atribuidas a IA' : chapter ? 'Mi actividad registrada en este mes' : archetype)}</span></div>{visibleMetrics.length > 0 && <div className="share-metrics">{visibleMetrics.map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>}</div>
      <div className="share-footer"><div><strong>{highlight ? `DEV//REWIND · ${year}` : chapter ? `${monthLabel(chapter.month)} · ${year}` : mood === 'github' ? `${payload.github?.year} · captura ${payload.github?.fetchedAt.slice(0,10)}` : `${range.firstDate || 'Sin registros'} → ${range.lastDate || '—'}`}</strong><span>{highlight ? highlight.label : chapter ? 'Capítulo mensual de AI Wrapped' : mood === 'github' ? 'Fuente: GitHub Contributions API' : `${range.totalActiveDays} ${range.totalActiveDays === 1 ? 'día activo' : 'días activos'} · ${payload.environments?.length || 1} ${(payload.environments?.length || 1) === 1 ? 'entorno' : 'entornos'}`}</span></div><span>Haz el tuyo ↗<br/><b>{GITHUB_REPO_URL.replace(/^https?:\/\//, '')}</b></span></div>
    </div></div></div><p className="preview-footnote"><ShieldCheck size={13}/> {highlight?.editorial ? 'Esta tarjeta incluye el resumen de tu asistente. Revisa el texto antes de compartirlo.' : 'La tarjeta no incluye prompts, proyectos ni rutas de tu equipo.'}</p></section>
    <aside className="studio-controls"><div><label className="field-label" htmlFor="alias">Tu alias en la tarjeta</label><input id="alias" className="field" maxLength={24} value={alias} onChange={e => setAlias(e.target.value.replace(/[^\p{L}\p{N}._-]/gu,''))}/></div>{(!githubOnly || selectedStory) && <fieldset><legend>La tarjeta</legend><div className="segmented">{hasPrompts && <><button aria-pressed={mood === 'pro'} onClick={()=>setMood('pro')}>↗ Modo Pro</button><button aria-pressed={mood === 'chaos'} onClick={()=>setMood('chaos')}>✳ Modo Caos</button></>}{selectedStory && <button aria-pressed={mood === 'highlight'} onClick={() => setMood('highlight')}>Mi Story</button>}{shareMonth && <button aria-pressed={mood === 'month'} onClick={() => setMood('month')}>Mes</button>}{payload.github && <button aria-pressed={mood === 'github'} onClick={()=>setMood('github')}>GitHub</button>}</div></fieldset>}<fieldset><legend>El formato</legend><div className="segmented"><button aria-pressed={format === 'x'} onClick={()=>setFormat('x')}>X / grupos</button><button aria-pressed={format === 'story'} onClick={()=>setFormat('story')}>Stories</button><button aria-pressed={format === 'post'} onClick={() => setFormat('post')}>Post 4:5</button><button aria-pressed={format === 'square'} onClick={() => setFormat('square')}>Cuadrado</button></div></fieldset>
      <details className="disclosure">
        <summary>Qué mostrar en el PNG</summary>
        <label className="export-option"><input type="checkbox" checked={showAlias} onChange={event => setShowAlias(event.target.checked)} /> Mostrar alias</label>
        {mainMetrics.map(([, label]) => <label className="export-option" key={label}><input type="checkbox" checked={!hiddenMetrics.includes(label)} onChange={event => setHiddenMetrics(event.target.checked ? hiddenMetrics.filter(item => item !== label) : [...hiddenMetrics, label])} /> Mostrar {label}</label>)}
      </details>
      <button className="primary-action" onClick={() => void download()} disabled={busy}>{busy ? <Loader2 size={17} className="animate-spin"/> : <Download size={17}/>} {busy ? 'Preparando PNG…' : 'Descargar tarjeta'}</button><p className="fine-print">PNG en resolución fija. Sin marcas de botones.</p>
      <button type="button" className="secondary-action" disabled={busy} onClick={() => void download(true)}>{prepared?.key === exportKey ? 'Compartir PNG' : 'Preparar para compartir'}</button>
      <div className="share-copy"><p>{text}</p><div className="actions"><button className="text-action" onClick={copy}>{copied ? <Check size={15}/> : <Copy size={15}/>} Copiar texto</button><a className="text-action" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer">Abrir X <ArrowUpRight size={15}/></a></div><small>X abre un borrador. Adjunta el PNG descargado antes de publicar.</small></div><p role="status" aria-live="polite" className="export-status">{message}</p>
    </aside></div></>}
    {hasPrompts && <WrappedChapters payload={payload} chapters={chapters} local={local} onShare={shareChapter} />}
    <section className="data-section" id="hallazgos" tabIndex={-1}><div className="data-heading"><div><p className="eyebrow">LOS DATOS DETRÁS DEL FLEX</p><h2 className="section-title">Una historia que puedes comprobar.</h2></div><button className="text-action" onClick={downloadData}><FileJson size={16}/> Guardar JSON</button></div>{hasPrompts && <><div className="metric-grid">{[[number(t.humanPrompts),'Prompts humanos'],[number(t.rootConversations),'Sesiones principales'],[number(range.totalActiveDays),'Días con prompts'],[`${range.maxStreak} ${range.maxStreak === 1 ? 'día' : 'días'}`,'Racha más larga']].map(([v,l])=><div key={l}><strong>{v}</strong><span>{l}</span></div>)}</div>
    <div className="charts-grid"><div className="panel"><h3>¿A qué hora se te ocurría otra cosa?</h3><p>Prompts por hora · {payload.timezone}</p><div className="hour-chart" role="img" aria-label={`Prompts por hora. Máximo a las ${peak}:00 con ${payload.pro.hourlyPrompts[peak]} prompts.`}>{payload.pro.hourlyPrompts.map((n,h)=><div key={h} title={`${h}:00 · ${n} prompts`}><i style={{height:`${n / Math.max(...payload.pro.hourlyPrompts,1)*110}px`}}/><span>{h%6===0 ? `${h}h` : ''}</span></div>)}</div></div><div className="panel"><h3>Tu mezcla de herramientas</h3><p>Prompts por fuente después de deduplicar.</p><div className="source-bars">{Object.entries(payload.pro.platforms).sort((a,b)=>b[1].prompts-a[1].prompts).map(([name,stats])=><div key={name}><span>{name}</span><b>{number(stats.prompts)}</b><i style={{width:`${stats.prompts/Math.max(t.humanPrompts,1)*100}%`}}/></div>)}{!Object.keys(payload.pro.platforms).length && <p>Este archivo no incluye desglose por fuente.</p>}</div></div></div></>}
    {payload.github && <section className="panel github-section"><p className="eyebrow">GITHUB · FUENTE INDEPENDIENTE</p><h3 className="section-title">También dejaste huella en el grafo.</h3><p>{githubAccounts.length > 1 ? `${githubAccounts.length} cuentas conectadas (${payload.github.login})` : `@${payload.github.login}`} · {payload.github.year} · captura {payload.github.fetchedAt.slice(0,10)}{isPublicGitHub ? ' · incluye perfil público' : ''}</p><div className="metric-grid">{(isPublicGitHub ? [[payload.github.totalContributions,'Contribuciones'],[payload.github.activeDays,'Días activos']] : [[payload.github.commits,'Commits'],[payload.github.pullRequests,'Pull requests'],[payload.github.reviews,'Reviews'],[payload.github.activeDays,'Días activos']]).map(([v,l])=><div key={l}><strong>{Number(v).toLocaleString('es-ES')}</strong><span>{l}</span></div>)}</div>{githubAccounts.length > 1 && <ul className="coverage-list">{githubAccounts.map(acc => <li key={acc.login}><strong>@{acc.login}</strong>{acc.totalContributions.toLocaleString('es-ES')} contribuciones · {acc.activeDays} días activos{acc.mode === 'public' ? ' · perfil público' : ` · ${acc.commits.toLocaleString('es-ES')} commits · ${acc.pullRequests} PRs`}</li>)}</ul>}<p>{isPublicGitHub ? 'Incluye calendario público de GitHub (sin actividad privada ni desglose en cuentas públicas). Conecta un token read:user en el navegador o usa --github en la CLI para ver commits, PRs, reviews y actividad privada.' : 'Contribuciones según GitHub, no todos los commits de todos los repos. No demuestran uso de IA. Los totales pueden incluir contribuciones privadas si tu configuración de GitHub las muestra; no incluimos sus nombres.'}</p></section>}
    <details className="disclosure"><summary>Cobertura, método y límites</summary><p>{payload.coverage?.method || 'El archivo no declara su método. No podemos comprobar la integridad del historial.'}</p><ul className="coverage-list">{payload.coverage?.sources.map(s=><li key={s.name}><strong>{s.name} <span className={`source-status ${s.status}`}>{({included:'incluida',missing:'sin registros',unsupported:'sin soporte',error:'parcial / error'})[s.status]}</span></strong>{s.files} archivos · {s.note}</li>)}</ul><ul>{payload.coverage?.warnings.map(w=><li key={w}>{w}</li>)}<li>Los errores no prueban que un prompt los causó. Los runs fallidos de T3 pueden coincidir con errores de herramientas y no se suman.</li><li>Una hora pico es una franja local. «Nocturno» significa de 18:00 a 05:59.</li><li>No medimos productividad, dinero gastado ni tiempo ahorrado.</li></ul>{payload.coverage && <p>{payload.coverage.excludedRecords} registros excluidos por fecha fuera del año, fecha inválida o JSON incompleto.</p>}{percentiles && <p>Referencias de comunidad: {percentiles.sampleSize} perfiles reales declarados. No mostramos percentiles con menos de 20 perfiles.</p>}<p>Generado: {payload.generatedAt}. {local ? 'El archivo se procesa en tu navegador y no se envía al servidor.' : 'Los datos de un perfil público son declarados, no certificados.'}</p></details>
    </section><div className="closing-cta"><p>Ahora pásalo al grupo.<br/><strong>Siempre hay alguien con una racha más larga.</strong></p><Link className="secondary-action" href="/upload">Crear otro Wrapped <ArrowUpRight size={17}/></Link></div>
    </>}
  </div>;
}
