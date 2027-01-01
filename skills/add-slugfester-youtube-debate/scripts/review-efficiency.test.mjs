import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { review } from './audio-review.mjs';
import { listeningPlan } from './listening-plan.mjs';
import { draftReviewHints } from './draft-review.mjs';
import { writingOrder } from './writing-order.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'source-plan-'));
  t.after(() => fs.rmSync(root,{recursive:true, force:true}));
  const id = 'videoID0123', media = 'test-media';
  fs.writeFileSync(path.join(root,media),'mock recording');
  const dir = path.join(root,'.assessment-cache','captions',id);
  fs.mkdirSync(dir,{recursive:true});
  const events = Array.from({length:120}, (_,i) => ({startMs:i*1000, durationMs:i===58?6000:1000}));
  const json = JSON.stringify(events);
  const eventsSha256 = createHash('sha256').update(json).digest('hex');
  fs.writeFileSync(path.join(dir,'events.json'),json);
  fs.writeFileSync(path.join(dir,'manifest.json'), JSON.stringify({
    videoId:id, durationSeconds:120, eventCount:events.length, normalizedEventsSha256:eventsSha256
  }));
  const run = (action,...args) => review([action,id,media,...args.map(String)], root);
  const status = () => run('status',0,120000);
  const input = {videoId:id, recordingSha256:status().sha256, eventsSha256, inventory:{
    moves:[
      {moveId:'a', startEvent:20,endEvent:21, respondsToIds:[],quoteEligibleExactSpans:['A complete thought']},
      {moveId:'b', sourceSpan:{startEvent:57,endEvent:59},respondsToIds:['a'],responseComponents:[{targetMoveId:'a'}]}
    ],
    moderatorContextAudit:{moves:[
      {moveId:'b',moderatorPrompt:{startEvent:41,endEvent:42}},
      {moveId:'a',moderatorPrompt:null}
    ]}
  }};
  const plan = () => listeningPlan(id,media,input,root);
  return {plan,status,run,input,dir};
}

test('overlapping context is counted once, including caption tails, target and outside prompt', t => {
  const {plan,status,run,input} = fixture(t);
  const before = status();
  const first = plan();
  assert.equal(first.action,'plan-only');
  assert.deepEqual(first.windows,[[8000,76000]]);
  assert.equal(first.plannedMs,68000);
  assert.equal(first.needs[0].quoteCount,1);
  assert.deepEqual(first.needs[1].replyTargets,['a']);
  assert.deepEqual(status(),before);
  const clip = run('request',8000,34000);
  run('heard',clip.id,'Confirmed first contributor in the test fixture');
  const next = plan();
  assert.deepEqual(next.needs[0].missing,[]);
  assert.deepEqual(next.needs[0].noteIds,[clip.id]);
  assert.deepEqual(next.needs[1].missing,[[45000,76000]]);
  assert.deepEqual(next.needs[2].missing,[[34000,55000]]);
  assert.deepEqual(next.uncovered,[[34000,76000]]);
  input.ranges = [{label:'later qualification',startMs:100000,endMs:103000,contextMs:15000}];
  assert.deepEqual(plan().uncovered,[[34000,76000],[85000,118000]]);
  input.inventory.moves[1].sourceSpan.startEvent = 35;
  assert.deepEqual(plan().needs.find(n=>n.label==='b').source,[35000,64000]);
});

test('pending and missed audio never create coverage, later confirmed portions count once', t => {
  const {plan,run,status} = fixture(t);
  const q = run('request',8000,76000);
  assert.equal(plan().pendingId,q.id);
  assert.equal(plan().uncoveredMs,68000);
  run('missed',q.id,'Interrupted delivery');
  assert.deepEqual(plan().failedDeliveryIds,[q.id]);
  assert.equal(plan().uncoveredMs,68000);
  const smaller = run('request',8000,45000);
  run('heard',smaller.id,'Test speaker and first boundary');
  assert.deepEqual(plan().uncovered,[[45000,76000]]);
  const rest = run('request',45000,76000);
  run('heard',rest.id,'Test reply and transition');
  const before = status();
  assert.equal(plan().uncoveredMs,0);
  assert.equal(plan().pendingId,null);
  assert.deepEqual(status(),before);
});

test('reject changed evidence, incomplete mappings, broken links and invalid times', t => {
  const {plan,input,dir} = fixture(t);
  const hash = input.recordingSha256;
  input.recordingSha256 = 'wrong';
  assert.throws(plan,/recording identity/);
  input.recordingSha256 = hash;
  input.inventory.moves[1].respondsToIds.push('absent');
  assert.throws(plan,/reply target/);
  input.inventory.moves[1].respondsToIds.pop();
  const m = input.inventory.moderatorContextAudit.moves.pop();
  assert.throws(plan,/moderator context/);
  input.inventory.moderatorContextAudit.moves.push(m);
  input.ranges = [{label:'not a source interval',startEvent:20,endEvent:120}];
  assert.throws(plan,/Unknown event/);
  fs.appendFileSync(path.join(dir,'events.json'),' ');
  assert.throws(plan,/timed caption source/);
});

