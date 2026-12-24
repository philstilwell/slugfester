// Optional controller measurement. Never loaded by a checker, worker or score call.
// Read existing evidence and store only private timing records outside the repository.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, linkSync, readFileSync, readdirSync, realpathSync, unlinkSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {randomUUID} from 'node:crypto';

const root='docs/assessment-production/standalone-debates-v1';
const numberOK=n=>assert(/^\d{3,}$/.test(n),'Expected a catalogue number');
const stamp=t=>{
  assert(typeof t==='string' && /(?:Z|[+-]\d\d:\d\d)$/.test(t) && Number.isFinite(Date.parse(t)),'Missing or invalid timestamp with time zone');
  return Date.parse(t);
};
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const tags='publication/rhetorical-tag-review-1/';
const roles=['inventory','judgments/pass-a','judgments/pass-b','adjudication','publication',
  tags+'pass-a',tags+'pass-b',tags+'adjudication'];

export const labels=[
  'Intake and source preparation','Argument inventory and source review','Both primary reviews',
  'Disputes and adjudication','Final source checks and scoring','Writing and editorial review',
  'Both blind tag reviews','Tag adjudication','Integration and initial site checks',
  'Release checks through final commit','Final commit through merge','Live checks and wrap-up'
];

export function elapsed(recs) {
  let last=-Infinity, sum=0;
  for (const [a,b] of [...recs].sort((a,b)=>a[0]-b[0])) {
    assert(Number.isFinite(a) && Number.isFinite(b) && a<=b,'Invalid interval');
    sum+=Math.max(0,b-Math.max(a,last));
    last=Math.max(last,b);
  }
  return sum;
}

export function intervals(events) {
  const pairs=new Map(), repair=[], wait=[], open=[];
  for (const e of events) {
    assert(['start','stop'].includes(e.event) && ['active','repair','wait'].includes(e.kind));
    const key=JSON.stringify([e.id,e.stage,e.kind]);
    const pair=pairs.get(key)??{kind:e.kind,id:e.id};
    assert(pair[e.event]===undefined,'Duplicate timer event');
    pair[e.event]=stamp(e.at);
    pairs.set(key,pair);
  }
  for (const {kind,id,start,stop} of pairs.values()) {
    if (start===undefined || stop===undefined) {open.push({kind,id});continue;}
    assert(stop>=start);
    if (kind==='repair') repair.push([start,stop]);
    if (kind==='wait') wait.push([start,stop]);
  }
  return {repairMs:open.some(e=>e.kind==='repair')?null:elapsed(repair),
    waitMs:open.some(e=>e.kind==='wait')?null:elapsed(wait),open};
}

