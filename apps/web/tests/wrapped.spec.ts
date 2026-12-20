import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const payload=({generatedAt:'2026-12-01T00:00:00Z',timezone:'UTC',environment:{id:'mac',label:'Mac de prueba'},coverage:{year:2026,sources:[{name:'Claude Code',status:'included',files:1,note:'fixture'}],warnings:[],excludedRecords:0,method:'fixture'},eventIndex:[{id:'a'.repeat(32),session:'b'.repeat(32),source:'Claude Code',day:'2026-12-01',hour:13,kind:'user',words:1,child:false,phrase:'sigue'}],runIndex:[],pro:{dateRange:{firstDate:'2026-12-01',lastDate:'2026-12-01',totalActiveDays:1,maxStreak:1},totals:{rootConversations:1,humanPrompts:1,totalSteps:1,toolCalls:0,userWords:1,totalAiWords:0},platforms:{'Claude Code':{rootConvs:1,subagents:0,prompts:1,steps:1,toolCalls:0}},hourlyPrompts:Array.from({length:24},(_,h)=>h===13?1:0),dowPrompts:[0,0,1,0,0,0,0]}});
const file=(p:unknown,name='wrapped.json')=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
test('private multi-environment import, deduplication and fixed-size PNG exports',async({page})=>{
 const posts:string[]=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/'))posts.push(r.url());});
 await page.goto('/upload');
 await page.locator('input[type=file]').setInputFiles([file(payload),file({...payload,environment:{id:'vps',label:'VPS de prueba'}},'vps.json')]);
 await expect(page.getByRole('heading', { name: 'El año en Stories.' })).toBeVisible();
 await expect(page.locator('.result-story-stage .story-stat strong')).toHaveText('1');
 await page.getByText('Cobertura, privacidad y JSON').click();
 await expect(page.getByText('VPS de prueba',{exact:true}).first()).toBeVisible();
 await page.getByRole('button', { name: /Tu póster final/ }).click();
 for(const format of ['x','story']){
  await page.getByRole('button',{name: format === 'x' ? 'X / grupos' : 'Stories',exact:true}).click();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:/Descargar tarjeta/}).click();
  const download=await downloadPromise;const location=await download.path();const image=await fs.readFile(location!);
  expect(image.readUInt32BE(16)).toBe(format==='x'?1200:1080);expect(image.readUInt32BE(20)).toBe(format==='x'?630:1920);
  await download.saveAs(`../../output/verified-${format}.png`);
 }
 await page.getByRole('button',{name:'✳ Modo Caos',exact:true}).click();
 await expect(page.locator('.result-story-stage h3')).toContainText('sigue');
 expect(posts).toEqual([]);
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:'../../output/mobile-studio.png',fullPage:true});
});
test('landing stays usable on mobile; malformed files fail without publishing',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('link',{name:'Generar mi Wrapped',exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:'../../output/mobile-home.png',fullPage:true});
 await page.getByRole('link',{name:'Generar mi Wrapped',exact:true}).click();
 await page.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{bad')});
 await expect(page.getByRole('alert').filter({hasText:'JSON válido'})).toBeVisible();
 await page.locator('input[type=file]').setInputFiles([file(payload),file({...payload,timezone:'America/Caracas'},'other.json')]);
 await expect(page.getByRole('alert').filter({hasText:'mismo año y zona horaria'})).toBeVisible();
});
test('GitHub card is separate and unknown profiles return 404',async({page})=>{
 const github={login:'test-dev',year:2026,fetchedAt:'2026-12-01T00:00:00Z',totalContributions:123,commits:100,pullRequests:12,issues:1,reviews:10,activeDays:30,restrictedContributions:0};
 await page.goto('/upload');await page.locator('input[type=file]').setInputFiles(file({...payload,github}));
 await page.getByRole('button',{name:/El grafo/}).click();
 await expect(page.locator('.result-story-stage')).toContainText('123');
 await expect(page.locator('.result-story-stage')).toContainText('no atribuidas a IA');
 const response=await page.goto('/u/this-profile-does-not-exist');expect(response?.status()).toBe(404);
});
test('one-click demo, browser jsonl parsing and public github connect work without CLI',async({page,request})=>{
 const badGh=await request.get('/api/github?username=bad%20user&year=2026');
 expect(badGh.status()).toBe(400);
 await page.goto('/');
 await page.getByRole('link',{name:'Probar en 1 clic',exact:true}).click();
 await expect(page.getByRole('heading', { name: 'El año en Stories.' })).toBeVisible();
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.route('/api/github*',route=>{
  const username=new URL(route.request().url()).searchParams.get('username')||'octocat';
  if(username==='fospuca-dev'){
   return route.fulfill({json:{login:'fospuca-dev',year:2026,fetchedAt:'2026-12-02T00:00:00Z',mode:'public',totalContributions:18,commits:0,pullRequests:0,issues:0,reviews:0,activeDays:2,activeDates:['2026-01-02','2026-01-03'],restrictedContributions:0}});
  }
  return route.fulfill({json:{login:'octocat',year:2026,fetchedAt:'2026-12-01T00:00:00Z',mode:'public',totalContributions:42,commits:0,pullRequests:0,issues:0,reviews:0,activeDays:2,activeDates:['2026-01-01','2026-01-02'],restrictedContributions:0}});
 });
 await page.getByRole('link',{name:'Editar fuentes'}).click();
 await page.getByPlaceholder('Tu usuario de GitHub').fill('octocat');
 await page.getByRole('button',{name:'Conectar GitHub',exact:true}).click();
 await page.getByPlaceholder('Tu usuario de GitHub').fill('fospuca-dev');
 await page.getByRole('button',{name:'Conectar GitHub',exact:true}).click();
 await page.getByRole('link',{name:'Ver mi Rewind'}).click();
 await page.getByRole('button',{name:/El grafo/}).click();
 await expect(page.locator('.result-story-stage')).toContainText('60');
 await expect(page.locator('.result-story-stage')).toContainText('3 días');
 await page.goto('/upload');
 await page.getByText('Más formas de añadir datos').click();
 await expect(page.getByText('¿Dónde están mis logs? (Mac, Linux y Windows)')).toBeVisible();
 await page.route('/api/github*',route=>route.fulfill({json:{login:'octocat',year:2026,fetchedAt:'2026-12-01T00:00:00Z',mode:'public',totalContributions:25,commits:0,pullRequests:0,issues:0,reviews:0,activeDays:5,activeDates:['2026-01-01'],restrictedContributions:0}}));
 await page.getByPlaceholder('Tu usuario de GitHub').fill('octocat');
 await page.getByRole('button',{name:'Conectar GitHub',exact:true}).click();
 await page.getByRole('button',{name:'Ver tarjeta de GitHub ahora ↗',exact:true}).click();
 await expect(page.locator('.result-story-stage')).toContainText('25');
 await page.getByRole('link',{name:'Editar fuentes'}).click();
 await expect(page).toHaveURL(/\/upload$/);
 await page.getByRole('button',{name:'Empezar de nuevo',exact:true}).click();
 const posts:string[]=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/'))posts.push(r.url());});
 const claudeJsonl=[
  JSON.stringify({type:'user',uuid:'u1',sessionId:'s1',timestamp:'2026-11-05T14:00:00Z',message:{content:'hola mundo secreto'}}),
  JSON.stringify({type:'assistant',uuid:'a1',sessionId:'s1',timestamp:'2026-11-05T14:00:10Z',message:{content:[{type:'text',text:'ok'},{type:'tool_use',id:'t1',name:'Bash'}]}}),
 ].join('\n');
 await page.locator('input[type=file]').setInputFiles([
  {name:'claude.jsonl',mimeType:'application/x-ndjson',buffer:Buffer.from(claudeJsonl)},
  {name:'session-1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({messages:[{type:'user',id:'g1',content:'dale',timestamp:'2026-11-05T15:00:00Z'}]}))},
 ]);
 await expect(page).toHaveURL(/\/rewind$/);
 await expect(page.getByRole('heading', { name: 'El año en Stories.' })).toBeVisible();
 await expect(page.locator('.result-story-stage .story-stat strong')).toHaveText('2');
 expect(await page.evaluate(()=>document.body.innerText.includes('hola mundo secreto'))).toBe(false);
 expect(posts).toEqual([]);
 await page.getByRole('link',{name:'Editar fuentes'}).click();
 await expect(page).toHaveURL(/\/upload$/);
 await page.getByRole('button',{name:'Empezar de nuevo',exact:true}).click();
 await expect(page.getByRole('button',{name:'Copiar instrucciones',exact:true})).toBeVisible();
 await page.getByRole('button', { name: 'Ya tengo mi JSON' }).click();
 await page.locator('#paste-json').fill('```json\n'+JSON.stringify(payload)+'\n```');
 await page.getByRole('button',{name:'Crear mi Wrapped',exact:true}).click();
 await expect(page.getByRole('heading', { name: 'El año en Stories.' })).toBeVisible();
});

test('monthly story selects a chapter and exports its own card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/rewind?demo=1');
  await page.getByRole('button', { name: /El capítulo principal/ }).click();
  await expect(page.locator('.result-story-stage .card-bars-track.is-12')).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: /Descargar tarjeta/ }).click();
  const png = await fs.readFile((await (await downloaded).path())!);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
});

