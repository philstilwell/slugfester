// Controller only. Make a navigation index from the writer's existing evidence.
// No new sources, judgments, instructions about merit, or writes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export function writingOrder(inventoryBytes, ledger, skeleton) {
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
        replies.join(',')||'-',prompt ? range(prompt) : '-'].join(' | '));
    }
  }
  assert(seen.size && seen.size===ids.size,'Incomplete writer order');
  return lines.join('\n');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [, , flag, number, ...extra] = process.argv;
  assert(flag==='--debate' && /^\d{3,}$/.test(number) && !extra.length,'Use --debate NNN');
  const base='docs/assessment-production/standalone-debates-v1';
  const root=base+'/debate-'+number;
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const entries=read(base+'/registry.json').debates.filter(d=>d.debateNumber===number);
  assert.equal(entries.length,1);
  assert.equal(entries[0].root,root);
  const skeleton=read(root+'/publication/skeleton.json');
  assert.equal(skeleton.number,number);
  assert.equal(skeleton.id,entries[0].debateId);
  console.log(writingOrder(readFileSync(root+'/inventory/inventory.json'),
    read(root+'/final-ledger/final-ledger.json'),skeleton));
}
