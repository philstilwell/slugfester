import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { review } from './audio-review.mjs';

function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'audio-review-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, 'test-source');
  fs.writeFileSync(file, 'mock bytes');
  const run = (action, ...args) => review([action, 'mockID12345', file, ...args.map(String)], root);
  function listen(start, end) {
    const result = run('request', start, end);
    assert.equal(result.action, 'play');
    run('heard', result.id, 'Test cue at ' + result.start);
    return [result.start, result.end];
  }
  return { file, run, listen };
}

test('shifted requests reuse a completed pass and only fill genuine gaps', t => {
  const { listen, run } = setup(t);
  listen(0, 60000);
  listen(80000, 90000);
  listen(95000, 105000);
  assert.deepEqual(run('status', 0, 105000).missing, [[60000, 80000], [90000, 95000]]);
  assert.deepEqual(listen(0, 105000), [57000, 83000]);
  assert.deepEqual(listen(0, 105000), [87000, 98000]);
  for (const [a,b] of [[0,105000],[250,65000],[78000,99000],[0,58000]])
    assert.equal(run('request', a, b).action, 'reuse');
  assert.deepEqual(run('status', 0, 105000).missing, []);
});

test('a pending request blocks playback and cannot silently become listening evidence', t => {
  const { run } = setup(t);
  const { id } = run('request', 0, 10000);
  assert.equal(run('request', 10000, 20000).action, 'pending');
  assert.equal(run('recheck', 0, 1500, 'speaker', 'handoff').action, 'pending');
  assert.throws(() => run('heard', 'wrong', 'a cue'));
  assert.throws(() => run('heard', id, ' '));
  assert.equal(run('status', 0, 10000).pending.id, id);
  run('missed', id, 'Delivery interrupted before listening');
  assert.deepEqual(run('status', 0, 10000).missing, [[0,10000]]);
  assert.equal(run('request', 0, 10000).action, 'inspect-missed');
  assert.equal(run('request', 0, 20000).action, 'inspect-missed');
  const part = run('request', 0, 5000);
  assert.equal(part.action, 'play');
  run('heard', part.id, 'First half delivered and checked');
  assert.deepEqual(run('status', 0, 10000).missing, [[5000, 10000]]);
  assert.equal(run('request', 5000, 10000).action, 'play');
});

test('focused listening is allowed with a reason and retained under its question', t => {
  const { run, listen } = setup(t);
  listen(0, 35000);
  assert.throws(() => run('recheck', 7000, 13000, 'turn-7', ''));
  const clip = run('recheck', 7000, 13000, 'turn-7', 'Two voices near the negation');
  assert.deepEqual([clip.action, clip.start, clip.end], ['play', 7000, 13000]);
  run('heard', clip.id, 'Moderator interrupts before the reply');
  assert.equal(run('recheck', 6500, 14000, 'turn-7', 'Two voices near the negation').prior, clip.id);
  assert.equal(run('status', 8000, 12000).notes[1].note, 'Moderator interrupts before the reply');
  assert.equal(run('recheck', 6000, 15000, 'turn-7-antecedent', 'Examine earlier direct address').action, 'play');
});

test('a recording change or invalid interval cannot inherit confirmed coverage', t => {
  const { file, run, listen } = setup(t);
  listen(500, 3000);
  assert.throws(() => run('request', -5, 2000));
  assert.throws(() => run('request', 700, 700));
  fs.writeFileSync(file, 'new source');
  assert.throws(() => run('status', 500, 3000), /Recording changed/);
  assert.throws(() => run('request', 500, 3000), /Recording changed/);
});
