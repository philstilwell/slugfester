// Controller only. Compare against the fetched remote without changing a branch or evidence.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const [, , flag, number, ...extra] = process.argv;
assert(flag === '--debate' && /^\d{3,}$/.test(number) && extra.length === 0, 'Use --debate NNN in the Slugfester checkout');
const git = (...args) => execFileSync('git', args, {encoding:'utf8', maxBuffer:16*1024*1024}).trimEnd();
const root = 'docs/assessment-production/standalone-debates-v1';
const file = name => JSON.parse(readFileSync(root + '/debate-' + number + '/' + name + '.json','utf8'));
const {repositoryBaseline,identity} = file('authorization');
const manifest = file('manifest');
assert.equal(identity.debateNumber,number);
assert.equal(manifest.debateNumber,number);
assert.equal(manifest.debateId,identity.debateId);
assert.equal(manifest.videoId,identity.videoId);
const base = repositoryBaseline.originMain;
assert(/^[0-9a-f]{40}$/.test(base));
const head = git('rev-parse','HEAD');
const upstream = git('rev-parse','--verify','refs/remotes/origin/main^{commit}');
git('merge-base','--is-ancestor',base,head);
git('merge-base','--is-ancestor',base,upstream);
// Read the scheduled site review from fetched source without executing its code.
// Project the assigned catalogue position, including pending lower numbers.
function siteReview() {
  try {
    const spec=git('show',upstream+':tests/site-quality/site-quality.spec.mjs');
    const body=spec.match(/const catalogueBudget\s*=\s*\{([^}]+)\}/u)?.[1]??'';
    const baseline=Number(body.match(/\bbaselineDebates:\s*(\d+)\b/u)?.[1]);
    const interval=Number(body.match(/\breviewAfterAddedDebates:\s*(\d+)\b/u)?.[1]);
    if (!Number.isSafeInteger(baseline) || !Number.isSafeInteger(interval) ||
        !spec.includes('expect(addedDebates).toBeLessThanOrEqual(catalogueBudget.reviewAfterAddedDebates)'))
      return {status:'inspect-current-site-test'};
    const dueAt=baseline+interval+1;
    return {baseline,dueAt,projected:Number(number),status:Number(number)>=dueAt?'measure-before-preflight':'within-current-interval'};
  } catch {
    return {status:'inspect-current-site-test'};
  }
}

const common = git('merge-base',head,upstream);
const pending = git('diff','--name-only','-z',common,upstream).split('\0').filter(Boolean);
const protectedFiles = new Set([manifest.controlLocks,manifest.sourceLocks].flatMap(
  locks => Object.values(locks).map(r => r?.path).filter(Boolean)
));
const affected = pending.filter(f => protectedFiles.has(f) || f.startsWith(root+'/debate-'+number+'/'));
const entries = JSON.parse(git('show',upstream+':'+root+'/registry.json')).debates;
const collisions = entries.filter(r => String(r.debateNumber)===number || r.debateId===identity.debateId || r.videoId===identity.videoId)
  .map(({debateNumber,debateId,videoId,status}) => ({debateNumber,debateId,videoId,status}));
const status = collisions.length || affected.length ? 'inspect-identity-or-locked-inputs' :
  common !== upstream ? 'review-upstream-before-integration' : 'up-to-date';
console.log(JSON.stringify({status,base,head,upstream,common,pendingFiles:pending.length,
  siteReview:siteReview(),collisions,affected,examples:pending.filter(f=>!f.endsWith('.html')).slice(0,12)},null,2));
if (status !== 'up-to-date') process.exitCode = 2;