test('inventory hints map out-of-range coverage and template rationales without changing selections', () => {
  const moves = [0,1,2].map(i=>({moveId:'m'+i,startEvent:i*10,endEvent:i*10+2,
    attributionRationale:'voice '+i, burdenContact:{rationale:'Events '+i+' supply the exact same generic bridge for every item in the inventory.'}}));
  const draft = {moves,coverageAudit:[{startEvent:0,endEvent:9,selectedMoveIds:['m0']},
    {startEvent:10,endEvent:19,selectedMoveIds:['m0']},{startEvent:25,endEvent:30,selectedMoveIds:[]}]};
  const before = structuredClone(draft);
  const hints = draftReviewHints('inventory',draft);
  assert.deepEqual(hints.find(h=>h.field==='coverageAudit').firstRows,[2]);
  assert.deepEqual(hints.find(h=>h.field==='coverageAudit').intervals,[[10,19]]);
  assert.deepEqual(hints.find(h=>h.field==='burdenContact.rationale').moveIds,['m0','m1','m2']);
  assert.deepEqual(draft,before);
});

test('primary hints locate possible format penalties without adjusting any judgment', () => {
  const judgments = ['The brevity limits the case.', 'The examples involve measurement errors.']
    .map((rationale,i)=>({moveId:'m'+i,dimensions:{support:{value:72,rationale}}}));
  const before = structuredClone(judgments);
  assert.deepEqual(draftReviewHints('primary',{judgments})[0].moveIds,['m0']);
  assert.deepEqual(judgments,before);
});

test('detect rotating closings below a quarter of the cards without counting a single card twice', () => {
  const moves = Array.from({length:16},(_,i)=>({moveId:'m'+i, words:'person '+i,
    critique:'Main strength: Evidence '+i+' matters. What remains to be shown: Case '+i+' needs '+(i%6)+' conditions for a reliable comparison across competing interpretations. Why this score: Weight '+i+'.'}));
  const draft={moves}, raw=JSON.stringify(draft);
  const hints = draftReviewHints('publication',draft);
  assert.equal(JSON.stringify(draft),raw);
  // Make the suffix distinct for six groups, including two that occur only twice.
  for (const [i,m] of moves.entries()) m.critique=m.critique.replace('a reliable','a reliable group'+(i%6));
  const findings = draftReviewHints('publication',draft);
  assert.equal(hints[0].count,16);
  assert.deepEqual(findings[0].moveIds,['m0','m1','m2','m3','m6','m7','m8','m9','m12','m13','m14','m15']);
  // Repeated openings can still be flagged independently of these distinct closings.
  assert(!draftReviewHints('publication',{moves:moves.slice(0,6)}).some(h=>h.why===hints[0].why));
  const closing = 'The same sentence appears several times on this card.';
  assert.deepEqual(draftReviewHints('publication',{moves:[{words:'test',
    critique:'Main strength: '+closing+' Main limitation: '+closing+' Why this score: '+closing}]}),[]);
});

test('show a split denial, a change of lead inside the passage, and the continuation of a quote', () => {
  const events = ['I never','said the witness was','can I ask','reliable for this','case without more evidence'].map(text=>({text}));
  const row = {moveId:'witness',speaker:'Kai',startEvent:1,endEvent:3,quoteEligibleExactSpans:['said the witness was']};
  const draft = {moves:[row]}, raw = JSON.stringify(draft);
  const inventory = {moves:[{...row,sourceSpan:{startEvent:1,endEvent:3,excerpt:'said the witness was can I ask reliable for this'}}]};
  const lock = {retainedIntervals:[{startEvent:2,endEvent:2,lead:'Lee'},{startEvent:4,endEvent:5,lead:'Lee'}]};
  const hints = draftReviewHints('inventory',draft,{inventory,events,lock});
  const span = hints.find(h=>h.field==='sourceSpan').spans[0];
  assert.deepEqual(span.otherLeads,[[2,2,'Lee']]);
  assert.deepEqual(span.checkPrior,[0,'I never']);
  assert.equal(span.checkContinuation[2],events[4].text);
  const quote = hints.find(h=>h.field==='quoteEligibleExactSpans').quotes[0];
  assert.equal(quote.before,'I never');
  assert(quote.after.startsWith('can I ask'));
  assert.equal(JSON.stringify(draft),raw);
});

