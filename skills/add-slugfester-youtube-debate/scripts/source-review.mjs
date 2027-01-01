// Controller only. Check the recorded review BEFORE the runner can consume an attempt.
// Import the authenticated checkout's routing and file checks, never the calculator.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';

const { openRun, inside, readJson, record, verify, writeOnce, json, hash } =
  await import(pathToFileURL(path.resolve('scripts/lib/standalone-workflow.mjs')));
const { values: args, positionals } = parseArgs({ allowPositionals: true, options: {
  debate: { type: 'string' }, phase: { type: 'string' }, stage: { type: 'string' }, 'dry-run': { type: 'boolean' }
} });
const [command] = positionals;
assert.equal(positionals.length, 1);
const { root, base, manifest, entry } = openRun(process.cwd(), args.debate, { writable: true });
const { debateNumber, debateId, videoId } = entry;
const team = entry.validationProfile === 'team-approximation-v1';
if (team) assert.equal(entry.workflowProfile, 'standalone-team-v2', 'Authenticate the frozen legacy workflow separately');
const local = file => base + '/' + file;
const exists = file => fs.existsSync(inside(root, local(file)));
const read = file => readJson(inside(root, local(file)));
const rec = file => record(root, local(file));
const reviewFile = phase => 'source/' + phase + '-source-review.json';
const ledger = 'final-ledger/final-ledger.json';
const nonempty = (s, field) => assert(typeof s === 'string' && s.trim(), 'Missing ' + field);
const scoreArtifacts = ['score-pass/input-manifest.json', 'score-pass/output.json', 'score-pass/attestation.json',
  'workflow/stages/' + (team ? 'team-v2-' : '') + 'score-once-attempt.json'];
assert(!scoreArtifacts.some(exists), 'Score attempt already exists. Preserve the run.');
const { identity } = read('authorization.json');
for (const key of ['debateNumber', 'debateId', 'videoId']) {
  nonempty(entry[key], key);
  assert.equal(identity[key], entry[key], 'Authorization mismatch: ' + key);
}
const { indexedTranscript, sourceNotes } = manifest.sourceLocks;
assert.equal(sourceNotes.path, local('source/assessment-source-notes.md'));
for (const lock of [indexedTranscript, sourceNotes]) verify(root, lock);
const notes = fs.readFileSync(inside(root, sourceNotes.path), 'utf8');
const inputs = {
  helperSha256: hash(fs.readFileSync(new URL(import.meta.url))),
  manifest: rec('manifest.json'), authorization: rec('authorization.json'),
  source: rec('source/source-lock.json'), indexedTranscript, sourceNotes
};
if (manifest.sourceLocks.committedSourceLock) assert.deepEqual(inputs.source, manifest.sourceLocks.committedSourceLock);
if (manifest.sourceLocks.authorization) assert.deepEqual(inputs.authorization, manifest.sourceLocks.authorization);
let inventoryPath = 'inventory/inventory.json';
if (team) {
  const accepted = read('inventory/accepted.json');
  assert.equal(accepted.status, 'accepted-independent-inventory-audit');
  assert([1, 2].includes(accepted.cycle));
  if (accepted.cycle === 2) inventoryPath = 'inventory/correction-1/inventory.json';
  assert.deepEqual(accepted.inventory, rec(inventoryPath));
  verify(root, accepted.audit);
  inputs.acceptance = rec('inventory/accepted.json');
  inputs.inventoryAudit = accepted.audit;
}
inputs.inventory = rec(inventoryPath);
const inventory = read(inventoryPath);
assert.equal(inventory.debateId, debateId);
assert.equal(inventory.debateNumber, debateNumber);
const ids = inventory.moves.map(move => move.moveId);
assert(ids.length && new Set(ids).size === ids.length, 'Missing or duplicate moves');
const moves = inventory.moves.map(({ moveId, speaker, side, sourceSpan, respondsToIds }) => {
  const roster = team ? identity[side]?.speakers : [identity[side]?.speaker];
  nonempty(moveId, 'moveId');
  nonempty(speaker, 'speaker');
  assert(['pro', 'con'].includes(side) && roster?.includes(speaker), 'Wrong speaker or side: ' + moveId);
  const { startEvent, endEvent, startMs, endMs } = sourceSpan;
  assert([startEvent, endEvent, startMs, endMs].every(Number.isFinite) && startEvent <= endEvent && startMs < endMs);
  assert(respondsToIds.every(id => ids.includes(id)), 'Unknown reply target: ' + moveId);
  return { moveId, speaker, side, startEvent, endEvent, startMs, endMs, respondsToIds };
});

function inventoryForm() {
  return {
    coverageAndGaps: '', speakerAnchors: '', audioMethod: '', issues: null,
    moves: moves.map(move => ({ ...move, audioAndContext: '', disposition: null })),
    allRestrictionsShared: null, unresolved: null
  };
}

