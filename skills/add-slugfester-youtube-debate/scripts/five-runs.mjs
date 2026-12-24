// Local measurement only. No control over admission, judgment, release or retries.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {commitInfo,comparison,elapsed,intervals,measure,median,metrics,saveOnce} from './phase-timing.mjs';

const load=file=>JSON.parse(readFileSync(file,'utf8'));
const slots=[1,2,3,4,5];
const fmt=n=>Number.isFinite(n)?n.toFixed(1):'—';
const mid=nums=>nums.some(Number.isFinite)?median(nums.filter(Number.isFinite)):null;
const recordPath=(dir,n)=>join(dir,'observation-'+n+'.json');
const readIf=file=>existsSync(file)?load(file):null;
const claimPath=(dir,n)=>join(dir,'start-'+n+'.json');
const base='docs/assessment-production/standalone-debates-v1';
const folder=join(homedir(),'Library','Application Support','SlugfesterTiming','next-five');

export function arm(dir,baseline,reference) {
  assert(baseline.length===7 && new Set([...baseline,reference].map(d=>d.videoId)).size===8);
  for(const r of [...baseline,reference]) {
    assert.equal(r.phases.length,12);
    assert(r.phases.every(n=>Number.isFinite(n)&&n>=0) && r.moves>0);
    metrics(r);
  }
  mkdirSync(dir,{recursive:true,mode:0o700});
  assert.equal(realpathSync(dir),dir);
  assert.equal(statSync(dir).mode & 0o077,0,'Keep timing private');
  saveOnce(join(dir,'baseline.json'),{armedAt:new Date().toISOString(),baseline,reference});
  return refresh(dir);
}

export function claim(dir,videoId,requestedAt) {
  const cfg=load(join(dir,'baseline.json'));
  assert(/^[\w-]{11}$/.test(videoId));
  if ([...cfg.baseline,cfg.reference].some(d=>d.videoId===videoId)) return {status:'historical'};
  const prior=slots.map(n=>readIf(claimPath(dir,n))).find(s=>s?.videoId===videoId);
  if(prior) return prior;
  assert(typeof requestedAt==='string' && /(?:Z|[+-]\d\d:\d\d)$/.test(requestedAt) && Date.parse(requestedAt)<=Date.now(),'Use the original request with its time zone');
  if(Date.parse(requestedAt)<Date.parse(cfg.armedAt)) return {status:'predates tracking'};
  for(const slot of slots) {
    const file=claimPath(dir,slot);
    saveOnce(file,{slot,videoId,requestedAt});
    const saved=load(file);
    if(saved.videoId===videoId) return saved;
  }
  return {status:'full'};
}

export function detail(events,packages) {
  function timer(prefix,kind) {
    const list=events.filter(e=>e.id.startsWith(prefix) && e.kind===kind);
    return list.length?intervals(list)[kind+'Ms']:null;
  }
  const measured=packages.filter(p=>p.status==='passed' && p.cleaned===true);
  const prep=source=>{
    const matching=measured.filter(p=>p.source===source);
    return matching.length?elapsed(matching.map(p=>[Date.parse(p.startedAt),Date.parse(p.auditAt)])):null;
  };
  return {correctionCheckMs:timer('correction-check-','repair'),reviewerWaitMs:timer('reviewer-wait-','wait'),
    stagedPrepMs:prep('index'),committedPrepMs:prep('HEAD'),
    packages:packages.map(({source,tree,storage,status,cleaned,startedAt,auditAt,finishedAt})=>
      ({source,tree,storage,status,cleaned,startedAt,auditAt,finishedAt}))};
}

export function record(dir,slot,data) {
  assert(slots.includes(slot));
  const start=load(claimPath(dir,slot));
  assert.equal(data.videoId,start.videoId);
  assert.equal(data.requestedAt,start.requestedAt);
  assert.equal(data.phases.length,12);
  const file=recordPath(dir,slot);
  saveOnce(file,data);
  const saved=load(file);
  for(const key of ['videoId','requestedAt','merge','publishedHead','number']) assert.equal(saved[key],data[key],'Preserve the first observation');
  return refresh(dir);
}

