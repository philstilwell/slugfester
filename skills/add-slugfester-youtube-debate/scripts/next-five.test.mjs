import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,realpathSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {arm,claim,detail,record,refresh} from './five-runs.mjs';
import {changes,checkCorrections,reviewRows,completeView} from './review-handoff.mjs';
import {voiceTemplate,voiceIndex} from './writing-order.mjs';
import {draftReviewHints} from './draft-review.mjs';

function series(t) {
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'five-test-')));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const sample=i=>({number:String(100+i),videoId:'sample0000'+i,phases:Array(12).fill(i*60000),
    revisions:{inventory:1,publication:0},reviews:{},moves:10,windowMs:900000,open:[],corrections:1,repairMs:null});
  const reset=()=>arm(dir,[1,2,3,4,5,6,7].map(sample),sample(8));
  return {dir,sample,reset,time:reset().armedAt};
}

test('five immutable slots, distinct observations and medians, resume after renumbering, no reset', t=>{
  const {dir,sample,reset,time}=series(t);
  assert.equal(claim(dir,'sample00008',time).status,'historical');
  assert.equal(claim(dir,'oldrun00001','2000-01-01T12:00:00Z').status,'predates tracking');
  const start=claim(dir,'newrun00001',time);
  assert.deepEqual(claim(dir,start.videoId,new Date().toISOString()),start);
  assert.equal(refresh(dir).reserved,1);
  for(const n of [2,3,4,5,1]) {
    const s=claim(dir,'newrun0000'+n,time);
    const data={...sample(n),...s,number:String(200+n),merge:'m'+n,publishedHead:'p'+n,completedAt:time};
    record(dir,s.slot,data);
    assert.throws(()=>record(dir,s.slot,{...data,videoId:'other'}));
    assert.throws(()=>record(dir,s.slot,{...data,merge:'changed'}));
    record(dir,s.slot,{...data,phases:Array(12).fill(1)});
  }
  assert.equal(claim(dir,'newrun00006',time).status,'full');
  const status=reset();
  assert.equal(status.complete,5);
  assert.deepEqual(status.finished[0],{slot:1,videoId:'newrun00001',number:'201'});
  assert.equal(status.armedAt,time);
  const body=readFileSync(status.report,'utf8');
  assert.match(body,/Intake and source preparation \| 4\.0 \| 8\.0 \| 1\.0 \| 2\.0 \| 3\.0 \| 4\.0 \| 5\.0 \| 3\.0 \| -1\.0/);
});

test('simultaneous controllers share one start per video and never exceed five slots', async t=>{
  const {dir,time}=series(t);
  const script='import {claim,refresh} from "' + new URL('./five-runs.mjs',import.meta.url).href+
    '";claim(...process.argv.slice(1));refresh(process.argv[1]);';
  await Promise.all([1,1,2,2,3,4,5,6,7].map(async n=>{
    const child=spawn(process.execPath,['--input-type=module','-e',script,dir,'newrun0000'+n,time],{stdio:'inherit'});
    assert.equal((await once(child,'exit'))[0],0);
  }));
  const status=refresh(dir);
  assert.equal(status.reserved,5);
  assert.equal(new Set(status.pending.map(s=>s.videoId)).size,5);
});

test('overlapping waits and correction checks, missing and interrupted data, separate clean exports',()=>{
  const at=n=>new Date(n*1000).toISOString();
  const event=(name,a,b)=>['start','stop'].map((event,i)=>({event,id:name,stage:'primary',
    kind:name.startsWith('reviewer')?'wait':'repair',at:at([a,b][i])}));
  const events=[...event('reviewer-wait-a',0,4),...event('reviewer-wait-b',3,7),
    ...event('correction-check-1',5,8),...event('drafting',0,12)];
  const r=detail(events,[{source:'index',status:'passed',cleaned:true,startedAt:at(0),auditAt:at(2)},
    {source:'HEAD',status:'failed',cleaned:true,startedAt:at(10),auditAt:at(12)}]);
  assert.equal(r.stagedPrepMs,2000);
  assert.equal(r.committedPrepMs,null);
  assert.equal(r.reviewerWaitMs,7000);
  assert.equal(r.correctionCheckMs,3000);
  assert.equal(detail(events.slice(0,3),[]).reviewerWaitMs,null);
  assert.equal(detail([],[]).correctionCheckMs,null);
});

