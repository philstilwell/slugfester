import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {draftReviewHints} from './draft-review.mjs';
import {readHeld, checkReading, checkRole, previousPath, completeView, changes, affectedLinks, reviewRows} from './review-handoff.mjs';

const record={path:'inventory/execution-plan.json',bytes:81,sha256:'a'.repeat(64)};
function mockHeld() {
  const draft={text:' '.repeat(32000-'{"text":"'.length-1)+'🧭',body:'café'.repeat(9000)};
  const raw=JSON.stringify(draft)+'\n',bytes=Buffer.byteLength(raw);
  const sha=createHash('sha256').update(raw).digest('hex');
  const state={plan:record,status:'held-in-memory',pid:5,createdAt:'fixture',
    checkerExitCode:0,candidateBytes:bytes,candidateSha256:sha};
  const requests=[];
  const request=async(action,opts)=>{
    requests.push(action);
    if (action==='status') return structuredClone(state);
    assert.equal(action,'read');
    const {start,length}=opts,text=raw.slice(start,start+length);
    return {candidateSha256:sha,text,start,end:start+text.length,totalCharacters:raw.length};
  };
  return {draft,state,requests,request,read:(fn=request)=>readHeld(fn,record,sha,bytes)};
}

test('read-only review joins a split Unicode character and verifies the complete receipt',async()=>{
  const f=mockHeld();
  assert.deepEqual(await f.read(),f.draft);
  assert.deepEqual(f.requests,['status','read','read','read','status']);
});
test('reject stale, changed, unreadable or interrupted handoffs, including valid JSON of the wrong hash',async()=>{
  for (const change of [{candidateBytes:20},{status:'submitted-once'},{status:'unreachable-held-candidate'},
    {checkerExitCode:1},{plan:{...record,path:'elsewhere'}},{candidateSha256:'b'.repeat(64)}]) {
    const f=mockHeld();Object.assign(f.state,change);await assert.rejects(f.read());
  }
  for (const defect of ['missing','offset','hash','pid','text']) {
    const f=mockHeld();
    await assert.rejects(f.read(async(action,opts)=>{
      const part=await f.request(action,opts);
      if (action==='read') {
        if (defect==='missing') part.text=part.text.slice(1);
        if (defect==='offset') part.start++;
        if (defect==='hash') part.candidateSha256='c'.repeat(64);
        if (defect==='text') part.text=part.text.replace('café','cafè');
        if (defect==='pid') f.state.pid++;
      }
      return part;
    }));
  }
});
test('one role, authenticated plan, exact reader, model and effort only',()=>{
  const reader={path:'base/workflow/primary/reader.txt',bytes:80,sha256:'b'.repeat(64)};
  const plan={phase:'primary',pass:'pass-a',model:{model:'fixture',reasoningEffort:'low'},
    debateId:'test',debateNumber:'999',allowedInputs:[reader],attempts:1,retries:0,directIncrementalCostUsd:0,
    outputPath:'/target',portableOutputPath:'base/judgments/pass-a/output.json',allowedOutputPaths:['/target'],
    fullReadRequiredForAllAllowedInputs:true};
  const reading={debateId:'test',debateNumber:'999',plan:record,status:'authenticated-and-released-for-first-unsaved-candidate',
    outputAbsentAtRelease:true,actualContextModels:[plan.model],
    inputs:[record,reader].map(item=>({...item,literalCompleteReadAuthenticated:true,missingLines:[]}))};
  checkRole('base','judgments/pass-a',plan);
  checkReading(plan,record,reading);
  assert.throws(()=>checkRole('base','judgments/pass-b',plan));
  for (const replacement of [{outputAbsentAtRelease:false},{actualContextModels:[]},{plan:reader},
    {inputs:[reading.inputs[0]]},{inputs:[reading.inputs[0],{...reading.inputs[1],missingLines:[3]}]},
    {inputs:[reading.inputs[0],{...reading.inputs[1],sha256:'fake'}]}])
    assert.throws(()=>checkReading(plan,record,{...reading,...replacement}));
  assert.equal(previousPath('base','unsaved-review-2/rejected.json'),'base/unsaved-review-2/rejected.json');
  for (const key of ['../pass-b/unsaved-review-1/rejected.json','unsaved-review-2/review.json','output.json','unsaved-review-1/../rejected.json'])
    assert.throws(()=>previousPath('base',key));
});

