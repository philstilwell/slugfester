import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { publishedDebates } from '../src/data/debates.js';
import { responseOpportunityNotes, responseOpportunityFor, renderResponseOpportunity } from '../src/data/response-opportunity.js';

const record = id => publishedDebates.find(debate => debate.id === id);
const moves = debate => debate.sections.flatMap(section => section.exchanges.flatMap(exchange =>
  ['pro', 'con'].filter(side => exchange[side]).map(side => ({ side, argument: exchange[side] }))));

test('badges identify exactly the three claims supported by the existing scope records', () => {
  const evidence = [
    { number: 304, id: 'swinburne-ehrman-god-suffering-2009', claims: ['swinburne-final-heaven-sequence', 'swinburne-final-prebirth-choice-parable'],
      restriction: 'Swinburne answers the heaven objection in his last summary, distinguishing sequential goods of self-formation and a subsequently good character, then offers the prebirth choice illustration. Ehrman has no later reply opportunity. A reply deficit cannot be inferred from this speaking order.' },
    { number: 303, id: 'craig-nugent-god-existence-2017', claims: ['resurrection-development'],
      restriction: 'Craig’s claim that the resurrection is unanswered is chronologically accurate before Nugent’s final closing response. Nugent then proposes development from an apocalyptic preacher across Paul and the Gospels. Preserve that final reply and the lack of a further formal reply opportunity for Craig; do not import the audience discussion of burial or historical evidence.' }
  ];
  let total = 0;
  for (const item of evidence) {
    const scope = JSON.parse(readFileSync(new URL(`../docs/assessment-production/standalone-debates-v1/debate-${item.number}/source/reader-scope-disclosure.json`, import.meta.url)));
    assert.ok(scope.restrictions.includes(item.restriction), 'Changed evidence needs a fresh annotation review');
    const debate = record(item.id);
    const before = JSON.stringify(debate);
    const flagged = moves(debate).filter(({ side, argument }) => responseOpportunityFor(debate, argument, side));
    assert.deepEqual(flagged.map(({ argument }) => argument.ledgerMoveId), item.claims);
    for (const { side, argument } of flagged) {
      const html = renderResponseOpportunity(debate, argument, side);
      assert.ok(html.includes('<summary>No opportunity to respond</summary>'));
      assert.ok(html.includes('does not imply agreement, evasion or inability to answer'));
      total++;
    }
    assert.equal(JSON.stringify(debate), before, 'Annotations must not change the assessment');
  }
  assert.equal(total, responseOpportunityNotes.length);
  for (const debate of publishedDebates.filter(d => !evidence.some(e => e.id === d.id))) {
    for (const { side, argument } of moves(debate)) assert.equal(renderResponseOpportunity(debate, argument, side), '');
  }
});

test('unanswered claims and changed publications never acquire a badge by inference', () => {
  const debate = record('swinburne-ehrman-god-suffering-2009');
  const { argument, side } = moves(debate).find(({ argument }) => argument.ledgerMoveId === 'swinburne-final-heaven-sequence');
  for (const changed of [
    undefined, { ...argument, ledgerMoveId: 'new-closing-claim' },
    { ...argument, words: 'An unanswered claim.' }, { ...argument, time: '1:18:00' }
  ]) assert.equal(renderResponseOpportunity(debate, changed, side), '');
  assert.equal(renderResponseOpportunity(debate, argument, 'con'), '');
  assert.equal(renderResponseOpportunity({ ...debate, id: 'another-debate' }, argument, side), '');
  assert.equal(renderResponseOpportunity({ ...debate, sides: { ...debate.sides, con: { speaker: 'Another speaker' } } }, argument, side), '');
});
