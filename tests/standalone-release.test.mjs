import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readingRanges} from '../skills/add-slugfester-youtube-debate/scripts/reading-ranges.mjs';
import {git, videoId, intake, doctor, historicalCachePaths, packageVersion, linkLocalTools, cleanLocalTools,
  runChecks, auditPackage, SUITES} from '../scripts/lib/standalone-release.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function fixture(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sf-release-test-')));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const put = (file, value) => {
    fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});
    fs.writeFileSync(path.join(root,file), typeof value === 'string' ? value : JSON.stringify(value));
  };
  git(root, ['init','-q']); git(root,['config','user.name','Fixture']); git(root,['config','user.email','fixture@example.invalid']);
  put('.gitignore','.assessment-cache/\nnode_modules/\noutput/transcribe/\n');
  put('package.json',{type:'module'}); git(root,['add','.']); git(root,['commit','-qm','Fixture']);
  return {root,put};
}

test('URL variants have one identity; foreign hosts and malformed video IDs are rejected', () => {
  for (const url of ['3qS58KkzaVA','https://youtu.be/3qS58KkzaVA?t=2','https://www.youtube.com/watch?v=3qS58KkzaVA&list=example',
    'https://m.youtube.com/live/3qS58KkzaVA','https://youtube.com/shorts/3qS58KkzaVA']) assert.equal(videoId(url),'3qS58KkzaVA');
  for (const url of ['https://youtube.com.evil.test/watch?v=3qS58KkzaVA','file:///watch?v=3qS58KkzaVA','https://youtu.be/short',
    'https://youtu.be/3qS58KkzaVA/extra']) assert.throws(() => videoId(url));
});

test('published duplicates stop, active integrated candidates resume, new URLs require source review', () => {
  const catalogue = [{number:'901',id:'fixture',youtubeUrl:'https://youtu.be/3qS58KkzaVA'}];
  const entry = {debateNumber:'901',videoId:'3qS58KkzaVA',status:'published-and-frozen',root:'run'};
  assert.equal(intake('3qS58KkzaVA',catalogue,{debates:[entry]}).status,'published-no-op');
  assert.equal(intake('3qS58KkzaVA',catalogue,{debates:[{...entry,status:'authorized'}]}).status,'resume-existing-run');
  assert.equal(intake('3qS58KkzaVA',[],{debates:[entry]}).status,'registry-catalogue-conflict');
  assert.equal(intake('3qS58KkzaVA',[],{debates:[]}).status,'new-source-review-needed');
  assert.equal(intake('3qS58KkzaVA',[{...catalogue[0],youtubeUrl:'https://youtu.be/abcdefghijk',transcriptSourceUrl:catalogue[0].youtubeUrl}],{debates:[]}).status,'published-no-op');
});

test('doctor reports independent missing tools and all manifest-derived cache paths together', t => {
  const f = fixture(t);
  f.put('.github/workflows/site-quality.yml','npm install @playwright/test@1.62.1 @axe-core/playwright@4.13.0');
  f.put('docs/calibration/v2.2/complete-gate/audio-verification/source.json',{sourceAudio:{localPath:'output/transcribe/audio.wav'}});
  f.put('docs/assessment-production/calibration-promotion-v1/manifest.json',{debates:[{packet:{path:'packet.json'}}]});
  f.put('packet.json',{sourceLocks:{caption:{path:'.assessment-cache/captions/a/events.json'}}});
  f.put('docs/assessment-production/multi-speaker-approximation-v1/manifest.json',{debates:[{source:{events:{path:'.assessment-cache/captions/b/events.json'}}}]});
  f.put('docs/calibration/v3.8/held-out-burden-contact-integration-gate/gate-manifest.json',{sample:{debates:[{videoId:'c'}]}});
  for(const version of ['v2.4','v2.5']) f.put(`docs/calibration/${version}/held-out-gate/gate-manifest.json`,{sample:{debates:[{videoId:'c'}]}});
  const paths = historicalCachePaths(f.root);
  assert.equal(paths.length,5);
  assert(!paths.includes('.assessment-cache/captions/a/events.json'));
  const result = doctor(f.root);
  assert.equal(result.status,'blocked');
  assert(result.checks.some(item => item.name === '@playwright/test' && item.status === 'failed'));
  assert(result.checks.some(item => item.name === '@axe-core/playwright' && item.status === 'failed'));
  assert.deepEqual(result.checks.find(item => item.name === 'missing-cache-files').files,paths);
  assert(!fs.existsSync(path.join(f.root,'.assessment-cache')));
});