export function measure(input,checkout=process.cwd()) {
  const {number,requestedAt,completedAt,publishedHeadAt,mergeAt}=input;
  numberOK(number);
  const dir=join(checkout,root,'debate-'+number);
  const final=json(join(dir,'manifest.json'));
  const registry=json(join(checkout,root,'registry.json')).debates.filter(r=>r.debateNumber===number);
  assert.equal(registry.length,1);
  const [entry]=registry;
  assert.equal(entry.status,'published-and-frozen');
  assert.equal(entry.videoId,final.videoId);
  assert.equal(entry.debateId,final.debateId);
  assert.equal(final.debateNumber,number);
  const original=join(dir,'identity/original');
  const source=existsSync(join(original,'manifest.json'))?original:dir;
  const read=file=>json(join(source,file));
  const m=read('manifest.json'),inv=read('inventory/inventory.json');
  assert.equal(m.videoId,final.videoId);
  for (const key of ['debateNumber','debateId']) assert.equal(inv[key],m[key]);
  assert(inv.moves.length>0);
  const executions={},revisions={},reviews={};
  for (const role of roles) {
    const rec=read(role+'/execution.json');
    assert.equal(rec.status,'authenticated-completed-first-submission',role);
    for (const key of ['debateNumber','debateId']) assert.equal(rec[key],m[key]);
    executions[role]=stamp(rec.createdAt);
    const files=readdirSync(join(source,role),{withFileTypes:true});
    const rejected=files.filter(d=>d.isDirectory() && /^unsaved-review-\d+$/.test(d.name));
    revisions[role]=rejected.length;
    const submitted=files.filter(d=>d.isFile() && d.name.endsWith('.handoff.json'));
    if (submitted.length!==1) continue;
    const accepted=read(role+'/'+submitted[0].name);
    const first=rejected.map(d=>['held-runtime-original.json','interrupted-unsaved.json']
      .map(name=>join(source,role,d.name,name)).find(file=>existsSync(file)));
    if (first.some(file=>!file) || accepted.status!=='submitted-once') continue;
    const holds=[accepted,...first.map(json)];
    if (holds.some(h=>h.plan?.sha256!==rec.plan.sha256)) continue;
    reviews[role]=[Math.min(...holds.map(h=>stamp(h.createdAt))),stamp(accepted.completedAt)];
  }
  const events=readdirSync(join(dir,'workflow/timing')).filter(name=>name.endsWith('.json'))
    .map(name=>json(join(dir,'workflow/timing',name)));
  const scored=events.filter(e=>e.stage==='score-once' && e.event==='stop');
  assert.equal(scored.length,1,'Expected one score completion');
  assert.equal(read('workflow/stages/score-once-result.json').exitCode,0);
  const validation=join(dir,'validation');
  const verificationStarts=readdirSync(validation).filter(name=>/^verification(?:-|$)/.test(name))
    .map(name=>join(validation,name,'run.json')).filter(file=>existsSync(file)).map(file=>stamp(json(file).startedAt));
  assert(verificationStarts.length,'Missing start of release verification');
  const {inventory,adjudication,publication}=executions;
  const points=[stamp(requestedAt),stamp(m.frozenAt),inventory,
    Math.max(executions[roles[1]],executions[roles[2]]),adjudication,stamp(scored[0].at),publication,
    Math.max(executions[roles[5]],executions[roles[6]]),executions[roles[7]],Math.min(...verificationStarts),
    stamp(publishedHeadAt),stamp(mergeAt),stamp(completedAt)];
  const phases=labels.map((label,i)=>{
    const ms=points[i+1]-points[i];
    assert(ms>=0,'Out of order milestones for '+label);
    return ms;
  });
  const span=inv.assessedDebateWindowMs;
  assert(Number.isFinite(span.end-span.start) && span.end>span.start,'Invalid assessed source span');
  return {...input,videoId:final.videoId,originalNumber:m.debateNumber,model:m.modelSettings.model,
    moves:inv.moves.length,windowMs:span.end-span.start,executions,revisions,reviews,
    corrections:Object.values(revisions).reduce((a,b)=>a+b,0),...intervals(events),
    milestones:points.map(t=>new Date(t).toISOString()),phases};
}

export const median=values=>{
  assert(values.length && values.every(Number.isFinite));
  const s=[...values].sort((a,b)=>a-b);
  return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2;
};
export function metrics(r) {
  const sum=(start,end)=>r.phases.slice(start,end).reduce((x,y)=>x+y,0);
  return [
    ...r.phases.map(ms=>ms/60000),
    sum(0)/60000,sum(0,11)/60000,sum(0,5)/60000,sum(1,8)/60000,
    sum(1,8)/60000*10/r.moves,r.moves,r.windowMs/60000,
    r.corrections,r.corrections*10/r.moves,r.repairMs===null?null:r.repairMs/60000,
    r.revisions.inventory,r.revisions.publication,
    ...[roles,[roles[0]],[roles[4]]].map(group=>group.every(k=>r.reviews[k])?
      elapsed(group.map(k=>r.reviews[k]))/60000:null)
  ];
}
const names=[...labels,'Request through wrap-up','Request through merge','Request through scoring',
  'Inventory through tag decisions','Inventory through tags per 10 arguments',
  'Arguments assessed (count)','Assessed source window (minutes of recording)',
  'Drafts returned (count)','Drafts returned per 10 arguments','Recorded correction periods (overlap removed)',
  'Inventory drafts returned (count)','Writing drafts returned (count)',
  'First draft held through submission across roles','Inventory from first draft held to submission',
  'Writing from first draft held to submission'];