function validateInventory(form) {
  for (const field of ['coverageAndGaps', 'speakerAnchors', 'audioMethod']) nonempty(form[field], field);
  assert.deepEqual(Object.keys(form).sort(), Object.keys(inventoryForm()).sort(), 'Unexpected inventory review fields');
  assert.equal(form.allRestrictionsShared, true);
  assert.deepEqual(form.unresolved, [], 'Resolve or neutralize every source issue before judgment');
  assert(Array.isArray(form.issues), 'Record findings or explicitly confirm none');
  const affected = new Set();
  // Search string values only. A JSON property name cannot communicate a restriction.
  const shared = [notes];
  JSON.stringify(inventory, (key, value) => {
    if (typeof value === 'string') shared.push(value);
    return value;
  });
  for (const issue of form.issues) {
    const fields = ['location', 'finding', 'basis', 'instruction'];
    assert.deepEqual(Object.keys(issue).sort(), [...fields, 'action', 'affectedMoveIds'].sort());
    for (const key of fields) nonempty(issue[key], key);
    assert(['corrected', 'narrowed', 'excluded'].includes(issue.action), 'Open source issue');
    assert(Array.isArray(issue.affectedMoveIds) && issue.affectedMoveIds.every(id => ids.includes(id)));
    if (issue.action !== 'excluded') assert(issue.affectedMoveIds.length, 'Identify each retained dependency');
    for (const id of issue.affectedMoveIds) affected.add(id);
    assert(shared.some(value => value.includes(issue.instruction)),
      'Each restriction must appear in the shared source notes or inventory');
  }
  assert.deepEqual(form.moves.map(({ audioAndContext, disposition, ...move }) => move), moves,
    'Review every speaker, span and reply in inventory order');
  const cues = new Set();
  for (const row of form.moves) {
    nonempty(row.audioAndContext, 'audio and context evidence for ' + row.moveId);
    assert(!cues.has(row.audioAndContext.trim()), 'Record a distinct source cue for ' + row.moveId);
    cues.add(row.audioAndContext.trim());
    assert(['verified', 'corrected', 'narrowed'].includes(row.disposition), 'Unresolved move: ' + row.moveId);
    if (row.disposition !== 'verified') assert(affected.has(row.moveId), 'Missing finding for ' + row.moveId);
  }
}

function resolvedForm() {
  const eligibility = team ? 'source/source-eligibility-review.json' : 'final-ledger/source-eligibility-review.json';
  const review = read(eligibility);
  assert.equal(review.debateNumber, debateNumber);
  assert.equal(review.debateId, debateId);
  assert.deepEqual(review.reviewedMoveIds, ids);
  const records = team ? review.reviewedInputs : review.inputRecords;
  const disputes = read('adjudication/output.json').resolutions.map(r => r.disputeId);
  const audio = read('audio/audio-verification.json').audit;
  if (team) {
    assert.equal(review.status, 'passed-source-eligibility-review');
    assert.deepEqual(review.unresolvedAffectedMoveIds, []);
    assert.deepEqual(records.finalLedger, rec(ledger));
    assert.deepEqual(records.inventoryAudit, inputs.inventoryAudit);
    assert.equal(audio.unresolvedAttributions, 0);
    for (const key of ['allSelectedMovesVerified', 'allSpeakerHandoffsVerified', 'allCrossTalkResolved', 'allQuoteEligibleSpansVerified'])
      assert.equal(audio[key], true, 'Incomplete audio check: ' + key);
    for (const key of ['exclusionsRespected', 'speakerOwnershipPreserved', 'recognitionErrorsResolved',
      'unscoredMaterialExcluded', 'bothPassesAndAdjudicationReviewed', 'finalLedgerReviewed'])
      assert.equal(review.checks[key].passed, true, 'Incomplete eligibility check: ' + key);
  } else {
    assert.equal(review.status, 'passed-before-score-input-freeze');
    assert.deepEqual(review.violations, []);
    assert.match(review.expectedFinalLedgerSha256, /^[a-f0-9]{64}$/);
    if (exists(ledger)) assert.equal(rec(ledger).sha256, review.expectedFinalLedgerSha256, 'Ledger changed since review');
    assert.equal(audio.unresolvedAttributionChecks, 0);
    const roles = ['judgments/pass-a', 'judgments/pass-b', 'adjudication'];
    const paths = roles.map(role => role + '/source-eligibility-review.json');
    assert.deepEqual(review.reusedUnchangedComplianceReviews, paths.map(rec));
    for (const [i, file] of paths.entries()) {
      const result = read(file);
      assert.match(result.status, /^passed/);
      assert.deepEqual(result.violations, []);
      assert.deepEqual(result.input, rec(roles[i] + '/output.json'));
      assert.deepEqual(result.reviewedIds, i === 2 ? disputes : ids);
    }
  }
  assert.deepEqual(records.inventory, inputs.inventory);
  for (const [key, file] of Object.entries({
    passA: 'judgments/pass-a/output.json', passB: 'judgments/pass-b/output.json',
    adjudication: 'adjudication/output.json', audio: 'audio/audio-verification.json'
  })) assert.deepEqual(records[key], rec(file), 'Stale source review: ' + key);
  for (const r of Object.values(records)) verify(root, r);
  inputs.initialReview = rec(reviewFile('inventory'));
  inputs.eligibility = rec(eligibility);
  return {
    moves: ids.map(moveId => ({ moveId, passA: null, passB: null, resolved: null })),
    disputes: disputes.map(disputeId => ({ disputeId, checked: null })),
    issues: read(reviewFile('inventory')).review.issues.map(({ location, affectedMoveIds }) =>
      ({ location, affectedMoveIds, outcome: '' })),
    burdenAndConfidence: null, noSourceErrorInfluence: null, findings: '', unresolved: null
  };
}

