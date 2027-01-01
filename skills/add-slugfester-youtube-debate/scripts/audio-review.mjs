// Controller only. Record a playback request BEFORE returning a playable range.
// A request is not evidence. Only a subsequent listening note contributes coverage.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function sourceHash(file) {
  const info = fs.statSync(file);
  assert(info.isFile() && info.size > 0, 'Expected a nonempty local recording');
  const hash = createHash('sha256');
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  const fd = fs.openSync(file, 'r');
  try {
    let n;
    while ((n = fs.readSync(fd, buffer))) hash.update(buffer.subarray(0, n));
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

// Half-open source intervals in milliseconds. A speed change does not change coverage.
function gaps(start, end, notes) {
  const missing = [];
  let cursor = start;
  for (const row of notes.toSorted((a, b) => a.start - b.start)) {
    if (row.start > cursor) missing.push([cursor, row.start]);
    cursor = Math.max(cursor, row.end);
  }
  if (cursor < end) missing.push([cursor, end]);
  return missing;
}

function range(a, b) {
  const start = Number(a), end = Number(b);
  assert(/^\d+$/.test(a) && /^\d+$/.test(b) && Number.isSafeInteger(start) &&
    Number.isSafeInteger(end) && start < end, 'Expected increasing source times in integer milliseconds');
  return { start, end };
}

export function review([command, videoId, media, ...args], root = process.cwd()) {
  assert(/^[A-Za-z0-9_-]{11}$/.test(videoId ?? '') && media, 'Supply the video ID and original recording');
  const sha256 = sourceHash(path.resolve(root, media));
  const folder = path.join(root, '.assessment-cache', 'intake-' + videoId, 'audio-review');
  const files = fs.existsSync(folder) ? fs.readdirSync(folder).sort() : [];
  const name = i => String(i + 1).padStart(6, '0') + '.json';
  const heard = [], missed = [];
  let pending = null;
  for (const [i, file] of files.entries()) {
    assert.equal(file, name(i), 'Unexpected or missing playback record. Inspect the private history.');
    const row = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    assert(row.videoId === videoId && row.sha256 === sha256,
      'Recording changed. Preserve the prior review and authenticate the new source before proceeding.');
    if (row.action === 'play') {
      assert(!pending && row.id, 'Invalid pending request');
      range(row.start, row.end);
      pending = row;
    } else {
      assert(pending && pending.id === row.id && ['heard', 'missed'].includes(row.action) &&
        row.note?.trim(), 'Unmatched or incomplete listening note');
      const history = row.action === 'heard' ? heard : missed;
      history.push({ ...pending, note: row.note });
      pending = null;
    }
  }
  function append(event) {
    // Exclusive creation also prevents two readers of the same state both getting permission.
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    const row = { ...event, videoId, sha256, at: new Date().toISOString() };
    fs.writeFileSync(path.join(folder, name(files.length)), JSON.stringify(row) + '\n',
      { flag: 'wx', mode: 0o600 });
    return row;
  }
  if (command === 'heard' || command === 'missed') {
    const [id, note] = args;
    assert(pending && pending.id === id, 'Use the pending request ID from status');
    assert(args.length === 2 && note.trim(), 'Supply the audible finding or reason playback was missed');
    return append({ action: command, id, note: note.trim() });
  }
  const focus = command === 'recheck';
  assert(['status', 'request', 'recheck'].includes(command) && args.length === (focus ? 4 : 2),
    'Use status/request ID MEDIA START_MS END_MS or recheck ID MEDIA START_MS END_MS ISSUE REASON');
  const { start, end } = range(...args);
  const relevant = heard.filter(row => row.start < end && row.end > start);
  const failures = missed.filter(row => row.start < end && row.end > start);
  const missing = gaps(start, end, relevant);
  const summary = { videoId, sha256, missing, heard: relevant.map(row => row.id), pending };
  if (command === 'status') {
    const describe = ({ id, start, end, issue, note }) => ({ id, start, end, issue, note });
    return { action: 'status', ...summary, notes: relevant.map(describe), missed: failures.map(describe) };
  }
  if (pending) return { action: 'pending', ...summary };
  let clip;
  if (focus) {
    const issue = args[2].trim(), reason = args[3].trim();
    assert(issue && reason, 'Identify the specific question and why prior evidence is insufficient');
    const prior = [...heard, ...missed].find(row => row.issue === issue);
    if (prior) return { action: 'inspect-prior', prior: prior.id, ...summary };
    clip = { start, end, issue, reason };
  } else {
    if (!missing.length) return { action: 'reuse', ...summary };
    const [a, b] = missing[0];
    // Only the first gap, with at most three seconds of requested context on either edge.
    clip = { start: Math.max(start, a - 3000), end: Math.min(end, b + 3000) };
    // Condensation can interrupt delivery before a note is saved. Avoid an identical retry loop.
    const failed = failures.find(row => clip.start <= row.start && row.end <= clip.end);
    if (failed) return { action: 'inspect-missed', prior: failed.id, ...summary };
  }
  return append({ action: 'play', id: randomUUID(), ...clip });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(review(process.argv.slice(2))));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
