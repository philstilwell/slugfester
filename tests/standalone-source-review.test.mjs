// Exercise the installed-skill interface with a disposable registry and inert runners.
// Nothing here registers a real debate, dispatches a reviewer or computes a score.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { json, record, REGISTRY } from '../scripts/lib/standalone-workflow.mjs';

const guard = fileURLToPath(new URL('../skills/add-slugfester-youtube-debate/scripts/source-review.mjs', import.meta.url));
const identity = { debateNumber: '999', debateId: 'fictional', videoId: 'fixture-only' };
const instruction = 'The guest owns the claim. Lee explicitly rejects it.';
const ledger = 'final-ledger/final-ledger.json';

function setup(t, team = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'source-review-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (file, data) => {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, typeof data === 'string' ? data : json(data));
    return record(root, file);
  };
  put('scripts/lib/standalone-workflow.mjs', fs.readFileSync(new URL('../scripts/lib/standalone-workflow.mjs', import.meta.url), 'utf8'));
  const runner = team ? 'standalone-team-workflow-v2.mjs' : 'standalone-workflow.mjs';
  put('scripts/' + runner, 'console.log("mock runner", process.argv[4])');
  const base = path.dirname(REGISTRY) + '/debate-999';
  const save = (file, value) => put(base + '/' + file, value);
  const entry = { ...identity, root: base, validationProfile: team ? 'team-approximation-v1' : 'semantic-balanced-capacity-v2' };
  if (team) entry.workflowProfile = 'standalone-team-v2';
  put(REGISTRY, { debates: [entry] });
  const sourceLocks = {
    indexedTranscript: save('source/indexed.txt', 'Guest: That works. Lee: I disagree. Jo: Why?'),
    sourceNotes: save('source/assessment-source-notes.md', instruction)
  };
  save('manifest.json', { ...identity, sourceLocks });
  const role = name => team ? { speakers: [name] } : { speaker: name };
  save('authorization.json', { identity: { ...identity, pro: role('Lee'), con: role('Jo') } });
  save('source/source-lock.json', identity);
  const moves = ['Lee', 'Jo'].map((speaker, i) => ({
    speaker, side: i ? 'con' : 'pro', moveId: i ? 'b' : 'a', respondsToIds: i ? ['a'] : [],
    sourceSpan: { startEvent: i, endEvent: i, startMs: i * 1000, endMs: i * 1000 + 900 }
  }));
  const inventory = save(team ? 'inventory/correction-1/inventory.json' : 'inventory/inventory.json', { ...identity, moves });
  const records = { inventory };
  if (team) {
    records.inventoryAudit = save('inventory/audit-2/output.json', { accepted: true });
    save('inventory/accepted.json', { status: 'accepted-independent-inventory-audit', inventory, cycle: 2, audit: records.inventoryAudit });
  }
  const run = (args, input, failure) => {
    const result = spawnSync(process.execPath, [guard, ...args.split(' '), '--debate', '999'],
      { cwd: root, input: input && json(input), encoding: 'utf8' });
    if (failure) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, failure);
      assert.doesNotMatch(result.stdout, /mock runner/);
    } else assert.equal(result.status, 0, result.stderr.slice(0, 600));
    return result.stdout;
  };
  const form = JSON.parse(run('template --phase inventory'));
  Object.assign(form.review, {
    coverageAndGaps: 'Both turns complete', speakerAnchors: 'Named introductions', audioMethod: 'Original audio',
    allRestrictionsShared: true, unresolved: [],
    issues: [{ location: 'Event 0, Lee', finding: 'Overlapping guest', basis: 'Distinct handoff',
      action: 'narrowed', instruction, affectedMoveIds: ['a', 'b'] }]
  });
  Object.assign(form.review.moves[0], { audioAndContext: 'Lee rejects the preceding guest claim', disposition: 'narrowed' });
  Object.assign(form.review.moves[1], { audioAndContext: 'Jo asks Lee for the reason', disposition: 'verified' });
  function judgments() {
    const reviewedMoveIds = ['a', 'b'];
    const compliance = [];
    for (const [key, folder] of [['passA', 'judgments/pass-a'], ['passB', 'judgments/pass-b'], ['adjudication', 'adjudication']]) {
      const isDecision = key === 'adjudication';
      const input = save(folder + '/output.json', isDecision ? { resolutions: [{ disputeId: 'b:reason' }] } : { key });
      records[key] = input;
      compliance.push(save(folder + '/source-eligibility-review.json', {
        status: 'passed', violations: [], input, reviewedIds: isDecision ? ['b:reason'] : reviewedMoveIds
      }));
    }
    records.audio = save('audio/audio-verification.json', { audit: {
      unresolvedAttributions: 0, unresolvedAttributionChecks: 0, allSelectedMovesVerified: true,
      allSpeakerHandoffsVerified: true, allCrossTalkResolved: true, allQuoteEligibleSpansVerified: true
    } });
    if (team) {
      records.finalLedger = save(ledger, { moves });
      const checks = Object.fromEntries(['exclusionsRespected', 'speakerOwnershipPreserved', 'recognitionErrorsResolved',
        'unscoredMaterialExcluded', 'bothPassesAndAdjudicationReviewed', 'finalLedgerReviewed'].map(k => [k, { passed: true }]));
      save('source/source-eligibility-review.json', { ...identity, status: 'passed-source-eligibility-review', checks,
        reviewedMoveIds, reviewedInputs: records, unresolvedAffectedMoveIds: [] });
    } else {
      save('final-ledger/source-eligibility-review.json', { ...identity, status: 'passed-before-score-input-freeze',
        reviewedMoveIds, inputRecords: records, expectedFinalLedgerSha256: save('mock-preview.json', { moves }).sha256,
        reusedUnchangedComplianceReviews: compliance, violations: [] });
    }
    const final = JSON.parse(run('template --phase resolved'));
    Object.assign(final.review, { burdenAndConfidence: true, noSourceErrorInfluence: true, unresolved: [],
      findings: 'Neither pass transfers the guest claim to Lee.' });
    final.review.issues[0].outcome = 'Only the denial and reply were used.';
    final.review.disputes[0].checked = true;
    for (const m of final.review.moves) Object.assign(m, { passA: true, passB: true, resolved: true });
    return final;
  }
  return { save, run, form, judgments, moves };
}

