// Controller only. In-memory views of one authenticated, still-held candidate.
// No write, approval, submission, restart or assessment operation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, lstatSync, readFileSync, realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {readingRanges} from './reading-ranges.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const object = v => v!==null && typeof v==='object' && !Array.isArray(v);
const roles = new Map([
  ['inventory','inventory'], ['publication','publication'], ['adjudication','adjudication'],
  ['judgments/pass-a','primary'], ['judgments/pass-b','primary'],
  ['publication/rhetorical-tag-review-1/pass-a','rhetorical'],
  ['publication/rhetorical-tag-review-1/pass-b','rhetorical'],
  ['publication/rhetorical-tag-review-1/adjudication','rhetorical-adjudication']
]);

export function checkReading(plan, record, reading) {
  assert.equal(reading.status,'authenticated-and-released-for-first-unsaved-candidate');
  assert.equal(reading.debateId,plan.debateId);
  assert.equal(reading.debateNumber,plan.debateNumber);
  assert.equal(reading.outputAbsentAtRelease,true);
  assert.deepEqual(reading.plan,record);
  const {model,reasoningEffort}=plan.model;
  assert.deepEqual(reading.actualContextModels,[{model,reasoningEffort}]);
  const expected=[record,...plan.allowedInputs];
  assert.equal(reading.inputs.length,expected.length);
  for (const rec of expected) {
    const input=reading.inputs.find(i=>i.path===rec.path);
    assert(input?.literalCompleteReadAuthenticated===true && input.missingLines?.length===0,
      'Check authenticated reading for '+rec.path);
    assert.equal(input.sha256,rec.sha256);
    assert.equal(input.bytes,rec.bytes);
  }
}

export async function readHeld(request,record,sha256,bytes) {
  assert(/^[a-f0-9]{64}$/u.test(sha256) && Number.isSafeInteger(bytes) && bytes>0 && bytes<=8*1024*1024,
    'Use the hash and byte count from the worker receipt');
  const state=await request('status');
  assert.equal(state.status,'held-in-memory','Resolve the existing handoff before inspection');
  assert.notEqual(state.serverReachable,false);
  assert.deepEqual(state.plan,record);
  assert.equal(state.checkerExitCode,0);
  assert.equal(state.candidateSha256,sha256);
  assert.equal(state.candidateBytes,bytes);
  assert(Number.isInteger(state.pid) && state.pid>0 && state.createdAt);
  let text='', total;
  do {
    const start=text.length;
    const chunk=await request('read',{start,length:32000});
    assert.equal(chunk.start,start);
    assert.equal(chunk.candidateSha256,sha256);
    total ??= chunk.totalCharacters;
    assert(Number.isInteger(total) && total>0 && total<=bytes);
    assert.equal(chunk.totalCharacters,total);
    assert.equal(chunk.end,Math.min(start+32000,total));
    assert(typeof chunk.text==='string' && chunk.text.length===chunk.end-start);
    text+=chunk.text; // Join UTF-16 slices before measuring or hashing UTF-8 bytes.
  } while (text.length<total);
  assert.equal(Buffer.byteLength(text),bytes);
  assert.equal(hash(text),sha256);
  assert.deepEqual(await request('status'),state,'Held state changed during inspection');
  return JSON.parse(text);
}

// Identify rows across insertions, deletions and reordering. For ambiguous IDs
// and non-record arrays, preserve positional differences instead of merging rows.
function rowKey(row) {
  if (!object(row)) return;
  if (row.disputeId) return {dispute:row.disputeId};
  if (row.moveId && row.label && row.type) return {move:row.moveId,type:row.type,label:row.label};
  if (row.moveId) return {move:row.moveId};
  if (row.targetMoveId) return {target:row.targetMoveId};
  if (row.sectionId) return {section:row.sectionId};
  if (row.bridgeId) return {bridge:row.bridgeId};
  if (row.side) return {side:row.side};
  if (Number.isInteger(row.startEvent) && Number.isInteger(row.endEvent)) return {events:[row.startEvent,row.endEvent]};
}