test('dependency versions remain discoverable when the package hides its metadata export', t => {
  const f=fixture(t);
  f.put('node_modules/fixture-tool/package.json',{name:'fixture-tool',version:'1.2.3',exports:'./dist/index.js'});
  f.put('node_modules/fixture-tool/dist/index.js','module.exports = {};');
  const require=createRequire(path.join(f.root,'package.json'));
  assert.throws(()=>require('fixture-tool/package.json'),/exports/);
  assert.equal(packageVersion(require,'fixture-tool'),'1.2.3');
});

test('local reuse is reversible and never deletes source data or replaces existing folders', t => {
  const f=fixture(t), source=fixture(t), receipt=path.join(f.root,'.assessment-cache/links.json');
  for (const folder of ['node_modules','.assessment-cache/captions','output/transcribe']) source.put(`${folder}/keep.txt`,'preserve');
  source.put('.assessment-cache/captions/unrelated/cloud-only.txt','unneeded');
  const options={requiredPaths:['.assessment-cache/captions/keep.txt','output/transcribe/keep.txt']};
  linkLocalTools(f.root,source.root,receipt,options);
  assert(!fs.existsSync(path.join(f.root,'.assessment-cache/captions/unrelated')));
  assert.equal(fs.readFileSync(path.join(f.root,'node_modules/keep.txt'),'utf8'),'preserve');
  f.put('.assessment-cache/captions/new-video/transcript.txt','new source');
  assert(!fs.existsSync(path.join(source.root,'.assessment-cache/captions/new-video')));
  assert.throws(()=>linkLocalTools(f.root,source.root,`${receipt}.second`,options),/Refusing to replace/);
  cleanLocalTools(f.root,receipt);
  assert(!fs.existsSync(path.join(f.root,'node_modules')));
  assert.equal(fs.readFileSync(path.join(source.root,'node_modules/keep.txt'),'utf8'),'preserve');
  cleanLocalTools(f.root,receipt); // idempotent cleanup after interruption
});

test('cleanup refuses a replaced owned link and preserves every remaining link', t => {
  const f=fixture(t), source=fixture(t), receipt=path.join(f.root,'.assessment-cache/links.json');
  for (const folder of ['node_modules','.assessment-cache/captions','output/transcribe']) source.put(`${folder}/keep.txt`,'preserve');
  linkLocalTools(f.root,source.root,receipt,{requiredPaths:['.assessment-cache/captions/keep.txt','output/transcribe/keep.txt']});
  fs.unlinkSync(path.join(f.root,'output/transcribe/keep.txt')); f.put('output/transcribe/keep.txt','user');
  assert.throws(()=>cleanLocalTools(f.root,receipt),/Link changed/);
  assert(fs.lstatSync(path.join(f.root,'node_modules')).isSymbolicLink());
  assert.equal(fs.readFileSync(path.join(f.root,'output/transcribe/keep.txt'),'utf8'),'user');
});

test('dependent checks stop after failure; immutable execution receipts include real durations and logs', async t => {
  const f=fixture(t), output=path.join(f.root,'.assessment-cache/failure');
  const result=await runChecks(f.root,output,[[process.execPath,'-e','console.log("original failure");process.exit(2)'],
    [process.execPath,'-e','require("fs").writeFileSync("should-not-exist","bad")']]);
  assert.equal(result.status,'failed');assert.equal(result.commandsSkipped,1);
  assert(!fs.existsSync(path.join(f.root,'should-not-exist')));
  assert(result.finishedAt && result.results[0].finishedAt && result.results[0].elapsedSeconds >= 0);
  const original=fs.readFileSync(path.join(output,'run.json'));
  await assert.rejects(runChecks(f.root,output,[]),/EEXIST/);
  assert.deepEqual(fs.readFileSync(path.join(output,'run.json')),original);
  assert.match(fs.readFileSync(result.results[0].log.path,'utf8'),/original failure/);
});