export function comparison(baseline,current) {
  const series=baseline.map(metrics), result=current?metrics(current):null;
  return names.map((label,i)=>{
    const values=series.map(row=>row[i]).filter(Number.isFinite);
    const mid=values.length?median(values):null, actual=result?.[i]??null;
    const delta=actual===null || mid===null?null:actual-mid;
    return {label,n:values.length,median:mid,min:values.length?Math.min(...values):null,
      max:values.length?Math.max(...values):null,actual,delta,percent:mid && delta!==null?100*delta/mid:null};
  });
}
const display=n=>Number.isFinite(n)?n.toFixed(1):'—';
const diff=n=>Number.isFinite(n)?(n>0?'+':'')+display(n):'—';
export function report(baseline,current) {
  const nums=baseline.map(r=>r.number);
  const range='#'+nums[0]+'–#'+nums.at(-1);
  const table=comparison(baseline,current);
  const lines=['# Debate timing '+(current?'#'+current.number+' compared with ':'baseline ')+range,'',
    'Times are elapsed minutes unless marked otherwise. Concurrent passes end when the second reviewer finishes. All twelve phases are consecutive. Totals and ratios are calculated for each debate before taking medians.',''];
  if (current) {
    lines.push('| Phase or measure | #'+current.number+' | Median | Historical range | Change | Change % |',
      '|---|---:|---:|---:|---:|---:|');
    for (const row of table) lines.push('| '+[row.label,display(row.actual),display(row.median),
      display(row.min)+'–'+display(row.max),diff(row.delta),diff(row.percent)].join(' | ')+' |');
    lines.push('','A negative change means less time or fewer items. The comparison uses the historical median. An em dash indicates an unavailable value or a zero denominator.','');
  }
  lines.push('## Historical measurements','',
    '| Phase or measure | '+nums.map(n=>'#'+n).join(' | ')+' | Median |',
    '|---|'+'---:|'.repeat(nums.length+1));
  for(const [i,row] of table.entries())
    lines.push('| '+[row.label,...baseline.map(r=>display(metrics(r)[i])),display(row.median)].join(' | ')+' |');
  lines.push('','## Interpreting these times','',
    'The first phase runs from the original request to the source manifest freeze. Later source checks remain in the phases where they occurred. The source window spans the assessed portion of the recording. Playback time may differ.',
    '',
    'Internal boundaries use authenticated inventory, judgment, adjudication and publication receipts, the score completion, both tag passes and their adjudicator. Release verification begins at the first verification run, even if a repair follows. The final commit is the reviewed branch revision. Merge time comes from the merged revision.',
    '',
    'Historical wrap-up ends with the final reply. The next run is measured up to the point of reporting after live verification. Use request through merge for the closer comparison. Waits, interruptions and any catalogue coordination stay in elapsed time.',
    '',
    'Correction periods overlap the phases and can include review or transfer time. The number of returned drafts counts preserved review directories. Neither figure measures avoidable effort. The time from first held draft through approved submission includes necessary review and counts concurrent reviews once. Time per ten arguments helps compare workloads. One observation cannot establish what caused a difference.','');
  for (const r of [...baseline,...(current?[current]:[])]) {
    if (r.originalNumber!==r.number) lines.push('Interpreted #'+r.number+' using its original pre-renumbering assessment receipts.','');
    if (r.open.length) lines.push('For #'+r.number+', '+r.open.length+' incomplete timer(s) were excluded from interval totals. Phase lengths use independent milestones.','');
    if (r.note) lines.push('#'+r.number+' — '+r.note,'');
  }
  return lines.join('\n');
}

