// Controller only. Join requested source intervals to confirmed listening notes.
// Read-only. Never play audio, infer a speaker, or write a review or approval.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { review } from './audio-review.mjs';

function union(intervals) {
  const result = [];
  for (const [a, b] of intervals.toSorted((x, y) => x[0] - y[0])) {
    const prior = result.at(-1);
    if (prior && prior[1] >= a) prior[1] = Math.max(prior[1], b);
    else result.push([a, b]);
  }
  return result;
}

export function listeningPlan(videoId, media, input, root = process.cwd()) {
  assert(/^[\w-]{11}$/.test(videoId) && input.videoId === videoId, 'Wrong video');
  const dir = resolve(root, '.assessment-cache', 'captions', videoId);
  const manifest = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'));
  const bytes = readFileSync(resolve(dir, 'events.json'));
  const digest = createHash('sha256').update(bytes).digest('hex');
  assert(manifest.videoId === videoId && manifest.normalizedEventsSha256 === digest &&
    input.eventsSha256 === digest, 'Check the timed caption source');
  const events = JSON.parse(bytes);
  assert(events.length && events.length === manifest.eventCount, 'Check event count');
  let duration = manifest.durationSeconds * 1000;
  assert(Number.isSafeInteger(duration) && duration > 0);
  let prior = 0;
  for (const { startMs, durationMs } of events) {
    assert(Number.isSafeInteger(startMs) && startMs >= prior &&
      Number.isSafeInteger(durationMs) && durationMs >= 0, 'Bad caption timing');
    prior = startMs;
    duration = Math.max(duration, startMs + durationMs);
  }
  const status = review(['status', videoId, media, '0', String(duration)], root);
  assert.equal(input.recordingSha256, status.sha256, 'Check recording identity');
  const needs = [];
  function add(label, span) {
    assert(typeof label === 'string' && label.trim(), 'Label the listening need');
    const {startEvent: a, endEvent: b} = span;
    let start = span.startMs, end = span.endMs;
    if (a !== undefined || b !== undefined) {
      assert(Number.isInteger(a) && Number.isInteger(b) && 0 <= a && a <= b &&
        b < events.length, 'Unknown event in ' + label);
      const first = events[a].startMs;
      let last = first;
      for (let i = a; i <= b; i++) last = Math.max(last, events[i].startMs + events[i].durationMs);
      // Keep both the entire caption tails and any wider explicit time bounds.
      start = Math.min(first, start ?? first);
      end = Math.max(last, end ?? last);
    }
    assert(Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
      0 <= start && start < end && end <= duration, 'Check source times for ' + label);
    // A starting allowance, never a limit on the context that must be heard.
    const padding = span.contextMs ?? 12000;
    assert(Number.isSafeInteger(padding) && padding >= 12000, 'Use at least the initial context allowance');
    const left = Math.max(0, start - padding), right = Math.min(duration, end + padding);
    const noteIds = status.notes.filter(x => x.start < right && x.end > left).map(x => x.id);
    const missing = status.missing.filter(([x,y]) => x < right && y > left)
      .map(([x,y]) => [Math.max(x,left), Math.min(y,right)]);
    needs.push({label, source:[start,end], withContext:[left,right], noteIds, missing});
  }
  for (const span of input.ranges ?? []) add(span.label, span);
  const inventory = input.inventory;
  if (inventory !== undefined) {
    assert(inventory?.moves?.length && (!inventory.videoId || inventory.videoId === videoId));
    const moves = new Map(inventory.moves.map(m => [m.moveId,m]));
    assert(moves.size === inventory.moves.length, 'Duplicate move ID');
    for (const m of moves.values()) {
      assert(typeof m.moveId === 'string' && m.moveId.trim() && Array.isArray(m.respondsToIds));
      const targets = new Set([...m.respondsToIds, ...(m.responseComponents ?? []).map(x => x.targetMoveId)]);
      for (const id of targets) assert(moves.has(id), 'Missing reply target for ' + m.moveId);
      add(m.moveId, m.sourceSpan ?? m);
      // All target moves are included in their own right, without duplicate playback.
      needs.at(-1).replyTargets = [...targets];
      needs.at(-1).quoteCount = m.quoteEligibleExactSpans?.length ?? 0;
    }
    if (inventory.moderatorContextAudit) {
      const unseen = new Set(moves.keys());
      for (const m of inventory.moderatorContextAudit.moves) {
        assert(unseen.delete(m.moveId), 'Unknown or repeated prompt mapping');
        if (m.moderatorPrompt) add('prompt for ' + m.moveId, m.moderatorPrompt);
      }
      assert(!unseen.size, 'Missing moderator context rows');
    }
  }
  assert(needs.length, 'Supply listening needs or a proposed inventory');
  const total = ranges => ranges.reduce((sum, [a,b]) => sum + b - a, 0);
  const windows = union(needs.map(n => n.withContext));
  const uncovered = union(needs.flatMap(n => n.missing));
  return {
    action:'plan-only', videoId, recordingSha256:status.sha256, eventsSha256:digest,
    pendingId:status.pending?.id ?? null,
    failedDeliveryIds:status.missed.filter(m => uncovered.some(([a,b]) => m.start < b && m.end > a)).map(m => m.id),
    plannedMs:total(windows), uncoveredMs:total(uncovered), windows, uncovered, needs
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [, , id, media] = process.argv;
  assert(process.argv.length === 4, 'Use listening-plan.mjs VIDEO_ID MEDIA with JSON on stdin');
  const input = JSON.parse(readFileSync(0, 'utf8'));
  console.log(JSON.stringify(listeningPlan(id, media, input)));
}