test('independent compatibility probes collect all failures without calling them successes',async t=>{
  const f=fixture(t);
  const result=await runChecks(f.root,path.join(f.root,'.assessment-cache/all'),[
    [process.execPath,'-e','process.exit(3)'],[process.execPath,'-e','process.exit(4)']],{collectFailures:true});
  assert.equal(result.status,'failed');assert.equal(result.results.length,2);assert.equal(result.commandsSkipped,0);
  assert.deepEqual(result.results.map(r=>r.exitCode),[3,4]);
});

test('reading schedule preserves every line and limits paired reads by encoded output size', () => {
  const lines=Array.from({length:1500},(_,i)=>i<650 ? String(i) : 'é 🐝'.repeat(32));
  lines.push('');
  const bytes=Buffer.from(lines.join('\n'));
  const path='test/reader.txt', input={path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  const plan={schemaVersion:'2.0-isolated-worker-execution-plan',allowedInputs:[input]};
  const batches=readingRanges(plan,bytes,12000);
  assert.deepEqual(batches[0],[[1,300],[301,300]]);
  const seen=[];
  for (const batch of batches) {
    assert(batch.length===1 || batch.length===2);
    let output='';
    for (const [start,count] of batch) {
      assert.equal(start,seen.length+1);
      assert(count>=1 && count<=300);
      const slice=lines.slice(start-1,start-1+count);
      assert.equal(slice.length,count);
      seen.push(...slice);
      output+=slice.map((s,i)=>`${start+i}\t${s}\n`).join('');
      output+=`Lines ${start}–${start+count-1} of ${lines.length}; input ${path}\n`;
    }
    assert(Buffer.byteLength(output)<=12000);
  }
  assert.deepEqual(seen,lines);
  assert.throws(()=>readingRanges(plan,bytes,150),/individual complete read/);
  assert.throws(()=>readingRanges(plan,Buffer.alloc(bytes.length)),/Reader has changed/);
});

test('early verification uses both complete checks and keeps the separate precommit command', () => {
  assert.deepEqual(SUITES.verification,[...SUITES.repository,...SUITES.precommit]);
  assert.deepEqual(SUITES.precommit,[['npm','run','site:preflight']]);
});

test('independent checks overlap, preserve log order and collect later failures', async t => {
  const f=fixture(t), output=path.join(f.root,'.assessment-cache/overlap');
  // The first command cannot complete until another worker has finished
  // the second check and started the third. No assumptions about clock speed.
  const commands=[
    [process.execPath,'-e',`const fs=require('node:fs'); const timer=setInterval(()=>{
      if(fs.existsSync('third-started')) {clearInterval(timer); console.log('first');}
    },10)`],
    [process.execPath,'-e',"console.log('second'); process.exitCode=3"],
    [process.execPath,'-e',"require('node:fs').writeFileSync('third-started',''); console.log('third'); process.exitCode=4"]
  ];
  const report=await runChecks(f.root,output,commands,{collectFailures:true,concurrency:2,timeoutMs:10_000});
  assert.equal(report.status,'failed');
  assert.equal(report.commandsSkipped,0);
  assert.equal(report.concurrency,2);
  assert.deepEqual(report.results.map(r=>r.exitCode),[0,3,4]);
  assert.deepEqual(report.results.map(r=>path.basename(r.log.path)),['01.log','02.log','03.log']);
  assert.deepEqual(report.results.map(r=>fs.readFileSync(r.log.path,'utf8').trim()),['first','second','third']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(output,'run.json'))),report);
});

test('parallelism is bounded and disallowed for dependent commands', async t => {
  const f=fixture(t), output=path.join(f.root,'.assessment-cache/invalid');
  for (const options of [{concurrency:2},{collectFailures:true,concurrency:3}]) {
    await assert.rejects(runChecks(f.root,output,[],options),/independent checks/);
    assert(!fs.existsSync(output));
  }
});

