#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {REGISTRY, SUITES, intake, doctor, linkLocalTools, cleanLocalTools, runChecks, auditPackage} from './lib/standalone-release.mjs';

const {values:a, positionals:[command]} = parseArgs({allowPositionals:true, options:Object.fromEntries(
  ['url','from','receipt','suite','source','output'].map(name => [name,{type:'string'}]))});
const root = process.cwd();
try {
  let result;
  if (command === 'intake') {
    const {publishedDebates} = await import(pathToFileURL(path.join(root,'src/data/debates.js')));
    result = intake(a.url, publishedDebates, JSON.parse(fs.readFileSync(REGISTRY,'utf8')));
    if (result.status === 'registry-catalogue-conflict') process.exitCode = 1;
  } else if (command === 'doctor') {
    result = doctor(root);
    if (a.output) {
      fs.mkdirSync(path.dirname(path.resolve(a.output)), {recursive:true});
      fs.writeFileSync(a.output, `${JSON.stringify(result,null,2)}\n`, {flag:'wx'});
      result = {...result, report:path.resolve(a.output), checks:result.checks.map(check => check.files
        ? {name:check.name, status:check.status, missingFiles:check.files.length} : check)};
    }
  }
  else if (command === 'link-local') {
    assert(a.from && a.receipt, 'Require --from EXISTING_CHECKOUT --receipt PATH');
    const receipt = linkLocalTools(root, a.from, path.resolve(a.receipt));
    result = {status:receipt.status, links:receipt.links.length, receipt:path.resolve(a.receipt)};
  } else if (command === 'clean-local') {
    assert(a.receipt, 'Require --receipt PATH');
    const receipt = cleanLocalTools(root, path.resolve(a.receipt));
    result = {status:receipt.status, links:receipt.links.length, receipt:path.resolve(a.receipt)};
  } else if (command === 'check') {
    assert(Object.hasOwn(SUITES,a.suite) && a.output, 'Require --suite compatibility|repository|verification|precommit|hosting --output NEW_DIRECTORY');
    if (['repository','verification','precommit'].includes(a.suite)) {
      const readiness = doctor(root);
      if (readiness.status !== 'ready') {console.log(JSON.stringify(readiness,null,2));process.exit(1);}
    }
    const independent = ['compatibility','verification'].includes(a.suite);
    result = await runChecks(root, path.resolve(a.output), SUITES[a.suite], {
      collectFailures:independent, concurrency:independent ? 2 : 1
    });
  } else if (command === 'package') {
    assert(a.source && a.output, 'Require --source index|HEAD --output NEW_DIRECTORY');
    result = await auditPackage(root, a.source, path.resolve(a.output));
  } else {
    assert(!command || command === 'help', 'Unknown command');
    console.log(`Zero-cost debate intake and release tools (no inference, downloads, scoring or publishing):
  intake --url URL                 Return published-no-op, resume, or new source review
  doctor [--output FILE]            Report local prerequisites together; optional saved report
  link-local --from ROOT --receipt PATH   Reuse existing tools/caches through owned links
  clean-local --receipt PATH        Remove only unchanged links in that receipt
  check --suite NAME --output DIR   Save one execution; stop dependent checks on failure
  package --source index|HEAD --output DIR   Audit a clean staged/committed export
Suites: compatibility (two at once), repository, verification (repository + early site preflight),
  precommit (fresh site preflight), hosting (test before build).
Outputs must be new directories. Full logs stay on disk; inspect failures before continuing.
Model availability, source eligibility, editorial review, staging review, and live checks remain required.`);
    process.exit(0);
  }
  // Logs and per-command detail are durable; keep chat output bounded.
  console.log(JSON.stringify(result.results ? {status:result.status, output:path.resolve(a.output),
    elapsedSeconds:result.elapsedSeconds, commandsSkipped:result.commandsSkipped,
    results:result.results.map(({command,status,elapsedSeconds,log}) => ({command,status,elapsedSeconds,log}))} : result, null, 2));
  if (['failed','blocked'].includes(result.status)) process.exitCode = 1;
} catch (error) {console.error(error.message);process.exitCode=1;}