export function changes(previous, candidate) {
  const result=[];
  function walk(a,b,path) {
    if (isDeepStrictEqual(a,b)) return;
    if (object(a) && object(b)) {
      for (const k of new Set([...Object.keys(a),...Object.keys(b)]))
        walk(Object.hasOwn(a,k)?a[k]:undefined,Object.hasOwn(b,k)?b[k]:undefined,[...path,k]);
    } else if (Array.isArray(a) && Array.isArray(b)) {
      const keys=arr=>arr.map(row=>JSON.stringify(rowKey(row)));
      const left=keys(a), right=keys(b);
      if ([left,right].every(k=>!k.includes(undefined) && new Set(k).size===k.length)) {
        if (!isDeepStrictEqual(left,right)) result.push({path,orderBefore:left.map(k=>JSON.parse(k)),orderAfter:right.map(k=>JSON.parse(k))});
        for (const k of new Set([...left,...right]))
          walk(a[left.indexOf(k)],b[right.indexOf(k)],[...path,JSON.parse(k)]);
      } else {
        for (let i=0;i<Math.max(a.length,b.length);i++) walk(a[i],b[i],[...path,i]);
      }
    } else {
      result.push({path,action:a===undefined?'added':b===undefined?'removed':'changed',before:a,after:b});
    }
  }
  walk(previous,candidate,[]);
  return result;
}

// Every top-level field and every row, in original order, with explicit zero-based paths.
export function completeView(candidate) {
  const lines=[];
  function visit(value,path) {
    if (Array.isArray(value) && value.length && value.every(object))
      value.forEach((v,i)=>lines.push({path:[...path,i],value:v}));
    else if (object(value) && Object.values(value).some(Array.isArray))
      for (const [k,v] of Object.entries(value)) visit(v,[...path,k]);
    else lines.push({path,value});
  }
  for (const [key,v] of Object.entries(candidate)) visit(v,[key]);
  return lines;
}

export function affectedLinks(previous, candidate, edits) {
  const ids=new Set(edits.flatMap(e=>e.path.flatMap(k=>k?.move?[k.move]:[])));
  for (const edit of edits) {
    if (edit.path[0]!=='coverageAudit') continue;
    const range=edit.path[1]?.events;
    if (!range) continue;
    for (const doc of [previous,candidate]) {
      const interval=doc.coverageAudit?.find(r=>r.startEvent===range[0] && r.endEvent===range[1]);
      for (const id of interval?.selectedMoveIds??[]) ids.add(id);
      for (const m of doc.moves) if (m.startEvent<=range[1] && m.endEvent>=range[0]) ids.add(m.moveId);
    }
  }
  const links=(doc,id)=>{
    const m=doc.moves.find(row=>row.moveId===id);
    if (!m) return null;
    return {speaker:m.speaker,events:[m.startEvent,m.endEvent],targets:m.respondsToIds,
      replies:doc.moves.filter(r=>r.respondsToIds?.includes(id)).map(r=>r.moveId),
      coverage:(doc.coverageAudit??[]).filter(r=>r.selectedMoveIds?.includes(id) ||
        (r.startEvent<=m.endEvent && r.endEvent>=m.startEvent)).map(r=>[r.startEvent,r.endEvent]),
      prompt:doc.moderatorContextAudit?.moves?.find(r=>r.moveId===id)?.moderatorPrompt};
  };
  return [...ids].map(id=>{
    const before=links(previous,id),after=links(candidate,id);
    return isDeepStrictEqual(before,after)?{recheck:id,links:after}:{recheck:id,before,after};
  });
}

