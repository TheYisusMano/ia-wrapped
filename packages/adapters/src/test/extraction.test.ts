import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { extractLocalWrapped, humanText } from '../extractor.js';
import { extractGitHub } from '../github.js';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
function log(home:string,relative:string,rows:unknown[]){const p=path.join(home,relative);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,rows.map(r=>JSON.stringify(r)).join('\n'));}

test('reads three providers, prioritizes T3 human messages, excludes machine content and deduplicates tool errors',()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'wrapped-test-'));
  try{
    const ts='2026-06-10T18:00:00Z';
    fs.mkdirSync(path.join(home,'.t3/userdata'),{recursive:true});
    const db=new DatabaseSync(path.join(home,'.t3/userdata/statev2.sqlite'));
    db.exec(`CREATE TABLE orchestration_v2_projection_threads(thread_id TEXT,payload_json TEXT);
      CREATE TABLE orchestration_v2_projection_provider_threads(thread_id TEXT,payload_json TEXT);
      CREATE TABLE orchestration_v2_projection_messages(message_id TEXT,thread_id TEXT,created_at TEXT,payload_json TEXT,role TEXT);
      CREATE TABLE orchestration_v2_projection_runs(run_id TEXT,status TEXT,requested_at TEXT,completed_at TEXT,payload_json TEXT);`);
    db.prepare('INSERT INTO orchestration_v2_projection_threads VALUES (?,?)').run('t3-root','{}');
    db.prepare('INSERT INTO orchestration_v2_projection_provider_threads VALUES (?,?)').run('t3-root',JSON.stringify({nativeThreadRef:{nativeId:'claude-session'}}));
    db.prepare('INSERT INTO orchestration_v2_projection_messages VALUES (?,?,?,?,?)').run('m','t3-root',ts,JSON.stringify({createdBy:'user',text:'sigue'}),'user');
    db.prepare('INSERT INTO orchestration_v2_projection_runs VALUES (?,?,?,?,?)').run('r','failed',ts,ts,JSON.stringify({modelSelection:{model:'test-model'}}));db.close();
    log(home,'.claude/projects/p/a.jsonl',[
      {type:'user',uuid:'u',sessionId:'claude-session',timestamp:ts,message:{content:'sigue'}},
      {type:'user',uuid:'tool-result',sessionId:'claude-session',timestamp:ts,message:{content:[{type:'tool_result',tool_use_id:'call1',is_error:true,content:'failed'}]}},
      {type:'assistant',uuid:'a',sessionId:'claude-session',timestamp:ts,message:{content:[{type:'tool_use',id:'call1',name:'Read'}]}},
      {type:'user',uuid:'child',sessionId:'child',isSidechain:true,timestamp:ts,message:{content:'automated task'}},
      {type:'user',uuid:'machine',sessionId:'other',origin:{kind:'task-notification'},timestamp:ts,message:{content:'finished'}},
      {type:'user',uuid:'human',sessionId:'other',timestamp:ts,message:{content:'gracias'}},
    ]);
    log(home,'.codex/sessions/2026/a.jsonl',[
      {type:'session_meta',payload:{id:'codex-session',source:'cli'}},
      {type:'response_item',timestamp:ts,payload:{id:'context',type:'message',role:'user',content:[{type:'input_text',text:'<environment_context>metadata</environment_context>'}]}},
      {type:'response_item',timestamp:ts,payload:{id:'u2',type:'message',role:'user',content:[{type:'input_text',text:'dale'}]}},
      {type:'response_item',timestamp:ts,payload:{call_id:'tool',type:'function_call',name:'exec'}},
      {type:'event_msg',timestamp:ts,payload:{type:'item_completed',item:{id:'tool',type:'CommandExecution',exit_code:1,status:'failed'}}},
    ]);
    const p=extractLocalWrapped({homeDir:home,year:2026,timezone:'America/Caracas'});
    assert.equal(p.pro.totals.humanPrompts,3);
    assert.equal(p.pro.totals.toolCalls,2);
    assert.equal(p.pro.totals.errorSteps,2);
    assert.equal(p.chaos?.scopeSummary.t3FailedRuns,1);
    assert.equal(p.pro.hourlyPrompts[14],3);
    assert.equal(p.pro.totals.humanPrompts,p.pro.hourlyPrompts.reduce((a,b)=>a+b,0));
    assert.equal(p.eventIndex?.length,p.pro.totals.totalSteps);
    assert.ok(!JSON.stringify(p).includes(home));
    assert.ok(!JSON.stringify(p).includes('automated task'));
  }finally{fs.rmSync(home,{recursive:true,force:true});}
});
test('year boundary uses local time, partial JSON is skipped and empty histories are honest',()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'wrapped-test-'));
  try{
    log(home,'.claude/projects/p/a.jsonl',[{type:'user',uuid:'a',sessionId:'s',timestamp:'2027-01-01T02:00:00Z',message:{content:'hello'}}]);
    const p=extractLocalWrapped({homeDir:home,year:2026,timezone:'America/Caracas'});
    assert.equal(p.pro.totals.humanPrompts,1);assert.equal(p.pro.dateRange.lastDate,'2026-12-31');
    const empty=extractLocalWrapped({homeDir:home,year:2025,timezone:'UTC'});
    assert.equal(empty.pro.totals.humanPrompts,0);assert.equal(empty.pro.dateRange.firstDate,'');
    assert.throws(()=>extractLocalWrapped({homeDir:home,year:NaN}));
    assert.throws(()=>extractLocalWrapped({homeDir:home,timezone:'Not/AZone'}));
    assert.equal(humanText('<task-notification>done'), '');
  }finally{fs.rmSync(home,{recursive:true,force:true});}
});
test('GitHub summary contains only account-level counts and reports auth errors without secrets',()=>{
  const p=extractGitHub(2025,args=>{
    assert.equal(args[0],'api');assert.ok(args.includes('from=2025-01-01T00:00:00Z'));
    return JSON.stringify({data:{viewer:{login:'builder',contributionsCollection:{totalCommitContributions:10,totalIssueContributions:2,totalPullRequestContributions:3,totalPullRequestReviewContributions:4,restrictedContributionsCount:1,contributionCalendar:{totalContributions:20,weeks:[{contributionDays:[{date:'2025-01-01',contributionCount:2},{date:'2025-01-02',contributionCount:0}]}]}}}}});
  });
  assert.equal(p.activeDays,1);assert.equal(p.commits,10);
  assert.throws(()=>extractGitHub(2025,()=>{throw new Error('token=TOP_SECRET');}),e=>e instanceof Error&&!e.message.includes('TOP_SECRET'));
});
test('reads Gemini CLI sessions and Cursor state.vscdb without leaking prompt text',()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'wrapped-cursor-gemini-'));
  try{
    const ts='2026-08-15T16:00:00Z';
    log(home,'.gemini/tmp/proj1/chats/session-1.jsonl',[
      {type:'user',id:'g1',content:'dale',timestamp:ts},
      {type:'gemini',id:'g2',content:'done',timestamp:ts,toolCalls:[{id:'tc1',name:'run_shell'}]},
    ]);
    const cursorDir=path.join(home,'Library','Application Support','Cursor','User','globalStorage');
    fs.mkdirSync(cursorDir,{recursive:true});
    const cdb=new DatabaseSync(path.join(cursorDir,'state.vscdb'));
    cdb.exec('CREATE TABLE cursorDiskKV(key TEXT PRIMARY KEY, value BLOB);');
    cdb.prepare('INSERT INTO cursorDiskKV VALUES (?,?)').run('composerData:c1',JSON.stringify({composerId:'c1',createdAt:Date.parse(ts),fullConversationHeadersOnly:[{bubbleId:'b1',type:1},{bubbleId:'b2',type:2}]}));
    cdb.prepare('INSERT INTO cursorDiskKV VALUES (?,?)').run('bubbleId:c1:b1',JSON.stringify({type:1,text:'secret cursor prompt',createdAt:ts}));
    cdb.prepare('INSERT INTO cursorDiskKV VALUES (?,?)').run('bubbleId:c1:b2',JSON.stringify({type:2,text:'answer',createdAt:ts,toolFormerData:{name:'edit_file',status:'completed'}}));
    cdb.close();

    const p=extractLocalWrapped({homeDir:home,year:2026,timezone:'UTC'});
    assert.equal(p.pro.totals.humanPrompts,2);
    assert.equal(p.pro.totals.toolCalls,2);
    assert.equal(p.pro.platforms['Gemini CLI']?.prompts,1);
    assert.equal(p.pro.platforms['Cursor']?.prompts,1);
    assert.ok(!JSON.stringify(p).includes('secret cursor prompt'));
  }finally{fs.rmSync(home,{recursive:true,force:true});}
});