function snapshot(dir) {
  return slots.map(slot=>({slot,start:readIf(claimPath(dir,slot)),result:readIf(recordPath(dir,slot))}));
}
export function refresh(dir) {
  const {baseline,reference,armedAt}=load(join(dir,'baseline.json'));
  const path=join(dir,'comparison.md');
  for(;;) {
    const rows=snapshot(dir);
    const done=rows.flatMap(s=>s.result?[s.result]:[]);
    const lines=['# Timing the next five debates','',
      done.length+' of 5 verified publications measured. Tracking began '+armedAt+'.','',
      'Elapsed minutes unless marked. The baseline covers #'+baseline[0].number+' through #'+baseline.at(-1).number+
      '. #'+reference.number+' is shown separately as the final run before the changes.','',
      '| Phase or measure | Baseline median | #'+reference.number+' | '+rows.map(s=>s.result?'#'+s.result.number:'Run '+s.slot).join(' | ')+' | New median | Change from baseline |',
      '|---|'+'---:|'.repeat(9)];
    const add=(label,old,ref,values)=>{
      const m=mid(values);
      const delta=Number.isFinite(old)&&Number.isFinite(m)?m-old:null;
      lines.push('| '+[label,fmt(old),fmt(ref),...values.map(fmt),fmt(m),fmt(delta)].join(' | ')+' |');
    };
    for(const [i,c] of comparison(baseline,reference).entries())
      add(c.label,c.median,c.actual,rows.map(s=>s.result?metrics(s.result)[i]:null));
    for(const [index,label] of [[1,'Inventory'],[5,'Writing']]) {
      const per=r=>r.phases[index]/60000*10/r.moves;
      add(label+' per 10 arguments',median(baseline.map(per)),per(reference),rows.map(s=>s.result?per(s.result):null));
    }
    for(const [key,label] of Object.entries({correctionCheckMs:'Checking revised drafts',reviewerWaitMs:'Waiting for reviewers',
      stagedPrepMs:'Preparing staged export',committedPrepMs:'Preparing committed export'}))
      add(label,null,null,rows.map(s=>Number.isFinite(s.result?.[key])?s.result[key]/60000:null));
    lines.push('','## Reading the results','',
      'The first twelve rows run consecutively from the original request to reporting after live checks. A pair of independent reviews ends with the later receipt. Historical wrap-up includes the final reply. Compare time through merge for the most consistent endpoint.','',
      'Waits and correction checks overlap the phases. Overlapping intervals within a measure count once. Preparation covers storage setup and clean export until the registry audit starts, for successful cleaned packages. It excludes the audit and cleanup. Failed attempts stay in total elapsed time.','',
      'A dash means unavailable. Medians use measured values only. Counts include preserved returns. A lower time alone cannot establish a cause or show that quality was maintained.','');
    for(const s of rows) if(s.start) {
      const d=s.result;
      lines.push('Run '+s.slot+' began '+s.start.requestedAt+(d?' and ended '+d.completedAt+' for #'+d.number+
        '. Open timers '+d.open.length+'. Storage '+(d.packages?.map(p=>p.source+' '+p.storage+' '+p.status).join(', ')||'unrecorded')+'.':' and remains open.'),'');
    }
    const tmp=path+'.'+randomUUID();
    writeFileSync(tmp,lines.join('\n'),{flag:'wx',mode:0o600});
    renameSync(tmp,path);
    if(JSON.stringify(rows)===JSON.stringify(snapshot(dir)))
      return {armedAt,complete:done.length,reserved:rows.filter(s=>s.start).length,
        pending:rows.filter(s=>s.start&&!s.result).map(s=>s.start),
        finished:rows.filter(s=>s.result).map(({slot,result})=>({slot,videoId:result.videoId,number:result.number})),report:path};
  }
}

function main() {
  const str={type:'string'};
  const {positionals,values:v}=parseArgs({allowPositionals:true,options:{video:str,'requested-at':str,debate:str,head:str,merge:str}});
  assert.equal(positionals.length,1);
  const [command]=positionals;
  if(command==='arm') {
    if(existsSync(join(folder,'baseline.json'))) return refresh(folder);
    const old=join(folder,'..','next');
    return arm(folder,load(join(old,'baseline.json')).baseline,load(join(old,'observation.json')));
  }
  if(!existsSync(join(folder,'baseline.json'))) return {status:'inactive'};
  if(command==='status') return refresh(folder);
  if(command==='start') return {claim:claim(folder,v.video,v['requested-at']),...refresh(folder)};
  assert(command==='finish' && /^\d{3,}$/.test(v.debate),'Use arm, status, start or finish --debate NNN --head SHA --merge SHA');
  const number=v.debate;
  const dir=join(base,'debate-'+number);
  const {videoId}=load(join(dir,'manifest.json'));
  assert(/^[\w-]{11}$/.test(videoId));
  const entry=snapshot(folder).find(s=>s.start?.videoId===videoId);
  if(!entry) return {status:'untracked'};
  const info=commitInfo(number,v.head,v.merge);
  const data=measure({number,requestedAt:entry.start.requestedAt,...info,completedAt:new Date().toISOString()});
  const timers=join(dir,'workflow/timing');
  const events=readdirSync(timers).filter(f=>f.endsWith('.json')).map(f=>load(join(timers,f)));
  const cache=join('.assessment-cache','intake-'+videoId,'exports');
  const packages=existsSync(cache)?readdirSync(cache).filter(f=>f.endsWith('.receipt.json')).map(f=>load(join(cache,f))):[];
  return record(folder,entry.slot,{...data,...detail(events,packages)});
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {console.log(JSON.stringify(main()));}
  catch(e) {console.error('Timing only. '+e.message.slice(0,420));process.exitCode=1;}
}
