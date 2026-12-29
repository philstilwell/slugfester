import {premierEpisode,sourceId} from './debate-source.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {spawn, spawnSync} from 'node:child_process';

export const REGISTRY = 'docs/assessment-production/standalone-debates-v1/registry.json';
const digest = value => createHash('sha256').update(value).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const local = value => typeof value === 'string' && /^(\.assessment-cache\/|output\/transcribe\/)/.test(value);

export function git(root, args) {
  const result = spawnSync('git', args, {cwd:root, encoding:'utf8', maxBuffer:64 * 1024 * 1024});
  assert.equal(result.status, 0, result.stderr || result.error?.message || 'Git failed');
  return result.stdout.trimEnd();
}

export function videoId(input) {
  if (/^[A-Za-z0-9_-]{11}$/.test(input)) return input;
  const url = new URL(input);
  assert(['https:', 'http:'].includes(url.protocol) && !url.username && !url.password, 'Expected a YouTube URL');
  const host = url.hostname.toLowerCase();
  let id;
  if (['youtu.be', 'www.youtu.be'].includes(host)) id = url.pathname.slice(1);
  else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)\/?$/)?.[1];
  }
  assert(/^[A-Za-z0-9_-]{11}$/.test(id ?? ''), 'Expected one valid YouTube video URL or ID');
  return id;
}

export function intake(input, catalogue, registry) {
  const episode = premierEpisode(input);
  const id = episode?.videoId ?? videoId(input);
  const entries = registry.debates.filter(row => row.videoId === id);
  assert(entries.length <= 1, 'Duplicate registry identities require inspection');
  const matches = catalogue.filter(row => row.podcast ? sourceId(row) === id : [row.youtubeUrl, row.transcriptSourceUrl].filter(Boolean).some(url => {
    try { return videoId(url) === id; } catch { return false; }
  }));
  const entry = entries[0];
  // An integrated candidate is not proof of publication while its run is active.
  const status = entry && entry.status !== 'published-and-frozen' ? 'resume-existing-run'
    : matches.length ? 'published-no-op' : entry ? 'registry-catalogue-conflict' : 'new-source-review-needed';
  return {status, ...(episode ?? {videoId:id, canonicalUrl:`https://www.youtube.com/watch?v=${id}`}),
    debates:matches.map(row => ({number:row.number, id:row.id})),
    ...(entry ? {run:{debateNumber:entry.debateNumber, root:entry.root, status:entry.status,
      workflowProfile:entry.workflowProfile ?? 'standalone-dyadic'}} : {}),
    assessmentStarted:false, directCostUsd:0};
}