function validateResolved(form, expected) {
  nonempty(form.findings, 'resolved review findings');
  const issues = expected.issues.map((issue, i) => {
    const outcome = form.issues[i]?.outcome;
    nonempty(outcome, 'final effect check for ' + issue.location);
    return { ...issue, outcome };
  });
  assert.deepEqual(form, {
    ...expected, issues, moves: ids.map(moveId => ({ moveId, passA: true, passB: true, resolved: true })),
    disputes: expected.disputes.map(({ disputeId }) => ({ disputeId, checked: true })),
    burdenAndConfidence: true, noSourceErrorInfluence: true, findings: form.findings, unresolved: []
  }, 'Check both passes, every resolution, burden, confidence and all source effects before scoring');
}

function review(phase, action) {
  assert(['inventory', 'resolved'].includes(phase), 'Use --phase inventory or resolved');
  if (phase === 'resolved') review('inventory', 'check');
  if (action !== 'check') {
    const late = phase === 'inventory'
      ? ['judgments/judgment-packet.json', 'judgments/pass-a/execution-plan.json', 'judgments/pass-b/execution-plan.json',
         'judgments/pass-a/output.json', 'judgments/pass-b/output.json']
      : team ? [] : [ledger, 'score-pass/input.json'];
    assert(!late.some(exists), 'Too late to certify this phase. Preserve attempts and inspect recovery authority.');
  }
  const expected = phase === 'inventory' ? inventoryForm() : resolvedForm();
  const header = { version: 1, phase, debateNumber, debateId, videoId, inputs };
  if (action === 'template') return process.stdout.write(json({ ...header, review: expected }));
  const file = reviewFile(phase);
  const candidate = action === 'seal' ? JSON.parse(fs.readFileSync(0, 'utf8')) : read(file);
  const { review: form, ...actual } = candidate;
  assert.deepEqual(actual, header, 'Wrong debate, phase or changed review inputs');
  if (phase === 'inventory') validateInventory(form);
  else validateResolved(form, expected);
  if (action === 'check') {
    const receipt = read(file + '.receipt.json');
    assert.deepEqual(receipt.record, rec(file), 'Review changed after sealing');
    return;
  }
  const receipt = { record: writeOnce(root, local(file), json(candidate)), sealedAt: new Date().toISOString() };
  writeOnce(root, local(file + '.receipt.json'), json(receipt));
  process.stdout.write(json(receipt));
}

if (['template', 'check', 'seal'].includes(command)) {
  assert(!args.stage && !args['dry-run']);
  review(args.phase, command);
  if (command === 'check') console.log('Source review verified for', debateNumber, args.phase);
} else {
  if (command === 'prepare') assert(['primary', 'adjudication'].includes(args.phase) && !args.stage);
  else assert(command === 'stage' && !args.phase && !args['dry-run'] &&
    ['judgment-packet', 'assemble-ledger', 'score-once'].includes(args.stage));
  const final = args.stage === 'score-once' || (!team && args.stage === 'assemble-ledger');
  review(final ? 'resolved' : 'inventory', 'check');
  if (args.stage === 'score-once' && !team) {
    assert.equal(rec(ledger).sha256, read('final-ledger/source-eligibility-review.json').expectedFinalLedgerSha256);
    assert.equal(read('score-pass/input.json').finalLedger.sha256, rec(ledger).sha256);
  }
  const runner = team ? 'standalone-team-workflow-v2.mjs' : 'standalone-workflow.mjs';
  const result = spawnSync(process.execPath, ['scripts/' + runner, ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
}