test('keep recording defects out of judgments, burden and confidence without changing any choice', () => {
  const pass = {judgments:[{moveId:'reply',dimensions:{
    precision:{value:71,rationale:'Clear despite the excluded device chatter.'},
    evidence:{value:82,rationale:'The eyewitness statement is circumstantial.'}
  }}],burdenCompletionAdjustment:{pro:{value:0,rationale:'A phone alert limited the reply.'}}};
  const adjudication = {resolutions:[
    {disputeId:'reply:assessmentConfidence',selectedOption:'option-a',rationale:'The corrected restart is clear.'},
    {disputeId:'reply:evidence',selectedOption:'option-b',rationale:'The witness expressly denies a direct view.'}
  ]};
  const before = structuredClone([pass,adjudication]);
  const primary = draftReviewHints('primary',pass);
  assert.deepEqual(primary[0].risks.map(x=>[x.id,x.field]),[['reply','precision'],['pro','burden']]);
  assert.deepEqual(draftReviewHints('adjudication',adjudication)[0].risks.map(x=>x.id),['reply:assessmentConfidence']);
  assert.deepEqual([pass,adjudication],before);
});

function writerFixture() {
  const identity = {debateNumber:'999',debateId:'fixture'};
  const moves = [
    {moveId:'test',side:'pro',speaker:'Kai',sectionId:'a',respondsToIds:[],sourceSpan:{startEvent:4,endEvent:9,excerpt:'Morgan conducted a bicycle experiment.'},claim:'The Morgan experiment involved a bicycle.'},
    {moveId:'answer',side:'con',speaker:'Lee',sectionId:'a',respondsToIds:['test'],sourceSpan:{startEvent:10,endEvent:16,excerpt:'The sample was small.'},claim:'Small sample.'},
    {moveId:'later',side:'con',speaker:'Lee',sectionId:'b',respondsToIds:[],sourceSpan:{startEvent:50,endEvent:57,excerpt:'No one counted the buses.'},claim:'No count.'}
  ];
  const inventory = {...identity,moves,moderatorContextAudit:{moves:moves.toReversed().map(m=>({
    moveId:m.moveId,moderatorPrompt:m.moveId==='later'?{startEvent:47,endEvent:49,summary:'How many buses?'}:null
  }))}};
  const bytes = Buffer.from(JSON.stringify(inventory)+'\n');
  const ledger = {...identity,moves:structuredClone(moves),evidenceLocks:{inventory:{sha256:createHash('sha256').update(bytes).digest('hex')}}};
  const skeleton = {number:'999',id:'fixture',sides:{pro:{speaker:'Kai'},con:{speaker:'Lee'}},sections:[
    {sectionId:'b',exchanges:[{con:{ledgerMoveId:'later'}}]},
    {sectionId:'a',exchanges:[{pro:{ledgerMoveId:'test'},con:{ledgerMoveId:'answer'}}]}
  ]};
  return {inventory,bytes,ledger,skeleton};
}

test('show actual source order, opposite replies and outside prompts despite reordered cards', () => {
  const {bytes,ledger,skeleton} = writerFixture();
  const lines = writingOrder(bytes,ledger,skeleton).split('\n');
  assert.deepEqual(lines.slice(1),[
    '1 | later | Lee 50–57 | - | - | 47–49',
    '2 | test | Kai 4–9 | - | 10–16 | -',
    '3 | answer | Lee 10–16 | 4–9 | - | -'
  ]);
  assert.throws(()=>writingOrder(bytes.subarray(0,bytes.length-1),ledger,skeleton),/scored input/);
  const changed=structuredClone(ledger);
  changed.moves[1].speaker='Kai';
  assert.throws(()=>writingOrder(bytes,changed,skeleton),/speaker/);
  skeleton.sections.push(skeleton.sections[0]);
  assert.throws(()=>writingOrder(bytes,ledger,skeleton),/duplicate card/);
  skeleton.sections.pop();
  skeleton.sections.shift();
  assert.throws(()=>writingOrder(bytes,ledger,skeleton),/Incomplete/);
});

test('distinguish a misplaced example from a direct reply and separate a viewer premise', () => {
  const {inventory} = writerFixture();
  const candidate = {moves:[
    {moveId:'later',words:'Lee answers Kai’s objection about the Morgan bicycle experiment.',critique:'Main strength: Lee counts buses.'},
    {moveId:'answer',words:'Lee challenges the sample in the Morgan bicycle experiment.',critique:'Main strength: A small sample.'},
    {moveId:'test',words:'Kai cites evidence from a trial.',critique:'Main strength: A measurement.'}
  ]};
  const before = structuredClone([inventory,candidate]);
  const hints = draftReviewHints('publication',candidate,{inventory});
  assert.deepEqual(hints.find(h=>h.field==='examples').examples.map(e=>[e.moveId,e.compareWith]),[['later','test']]);
  assert.deepEqual(hints.find(h=>h.field==='moderatorPrompt').moveIds,['later']);
  assert.deepEqual([inventory,candidate],before);
  candidate.moves[0].words='Lee answers a viewer’s question about buses.';
  assert.deepEqual(draftReviewHints('publication',candidate,{inventory}),[]);
});