test('field-specific stale requests, missing corrections, reordering and unrequested edits never hide other rows',()=>{
  const prior={moves:[{moveId:'a',words:'old',critique:'keep'},{moveId:'b',words:'other'}]};
  const after={moves:[{moveId:'b',words:'extra'},{moveId:'a',words:'old again',critique:'keep'}]};
  const requests=[{id:'r1',path:['moves',{move:'a'},'words'],reason:'ownership',excludes:'old'},
    {id:'r2',path:['moves',{move:'a'},'critique'],reason:'timing'}];
  const r=reviewRows('publication',after,prior,requests);
  assert.deepEqual(r.rows.slice(0,4).map(x=>x.finding),
    ['wording still needs attention','missing or unchanged','unrequested edit','unrequested edit']);
  assert.deepEqual(r.rows.slice(r.fullStarts-1),completeView(after));
  after.moves[1].words='verified';
  assert.equal(checkCorrections(requests,changes(prior,after))[0].finding,'edit found, verify meaning');
  assert.throws(()=>checkCorrections([requests[0],requests[0]],changes(prior,after)));
});

test('index requires each voice and verified later links without changing the evidence',()=>{
  const bytes=Buffer.from(JSON.stringify({moves:['a','b'].map((moveId,i)=>({moveId,speaker:'Speaker '+i,
    sourceSpan:{startEvent:i*5,endEvent:i*5+1}}))}));
  const data=voiceTemplate(bytes);
  assert.throws(()=>voiceIndex(bytes,data));
  data.entries[0].roles=['attributed','hypothetical'];
  data.entries[0].later=['b'];
  data.entries[1].roles=['own'];
  assert.throws(()=>voiceIndex(bytes,data));
  data.entries[0].note='Speaker 0 tests the other view';
  assert.match(voiceIndex(bytes,data).get('a'),/later only b Speaker 1 5–6/);
  data.entries[1].later=['a'];
  assert.throws(()=>voiceIndex(bytes,data));
  assert.throws(()=>voiceIndex(bytes,{...data,inventorySha256:'wrong'}));
});

test('inventory locates unselected clauses at both ends, stale links and independent reasons without adding moves',()=>{
  const events=['opening','No, another reason','also a third point','last'].map(text=>({text}));
  const row={moveId:'a',speaker:'S',startEvent:1,endEvent:2,quoteEligibleExactSpans:[]};
  const inventory={moves:[{...row,sourceSpan:{...row,excerpt:events.map(e=>e.text).join(' ')}}]};
  const draft={moves:[row],coverageAudit:[{startEvent:0,endEvent:3,selectedMoveIds:['old']}]};
  const before=structuredClone(draft);
  const hints=draftReviewHints('inventory',draft,{inventory,events,lock:{retainedIntervals:[{startEvent:0,endEvent:3,lead:'S'}]}});
  assert.deepEqual(hints.find(h=>h.field==='unselected').gaps,[[0,0,'S',[1]],[3,3,'S',[1]]]);
  for(const key of ['clauseBoundary','distinctReasons','coverageLinks']) assert(hints.some(h=>h.field===key));
  assert.deepEqual(draft,before);
});

test('recurring openings and faulty substitutions prompt proofreading only',()=>{
  const moves=Array.from({length:4},(_,i)=>({moveId:String(i),words:'Evidence '+i,
    critique:'Main strength: This claim '+i+' works. Main limitation: The limitation is clear. Why this score: 78/100 believes this.'}));
  const before=structuredClone(moves);
  const hints=draftReviewHints('publication',{moves});
  for(const field of ['critiqueOpening','editedSentence']) assert(hints.some(h=>h.field===field));
  assert.deepEqual(moves,before);
});
