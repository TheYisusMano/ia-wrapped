import { normalizeWrappedInput, type WrappedPayload } from './schema.js';
import { sanitizePayload } from './sanitizer.js';

type GitHubSnapshot = NonNullable<WrappedPayload['github']>;

/**
 * Deduplicate snapshots from the same GitHub account (keeping newest capture)
 * while combining distinct accounts (e.g. personal + work) without double-counting active days.
 */
export function mergeGitHubSnapshots(snapshots: GitHubSnapshot[]): {
  github?: GitHubSnapshot;
  githubAccounts: GitHubSnapshot[];
  mixedModes: boolean;
  missingDates: boolean;
} {
  if (!snapshots.length) return { github: undefined, githubAccounts: [], mixedModes: false, missingDates: false };

  const byLogin = new Map<string, GitHubSnapshot>();
  for (const snap of snapshots) {
    const key = snap.login.trim().toLowerCase();
    const existing = byLogin.get(key);
    if (!existing || snap.fetchedAt.localeCompare(existing.fetchedAt) >= 0) {
      byLogin.set(key, snap);
    }
  }

  const githubAccounts = [...byLogin.values()];
  if (githubAccounts.length === 1) {
    return { github: githubAccounts[0], githubAccounts, mixedModes: false, missingDates: false };
  }

  const hasPublic = githubAccounts.some(a => a.mode === 'public');
  const hasFull = githubAccounts.some(a => a.mode !== 'public');
  const mixedModes = hasPublic && hasFull;

  const allHaveDates = githubAccounts.every(a => Array.isArray(a.activeDates));
  const unionDates = new Set<string>();
  for (const acc of githubAccounts) {
    for (const d of acc.activeDates || []) unionDates.add(d);
  }
  const activeDates = allHaveDates ? [...unionDates].sort() : undefined;
  const activeDays = activeDates
    ? activeDates.length
    : Math.min(366, githubAccounts.reduce((n, a) => n + a.activeDays, 0));

  const label = githubAccounts.map(a => a.login).join(' + ');
  const login = label.length <= 100 ? label : `${githubAccounts[0].login} + ${githubAccounts.length - 1} más`;
  const newestFetchedAt = githubAccounts.map(a => a.fetchedAt).sort().at(-1)!;

  return {
    github: {
      login,
      year: githubAccounts[0].year,
      fetchedAt: newestFetchedAt,
      mode: hasPublic ? 'public' : 'full',
      totalContributions: githubAccounts.reduce((n, a) => n + a.totalContributions, 0),
      commits: githubAccounts.reduce((n, a) => n + a.commits, 0),
      pullRequests: githubAccounts.reduce((n, a) => n + a.pullRequests, 0),
      issues: githubAccounts.reduce((n, a) => n + a.issues, 0),
      reviews: githubAccounts.reduce((n, a) => n + a.reviews, 0),
      restrictedContributions: githubAccounts.reduce((n, a) => n + a.restrictedContributions, 0),
      activeDays,
      ...(activeDates ? { activeDates } : {}),
    },
    githubAccounts,
    mixedModes,
    missingDates: !allHaveDates,
  };
}

