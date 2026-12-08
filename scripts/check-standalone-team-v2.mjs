import fs from 'node:fs';
import {parseArgs} from 'node:util';
import {openTeamV2Run,inventoryPaths,validateTeamV2Inventory,validateInventoryAuditSubmission} from './lib/standalone-team-v2-core.mjs';
const {values:a}=parseArgs({options:{debate:{type:'string'},phase:{type:'string'},pass:{type:'string'}}});
try {
  const run=openTeamV2Run(a.debate),candidate=JSON.parse(fs.readFileSync(0,'utf8'));
  let result;
  if(['inventory','inventory-correction'].includes(a.phase))result=validateTeamV2Inventory(run,candidate);
  else if(['inventory-audit','inventory-reaudit'].includes(a.phase)){
    const p=inventoryPaths(a.phase==='inventory-audit'?1:2),inventory=run.read(run.local(p.inventory));
    result=validateInventoryAuditSubmission(run,candidate,inventory,run.rec(run.local(p.inventory)));
  } else {
    const {checkTeamV2Output}=await import('./lib/standalone-team-v2-pipeline.mjs');
    result=checkTeamV2Output(run,a.phase,candidate,a.pass);
  }
  console.log(JSON.stringify(result));
} catch(error){console.error(error.message);process.exitCode=1;}