// Compare explicit field requests with the immediately preceding, preserved bytes.
// A match only locates an edit. It never certifies its meaning or completeness.
export function checkCorrections(requests,edits) {
  assert(Array.isArray(requests) && requests.length,'Missing correction requests');
  const used=new Set(), ids=new Set(), rows=[];
  for (const req of requests) {
    const {id,path,reason,action='changed',contains,excludes}=req;
    assert(typeof id==='string' && id.trim() && !ids.has(id),'Use unique request IDs');
    ids.add(id);
    assert(typeof reason==='string' && reason.trim() && Array.isArray(path) && path.length);
    assert(Object.keys(req).every(k=>['id','path','reason','action','contains','excludes'].includes(k)));
    assert(['changed','added','removed','order'].includes(action));
    for(const term of [contains,excludes]) if(term!==undefined)
      assert(['changed','added'].includes(action) && typeof term==='string' && term.trim());
    const match=edits.find(e=>isDeepStrictEqual(path,e.path) && (e.action??'order')===action);
    let finding='missing or unchanged';
    if(match) {
      used.add(match);
      const text=match.after;
      const stale=(contains!==undefined && (typeof text!=='string'||!text.includes(contains))) ||
        (excludes!==undefined && (typeof text!=='string'||text.includes(excludes)));
      finding=stale?'wording still needs attention':'edit found, verify meaning';
    }
    rows.push({request:id,path,action,reason,contains,excludes,finding});
  }
  for(const e of edits) if(!used.has(e)) rows.push({path:e.path,action:e.action??'order',finding:'unrequested edit'});
  return rows;
}

export function reviewRows(role,draft,prior,requests) {
  const complete=completeView(draft);
  if (!prior) return {rows:complete,fullStarts:1};
  const edits=changes(prior,draft);
  const links=role==='inventory'?affectedLinks(prior,draft,edits):[];
  // Show each new value just once, in the subsequent complete draft. Keep both
  // orders for row changes so a move cannot silently change its position.
  const previousValues=edits.map(({after,...edit})=>edit);
  const checks=requests?checkCorrections(requests,edits):[];
  return {rows:[...checks,...previousValues,...links,...complete],differences:edits.length,
    related:links.length,fullStarts:checks.length+edits.length+links.length+1};
}

export function previousPath(dir,name) {
  assert(/^unsaved-review-[1-9]\d*\/(?:reviewed-unsubmitted-candidate|rejected-unsaved|rejected)\.json$/u.test(name),
    'Use the preserved candidate below this role’s own unsaved-review-N directory');
  return dir+'/'+name;
}

export function checkRole(base,role,plan) {
  assert(roles.has(role) && roles.get(role)===plan.phase,'Unexpected role or phase');
  const dir=base+'/'+role;
  const file=role==='inventory'?'draft-parts.json':role==='publication'?'first-submission-parts.json':'output.json';
  assert.equal(plan.portableOutputPath,dir+'/'+file);
  assert.deepEqual(plan.allowedOutputPaths,[plan.outputPath]);
  assert.equal(plan.allowedInputs.length,1);
  assert.equal(plan.allowedInputs[0].path,base+'/workflow/'+plan.phase+'/reader.txt');
  assert.equal(plan.fullReadRequiredForAllAllowedInputs,true);
  if (plan.phase==='primary' || plan.phase==='rhetorical') assert.equal(plan.pass,role.split('/').at(-1));
  assert.equal(plan.attempts,1);
  assert.equal(plan.retries,0);
  assert.equal(plan.directIncrementalCostUsd,0);
}

