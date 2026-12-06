import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeWrappedEnvironments, normalizeWrappedInput, sanitizePayload, computePercentiles, extractSubmissionStats, type WrappedPayload, type SubmissionSummary } from '../index.js';
const event=(id:string,day='2026-01-01')=>({id:id.repeat(32),session:'a'.repeat(32),source:'Claude Code',day,hour:14,kind:'user' as const,words:1,child:false,phrase:'sigue' as const});
function payload(id:string,events=[event('a')]):WrappedPayload{return normalizeWrappedInput({generatedAt:'2026-12-01T00:00:00Z',timezone:'UTC',environment:{id,label:id},eventIndex:events,runIndex:[],coverage:{year:2026,sources:[],warnings:[],excludedRecords:0,method:'test'},pro:{dateRange:{firstDate:'2026-01-01',lastDate:'2026-01-01',totalActiveDays:1,maxStreak:1},totals:{rootConversations:1,humanPrompts:events.length,totalSteps:events.length,toolCalls:0,userWords:events.length,totalAiWords:0},hourlyPrompts:Array.from({length:24},(_,h)=>h===14?events.length:0),dowPrompts:[0,0,0,0,events.length,0,0]}});}
test('combining snapshots deduplicates events, rebuilds streaks and is idempotent',()=>{
  const a=payload('mac'),b=payload('vps',[event('a'),event('b','2026-01-02')]);
  const merged=mergeWrappedEnvironments([a,b]);
  assert.equal(merged.pro.totals.humanPrompts,2);assert.equal(merged.pro.dateRange.maxStreak,2);
  assert.equal(merged.pro.hourlyPrompts[14],2);assert.equal(merged.chaos?.catchphrases[0].count,2);
  assert.equal(merged.environments?.length,2);
  assert.equal(mergeWrappedEnvironments([merged,b]).pro.totals.humanPrompts,2);
  b.timezone='America/Caracas';assert.throws(()=>mergeWrappedEnvironments([a,b]),/zona horaria/);
  b.timezone='UTC';delete b.eventIndex;assert.throws(()=>mergeWrappedEnvironments([a,b]),/CLI actual/);
});
test('GitHub snapshots deduplicate same account and combine distinct accounts with date union',()=>{
  const a=payload('mac'),b=payload('laptop-personal'),c=payload('laptop-fospuca');
  b.generatedAt='2026-12-02T00:00:00Z';
  const personal={login:'angel',year:2026,fetchedAt:a.generatedAt,totalContributions:10,commits:8,pullRequests:2,issues:0,reviews:0,activeDays:2,activeDates:['2026-01-01','2026-01-02'],restrictedContributions:0};
  const fospuca={login:'angel-fospuca',year:2026,fetchedAt:'2026-12-03T00:00:00Z',totalContributions:15,commits:12,pullRequests:3,issues:0,reviews:0,activeDays:2,activeDates:['2026-01-02','2026-01-03'],restrictedContributions:5};
  a.github=personal;b.github={...personal,commits:9,totalContributions:11,fetchedAt:b.generatedAt};
  c.github=fospuca;
  a.runIndex=[{id:'c'.repeat(32),model:'m',status:'running',durationMs:0}];b.runIndex=[{id:'c'.repeat(32),model:'m',status:'completed',durationMs:1000}];
  const same=mergeWrappedEnvironments([b,a]);
  assert.equal(same.github?.commits,9);
  assert.equal(same.pro.totals.t3Runs,1);
  assert.equal(same.pro.t3Models.m.completed,1);
  const combined=mergeWrappedEnvironments([a,b,c]);
  assert.equal(combined.githubAccounts?.length,2);
  assert.equal(combined.github?.login,'angel + angel-fospuca');
  assert.equal(combined.github?.commits,21);
  assert.equal(combined.github?.totalContributions,26);
  assert.equal(combined.github?.activeDays,3);
});
test('anonymization strips prompt snippets, not merely their titles',()=>{
  const p=payload('mac');p.pro.linguistic.longestPrompt={words:1,dateStr:'2026-01-01',title:'secret project',snippet:'confidential words'};
  assert.ok(!JSON.stringify(sanitizePayload(p,true)).includes('confidential words'));
});
test('demos never create percentiles; small samples have no ranking',()=>{
  const p=payload('mac');const s:SubmissionSummary={id:'1',slug:'one',handle:'one',machineLabel:'one',anonymousMode:true,includeInLeaderboard:true,isDemo:false,verifiedMcp:false,year:2026,archetype:'a',sourceHash:'1',createdAt:p.generatedAt,stats:extractSubmissionStats(p),payload:p};
  const stats=computePercentiles(s,[s,...Array.from({length:30},(_,i)=>({...s,id:String(i+2),sourceHash:String(i+2),isDemo:true}))]);
  assert.equal(stats.sampleSize,1);assert.equal(stats.promptsTopPct,0);
});
