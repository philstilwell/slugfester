import assert from 'node:assert/strict';
import { topicCategoryIds } from '../../src/data/topics.js';
import { readVerifiedQuoteRecord } from './featured-quote-correction.mjs';

// A catalogue label may collide even when the motion and source are distinct.
// The only permitted suffix is the recording year already present in the title.
function distinguishDuplicateLabel(root, entry, candidate) {
  if (!entry.catalogueLabelCorrection) return candidate;
  const ref = entry.catalogueLabelCorrection.record;
  assert.equal(ref.path, `${entry.root}/publication/catalogue-label-correction.json`);
  const record = readVerifiedQuoteRecord(root, ref);
  assert.equal(record.schemaVersion, '1.0-catalogue-label-correction');
  assert.equal(record.status, 'authorized-metadata-correction');
  assert.equal(record.debateNumber, entry.debateNumber);
  assert.equal(record.debateId, entry.debateId);
  assert.equal(record.directIncrementalCostUsd, 0);
  assert.equal(record.retries, 0);
  assert(record.authorization?.trim() && record.editorialReview?.trim().split(/\s+/).length >= 30);
  assert.equal(record.basePublication.path, `${entry.root}/publication/output.json`);
  const base = readVerifiedQuoteRecord(root, record.basePublication).candidate;
  assert.equal(base.id, entry.debateId);
  assert.equal(base.number, entry.debateNumber);
  for (const key of ['id', 'number', 'title', 'label']) assert.equal(candidate[key], base[key]);
  const earlier = readVerifiedQuoteRecord(root, record.collision).candidate;
  assert.match(earlier.number, /^\d{3,}$/);
  assert.equal(record.collision.path, entry.root.replace(/debate-\d+$/, 'debate-' + earlier.number) + '/publication/output.json');
  assert(Number(earlier.number) < Number(base.number));
  assert.notEqual(earlier.id, base.id);
  assert.equal(earlier.label, base.label);
  const year = base.title.match(/\(\d{4}\)$/)?.[0];
  assert(year && base.label.trim() && !base.label.endsWith(year));
  const label = base.label + ' ' + year;
  assert.deepEqual(record.shards, [{attempts: 1, fields: [{path: 'label', before: base.label, after: label}]}]);
  return {...candidate, label};
}

// A reviewed metadata supplement leaves the frozen publication and scoring intact.
export function reviewedTopicCategoryCandidate(root, entry, candidate) {
  candidate = distinguishDuplicateLabel(root, entry, candidate);
  if (!entry.topicCategoryCorrection) return candidate;
  const correction = readVerifiedQuoteRecord(root, entry.topicCategoryCorrection.record);
  assert.equal(correction.schemaVersion, '1.0-topic-category-correction');
  assert.equal(correction.status, 'authorized-metadata-correction');
  assert.equal(correction.debateNumber, entry.debateNumber);
  assert.equal(correction.debateId, entry.debateId);
  assert.equal(candidate.number, entry.debateNumber);
  assert.equal(candidate.id, entry.debateId);
  assert(correction.authorization?.trim());
  assert.equal(correction.directIncrementalCostUsd, 0);
  assert.equal(correction.retries, 0);
  assert.equal(correction.basePublication.path, `${entry.root}/publication/output.json`);
  const publication = readVerifiedQuoteRecord(root, correction.basePublication);
  assert.equal(correction.shards.length, 1);
  const shard = correction.shards[0];
  assert.equal(shard.attempts, 1);
  assert.equal(shard.fields.length, 1);
  const field = shard.fields[0];
  assert.deepEqual(Object.keys(field).sort(), ['after', 'before', 'path']);
  assert.equal(field.path, 'topicCategory');
  assert.equal(field.before, publication.candidate.topicCategory);
  assert.equal(field.before, candidate.topicCategory);
  assert.notEqual(field.after, field.before);
  assert(topicCategoryIds.has(field.after), 'Unrecognized corrected topic category');
  assert(correction.editorialReview?.trim().split(/\s+/).length >= 30);
  return {...structuredClone(candidate), topicCategory: field.after};
}