// A single private observation shared across local controller chats, keyed by video.
// Atomic creation makes a concurrent or resumed run unable to replace the original.
export function saveOnce(file,value) {
  const temp=file+'.'+randomUUID();
  try {
    writeFileSync(temp,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
    try { linkSync(temp,file); }
    catch(e) { if(e.code!=='EEXIST') throw e; return false; }
    return true;
  } finally { if (existsSync(temp)) unlinkSync(temp); }
}

export function state(folder) {
  if (!existsSync(join(folder,'baseline.json'))) return {status:'inactive'};
  if (existsSync(join(folder,'observation.json')) && existsSync(join(folder,'comparison.md')))
    return {status:'complete',report:join(folder,'comparison.md')};
  if (existsSync(join(folder,'start.json'))) return {status:'tracking',...json(join(folder,'start.json'))};
  return {status:'ready',baseline:join(folder,'baseline.md')};
}

export function start(folder,videoId,requestedAt) {
  const current=state(folder);
  if (current.status!=='ready') return current;
  assert(/^[\w-]{11}$/.test(videoId),'Use the full video ID');
  const t=stamp(requestedAt);
  const {baseline,preparedAt}=json(join(folder,'baseline.json'));
  assert(t>=stamp(preparedAt) && t<=Date.now(),'Use the actual request time for the next new debate');
  assert(!baseline.some(r=>r.videoId===videoId),'A historical debate cannot be the next run');
  saveOnce(join(folder,'start.json'),{videoId,requestedAt});
  return state(folder);
}

export function commitInfo(number,publishedHead,merge) {
  numberOK(number);
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  const path=root+'/debate-'+number;
  for (const sha of [publishedHead,merge]) assert(/^[a-f0-9]{40}$/.test(sha),'Use full commit hashes');
  git('merge-base','--is-ancestor',merge,'refs/remotes/origin/main');
  assert.equal(git('rev-parse',publishedHead+':'+path),git('rev-parse',merge+':'+path),'Different evidence in merged revision');
  git('diff','--exit-code','--quiet',merge,'--',path);
  assert(!git('ls-files','--others','--exclude-standard','--',path),'Inspect untracked debate records');
  const time=sha=>git('show','-s','--format=%cI',sha);
  return {publishedHead,merge,publishedHeadAt:time(publishedHead),mergeAt:time(merge)};
}

export function finish(folder,record) {
  const started=json(join(folder,'start.json'));
  assert.equal(record.videoId,started.videoId,'Another video owns this observation');
  assert.equal(record.requestedAt,started.requestedAt);
  const {baseline}=json(join(folder,'baseline.json'));
  const path=join(folder,'observation.json');
  saveOnce(path,record);
  const saved=json(path);
  assert.equal(record.merge,saved.merge,'Preserve the original observation');
  const body=report(baseline,saved);
  const file=join(folder,'comparison.md');
  if (!saveOnce(file,body)) assert.equal(readFileSync(file,'utf8'),body);
  return state(folder);
}

function main() {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    video:{type:'string'},'requested-at':{type:'string'},debate:{type:'string'},head:{type:'string'},merge:{type:'string'}
  }});
  assert.equal(positionals.length,1);
  const folder=join(homedir(),'Library','Application Support','SlugfesterTiming','next');
  const command=positionals[0];
  if (command==='status') return state(folder);
  if (command==='start') return start(folder,values.video,values['requested-at']);
  assert.equal(command,'finish','Choose status, start or finish');
  const claim=state(folder);
  if (existsSync(join(folder,'observation.json'))) return finish(folder,json(join(folder,'observation.json')));
  if (claim.status!=='tracking') return claim;
  const number=values.debate;
  numberOK(number);
  const info=commitInfo(number,values.head,values.merge);
  const record=measure({number,requestedAt:claim.requestedAt,...info,completedAt:new Date().toISOString()});
  return finish(folder,record);
}

if (process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url) {
  try {console.log(JSON.stringify(main()));}
  catch(e) {console.error('Timing only. '+e.message.slice(0,420));process.exitCode=1;}
}
