import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { reviewedTopicCategoryCandidate } from './lib/topic-category-correction.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slugfester-topic-test-'));
const write = (name, value) => {
  const bytes = JSON.stringify(value);
  fs.mkdirSync(path.dirname(path.join(root, name)), {recursive: true});
  fs.writeFileSync(path.join(root, name), bytes);
  return {path: name, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: Buffer.byteLength(bytes)};
};
try {
  const candidate = {number: '999', id: 'fixture', topicCategory: 'obsolete', score: {pro: 83, con: 80}, sections: [{words: 'Preserved source text'}]};
  const before = structuredClone(candidate);
  const entry = {debateNumber: '999', debateId: 'fixture', root: 'fixture'};
  assert.deepEqual(reviewedTopicCategoryCandidate(root, entry, candidate), candidate);
  const correction = {
    schemaVersion: '1.0-topic-category-correction', status: 'authorized-metadata-correction',
    debateNumber: '999', debateId: 'fixture', authorization: 'Authorized metadata repair',
    directIncrementalCostUsd: 0, retries: 0,
    basePublication: write('fixture/publication/output.json', {candidate}),
    shards: [{attempts: 1, fields: [{path: 'topicCategory', before: 'obsolete', after: 'resurrection-miracles'}]}],
    editorialReview: 'This fixture verifies that an explicitly reviewed category correction changes only the category. The original publication, source words, scores and section structures remain untouched, and every referenced record must retain its authenticated bytes and identity.'
  };
  const apply = value => reviewedTopicCategoryCandidate(root, {...entry, topicCategoryCorrection: {record: write('correction.json', value)}}, candidate);
  assert.deepEqual(apply(correction), {...candidate, topicCategory: 'resurrection-miracles'});
  assert.deepEqual(candidate, before);
  for (const mutate of [
    c => {c.shards[0].fields[0].after = 'unrecognized';},
    c => {c.shards[0].fields[0].path = 'score';},
    c => {c.shards[0].fields[0].before = 'wrong-original';},
    c => {c.shards[0].attempts = 2;},
    c => {c.debateId = 'another-debate';},
    c => {c.basePublication.sha256 = '0'.repeat(64);},
    c => {c.shards[0].fields.push({...c.shards[0].fields[0]});}
  ]) {
    const invalid = structuredClone(correction); mutate(invalid);
    assert.throws(() => apply(invalid));
  }
  console.log('Topic correction: valid one-field repair, immutable source, and seven invalid alterations checked.');
  const labelEntry = {...entry, root: 'records/debate-999'};
  const base = {...before, title: 'Question (2019)', label: 'Shared question'};
  const original = structuredClone(base);
  const supplement = {
    ...correction, schemaVersion: '1.0-catalogue-label-correction',
    basePublication: write('records/debate-999/publication/output.json', {candidate: base}),
    collision: write('records/debate-998/publication/output.json', {candidate: {...base, number: '998', id: 'older'}}),
    shards: [{attempts: 1, fields: [{path: 'label', before: base.label, after: 'Shared question (2019)'}]}]
  };
  const distinguish = item => reviewedTopicCategoryCandidate(root, {
    ...labelEntry, catalogueLabelCorrection: {record: write('records/debate-999/publication/catalogue-label-correction.json', item)}
  }, base);
  assert.deepEqual(distinguish(supplement), {...base, label: 'Shared question (2019)'});
  assert.deepEqual(base, original);
  for (const change of [
    x => { x.shards[0].fields[0].after = 'Wrong (2022)'; },
    x => { x.shards[0].fields[0].path = 'score'; },
    x => { x.shards[0].fields.push(x.shards[0].fields[0]); },
    x => { x.shards[0].attempts = 2; },
    x => { x.debateId = 'other'; },
    x => { x.collision = x.basePublication; },
    x => { x.collision.sha256 = '0'.repeat(64); },
    x => { x.basePublication.bytes += 1; },
    x => { x.collision = write('records/debate-997/publication/output.json', {candidate: {number: '997', id: 'other', label: 'Unique'}}); }
  ]) {
    const invalid = structuredClone(supplement);
    change(invalid);
    assert.throws(() => distinguish(invalid));
  }
  console.log('Checked duplicate label, preservation of all other fields and nine invalid supplements.');
} finally {
  fs.rmSync(root, {recursive: true, force: true});
}