test('result stories advance by keyboard and export the selected highlight', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/rewind?demo=1');
  const carousel = page.getByRole('region', { name: 'El año en Stories.' });
  await expect(carousel.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  await carousel.getByRole('button', { name: 'Siguiente' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(carousel.getByRole('button', { name: /^Story 2:/ })).toHaveAttribute('aria-current', 'step');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: /Descargar tarjeta/ }).click();
  const png = await fs.readFile((await (await downloaded).path())!);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('a local AI export can put an anonymized anecdote first', async ({ page }) => {
  await page.goto('/upload');
  const editorial = {
    recommendedStories: ['worst', 'racha'],
    worst: { title: 'El arreglo que rompió dos cosas', summary: 'Pedí un cambio amplio y tuve que revertirlo. La próxima vez pediré un cambio pequeño.' },
  };
  await page.getByRole('button', { name: 'Ya tengo mi JSON' }).click();
  await page.getByLabel('Pega aquí el JSON que te devolvió tu asistente:').fill(JSON.stringify({ ...payload, editorial }));
  await page.getByRole('button', { name: 'Crear mi Wrapped', exact: true }).click();
  const carousel = page.getByRole('region', { name: 'El año en Stories.' });
  await expect(carousel.getByRole('heading', { name: editorial.worst.title })).toBeVisible();
  await expect(carousel.locator('.result-story-stage')).toContainText(editorial.worst.summary);
});

test('Rewind keeps private stories in the player and exports a square public story', async ({ page }) => {
  await page.goto('/upload');
  await page.getByRole('button', { name: 'Ya tengo mi JSON' }).click();
 await page.locator('#paste-json').fill(JSON.stringify({
    ...payload,
    editorial: {
      stories: [
        { id: 'local', type: 'moment', layout: 'terminal', theme: 'blue', title: 'Anécdota privada', body: 'Solo para lectura local.', confidence: 'observed', score: 90 },
        { id: 'publica', type: 'achievement', layout: 'badge', theme: 'lime', title: 'Una victoria', body: 'El cambio quedó listo.', confidence: 'observed', score: 80, shareable: true },
      ],
    },
  }));
  await page.getByRole('button', { name: 'Crear mi Wrapped', exact: true }).click();
  await expect(page.getByRole('button', { name: /Descargar tarjeta/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Ampliar' }).click();
  const player = page.getByRole('dialog', { name: 'Reproductor de Stories' });
  await expect(player).toBeVisible();
  await player.getByRole('button', { name: 'Siguiente' }).click();
  await expect(player.locator('.result-story-stage')).toContainText('Una victoria');
  await player.getByRole('button', { name: 'Cuadrado', exact: true }).click();
  const download = page.waitForEvent('download');
  await player.getByRole('button', { name: /Descargar tarjeta/ }).click();
  const image = await fs.readFile((await (await download).path())!);
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1080, 1080]);
});

test('Rewind recommends an imported catalog story and renders its roast natively', async ({ page }) => {
  await page.goto('/upload');
  await page.getByRole('button', { name: 'Ya tengo mi JSON' }).click();
  await page.locator('#paste-json').fill(JSON.stringify({
    ...payload,
    editorial: {
      recommendedStories: ['imported-retry'],
      stories: [{
        id: 'retry', catalogId: 'toxic-bug', type: 'moment', layout: 'terminal', theme: 'orange',
        title: 'El error que regresó', body: 'El mismo error apareció en dos sesiones.', confidence: 'observed',
        roast: { spicy: 'El bug tenía suscripción anual.' }, shareable: true,
      }],
    },
  }));
  await page.getByRole('button', { name: 'Crear mi Wrapped', exact: true }).click();
  const player = page.getByRole('region', { name: 'El año en Stories.' });
  await expect(player.getByRole('heading', { name: 'El error que regresó' })).toBeVisible();
  await expect(player.getByRole('group', { name: 'Nivel de roast' })).toHaveCount(0);
  await expect(player.locator('.result-story-stage .story-punchline')).toContainText('El bug tenía suscripción anual.');
});

test('master prompt export validates evidence and keeps professional stories private', async ({ page }) => {
  await page.goto('/upload');
  await expect(page.locator('.rewind-import-setup .code-block')).toContainText('Prompt maestro de extracción y guion v1.0.0');
  await page.getByRole('button', { name: 'Ya tengo mi JSON' }).click();
  const sources = ['personal', 'professional'].map(visibility => ({
    id: visibility, type: 'ai_history', provider: 'claude-code', label: visibility, visibility,
    coverage: 'partial', periodStart: '2026-12-01', periodEnd: '2026-12-01', recordsAnalyzed: 1, limitations: [],
  }));
  const evidence = sources.map(source => ({
    id: `evidence-${source.id}`, type: 'anecdote', sourceIds: [source.id], description: 'Resultado anonimizado.',
    metricIds: [], confidence: 'partial', sensitive: false,
  }));
  const stories = sources.map(source => ({
    id: `story-${source.id}`, type: 'worst-prompt', title: `El intento ${source.id}`,
    body: 'Tuve que revertir el cambio y dividirlo en dos.', confidence: 'partial',
    sourceIds: [source.id], evidenceIds: [`evidence-${source.id}`],
    scores: { relevance: 95, humor: 50, originality: 75, shareability: 70, emotionalImpact: 60, evidenceQuality: 80, visualPotential: 80 },
    visual: { theme: 'digital-lavender' }, sharing: { caption: 'Mi mejor decisión fue volver atrás.' },
    privacy: { shareable: true, containsSensitiveData: false, requiresManualReview: true },
  }));
  const master = {
    schemaVersion: '1.0.0',
    metadata: {
      generator: 'dev-rewind-master-prompt', generatorVersion: '1.0.0',
      year: 2026, locale: 'es-419', timezone: 'UTC', generatedAt: '2026-12-01T00:00:00Z',
      periodStart: '2026-01-01', periodEnd: '2026-12-01', isPartialYear: true, coverage: 'partial',
    },
    sources, statistics: {}, evidence, stories,
    summary: { headline: 'Seguimos.', closingMessage: 'Aprendimos a pedir cambios más pequeños.', featuredStoryIds: ['story-professional', 'story-personal'] },
    qualityReport: { limitations: ['Una fuente tiene cobertura parcial.'], warnings: [] },
    wrapped: { schemaVersion: '1.0', ...payload },
  };
  const paste = page.locator('#paste-json');
  const create = page.getByRole('button', { name: 'Crear mi Wrapped' });
  await paste.fill(JSON.stringify({ ...master, evidence: [] }));
  await create.click();
  await expect(page.getByRole('alert').filter({ hasText: 'hay referencias' })).toBeVisible();
  await paste.fill(JSON.stringify(master));
  await create.click();
  const player = page.getByRole('region', { name: 'El año en Stories.' });
  await expect(player.getByRole('heading', { name: 'El intento professional' })).toBeVisible();
  await expect(player.getByRole('button', { name: /Descargar tarjeta/ })).toBeDisabled();
  await player.getByRole('button', { name: 'Siguiente' }).click();
  await expect(player.getByRole('button', { name: /Descargar tarjeta/ })).toBeEnabled();
  await expect(player.getByRole('link', { name: 'Abrir X' })).toHaveAttribute('href', new RegExp(encodeURIComponent(stories[0].sharing.caption)));
});

test('a private import opens its own route and guides users into the first scene', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tu año tiene personalidad.' })).toBeVisible();
  await page.goto('/upload');
  await page.locator('input[type=file]').setInputFiles(file(payload));
  await expect(page).toHaveURL(/\/rewind$/);
  await expect(page.getByRole('region', { name: 'El año en Stories.' })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('link', { name: 'Editar fuentes' }).click();
  await expect(page).toHaveURL(/\/upload$/);
  await expect(page.getByText('Mac de prueba', { exact: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Ver mi Rewind' }).click();
  await expect(page).toHaveURL(/\/rewind$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tu Rewind empieza con tus datos.' })).toBeVisible();
  await expect(page.getByText('Mac de prueba', { exact: true })).toHaveCount(0);
});

test('language switcher toggles between ES, EN and PT cleanly across SSR routes and mobile 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: 'Tu año tiene personalidad.' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByTestId('lang-en').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Your year has personality.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Generate my Wrapped', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Your year has personality.' })).toBeVisible();

  await page.getByTestId('lang-pt').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt');
  await expect(page.getByRole('heading', { name: 'Seu ano tem personalidade.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gerar meu Wrapped', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt');
  await expect(page.getByRole('heading', { name: 'Seu ano tem personalidade.' })).toBeVisible();

  await page.goto('/repo');
  await expect(page.getByRole('heading', { name: /Seus dados saem da sua máquina\./ })).toBeVisible();

  await page.goto('/global');
  await expect(page.getByRole('heading', { name: 'Histórias compartilhadas.' })).toBeVisible();

  await page.goto('/party');
  await expect(page.getByRole('heading', { name: 'Wrapped Party · Comparativa' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trocar lados' })).toBeVisible();

  await page.goto('/investigate');
  await expect(page.getByRole('heading', { name: 'Qual foi seu pior prompt ou o mais engraçado?' })).toBeVisible();

  await page.goto('/rewind?demo=1');
  await expect(page.getByRole('heading', { name: 'Seu ano em Stories.' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByTestId('lang-en').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Your year in Stories.' })).toBeVisible();

  await page.getByTestId('lang-es').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: 'El año en Stories.' })).toBeVisible();
});

test('SSR locale handles ?lang, /en redirect, Accept-Language, localized OG previews and switching without snap-back', async ({ browser, request }) => {
  const ogRes = await request.get('/api/og?lang=en');
  expect(ogRes.status()).toBe(200);
  expect(ogRes.headers()['content-type']).toContain('image/png');
  const ogBuf = await ogRes.body();
  expect([ogBuf.readUInt32BE(16), ogBuf.readUInt32BE(20)]).toEqual([1200, 630]);

  const ogPtRes = await request.get('/api/og?lang=pt');
  expect(ogPtRes.status()).toBe(200);
  expect(ogPtRes.headers()['content-type']).toContain('image/png');

  const enCtx = await browser.newContext({ locale: 'en-US' });
  const enPage = await enCtx.newPage();
  const res = await enPage.goto('/');
  expect(res?.status()).toBe(200);
  await expect(enPage.locator('html')).toHaveAttribute('lang', 'en');
  await expect(enPage.getByRole('heading', { name: 'Your year has personality.' })).toBeVisible();
  await expect(enPage.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Your year has personality. AI Wrapped.');
  await expect(enPage.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/api\/og\?lang=en$/);
  await enCtx.close();

  const ptCtx = await browser.newContext({ locale: 'pt-BR' });
  const ptPage = await ptCtx.newPage();
  await ptPage.goto('/');
  await expect(ptPage.locator('html')).toHaveAttribute('lang', 'pt');
  await expect(ptPage.getByRole('heading', { name: 'Seu ano tem personalidade.' })).toBeVisible();
  await expect(ptPage.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/api\/og\?lang=pt$/);
  await ptCtx.close();

  const crawlerRes = await request.get('/?lang=en', { headers: { 'accept-language': 'es-ES' } });
  const crawlerHtml = await crawlerRes.text();
  expect(crawlerHtml).toContain('<html lang="en"');
  expect(crawlerHtml).toContain('Your year has personality. AI Wrapped.');
  expect(crawlerHtml).toContain('/api/og?lang=en');

  const redirectRes = await request.get('/en?utm_source=ailounge&utm_medium=post', { maxRedirects: 0 });
  expect([302, 307, 308]).toContain(redirectRes.status());
  expect(redirectRes.headers()['location']).toContain('lang=en');
  expect(redirectRes.headers()['location']).toContain('utm_source=ailounge');

  const switchCtx = await browser.newContext({ locale: 'en-US' });
  const switchPage = await switchCtx.newPage();
  await switchPage.goto('/?lang=en');
  await expect(switchPage.locator('html')).toHaveAttribute('lang', 'en');
  await switchPage.getByTestId('lang-es').click();
  await expect(switchPage.locator('html')).toHaveAttribute('lang', 'es');
  await expect(switchPage.getByRole('heading', { name: 'Tu año tiene personalidad.' })).toBeVisible();
  await expect(switchPage).toHaveURL(/lang=es/);
  await switchPage.reload();
  await expect(switchPage.locator('html')).toHaveAttribute('lang', 'es');
  await switchCtx.close();

  const demoCtx = await browser.newContext({ locale: 'en-US' });
  const demoPage = await demoCtx.newPage();
  await demoPage.goto('/rewind?demo=1&lang=en');
  await expect(demoPage.getByRole('heading', { name: 'Your year in Stories.' })).toBeVisible();
  const xLink = demoPage.getByRole('link', { name: /Open X/i });
  await expect(xLink).toHaveAttribute('href', /utm_source%3Dshare/);
  await expect(xLink).toHaveAttribute('href', /lang%3Den/);
  await demoCtx.close();
});