test('compare all fields without confusing reordered tags, names, duplicates or removed values',()=>{
  const tag={moveId:'a',type:'fallacy',label:'A',decision:'accepted',context:null};
  const previous={decisions:[tag,{...tag,label:'B'}],isolation:{nested:{test:true}},audit:[],extra:null};
  const current={decisions:[{...tag,label:'B',context:'quote'},tag],isolation:{nested:{test:false}},audit:[],added:0};
  const diffs=changes(previous,current);
  assert.equal(diffs.length,5);
  assert.equal(diffs[0].orderBefore[0].label,'A');
  assert.deepEqual(diffs[1].path,['decisions',{move:'a',type:'fallacy',label:'B'},'context']);
  assert.equal(diffs[1].before,null);
  assert.deepEqual(diffs.slice(2).map(d=>d.action),['changed','removed','added']);
  assert.deepEqual(changes([tag,tag],[tag,{...tag,decision:'rejected'}])[0].path,[1,'decision']);
  const view=completeView(previous);
  assert.deepEqual(view.map(r=>r.value),[...previous.decisions,previous.isolation,[],null]);
});
test('inventory repair exposes both sets of related answers, coverage and prompts',()=>{
  const before={moves:[{moveId:'m',speaker:'A',startEvent:1,endEvent:3,respondsToIds:[]},
    {moveId:'n',speaker:'B',startEvent:6,endEvent:8,respondsToIds:['m']}],
    coverageAudit:[{startEvent:4,endEvent:5}],moderatorContextAudit:{moves:[{moveId:'m',moderatorPrompt:null}]}};
  const after=structuredClone(before);
  after.moves[0].endEvent=4;after.moves[1].respondsToIds=[];
  after.moderatorContextAudit.moves[0].moderatorPrompt={startEvent:0,endEvent:0};
  const links=affectedLinks(before,after,changes(before,after));
  assert.deepEqual(links[0].before.replies,['n']);
  assert.deepEqual(links[0].after.replies,[]);
  assert.deepEqual(links[0].after.coverage,[[4,5]]);
  assert.equal(links[0].after.prompt.startEvent,0);
  assert.deepEqual(links[1].before.targets,['m']);
});
test('chronology uses speaking order and explicit targets, never changes a judgment',()=>{
  const inventory={moves:[
    {moveId:'b',speaker:'B',claim:'Hotel objection',respondsToIds:['a'],sourceSpan:{startEvent:12,endEvent:15,excerpt:'hotel objection'}},
    {moveId:'a',speaker:'A',claim:'Opens',respondsToIds:[],sourceSpan:{startEvent:1,endEvent:8,excerpt:'Opening argument'}}]};
  const reason='It does not yet address the hotel objection.';
  const draft={judgments:[{moveId:'a',dimensions:{responsiveness:{value:80,rationale:reason}}}]};
  const copy=structuredClone(draft);
  const h=draftReviewHints('primary',draft,{inventory});
  assert.equal(h[0].timeline[0].compareWith,'b');
  assert.deepEqual(draft,copy);
  const disputes=[{disputeId:'x',moveId:'a'}];
  const adj={resolutions:[{disputeId:'x',rationale:reason}]};
  assert.equal(draftReviewHints('adjudication',adj,{inventory,disputes})[0].timeline[0].starts,12);
  inventory.moves[1].sourceSpan.endEvent=13;
  assert.deepEqual(draftReviewHints('primary',draft,{inventory}),[]);
});
test('surface shared arguments, incomplete reasons, duplicate summaries and mixed pronouns without rewriting',()=>{
  const claim='This description is copied from a different field word for word.';
  const moves=['a','b'].map((moveId,i)=>({moveId,claim,startEvent:i,endEvent:i+1,speaker:'Lee',
    attributionRationale:'Voice: '+claim.slice(0,-6),importanceRationale:'The contribution depends on the'}));
  const h=draftReviewHints('inventory',{moves});
  for (const key of ['overlap','claimReuse','cutoff']) assert(h.some(item=>item.field===key));
  const draft={moves:moves.map((m,i)=>({moveId:m.moveId,words:claim,
    critique:'What remains to be shown: Lee must state a test and '+(i?'he':'she')+' must show the case. Why this score: After careful assessment.'}))};
  const copy=structuredClone(draft);
  const inventory={moves:moves.map(m=>({...m,respondsToIds:[],sourceSpan:{excerpt:claim}}))};
  const findings=draftReviewHints('publication',draft,{inventory});
  for (const field of ['sharedDescription','test','scoreExplanation','pronouns']) assert(findings.some(f=>f.field===field));
  assert.deepEqual(draft,copy);
});
test('blind definition prompts name only existing proposed labels and never supply decisions',()=>{
  const accepted={moveId:'x',label:'Special pleading',type:'fallacy',decision:'accepted'};
  const rows=[accepted,{...accepted,label:'Red herring'},{...accepted,label:'Argument from ignorance',decision:'rejected'}];
  const hints=draftReviewHints('rhetorical',{candidateReviews:rows});
  assert.equal(hints.length,3);
  assert.equal(hints[2].field,'multipleLabels');
  assert(!JSON.stringify(hints).includes('ignorance'));
  assert.deepEqual(draftReviewHints('rhetorical-adjudication',{decisions:rows}),hints);
  assert.deepEqual(draftReviewHints('rhetorical',{candidateReviews:[]}),[]);
});