test('missing, unresolved, incomplete, unshared and late reviews never reach a runner', t => {
  const { run, form, save } = setup(t);
  run('stage --stage judgment-packet', null, /inventory-source-review/);
  run('prepare --phase primary', null, /inventory-source-review/);
  for (const [change, error] of [
    [r => r.unresolved.push('speaker'), /neutralize/],
    [r => r.moves.pop(), /inventory order/],
    [r => { r.moves[0].speaker = 'Guest'; }, /inventory order/],
    [r => { r.moves[1].respondsToIds = []; }, /inventory order/],
    [r => { r.moves[1].audioAndContext = ''; }, /audio and context/],
    [r => { r.issues[0].instruction = 'Guess the speaker'; }, /shared source/],
    [r => { r.issues[0].action = 'pending'; }, /Open source issue/]
  ]) {
    const draft = structuredClone(form);
    change(draft.review);
    run('seal --phase inventory', draft, error);
  }
  save('judgments/pass-a/execution-plan.json', {});
  run('seal --phase inventory', form, /Too late/);
});

test('changed source evidence invalidates the first review', t => {
  const { run, form, save } = setup(t);
  run('seal --phase inventory', form);
  save('source/indexed.txt', 'Changed transcript');
  run('prepare --phase primary', null, /Changed input/);
});

test('a context speaker cannot enter the inventory on either side', t => {
  const { run, moves, save } = setup(t);
  moves[0].speaker = 'Guest';
  save('inventory/inventory.json', { ...identity, moves });
  run('template --phase inventory', null, /Wrong speaker or side/);
});

test('a changed sealed review cannot release reviewers, even with a plausible replacement', t => {
  const { run, form, save } = setup(t);
  run('seal --phase inventory', form);
  form.review.moves[0].audioAndContext = 'A different claim';
  save('source/inventory-source-review.json', form);
  run('prepare --phase primary', null, /Review changed/);
});

for (const team of [false, true]) test((team ? 'team correction' : 'two-person review') + ' requires both reviews and unchanged evidence', t => {
  const { run, form, save, judgments, moves } = setup(t, team);
  run('seal --phase inventory', form);
  run('seal --phase inventory', form, /EEXIST/);
  assert.match(run('stage --stage judgment-packet'), /mock runner judgment-packet/);
  assert.match(run('prepare --phase primary'), /mock runner primary/);
  if (team) assert.match(run('stage --stage assemble-ledger'), /mock runner/);
  const final = judgments();
  if (!team) run('stage --stage assemble-ledger', null, /resolved-source-review/);
  run('stage --stage score-once', null, /resolved-source-review/);
  for (const change of [r => { r.moves[0].passB = null; }, r => r.disputes.pop(),
    r => r.unresolved.push('missing negation'), r => { r.issues[0].outcome = ''; }]) {
    const draft = structuredClone(final);
    change(draft.review);
    run('seal --phase resolved', draft, /both passes|effect check/);
  }
  run('seal --phase resolved', final);
  if (!team) {
    assert.match(run('stage --stage assemble-ledger'), /mock runner/);
    save('score-pass/input.json', { finalLedger: save(ledger, { moves }) });
  }
  assert.match(run('stage --stage score-once'), /mock runner score-once/);
  save(ledger, { changed: true });
  run('stage --stage score-once', null, /Ledger changed|deep-equal/);
  save(ledger, { moves });
  save('judgments/pass-b/output.json', { changed: true });
  run('stage --stage score-once', null, /Stale source review|deep-equal/);
});
