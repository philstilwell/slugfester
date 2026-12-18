// Controller only. Suggest line ranges, never supply or authenticate a worker's evidence.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export function readingRanges(plan, bytes, limit=40000) {
  assert.equal(plan.schemaVersion, '2.0-isolated-worker-execution-plan');
  assert.equal(plan.allowedInputs.length, 1);
  const input = plan.allowedInputs[0];
  assert.equal(bytes.length, input.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), input.sha256, 'Reader has changed');
  assert(Number.isSafeInteger(limit) && limit > 0 && limit <= 40000);
  const lines = bytes.toString('utf8').split('\n');
  const n = lines.length;
  // Reserve the longest possible two footers, including the UTF-8 dash.
  const budget = limit - 2 * Buffer.byteLength(`Lines ${n}–${n} of ${n}; input ${input.path}\n`);
  const batches = [];
  for (let first=1; first<=n;) {
    let count=0, used=0;
    while (first+count<=n && count<600) {
      const i = first+count;
      const size = Buffer.byteLength(`${i}\t${lines[i-1]}\n`);
      if (used+size > budget) break;
      used += size;
      count++;
    }
    assert(count, `Line ${first} needs an individual complete read with sufficient output capacity`);
    const batch = [[first, Math.min(count, 300)]];
    if (count>300) batch.push([first+300, count-300]);
    batches.push(batch);
    first += count;
  }
  return batches;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [, , file, limit] = process.argv;
  const plan = JSON.parse(readFileSync(file,'utf8'));
  const input = plan.allowedInputs[0];
  assert.equal(input.path, `docs/assessment-production/standalone-debates-v1/debate-${plan.debateNumber}/workflow/${plan.phase}/reader.txt`);
  const batches = readingRanges(plan,readFileSync(input.path),limit === undefined ? undefined : Number(limit));
  console.log(JSON.stringify({batches}));
}