test('a revision shows every current field once after the earlier values and affected links',()=>{
  const before={moves:[{moveId:'a',startEvent:3,endEvent:7,claim:'old'}],coverageAudit:[{startEvent:2,endEvent:9,selectedMoveIds:['a']}]};
  const now=structuredClone(before);
  now.moves[0].claim='new';now.coverageAudit[0].selectedMoveIds=[];
  const view=reviewRows('inventory',now,before);
  assert.equal(view.differences,2);
  assert.equal(view.related,1);
  assert.deepEqual(view.rows.slice(view.fullStarts-1),completeView(now));
  assert.equal(view.rows[0].before,'old');
  assert(!Object.hasOwn(view.rows[0],'after'));
  assert.equal(view.rows[view.fullStarts-1].value.claim,'new');
  assert.equal(reviewRows('inventory',now,now).fullStarts,1);
});
test('check attributed illustrations, stale ranges and repeated no-tag explanations',()=>{
  const m={moveId:'a',startEvent:2,endEvent:6,sourceSpanSelectionRationale:'Events 2–9 show the exchange.'};
  assert(draftReviewHints('inventory',{moves:[{...m,attributionRationale:'Turn follows a prompt.'}]}).some(h=>h.field==='rangeReference'));
  const inventory={moves:[{...m,speaker:'Lee',respondsToIds:[],sourceSpan:{excerpt:'I compare flight and travel.'}}]};
  const draft={moves:[{moveId:'a',words:'Lee compares travel with early chemical research.',critique:'Main strength: A case.'}]};
  assert(draftReviewHints('publication',draft,{inventory}).some(h=>h.field==='comparison'));
  draft.moves[0].words='Lee compares travel with flight.';
  assert(!draftReviewHints('publication',draft,{inventory}).some(h=>h.field==='comparison'));
  const moveReviews=['a','b','c'].map(moveId=>({moveId,rationale:'On this view there are no further problems with the argument.'}));
  assert.equal(draftReviewHints('rhetorical',{moveReviews,candidateReviews:[]})[0].count,3);
});
