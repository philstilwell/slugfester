// Controller only. Make a navigation index from the writer's existing evidence.
// No new sources, judgments, instructions about merit, or writes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// An empty template is deliberately unclassified. The controller verifies each
// voice and clause against the pinned writing evidence before adding the index.
export function voiceTemplate(bytes) {
  const {moves}=JSON.parse(bytes);
  return {inventorySha256:createHash('sha256').update(bytes).digest('hex'),
    entries:moves.map(({moveId})=>({moveId,roles:[],note:'',later:[]}))};
}

export function voiceIndex(bytes,annotations) {
  const template=voiceTemplate(bytes), index=new Map();
  assert.equal(annotations.inventorySha256,template.inventorySha256,'Different source inventory');
  assert.deepEqual(annotations.entries.map(e=>e.moveId),template.entries.map(e=>e.moveId),'Verify every voice in inventory order');
  const moves=new Map(JSON.parse(bytes).moves.map(m=>[m.moveId,m]));
  for(const {moveId,roles,note,later} of annotations.entries) {
    assert(Array.isArray(roles) && roles.length && roles.length===new Set(roles).size &&
      roles.every(r=>['own','hypothetical','attributed','quotation','clarification','concession'].includes(r)),
      'Classify each contribution in '+moveId);
    assert(Array.isArray(later) && later.length===new Set(later).size);
    const refs=later.map(id=>{
      const m=moves.get(id), here=moves.get(moveId);
      assert(m && m.sourceSpan.startEvent>here.sourceSpan.endEvent,'Check later reference for '+moveId);
      return id+' '+m.speaker+' '+m.sourceSpan.startEvent+'–'+m.sourceSpan.endEvent;
    });
    assert(typeof note==='string' && !/[|\r\n]/u.test(note) &&
      (note.trim() || (roles.length===1 && roles[0]==='own' && !refs.length)),
      'Name the voice and explain the qualification or later link in '+moveId);
    index.set(moveId,[roles.join(', '),note.trim(),refs.length?'later only '+refs.join(', '):''].filter(Boolean).join(' / '));
  }
  return index;
}

export function writingOrder(inventoryBytes, ledger, skeleton, annotations) {
  const digest = createHash('sha256').update(inventoryBytes).digest('hex');
  assert.equal(digest,ledger.evidenceLocks.inventory.sha256,'Inventory differs from the scored input');
  const inv = JSON.parse(inventoryBytes);
  for (const doc of [inv,ledger]) {
    assert.equal(doc.debateId,skeleton.id);
    assert.equal(doc.debateNumber,skeleton.number);
  }
  const ids = new Map(), prompts = new Map(), position = new Map();
  assert.equal(ledger.moves.length,inv.moves.length);
  for (const [i,m] of inv.moves.entries()) {
    assert(m.moveId && !ids.has(m.moveId),'Duplicate or missing move ID');
    for (const key of ['moveId','speaker','side','sectionId','sourceSpan','respondsToIds']) {
      assert.deepEqual(m[key],ledger.moves[i][key],'Check ledger '+m.moveId+' '+key);
    }
    assert.equal(m.speaker,skeleton.sides[m.side].speaker,'Speaker mismatch');
    ids.set(m.moveId,m);
    position.set(m.moveId,i);
  }
  for (const row of inv.moderatorContextAudit?.moves ?? []) {
    assert(ids.has(row.moveId) && !prompts.has(row.moveId),'Check outside prompt mapping');
    prompts.set(row.moveId,row.moderatorPrompt);
  }
  if (inv.moderatorContextAudit) assert.equal(prompts.size,ids.size,'Missing prompt rows');
  const range = ({startEvent:a,endEvent:b}) => {
    assert(Number.isInteger(a) && Number.isInteger(b) && a>=0 && a<=b,'Invalid event range');
    return a+'–'+b;
  };
  const lines = ['Display order | move ID | speaker and source events | earlier targets by event | later replies by event | outside prompt events'];
  const voices=annotations && voiceIndex(inventoryBytes,annotations);
  if(voices) lines[0]+=' | voice, qualification and later context';
  const seen = new Set();
  for (const section of skeleton.sections) for (const exchange of section.exchanges) {
    for (const side of ['pro','con']) {
      const card = exchange[side];
      if (!card) continue;
      const m = ids.get(card.ledgerMoveId);
      assert(m && !seen.has(m.moveId),'Unknown or duplicate card');
      assert.equal(m.side,side);
      assert.equal(m.sectionId,section.sectionId);
      seen.add(m.moveId);
      const prompt = prompts.get(m.moveId);
      const targets = m.respondsToIds.map(id=>{
        const target = ids.get(id);
        assert(target && position.get(id)<position.get(m.moveId),'Check reply chronology');
        return range(target.sourceSpan);
      });
      const replies = inv.moves.filter(other=>other.respondsToIds.includes(m.moveId)).map(other=>range(other.sourceSpan));
      lines.push([seen.size,m.moveId,m.speaker+' '+range(m.sourceSpan),targets.join(',')||'-',
        replies.join(',')||'-',prompt ? range(prompt) : '-',...(voices?[voices.get(m.moveId)]:[])].join(' | '));
    }
  }
  assert(seen.size && seen.size===ids.size,'Incomplete writer order');
  return lines.join('\n');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [, , flag, number, ...extra] = process.argv;
  assert(flag==='--debate' && /^\d{3,}$/.test(number) && (!extra.length || (extra.length===1 && extra[0]==='--template') || (extra.length===2 && extra[0]==='--annotations')),'Use --debate NNN [--template | --annotations FILE]');
  const base='docs/assessment-production/standalone-debates-v1';
  const root=base+'/debate-'+number;
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const entries=read(base+'/registry.json').debates.filter(d=>d.debateNumber===number);
  assert.equal(entries.length,1);
  assert.equal(entries[0].root,root);
  const skeleton=read(root+'/publication/skeleton.json');
  assert.equal(skeleton.number,number);
  assert.equal(skeleton.id,entries[0].debateId);
  const bytes=readFileSync(root+'/inventory/inventory.json');
  const table=writingOrder(bytes,read(root+'/final-ledger/final-ledger.json'),skeleton,
    extra[0]==='--annotations'?read(extra[1]):undefined);
  console.log(extra[0]==='--template'?JSON.stringify(voiceTemplate(bytes),null,2):table);
}
