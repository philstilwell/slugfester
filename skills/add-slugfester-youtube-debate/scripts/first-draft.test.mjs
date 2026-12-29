import assert from 'node:assert/strict';
import test from 'node:test';
import {draftReviewHints} from './draft-review.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {draftBrief} from './draft-brief.mjs';

const move=(moveId,side,a,b,reply=[])=>({
  moveId,side,speaker:side==='pro'?'Lee':'Kim',startEvent:a,endEvent:b,
  respondsToIds:reply,attributionRationale:'A direct address marks the handover.',
  inference:'This report supplies a separate observation of the event.',
  importanceRationale:'Removing this account leaves just the single earlier witness.'
});
test('catch copied conclusions even with different endings, while preserving genuine reasoning',()=>{
  const a=move('first','con',10,15), b=move('next','pro',16,22,['first']);
  a.importanceRationale=a.inference+' It is an important reason.';
  const draft={moves:[a,b]}, before=structuredClone(draft);
  const hints=draftReviewHints('inventory',draft);
  assert.deepEqual(hints.find(h=>h.field==='importanceEcho').recycled,[{moveId:'first',from:'inference'}]);
  assert(!hints.some(h=>h.field==='replyOrder'));
  assert.deepEqual(draft,before);
});

test('catch self-replies, later targets and shared endpoints without removing links',()=>{
  const a=move('earlier','con',10,15), b=move('turn','pro',15,20,['earlier']);
  const c=move('later','pro',30,34,['turn']);
  a.responseComponents=[{targetMoveId:'later'}];
  const draft={moves:[a,b,c]},before=structuredClone(draft);
  const links=draftReviewHints('inventory',draft).find(h=>h.field==='replyOrder').links;
  assert.deepEqual(links.map(l=>[l.moveId,l.target]),[['earlier','later'],['turn','earlier'],['later','turn']]);
  assert.deepEqual(draft,before);
});

test('surface a narrow caution on the correct card in either order, with no proposed language',()=>{
  const a=move('early','con',5,14), b=move('late','pro',30,38);
  const cautions=[[14,16],[26,29]];
  const first=draftReviewHints('inventory',{moves:[a,b]},{cautions});
  assert.deepEqual(first.find(h=>h.field==='sourceLimits').restricted.map(r=>r.moveId),['early']);
  const inventory={moves:[a,b].map(m=>({...m,sourceSpan:{startEvent:m.startEvent,endEvent:m.endEvent,excerpt:'A short reply.'}}))};
  const draft={moves:[b,a].map(({moveId})=>({moveId,words:'An answer.',critique:'An independent example.'}))};
  const previous=structuredClone(draft);
  const refs=draftReviewHints('publication',draft,{inventory,cautions}).find(h=>h.field==='sourceLimits').restricted;
  assert.deepEqual(refs,[{moveId:'early',events:[5,14],spans:[[14,16]]}]);
  inventory.moves[1].warrant='The final word was masked.';
  const only=draftReviewHints('publication',draft,{inventory}).find(h=>h.field==='sourceLimits');
  assert.deepEqual(only.restricted.map(r=>r.moveId),['late']);
  assert.deepEqual(draft,previous);
});

test('flag compressed writing without changing an ordinary evidence description or requiring edits',()=>{
  const draft={moves:[
    {moveId:'one',words:'The witness gave an account.',critique:'Main strength: It offers a closely comparable historically comparable report.'},
    {moveId:'two',words:'The witness gave an account.',critique:'Main strength: The argument identifies an independently documented historical firsthand physical observation.'},
    {moveId:'three',words:'The witness gave an account.',critique:'Main strength: The witness recorded the date before the group met.'}
  ]};
  const hints=draftReviewHints('publication',draft);
  assert.deepEqual(hints.find(h=>h.field==='compressedWording').wording.map(w=>w.moveId),['one','two']);
});

test('brief command emits only one selected role and rejects unsupported roles',()=>{
  const file=fileURLToPath(new URL('draft-brief.mjs',import.meta.url));
  const run=role=>execFileSync(process.execPath,[file,role],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
  for(const role of ['inventory','publication']) {
    assert(draftBrief(role).trim().length);
    assert.equal(run(role),draftBrief(role)+'\n');
  }
  assert.notEqual(draftBrief('inventory'),draftBrief('publication'));
  assert.throws(()=>run('primary'));
});