test('timeout stops new parallel work and keeps the other running result', async t => {
  const f=fixture(t), output=path.join(f.root,'.assessment-cache/stop');
  const hang=[process.execPath,'-e','setInterval(()=>{},1000)'];
  const report=await runChecks(f.root,output,[hang,hang,[process.execPath,'-e','process.exit(0)']],
    {collectFailures:true,concurrency:2,timeoutMs:200});
  assert.equal(report.status,'failed');
  assert.equal(report.commandsSkipped,1);
  assert.equal(report.results.length,2);
  assert(report.results.every(r=>r.timedOut && r.status==='failed'));
  assert(!fs.existsSync(path.join(output,'03.log')));
});

test('hung checks time out and preserve a failed result without running the next command',async t=>{
  const f=fixture(t);
  const result=await runChecks(f.root,path.join(f.root,'.assessment-cache/timeout'),[
    [process.execPath,'-e','setInterval(()=>{},1000)'],[process.execPath,'-e','process.exit(0)']],{timeoutMs:100});
  assert.equal(result.status,'failed');assert.equal(result.results[0].timedOut,true);assert.equal(result.commandsSkipped,1);
});

test('clean staged and committed replay excludes ignored files, uses staged bytes, and retains real history',async t=>{
  const f=fixture(t);
  f.put('scripts/audit-assessment-production-standalone-v1.mjs',`import fs from 'node:fs';import {execFileSync} from 'node:child_process';
    if(fs.existsSync('.assessment-cache')||fs.existsSync('untracked.txt'))process.exit(10);
    if(fs.readFileSync('evidence.json','utf8')!=='locked evidence')process.exit(11);
    execFileSync('git',['show','HEAD:package.json']);console.log('portable audit passed');`);
  f.put('untracked.txt','must not appear'); f.put('.assessment-cache/private.txt','must not appear');
  git(f.root,['add','scripts']);git(f.root,['commit','-qm','Auditor without evidence']);
  f.put('evidence.json','locked evidence');
  const missing=await auditPackage(f.root,'HEAD',path.join(f.root,'.assessment-cache/package-missing'),{reserveGiB:0});
  assert.equal(missing.status,'failed');
  git(f.root,['add','evidence.json']);
  f.put('evidence.json','unstaged corruption');
  const staged=await auditPackage(f.root,'index',path.join(f.root,'.assessment-cache/package-index'),{reserveGiB:0});
  assert.equal(staged.status,'passed');assert.equal(staged.inputs.source,'index');
  git(f.root,['commit','-qm','Evidence']);
  const committed=await auditPackage(f.root,'HEAD',path.join(f.root,'.assessment-cache/package-head'),{reserveGiB:0});
  assert.equal(committed.status,'passed');assert.equal(committed.inputs.tree,staged.inputs.tree);
});

test('owned local server handles simultaneous assets, rejects an occupied port, and serves fresh bytes',async t=>{
  const f=fixture(t);f.put('index.html','fixture page');f.put('asset.txt','old');
  const server=spawn('python3',[path.join(repo,'scripts/serve-site.py'),'--port','0','--directory',f.root],{stdio:['ignore','pipe','pipe']});
  t.after(()=>server.kill('SIGTERM'));
  const [message]=await once(server.stdout,'data');
  const origin=String(message).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];assert(origin);
  const responses=await Promise.all(Array.from({length:96},async()=>{
    const response=await fetch(`${origin}/asset.txt`);assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');return response.text();
  }));
  assert(responses.every(body=>body==='old'));
  f.put('asset.txt','new');assert.equal(await(await fetch(`${origin}/asset.txt`)).text(),'new');
  const other=spawn('python3',[path.join(repo,'scripts/serve-site.py'),'--port',new URL(origin).port,'--directory',f.root],{stdio:'ignore'});
  const [code]=await once(other,'close');assert.notEqual(code,0);
  server.kill('SIGTERM');await once(server,'close');
});

test('clean export rejects evidence symlinks pointing back outside the package',async t=>{
  const f=fixture(t), outside=fixture(t);
  outside.put('source.json','private bytes');
  fs.symlinkSync(path.join(outside.root,'source.json'),path.join(f.root,'evidence.json'));
  git(f.root,['add','evidence.json']);
  await assert.rejects(auditPackage(f.root,'index',path.join(f.root,'.assessment-cache/symlink'),{reserveGiB:0}),/symlink outside/);
});