// Probe the caches used by the existing local full-check lane. This does not
// replace hash validation or silently relax that lane to repository-only mode.
export function historicalCachePaths(root) {
  const paths = new Set();
  const collect = value => {
    if (local(value)) paths.add(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  const audio = 'docs/calibration/v2.2/complete-gate/audio-verification';
  for (const file of fs.readdirSync(path.join(root, audio)).filter(name => name.endsWith('.json'))) {
    collect(json(path.join(root, audio, file)));
  }
  // Calibration-promotion and campaign checks already use their repository-only
  // lane in npm's postcheck. Their optional raw caches are not prerequisites.
  const multi = json(path.join(root, 'docs/assessment-production/multi-speaker-approximation-v1/manifest.json'));
  for (const entry of multi.debates) collect(entry.source);
  for (const manifest of ['v2.4/held-out-gate', 'v2.5/held-out-gate', 'v3.8/held-out-burden-contact-integration-gate']) {
    const heldOut = json(path.join(root, `docs/calibration/${manifest}/gate-manifest.json`));
    for (const {videoId:id} of heldOut.sample.debates) {
      for (const name of ['transcript.txt', 'events.json', 'manifest.json']) paths.add(`.assessment-cache/captions/${id}/${name}`);
    }
  }
  return [...paths].sort();
}

export function packageVersion(require, name) {
  // Some packages export their entry point but deliberately hide package.json.
  let directory = path.dirname(require.resolve(name));
  while (true) {
    const file = path.join(directory, 'package.json');
    if (fs.existsSync(file)) {
      const metadata = json(file);
      if (metadata.name === name) return metadata.version;
    }
    const parent = path.dirname(directory);
    assert.notEqual(parent, directory, `Cannot find metadata for ${name}`);
    directory = parent;
  }
}

export function doctor(root) {
  const checks = [];
  const check = (name, action) => {
    try { checks.push({name, status:'passed', detail:action()}); }
    catch (error) { checks.push({name, status:'failed', detail:error.message}); }
  };
  check('git', () => ({head:git(root, ['rev-parse', 'HEAD']), branch:git(root, ['branch', '--show-current'])}));
  check('node', () => { assert(Number(process.versions.node.split('.')[0]) >= 22, 'Node 22 or later is required'); return process.version; });
  check('python', () => {
    const result = spawnSync('python3', ['--version'], {encoding:'utf8'});
    assert.equal(result.status, 0, 'python3 is unavailable'); return result.stdout.trim();
  });
  const disk = fs.statfsSync(root);
  const freeGiB = disk.bavail * disk.bsize / 2 ** 30;
  checks.push({name:'disk', status:freeGiB < 20 ? 'failed' : freeGiB < 50 ? 'warning' : 'passed', freeGiB:Number(freeGiB.toFixed(2))});
  const require = createRequire(path.join(root, 'package.json'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/site-quality.yml'), 'utf8');
  for (const name of ['@playwright/test', '@axe-core/playwright']) check(name, () => {
    const expected = workflow.match(new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}@([0-9.]+)`))?.[1];
    assert(expected, `Pinned ${name} version missing from Site Quality workflow`);
    const actual = packageVersion(require, name);
    assert.equal(actual, expected, `${name}: expected ${expected}, found ${actual}`);
    return actual;
  });
  check('chromium', () => {
    const executable = require('@playwright/test').chromium.executablePath();
    assert(fs.existsSync(executable), 'Pinned Playwright Chromium is not installed'); return executable;
  });
  check('historical-local-caches', () => {
    const files = historicalCachePaths(root), missing = files.filter(file => !fs.existsSync(path.join(root, file)));
    if (missing.length) {
      checks.push({name:'missing-cache-files', status:'failed', files:missing});
      throw Error(`${missing.length} of ${files.length} historical cache paths are missing; reuse existing local files before full checks`);
    }
    return {pathsChecked:files.length, contentHashesChecked:false};
  });
  return {status:checks.some(item => item.status === 'failed') ? 'blocked' : 'ready', checks,
    scope:'Local release prerequisites only; model availability, source eligibility and evidence audits remain separate.', directCostUsd:0};
}

// No automatic downloads or credential access. The receipt authorizes cleanup
// of these exact links only, never the source directories or pre-existing work.
export function linkLocalTools(root, source, receiptPath, {requiredPaths=historicalCachePaths(root)}={}) {
  root = fs.realpathSync(root); source = fs.realpathSync(source);
  assert.notEqual(root, source, 'Source and destination must differ');
  assert(!fs.existsSync(receiptPath), 'Link receipt already exists; inspect or clean it first');
  const relatives = ['node_modules'];
  for (const directory of ['.assessment-cache/captions', 'output/transcribe']) {
    const destination = path.join(root, directory);
    const stat = fs.lstatSync(destination, {throwIfNoEntry:false});
    assert(!stat || (stat.isDirectory() && !stat.isSymbolicLink()), `Refusing shared destination: ${destination}`);
    for (const file of requiredPaths.filter(file => file.startsWith(`${directory}/`))) {
      const item = file.slice(directory.length+1).split('/')[0];
      assert(item && item !== '.' && item !== '..', 'Invalid historical cache path');
      relatives.push(`${directory}/${item}`);
    }
  }
  const links = [...new Set(relatives)].map(relative => ({
    path:path.join(root, relative), target:path.join(source, relative)
  }));
  for (const item of links) {
    assert(fs.existsSync(item.target), `Missing source path: ${item.target}`);
    assert(!fs.existsSync(item.path) && !fs.lstatSync(item.path, {throwIfNoEntry:false}), `Refusing to replace ${item.path}`);
  }
  fs.mkdirSync(path.dirname(receiptPath), {recursive:true});
  const receipt = {status:'creating', root, source, links:[]};
  fs.writeFileSync(receiptPath, JSON.stringify(receipt, null, 2), {flag:'wx'});
  for (const item of links) {
    // Journal the intended path before the mutation, so interruption is recoverable.
    receipt.links.push(item); write(receiptPath, receipt);
    fs.mkdirSync(path.dirname(item.path), {recursive:true});
    assert.equal(fs.realpathSync(path.dirname(item.path)), path.dirname(item.path), 'Destination parent is shared through a symlink');
    fs.symlinkSync(item.target, item.path);
  }
  receipt.status = 'linked'; write(receiptPath, receipt); return receipt;
}

export function cleanLocalTools(root, receiptPath) {
  const receipt = json(receiptPath);
  assert.equal(fs.realpathSync(root), receipt.root, 'Receipt belongs to another checkout');
  for (const item of receipt.links) {
    const relative = path.relative(receipt.root, item.path).split(path.sep).join('/');
    assert(relative === 'node_modules' || /^(?:\.assessment-cache\/captions|output\/transcribe)\/[^/]+$/.test(relative), 'Unexpected cleanup path');
    assert.equal(item.target, path.join(receipt.source, relative), 'Unexpected cleanup target');
    assert.equal(fs.realpathSync(path.dirname(item.path)), path.dirname(item.path), 'Cleanup parent changed; preserving links');
    const stat = fs.lstatSync(item.path, {throwIfNoEntry:false});
    if (!stat) continue;
    assert(stat.isSymbolicLink() && fs.readlinkSync(item.path) === item.target, `Link changed; preserving ${item.path}`);
  }
  for (const item of receipt.links) if (fs.lstatSync(item.path, {throwIfNoEntry:false})) fs.unlinkSync(item.path);
  receipt.status = 'cleaned'; write(receiptPath, receipt); return receipt;
}

export const SUITES = {
  compatibility: [
    ['node', 'scripts/audit-assessment-production-standalone-v1.mjs', '--audit', '--repository-only'],
    ['node', 'scripts/audit-assessment-production-calibration-promotion-v1.mjs', '--repository-only'],
    ['node', 'scripts/audit-assessment-production-campaign-closure.mjs', '--repository-only'],
    ['npm', 'run', 'assessment:standalone:content-parity:check'],
    ['npm', 'run', 'assessment:standalone:rhetorical-tags:check']
  ],
  repository: [['npm', 'run', 'check']],
  // Both read the same completed site. Only site:preflight owns the browser server.
  verification: [['npm', 'run', 'check'], ['npm', 'run', 'site:preflight']],
  precommit: [['npm', 'run', 'site:preflight']],
  hosting: [['node', '--test', 'tests/build-cloudflare-pages.test.mjs'], ['node', 'scripts/build-cloudflare-pages.mjs']]
};

export function inputState(root) {
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  return {head:git(root, ['rev-parse', 'HEAD']),
    trackedDiffSha256:digest(git(root, ['diff', '--binary', 'HEAD'])),
    untracked:untracked.map(file => ({path:file, sha256:digest(fs.lstatSync(path.join(root,file)).isSymbolicLink()
      ? fs.readlinkSync(path.join(root,file)) : fs.readFileSync(path.join(root,file)))}))};
}

export function runCommand(command, cwd, logPath, {env=process.env, timeoutMs=25 * 60_000}={}) {
  const fd = fs.openSync(logPath, 'wx');
  const startedAt = new Date().toISOString(), started = performance.now();
  return new Promise(resolve => {
    const child = spawn(command[0], command.slice(1), {cwd, env, stdio:['ignore', fd, fd], detached:true});
    let timedOut = false, killedBy = null, killTimer;
    const terminate = signal => {
      killedBy = signal;
      if (child.pid) { try { process.kill(-child.pid, 'SIGTERM'); } catch {} }
      killTimer ??= setTimeout(() => {if (child.pid) try {process.kill(-child.pid, 'SIGKILL');} catch {}}, 2000);
    };
    const onInt = () => terminate('SIGINT'), onTerm = () => terminate('SIGTERM');
    process.on('SIGINT', onInt); process.on('SIGTERM', onTerm);
    const timer = setTimeout(() => {timedOut = true; terminate('timeout');}, timeoutMs);
    let error;
    child.on('error', failure => { error = failure.message; });
    child.on('close', (code, signal) => {
      clearTimeout(timer); clearTimeout(killTimer);
      process.off('SIGINT', onInt); process.off('SIGTERM', onTerm); fs.closeSync(fd);
      const bytes = fs.readFileSync(logPath);
      resolve({command, startedAt, finishedAt:new Date().toISOString(), elapsedSeconds:Number(((performance.now()-started)/1000).toFixed(3)),
        status:code === 0 && !timedOut && !killedBy && !error ? 'passed' : 'failed', exitCode:code, signal, timedOut, killedBy,
        ...(error ? {error} : {}), log:{path:logPath, bytes:bytes.length, sha256:digest(bytes)}});
    });
  });
}

export async function runChecks(root, output, commands, {collectFailures=false, concurrency=1, env=process.env, timeoutMs, inputs=inputState(root)}={}) {
  assert(concurrency === 1 || (collectFailures && concurrency === 2), 'Only independent checks may run in parallel');
  // One directory per execution; previous failures and receipts are never replaced.
  fs.mkdirSync(path.dirname(output), {recursive:true}); fs.mkdirSync(output);
  const report = {status:'running', pid:process.pid, startedAt:new Date().toISOString(), inputs, concurrency, results:[]};
  const reportPath = path.join(output, 'run.json'); write(reportPath, report);
  // Share a work queue, but preserve command order and the original log numbers.
  const results = [];
  let next = 0, stopped = false;
  async function worker() {
    while (!stopped && next < commands.length) {
      const index = next++;
      const result = await runCommand(commands[index], root, path.join(output, `${String(index+1).padStart(2,'0')}.log`), {env, timeoutMs});
      results[index] = result;
      report.results = results.filter(Boolean);
      write(reportPath, report);
      if (result.status !== 'passed' && (!collectFailures || result.killedBy)) stopped = true;
    }
  }
  const workers = await Promise.allSettled(Array.from({length:concurrency}, async () => {
    try { await worker(); } catch (error) { stopped = true; throw error; }
  }));
  const error = workers.find(w => w.status === 'rejected');
  if (error) {
    report.error = error.reason.message;
  }
  report.status = !error && report.results.length === commands.length && report.results.every(item => item.status === 'passed') ? 'passed' : 'failed';
  report.finishedAt = new Date().toISOString();
  report.elapsedSeconds = Number(((Date.parse(report.finishedAt)-Date.parse(report.startedAt))/1000).toFixed(3));
  report.commandsSkipped = commands.length-report.results.length;
  write(reportPath, report);
  if (error) throw error.reason;
  return report;
}

export async function auditPackage(root, source, output, {reserveGiB=50}={}) {
  assert(['index', 'HEAD'].includes(source), 'Package source must be index or HEAD');
  assert(!fs.existsSync(output), 'Use a new output directory; prior evidence must be preserved');
  const tree = git(root, source === 'index' ? ['write-tree'] : ['rev-parse', 'HEAD^{tree}']);
  const commit = source === 'HEAD' ? git(root, ['rev-parse', 'HEAD']) : null;
  const disk = fs.statfsSync(os.tmpdir());
  const listing = git(root, ['ls-tree', '-rl', tree]);
  const size = listing.split('\n').reduce((sum,line) => sum + Number(line.match(/^\d+ \w+ \w+\s+(\d+)\t/)?.[1] ?? 0), 0);
  assert(disk.bavail * disk.bsize - size * 2 >= reserveGiB * 2**30, `Clean export would leave less than ${reserveGiB} GiB free; recover space before exporting`);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'slugfester-package-'));
  try {
    const archive = path.join(scratch, 'source.tar'), exported = path.join(scratch, 'checkout');
    fs.mkdirSync(exported);
    git(root, ['archive', '--format=tar', `--output=${archive}`, tree]);
    const untar = spawnSync('tar', ['-xf', archive, '-C', exported], {encoding:'utf8'});
    assert.equal(untar.status, 0, untar.stderr); fs.unlinkSync(archive);
    for (const line of listing.split('\n').filter(line => line.startsWith('120000 '))) {
      const target = fs.realpathSync(path.join(exported, line.split('\t')[1]));
      assert(target.startsWith(`${fs.realpathSync(exported)}${path.sep}`), 'Export contains a symlink outside the package');
    }
    for (const cache of ['node_modules', '.assessment-cache', 'output/transcribe']) {
      assert(!fs.existsSync(path.join(exported, cache)), `Unexpected local cache committed: ${cache}`);
    }
    const env = {...process.env, GIT_DIR:git(root, ['rev-parse', '--absolute-git-dir']), GIT_WORK_TREE:exported};
    // Only the read-only published registry auditor receives authentic history.
    return await runChecks(exported, output, [SUITES.compatibility[0]], {env, inputs:{source, tree, commit,
      committedOrStagedFilesOnly:true, copiedUntrackedFiles:0, localCachesPresent:false}});
  } finally { fs.rmSync(scratch, {recursive:true, force:true}); }
}