async function main() {
  const str={type:'string'};
  const {values:v}=parseArgs({options:{debate:str,role:str,brief:{type:'boolean'},sha256:str,bytes:str,
    previous:str,'previous-sha256':str,'checklist-sha256':str,start:str,count:str}});
  const role=v.role;
  assert(roles.has(role),'Use one exact role directory from the current debate');
  const root=realpathSync('.');
  const lib=name=>import(pathToFileURL(resolve(root,'scripts/lib/'+name+'.mjs')).href);
  const {openRun,loadPlan,record,inside}=await lib('standalone-workflow');
  const {handoffRequest}=await lib('standalone-handoff');
  const run=openRun(root,v.debate,{writable:true}); // Reject published runs. This helper never writes.
  assert.equal(run.base,'docs/assessment-production/standalone-debates-v1/debate-'+v.debate);
  const dir=run.base+'/'+role, file=dir+'/execution-plan.json';
  const local=path=>{
    const target=inside(root,path);
    assert.equal(realpathSync(target),target,'Expected an ordinary file within this role');
    return readFileSync(target);
  };
  const planRecord=record(root,file);
  const validate=()=>{
    checkRole(run.base,role,JSON.parse(local(file)));
    const plan=loadPlan(run,file);
    checkRole(run.base,role,plan);
    assert.deepEqual(record(root,file),planRecord);
    assert(!lstatSync(plan.outputPath,{throwIfNoEntry:false}),'Output already exists');
    return plan;
  };
  const plan=validate();
  if (v.brief) {
    assert(Object.keys(v).every(k=>['brief','debate','role'].includes(k)));
    const batches=readingRanges(plan,local(plan.allowedInputs[0].path));
    console.log(JSON.stringify({plan:file,model:plan.model,checker:plan.checker,batches,
      read:'node scripts/standalone-workflow.mjs read --debate '+v.debate+' --plan '+file+' --start FIRST --count COUNT',
      hold:'node scripts/standalone-workflow.mjs handoff hold --debate '+v.debate+' --plan '+file,
      instructions:plan.instructions}));
    return;
  }
  const readingPath=dir+'/reading-release.json';
  const reading=local(readingPath);
  checkReading(plan,planRecord,JSON.parse(reading));
  const start=Number(v.start??1),count=Number(v.count??12);
  assert(Number.isSafeInteger(start) && start>=1 && Number.isSafeInteger(count) && count>=1 && count<=100);
  assert.equal(v.previous===undefined,v['previous-sha256']===undefined,'Supply both prior path and hash');
  let prior,requests,checklist;
  assert(!v['checklist-sha256'] || v.previous,'Checklist requires a predecessor');
  if (v.previous!==undefined) {
    const bytes=local(previousPath(dir,v.previous));
    assert.equal(hash(bytes),v['previous-sha256'],'Wrong prior candidate hash');
    prior=JSON.parse(bytes);
    checklist=previousPath(dir,v.previous).replace(/[^/]+$/u,'corrections.json');
    if (v['checklist-sha256'] || existsSync(checklist)) {
      const data=local(checklist);
      assert.equal(hash(data),v['checklist-sha256'],'Use the original controller checklist hash');
      const c=JSON.parse(data);
      assert.equal(c.debate,v.debate);
      assert.equal(c.role,role);
      assert.equal(c.previousSha256,v['previous-sha256']);
      assert.equal(c.planSha256,planRecord.sha256);
      assert(Array.isArray(c.requests) && c.requests.length);
      requests=c.requests;
    }

  }
  const draft=await readHeld((action,opts)=>handoffRequest(run,file,action,opts),planRecord,v.sha256,Number(v.bytes));
  validate();
  assert(hash(local(readingPath))===hash(reading),'Reading release changed');
  if (requests) assert.equal(hash(local(checklist)),v['checklist-sha256']);
  const {rows,differences,related,fullStarts}=reviewRows(role,draft,prior,requests);
  assert(start<=Math.max(rows.length,1),'Page starts beyond the last row');
  const end=Math.min(start+count-1,rows.length);
  console.log(JSON.stringify({debate:v.debate,role,sha256:v.sha256,bytes:Number(v.bytes),previous:v['previous-sha256'],
    view:prior?'changed paths and prior values, related links, complete current draft':'complete current draft',
    checklist:v['checklist-sha256'],checks:fullStarts-1-(differences??0)-(related??0),
    differences,related,fullStarts,
    rows:rows.length,first:rows.length?start:null,last:end||null,next:end<rows.length?end+1:null}));
  for(let i=start-1;i<end;i++) console.log((i+1)+'\t'+JSON.stringify(rows[i]));
  console.log('End of page. '+end+' of '+rows.length+' rows. '+v.sha256);
}

if (process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url)
  main().catch(e=>{console.error((e.message||String(e)).slice(0,450));process.exitCode=1;});