/** Rebuild metrics from content-free event identifiers, never add snapshot totals. */
export function mergeWrappedEnvironments(inputs: WrappedPayload[]): WrappedPayload {
  if (!inputs.length) throw new Error('Selecciona al menos un entorno.');
  if (inputs.length === 1) return sanitizePayload(inputs[0], true);
  if (inputs.some(p => !p.eventIndex || !p.environment || !p.coverage)) throw new Error('Para combinar entornos, exporta todos con la CLI actual. Los JSON antiguos se pueden abrir individualmente.');
  const year = inputs[0].coverage!.year, timezone = inputs[0].timezone;
  if (inputs.some(p => p.coverage!.year !== year || p.timezone !== timezone)) throw new Error('Los entornos deben usar el mismo año y zona horaria. Vuelve a exportar con --year y --timezone iguales.');
  const ordered = [...inputs].sort((a,b)=>a.generatedAt.localeCompare(b.generatedAt));
  const events = new Map<string, NonNullable<WrappedPayload['eventIndex']>[number]>();
  const runs = new Map<string, NonNullable<WrappedPayload['runIndex']>[number]>();
  const environments = new Map<string, { id: string; label: string; generatedAt: string }>();
  let read = 0;
  for (const p of ordered) {
    for (const e of p.eventIndex!) { events.set(e.id, e); read++; }
    for (const r of p.runIndex || []) runs.set(r.id,r);
    for (const env of p.environments || [{ ...p.environment!, generatedAt:p.generatedAt }]) environments.set(env.id,env);
  }
  const days = new Set<string>(), hours = Array(24).fill(0), dow = Array(7).fill(0);
  const models: WrappedPayload['pro']['t3Models'] = {}, platforms: WrappedPayload['pro']['platforms'] = {};
  const sessions = new Map<string, {id:string; platform:string; title:string; stepCount:number; userPrompts:number; toolCalls:number; child:boolean}>();
  const monthly = new Map<string,{prompts:number; steps:number; toolCalls:number; days:Set<string>}>();
  const tools = new Map<string,number>(), phrases = new Map<string,number>();
  let prompts=0,userWords=0,aiWords=0,toolCalls=0,errors=0,assistants=0;
  for (const e of events.values()) {
    const platform = platforms[e.source] ||= { rootConvs:0,subagents:0,prompts:0,steps:0,toolCalls:0 };
    let session = sessions.get(e.session);
    if (!session) { session = {id:e.session,platform:e.source,title:`Sesión ${sessions.size+1}`,stepCount:0,userPrompts:0,toolCalls:0,child:e.child}; sessions.set(e.session,session); }
    const month = e.day.slice(0,7), m = monthly.get(month) || {prompts:0,steps:0,toolCalls:0,days:new Set<string>()}; monthly.set(month,m);
    platform.steps++; session.stepCount++; m.steps++;
    if (e.kind==='user') { prompts++; userWords+=e.words; hours[e.hour]++; dow[new Date(`${e.day}T12:00:00Z`).getUTCDay()]++; days.add(e.day); m.days.add(e.day); m.prompts++; platform.prompts++; session.userPrompts++; if(e.phrase)phrases.set(e.phrase,(phrases.get(e.phrase)||0)+1); }
    else if(e.kind==='tool'){toolCalls++;platform.toolCalls++;session.toolCalls++;m.toolCalls++;tools.set(e.tool||'Sin nombre',(tools.get(e.tool||'Sin nombre')||0)+1);}
    else if(e.kind==='error')errors++;
    else {assistants++;aiWords+=e.words;}
  }
  for(const s of sessions.values()){if(s.child)platforms[s.platform].subagents++;else platforms[s.platform].rootConvs++;}
  for(const r of runs.values()){
    const m=models[r.model] ||= {runs:0,completed:0,failed:0,interrupted:0,cancelled:0,durationMs:0};m.runs++;m.durationMs+=r.durationMs;
    if(['completed','failed','interrupted','cancelled'].includes(r.status))m[r.status as 'completed']++;
  }
  const sorted=[...days].sort();let streak=0,maxStreak=0,previous=0;
  for(const d of sorted){const n=Date.parse(d);streak=n-previous===86400000?streak+1:1;previous=n;maxStreak=Math.max(maxStreak,streak);}
  const collectedGh = ordered.flatMap(p => (p.githubAccounts?.length ? p.githubAccounts : p.github ? [p.github] : []));
  const { github, githubAccounts, mixedModes, missingDates } = mergeGitHubSnapshots(collectedGh);
  const ghWarnings = githubAccounts.length
    ? [
        'GitHub conserva la captura más reciente por cada cuenta y combina cuentas distintas.',
        ...(mixedModes ? ['Algunas cuentas de GitHub son públicas y otras completas; la tarjeta combinada muestra totales de contribuciones.'] : []),
        ...(missingDates ? ['Alguna cuenta de GitHub no incluía calendario por fecha; los días activos combinados pueden solaparse.'] : []),
      ]
    : [];
  const sourceMap=new Map<string,NonNullable<WrappedPayload['coverage']>['sources'][number]>();
  for(const p of inputs)for(const s of p.coverage!.sources)sourceMap.set(`${p.environment!.label}: ${s.name}`,{...s,name:`${p.environment!.label}: ${s.name}`});
  return sanitizePayload(normalizeWrappedInput({
    schemaVersion:'1.0',generatedAt:new Date().toISOString(),timezone,hostUser:'dev',
    environment:{id:'combined',label:`${environments.size} entornos`},environments:[...environments.values()],eventIndex:[...events.values()],runIndex:[...runs.values()],github,
    ...(githubAccounts.length ? { githubAccounts } : {}),
    coverage:{year,sources:[...sourceMap.values()],warnings:[...new Set([...inputs.flatMap(p=>p.coverage!.warnings), `${read-events.size} registros duplicados eliminados por identificador estable. Copias con IDs o fechas diferentes pueden no reconocerse.`, ...ghWarnings])],excludedRecords:inputs.reduce((n,p)=>n+p.coverage!.excludedRecords,0),includesText:false,method:'Unión de eventos por ID anónimo; snapshots de runs por ID; misma zona horaria y año. Ningún texto de prompt se importa en el índice.'},
    pro:{dateRange:{firstDate:sorted[0]||'',lastDate:sorted.at(-1)||'',totalActiveDays:days.size,maxStreak},totals:{rootConversations:[...sessions.values()].filter(s=>!s.child).length,subagentConversations:[...sessions.values()].filter(s=>s.child).length,humanPrompts:prompts,totalSteps:events.size,plannerResponses:assistants,toolCalls,errorSteps:errors,statusErrorSteps:0,userWords,totalAiWords:aiWords,aiOutputWords:aiWords,t3Runs:runs.size,t3RunDurationMinutes:Math.round([...runs.values()].reduce((n,r)=>n+r.durationMs,0)/60000),avgPromptWords:prompts?Math.round(userWords/prompts):0},platforms,t3Models:models,hourlyPrompts:hours,dowPrompts:dow,monthlySummary:[...monthly].sort().map(([month,m])=>({month,prompts:m.prompts,steps:m.steps,toolCalls:m.toolCalls,activeDays:m.days.size})),topTools:[...tools].sort((a,b)=>b[1]-a[1]).slice(0,12),topConversationsBySteps:[...sessions.values()].filter(s=>!s.child).sort((a,b)=>b.stepCount-a.stepCount).slice(0,6),topicBuckets:[]},
    chaos:{scopeSummary:{errorMessageSteps:errors,stepStatusErrorCount:0,totalChaosEvents:errors,t3FailedRuns:Object.values(models).reduce((n,m)=>n+m.failed,0),t3InterruptedRuns:Object.values(models).reduce((n,m)=>n+m.interrupted,0)},catchphrases:[...phrases].sort((a,b)=>b[1]-a[1]).map(([label,count])=>({label,count,note:'Prompt completo normalizado.'})),highlights:[],worstDays:[],worstConversations:[]},
  }),true);
}
