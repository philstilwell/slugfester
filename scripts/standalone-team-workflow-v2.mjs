import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseArgs} from 'node:util';
import {openTeamV2Run,prepareTeamV2Phase,inventoryPaths,validateTeamV2Worker,validateTeamV2Inventory,validateInventoryAuditSubmission,verifyTeamV2Source} from './lib/standalone-team-v2-core.mjs';
import {status,json,writeOnce,timingEvent,inside} from './lib/standalone-workflow.mjs';
const {values:a,positionals}=parseArgs({allowPositionals:true,options:Object.fromEntries(['debate','phase','stage','cycle','input','date','source-note-file','origin','output','prefix'].map(k=>[k,{type:'string'}]).concat([['dry-run',{type:'boolean'}],['repository-only',{type:'boolean'}]]))});
const command=positionals[0];
try {
  const run=openTeamV2Run(a.debate,process.cwd(),{writable:['prepare','stage'].includes(command)&&!a['dry-run']&&a.stage!=='audit'});
  let result;
  if(command==='status')result=status(run);
  else if(command==='browser'){const {prepareTeamV2BrowserReplay}=await import('./lib/standalone-team-publication-check-v2.mjs');result=await prepareTeamV2BrowserReplay(run,a);}
  else if(command==='graph'){const {reconcileGraph}=await import('./lib/standalone-publication-check.mjs');result=await reconcileGraph(run);}
  else if(command==='prepare'){
    if(['publication','content-parity'].includes(a.phase)){const {prepareTeamV2LaterPlan}=await import('./lib/standalone-team-v2-parity-plan.mjs');result=prepareTeamV2LaterPlan(run,a.phase,{dryRun:a['dry-run']});}
    else if(['rhetorical','rhetorical-adjudication'].includes(a.phase)){const {prepareTeamV2RhetoricalPlan}=await import('./lib/standalone-team-v2-rhetorical-plan.mjs');result=prepareTeamV2RhetoricalPlan(run,a.phase,{dryRun:a['dry-run']});}
    else result=prepareTeamV2Phase(run,a.phase,{dryRun:a['dry-run']});
  }
  else if(command==='stage'){
    const cycle=Number(a.cycle??1),p=inventoryPaths(cycle);
    assert(a.stage);const attempt=run.local(`workflow/stages/team-v2-${a.stage}${a.stage==='inventory-audit-packet'?`-${cycle}`:''}-attempt.json`),id=`team-v2-${a.stage}${a.stage==='inventory-audit-packet'?`-${cycle}`:''}`;
    if(a.stage!=='audit'){writeOnce(run.root,attempt,json({stage:a.stage,startedAt:new Date().toISOString(),automaticRetry:false}));timingEvent(run,{stage:a.stage,kind:'active',event:'start',id});}
    try {
      if(a.stage==='source-supplement') {
        assert(a.input?.startsWith(run.base+'/'),'Source supplement must belong to this run');
        assert(!fs.existsSync(inside(run.root,run.local('inventory/execution-plan.json'))),'Source supplements freeze before inventory preparation');
        result=run.put('source/supplement-locks.json',{status:'frozen-before-inventory',debateId:run.entry.debateId,inputs:[run.rec(a.input)]});
      } else if(a.stage==='inventory-audit-packet') {
        const author=validateTeamV2Worker(run,p.folder),inventory=author.output;validateTeamV2Inventory(run,inventory);const locks=verifyTeamV2Source(run);
        let priorCycle=null;
        if(cycle===2){
          const prior=validateTeamV2Worker(run,'inventory/audit-1'),initial=validateTeamV2Worker(run,'inventory');assert.equal(prior.output.status,'rejected-inventory-preserved');assert.equal(new Set([initial.agentPath,prior.agentPath,author.agentPath]).size,3,'Correction must use a fresh independent worker');
          const priorPacketRecord=run.rec(run.local('inventory/audit-1/packet.json')),priorPacket=run.read(priorPacketRecord.path),contractRecord=run.rec(run.local('inventory/correction-1/contract.json')),contract=run.read(contractRecord.path);
          assert(prior.plan.sourceInputs.some(lock=>lock.path===priorPacketRecord.path&&lock.sha256===priorPacketRecord.sha256&&lock.bytes===priorPacketRecord.bytes),'Prior audit packet must be an authenticated input');
          assert.deepEqual(contract.priorInventory,initial.outputRecord);assert.deepEqual(contract.priorAudit,prior.outputRecord);assert.deepEqual(contract.priorAuditPacket,priorPacketRecord);assert.deepEqual(contract.preAuditSourceReview,priorPacket.preAuditSourceReview??null);
          if(contract.supplementalSourceReview){const supplement=contract.supplementalSourceReview;assert(supplement.record.path.startsWith(run.base+'/'));run.check(supplement.record);assert.deepEqual(run.read(supplement.record.path),supplement.review);assert.deepEqual(supplement.review.priorInventory,initial.outputRecord);}
          if(priorPacket.preAuditSourceReview){const previous=priorPacket.preAuditSourceReview;assert(a.input,'An explicitly updated audio/source review is required for a corrected inventory');assert.notEqual(a.input,previous.record.path,'Keep the prior audio/source review immutable; provide a new updated review');run.check(previous.record);assert.deepEqual(run.read(previous.record.path),previous.review);}
          priorCycle={inventory:{record:initial.outputRecord,inventory:initial.output},audit:{record:prior.outputRecord,audit:prior.output},auditPacket:{record:priorPacketRecord,packet:priorPacket},correctionContract:{record:contractRecord,contract}};
        }
        const sourceReview=a.input?(()=>{assert(a.input.startsWith(run.base+'/'),'Pre-audit source review must belong to this run');return {record:run.rec(a.input),review:run.read(a.input)};})():null;
        if(cycle===2&&sourceReview)assert.deepEqual(sourceReview.review.inventory,author.outputRecord,'Updated source review must bind to the exact corrected inventory file record');
        result=run.put(`${p.auditFolder}/packet.json`,{status:'frozen-independent-inventory-audit-packet',debateNumber:run.entry.debateNumber,debateId:run.entry.debateId,inventory:author.outputRecord,inventorySha256:author.outputRecord.sha256,sourceLocks:{transcriptSha256:locks.transcriptLock.sha256,eventsSha256:locks.eventsLock.sha256},cycle,priorAudit:cycle===2?run.rec(run.local('inventory/audit-1/output.json')):null,priorCycle,preAuditSourceReview:sourceReview,instructions:'Independently audit the complete source and selected inventory, including every embedded preAuditSourceReview finding, speaker verification, wording qualification, handoff and unresolved source issue. An actual unresolved material audio/source issue blocks acceptance; never treat a successful transcription response as completed attribution verification. Accepted output follows the existing schema, with actual correctionHistory only. For an unresolved blocking/material finding preserve a rejection: schemaVersion 2.0-team-inventory-rejection, status rejected-inventory-preserved, verdict reject, approvedForScoring false, with the same identity/model/reviewerRole/sourceLocks/isolation/audit claims and actual unresolved findings. Do not invent a historical exception or mark a real defect resolved. On a re-audit, independently compare the complete priorCycle inventory, genuine failed audit and correction contract with the corrected inventory and explicitly updated source review; check every original required finding and necessary structural dependent. Prior audio verification applies only to its original spans, not newly selected material. Do not reuse the prior auditor\'s conclusions blindly.'});
      } else if(a.stage==='inventory-correction-contract') {
        const prior=validateTeamV2Worker(run,'inventory/audit-1'),inventory=run.read(run.local('inventory/inventory.json'));validateInventoryAuditSubmission(run,prior.output,inventory,run.rec(run.local('inventory/inventory.json')));assert.equal(prior.output.status,'rejected-inventory-preserved');
        const priorAuditPacket=run.rec(run.local('inventory/audit-1/packet.json')),packet=run.read(priorAuditPacket.path);
        assert(prior.plan.sourceInputs.some(lock=>lock.path===priorAuditPacket.path&&lock.sha256===priorAuditPacket.sha256&&lock.bytes===priorAuditPacket.bytes),'Prior audit packet must be an authenticated input');
        const preAuditSourceReview=packet.preAuditSourceReview??null;
        if(preAuditSourceReview){assert(preAuditSourceReview.record.path.startsWith(run.base+'/'),'Prior source review must belong to this run');run.check(preAuditSourceReview.record);assert.deepEqual(run.read(preAuditSourceReview.record.path),preAuditSourceReview.review,'Prior source review must retain its complete exact contents');}
        const priorInventory=run.rec(run.local('inventory/inventory.json'));
        const supplementalSourceReview=a.input?(()=>{assert(a.input.startsWith(run.base+'/'),'Supplemental source review must belong to this run');assert.notEqual(a.input,preAuditSourceReview?.record.path,'Preserve the prior source review; supply supplemental evidence in a new file');const value={record:run.rec(a.input),review:run.read(a.input)};assert.deepEqual(value.review.priorInventory,priorInventory,'Supplemental source review must bind to the exact prior inventory file record');return value;})():null;
        result=run.put('inventory/correction-1/contract.json',{status:'frozen-one-bounded-correction',priorInventory,priorAudit:prior.outputRecord,priorAuditPacket,preAuditSourceReview,supplementalSourceReview,allowedFindingIds:prior.output.findings.filter(f=>f.correctionRequired).map(f=>f.findingId),attempts:1,retries:0,instructions:'Read the complete preAuditSourceReview and any supplementalSourceReview, including every confirmed or unresolved selected-audio finding, speaker handoff, wording qualification and source restriction. Supplemental source evidence adds context for the genuine rejected findings; it never expands allowedFindingIds or grants another correction attempt. Correct only the documented failed inventory findings and their necessary structural dependents. Prior audio verification applies only to its original source spans; do not infer verification of changed selections or invent resolution of an unresolved source issue. Preserve the original candidate and failed audit. Add an explicit correction record in the later audit. A second failed audit stops the run.'});
      } else {
        const {runTeamV2Stage}=await import('./lib/standalone-team-v2-pipeline.mjs');result=await runTeamV2Stage(run,a.stage,{...a,cycle});
      }
      if(a.stage!=='audit')run.put(`workflow/stages/${id}-result.json`,{status:'passed',result,completedAt:new Date().toISOString()});
    } catch(error){if(a.stage!=='audit')run.put(`workflow/stages/${id}-result.json`,{status:'failed-preserved',error:error.message,completedAt:new Date().toISOString()});throw error;}
    finally{if(a.stage!=='audit')timingEvent(run,{stage:a.stage,kind:'active',event:'stop',id});}
  } else throw Error('Use status, prepare --phase PHASE, or stage --stage STAGE. Read, authenticate and handoff use scripts/standalone-workflow.mjs unchanged.');
  console.log(JSON.stringify(result,null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
