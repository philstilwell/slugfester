import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {inside} from './standalone-workflow.mjs';
import {openTeamV2Run,inventoryPaths,validateTeamV2Worker,validateTeamV2Inventory,verifyTeamV2Source,TEAM_V2_MODEL} from './standalone-team-v2-core.mjs';
import {canonicalJson,sha256,validateMultiSpeakerInventoryAudit,validateMultiSpeakerPrimaryJudgment,validateMultiSpeakerAdjudication,validateMultiSpeakerAudioVerification,extractMultiSpeakerDisagreements,assembleMultiSpeakerFinalLedger,deriveMultiSpeakerScores,deriveMultiSpeakerScoreUncertainty,analyzeMultiSpeakerFormatSensitivity,buildMultiSpeakerPublicationDiagnostics,validateMultiSpeakerScoreStability,MULTI_SPEAKER_PROTOCOL_ID,MULTI_SPEAKER_RUBRIC} from './assessment-production-multi-speaker-approximation-v1.mjs';
import {validateTeamCandidate} from './assessment-standalone-team-publication-v1.mjs';
import {validateTeamV2Publication,checkTeamV2PublicationOutput,runTeamV2PublicationStage} from './standalone-team-v2-publication.mjs';

export const TEAM_V2_ADAPTER_VERSION='2.0-standalone-team-site-ledger-adapter';
const canonicalHash=value=>sha256(canonicalJson(value));
const distinct=workers=>assert.equal(new Set(workers.map(w=>w.agentPath)).size,workers.length,'Every role must use a fresh mutually isolated worker');
function validatePreAuditSourceReview(run,cycle){const packet=run.read(run.local(`${inventoryPaths(cycle).auditFolder}/packet.json`));if(packet.preAuditSourceReview){const {record,review}=packet.preAuditSourceReview;assert(record.path.startsWith(run.base+'/'));run.check(record);assert.deepEqual(run.read(record.path),review);}return packet;}
export function acceptTeamV2Inventory(run,cycle=1) {
  const p=inventoryPaths(cycle),author=validateTeamV2Worker(run,p.folder),auditor=validateTeamV2Worker(run,p.auditFolder),inventory=author.output,audit=auditor.output;
  distinct([author,auditor]);validateTeamV2Inventory(run,inventory);const locks=verifyTeamV2Source(run);
  validatePreAuditSourceReview(run,cycle);
  validateMultiSpeakerInventoryAudit(audit,inventory,{expectedInventorySha256:author.outputRecord.sha256,expectedTranscriptSha256:locks.transcriptLock.sha256,expectedEventsSha256:locks.eventsLock.sha256});
  assert.equal(audit.approvedForScoring,true);assert.equal(audit.verdict,'accept');assert(!audit.exceptionAuthorization&&!audit.priorAuditHistory,'A new run is not a historical exception');
  const prior=[];
  if(cycle===1)assert.deepEqual(audit.correctionHistory,[],'First audit cannot claim a nonexistent correction');
  else {
    const initial=validateTeamV2Worker(run,'inventory'),rejected=validateTeamV2Worker(run,'inventory/audit-1');distinct([initial,rejected,author,auditor]);
    assert.equal(rejected.output.status,'rejected-inventory-preserved');assert.equal(rejected.output.approvedForScoring,false);assert.equal(rejected.output.inventorySha256,initial.outputRecord.sha256);
    const correction=run.read(run.local('inventory/correction-1/contract.json'));assert.deepEqual(correction.priorInventory,initial.outputRecord);assert.deepEqual(correction.priorAudit,rejected.outputRecord);assert.equal(correction.attempts,1);
    assert.equal(audit.correctionHistory.length,1);assert.equal(audit.correctionHistory[0].priorInventorySha256,initial.outputRecord.sha256);
    const required=rejected.output.findings.filter(f=>f.correctionRequired).map(f=>f.findingId).sort();assert.deepEqual(audit.correctionHistory[0].resolvedFindingIds.toSorted(),required);
    prior.push({inventory:initial.outputRecord,audit:rejected.outputRecord,authorExecution:initial.executionRecord,auditorExecution:rejected.executionRecord,correctionContract:run.rec(run.local('inventory/correction-1/contract.json'))});
  }
  return run.put('inventory/accepted.json',{status:'accepted-independent-inventory-audit',cycle,inventory:author.outputRecord,audit:auditor.outputRecord,authorExecution:author.executionRecord,auditorExecution:auditor.executionRecord,authorIsolation:author.isolation,auditorIsolation:auditor.isolation,prior,manualChanges:0});
}
export function validateTeamV2SourceStage(run,{repositoryOnly=false}={}) {
  assert.equal(run.base,`docs/assessment-production/standalone-debates-v1/debate-${run.entry.debateNumber}`);
  const entries=run.read('docs/assessment-production/standalone-debates-v1/registry.json').debates;for(const key of ['debateNumber','debateId','videoId','root'])assert.equal(new Set(entries.map(e=>e[key])).size,entries.length,`Duplicate registry ${key}`);
  assert.equal(run.entry.videoId,run.authorization.identity.videoId);
  const locks=verifyTeamV2Source(run,{repositoryOnly}),accepted=run.read(run.local('inventory/accepted.json'));assert.equal(accepted.status,'accepted-independent-inventory-audit');assert.equal(accepted.manualChanges,0);
  const p=inventoryPaths(accepted.cycle);assert.equal(accepted.inventory.path,run.local(p.inventory));assert.equal(accepted.audit.path,run.local(p.audit));
  for(const k of ['inventory','audit','authorExecution','auditorExecution','authorIsolation','auditorIsolation'])run.check(accepted[k]);
  const author=validateTeamV2Worker(run,p.folder),auditor=validateTeamV2Worker(run,p.auditFolder);distinct([author,auditor]);assert.deepEqual(accepted.inventory,author.outputRecord);assert.deepEqual(accepted.audit,auditor.outputRecord);
  assert.deepEqual(accepted.authorExecution,author.executionRecord);assert.deepEqual(accepted.auditorExecution,auditor.executionRecord);assert.deepEqual(accepted.authorIsolation,author.isolation);assert.deepEqual(accepted.auditorIsolation,auditor.isolation);
  const inventory=author.output,inventoryAudit=auditor.output,inventoryValidation=validateTeamV2Inventory(run,inventory,{repositoryOnly});
  const auditPacket=validatePreAuditSourceReview(run,accepted.cycle);
  assert(!inventoryAudit.exceptionAuthorization&&!inventoryAudit.priorAuditHistory);
  validateMultiSpeakerInventoryAudit(inventoryAudit,inventory,{expectedInventorySha256:accepted.inventory.sha256,expectedTranscriptSha256:locks.transcriptLock.sha256,expectedEventsSha256:locks.eventsLock.sha256});assert.equal(inventoryAudit.approvedForScoring,true);
  const workers=[author,auditor];
  if(accepted.cycle===1){assert.deepEqual(accepted.prior,[]);assert.deepEqual(inventoryAudit.correctionHistory,[]);}
  else {assert.equal(accepted.prior.length,1);const old=accepted.prior[0];Object.values(old).forEach(run.check);const initial=validateTeamV2Worker(run,'inventory'),rejected=validateTeamV2Worker(run,'inventory/audit-1');workers.push(initial,rejected);distinct(workers);assert.deepEqual(old.inventory,initial.outputRecord);assert.deepEqual(old.audit,rejected.outputRecord);assert.equal(rejected.output.status,'rejected-inventory-preserved');assert.equal(inventoryAudit.correctionHistory.length,1);assert.equal(inventoryAudit.correctionHistory[0].priorInventorySha256,old.inventory.sha256);assert.deepEqual(inventoryAudit.correctionHistory[0].resolvedFindingIds.toSorted(),rejected.output.findings.filter(f=>f.correctionRequired).map(f=>f.findingId).sort());}
  return {...locks,accepted,inventory,inventoryAudit,inventoryValidation,workers,preAuditSourceReview:auditPacket.preAuditSourceReview??null,authorization:run.authorization,manifest:run.manifest};
}
export function validateTeamV2Judgments(run,source) {
  const a=validateTeamV2Worker(run,'judgments/pass-a'),b=validateTeamV2Worker(run,'judgments/pass-b');distinct([...source.workers,a,b]);
  assert.deepEqual(a.plan.allowedInputs,b.plan.allowedInputs);assert.deepEqual(a.plan.sourceInputs,b.plan.sourceInputs);assert.deepEqual(a.plan.packet,b.plan.packet);
  const packet=run.read(run.local('judgments/judgment-packet.json'));assert.deepEqual(packet.inventory,source.accepted.inventory);assert.deepEqual(packet.inventoryAudit,source.accepted.audit);assert.deepEqual(packet.evidence,source.inventory);assert.deepEqual(packet.acceptedAudit,source.inventoryAudit);
  assert.deepEqual(packet.preAuditSourceReview,source.preAuditSourceReview);
  for(const [pass,worker] of [['pass-a',a],['pass-b',b]])validateMultiSpeakerPrimaryJudgment(worker.output,source.inventory,{expectedPass:pass,expectedInventorySha256:source.accepted.inventory.sha256,expectedInventoryAuditSha256:canonicalHash(source.inventoryAudit)});
  return {passA:a.output,passB:b.output,workers:[a,b]};
}
export function validateTeamV2Audio(run,source) {
  const audio=run.read(run.local('audio/audio-verification.json'));validateMultiSpeakerAudioVerification(audio,source.inventory,{expectedInventorySha256:source.accepted.inventory.sha256});
  assert(typeof audio.method==='string'&&audio.method.trim().length>=20);assert.equal(audio.inputRecords?.length,source.inventory.moves.length);audio.inputRecords.forEach(run.check);return audio;
}
function ledgerArgs(source,judgments,disagreements,adjudication,audio){return {inventory:source.inventory,inventorySha256:source.accepted.inventory.sha256,inventoryAudit:source.inventoryAudit,inventoryAuditSha256:canonicalHash(source.inventoryAudit),expectedTranscriptSha256:source.transcriptLock.sha256,expectedEventsSha256:source.eventsLock.sha256,passA:judgments.passA,passASha256:canonicalHash(judgments.passA),passB:judgments.passB,passBSha256:canonicalHash(judgments.passB),disagreements,disagreementsSha256:canonicalHash(disagreements),adjudication,adjudicationSha256:canonicalHash(adjudication),audio,audioSha256:canonicalHash(audio)};}
export function validateTeamV2ResolutionInputs(run,source,judgments) {
  const disagreements=run.read(run.local('disagreements/disagreements.json'));assert.deepEqual(disagreements,extractMultiSpeakerDisagreements({...source,...judgments}));
  const audio=validateTeamV2Audio(run,source),adjudicator=validateTeamV2Worker(run,'adjudication');distinct([...source.workers,...judgments.workers,adjudicator]);
  const packet=run.read(run.local('adjudication/packet.json'));assert.equal(packet.status,'frozen-anonymous-disputes-only');assert.deepEqual(packet.disputes,disagreements.disputes);assert.deepEqual(packet.inventory,source.inventory);assert.deepEqual(packet.audio,run.rec(run.local('audio/audio-verification.json')));
  assert.deepEqual(packet.audioVerification,audio);assert.deepEqual(packet.preAuditSourceReview,source.preAuditSourceReview);
  validateMultiSpeakerAdjudication(adjudicator.output,disagreements);return {disagreements,audio,adjudication:adjudicator.output,worker:adjudicator};
}
export function validateTeamV2Resolved(run,source,judgments) {
  const inputs=validateTeamV2ResolutionInputs(run,source,judgments),finalLedger=run.read(run.local('final-ledger/final-ledger.json'));
  assert.deepEqual(finalLedger,assembleMultiSpeakerFinalLedger(ledgerArgs(source,judgments,inputs.disagreements,inputs.adjudication,inputs.audio)));return {...inputs,finalLedger};
}
export function validateTeamV2SourceEligibility(run,source,judgments,resolved) {
  const reviewPath=run.local('source/source-eligibility-review.json'),review=run.read(reviewPath);
  assert.equal(review.status,'passed-source-eligibility-review');assert.equal(review.debateNumber,run.entry.debateNumber);assert.equal(review.debateId,run.entry.debateId);
  const expected={manifest:run.rec(run.local('manifest.json')),authorization:run.rec(run.local('authorization.json')),inventory:source.accepted.inventory,inventoryAudit:source.accepted.audit,passA:judgments.workers[0].outputRecord,passB:judgments.workers[1].outputRecord,adjudication:resolved.worker.outputRecord,audio:run.rec(run.local('audio/audio-verification.json')),finalLedger:run.rec(run.local('final-ledger/final-ledger.json'))};
  assert.deepEqual(review.reviewedInputs,expected,'Source review must cover the actual final assessment inputs');Object.values(review.reviewedInputs).forEach(run.check);
  assert.deepEqual(review.reviewedMoveIds,source.inventory.moves.map(m=>m.moveId));assert.deepEqual(review.unresolvedAffectedMoveIds,[]);
  for(const key of ['exclusionsRespected','speakerOwnershipPreserved','recognitionErrorsResolved','unscoredMaterialExcluded','bothPassesAndAdjudicationReviewed','finalLedgerReviewed']){assert.equal(review.checks?.[key]?.passed,true,`Source eligibility review missing: ${key}`);assert(typeof review.checks[key].notes==='string'&&review.checks[key].notes.trim().length>=40,`Source-specific notes required: ${key}`);}
  assert(typeof review.notes==='string'&&review.notes.trim().length>=40);return run.rec(reviewPath);
}
export function validateTeamV2Scores(run,source,judgments,resolved) {
  const attestation=run.read(run.local('score-pass/attestation.json'));assert.equal(attestation.status,'single-score-pass-complete');assert.equal(attestation.scorePassOrdinal,1);assert.equal(attestation.manualScoreOverrides,0);assert.equal(attestation.modelAuthoredTotals,0);
  for(const k of ['inputManifest','input','output'])run.check(attestation[k]);attestation.controls.forEach(run.check);
  const input=run.read(attestation.inputManifest.path);assert.equal(input.status,'frozen-before-single-score-pass');assert.equal(input.scorePassOrdinal,1);assert.deepEqual(input.input,attestation.input);assert.deepEqual(input.controls,attestation.controls);assert.equal(attestation.input.path,run.local('final-ledger/final-ledger.json'));
  assert.deepEqual(input.sourceEligibility,attestation.sourceEligibility);run.check(attestation.sourceEligibility);assert.deepEqual(attestation.sourceEligibility,validateTeamV2SourceEligibility(run,source,judgments,resolved));
  const scores=run.read(attestation.output.path);assert.deepEqual(scores,deriveMultiSpeakerScores(resolved.finalLedger));
  const stability=validateMultiSpeakerScoreStability({...source,...judgments,finalScores:scores}),uncertainty=deriveMultiSpeakerScoreUncertainty({...source,...judgments,finalScores:scores}),sensitivity=analyzeMultiSpeakerFormatSensitivity({finalLedger:resolved.finalLedger,finalScores:scores}),diagnostics=buildMultiSpeakerPublicationDiagnostics({finalLedger:resolved.finalLedger,finalScores:scores,uncertainty,sensitivity});
  for(const [name,expected] of Object.entries({stability,uncertainty,sensitivity,diagnostics}))assert.deepEqual(run.read(run.local(`score-pass/${name}.json`)),expected);
  if(sensitivity.formatSensitive){const review=run.read(run.local('score-pass/sensitivity-review.json'));assert.equal(review.approvedForPublication,true);assert.deepEqual(review.sensitivity,run.rec(run.local('score-pass/sensitivity.json')));assert(typeof review.rationale==='string'&&review.rationale.length>=40);}
  return {scores,stability,uncertainty,sensitivity,diagnostics,scorePasses:1};
}
export function checkTeamV2Output(run,phase,candidate,pass) {
  const source=validateTeamV2SourceStage(run);
  if(phase==='primary')return validateMultiSpeakerPrimaryJudgment(candidate,source.inventory,{expectedPass:pass,expectedInventorySha256:source.accepted.inventory.sha256,expectedInventoryAuditSha256:canonicalHash(source.inventoryAudit)});
  const judgments=validateTeamV2Judgments(run,source);
  if(phase==='adjudication'){const audio=validateTeamV2Audio(run,source),disagreements=run.read(run.local('disagreements/disagreements.json'));assert(audio);assert.deepEqual(disagreements,extractMultiSpeakerDisagreements({...source,...judgments}));return validateMultiSpeakerAdjudication(candidate,disagreements);}
  const resolved=validateTeamV2Resolved(run,source,judgments),score=validateTeamV2Scores(run,source,judgments,resolved);
  return checkTeamV2PublicationOutput(run,phase,candidate,{source,judgments,resolved,score},pass);
}
export async function runTeamV2Stage(run,stage,options={}) {
  if(stage==='accept-inventory')return acceptTeamV2Inventory(run,options.cycle??1);
  const source=validateTeamV2SourceStage(run,{repositoryOnly:options['repository-only']});
  if(stage==='judgment-packet')return run.put('judgments/judgment-packet.json',{schemaVersion:'2.0-standalone-team-score-blind-packet',debateNumber:run.entry.debateNumber,debateId:run.entry.debateId,inventory:source.accepted.inventory,inventoryAudit:source.accepted.audit,evidence:source.inventory,acceptedAudit:source.inventoryAudit,preAuditSourceReview:source.preAuditSourceReview,model:TEAM_V2_MODEL,outputContract:{schemaVersion:'1.0-multi-speaker-primary-judgment',protocolId:MULTI_SPEAKER_PROTOCOL_ID,status:'complete-and-schema-valid',reviewerRole:'isolated-score-blind-primary-judge',assessmentModel:TEAM_V2_MODEL.modelLabel,reasoningEffort:TEAM_V2_MODEL.reasoningEffort,inventorySha256:source.accepted.inventory.sha256,inventoryAuditSha256:canonicalHash(source.inventoryAudit)},instructions:'Use the pinned primary schema and rubric. Each pass judges every move once in chronological order, all six dimensions and source-specific rationales. Judge actual speakers and incremental teammate contribution. No totals, winner, legacy evidence, other pass or publication. A defect has one primary home unless it has a distinct additional consequence. Burden adjustments require a distinct unscored consequence; never invent a positive burden for a critical side.'});
  const judgments=validateTeamV2Judgments(run,source);
  if(stage==='disagreements')return run.put('disagreements/disagreements.json',extractMultiSpeakerDisagreements({...source,...judgments}));
  if(stage==='adjudication-packet'){validateTeamV2Audio(run,source);const disagreements=run.read(run.local('disagreements/disagreements.json'));assert.deepEqual(disagreements,extractMultiSpeakerDisagreements({...source,...judgments}));return run.put('adjudication/packet.json',{status:'frozen-anonymous-disputes-only',debateNumber:run.entry.debateNumber,debateId:run.entry.debateId,inventory:source.inventory,audio:run.rec(run.local('audio/audio-verification.json')),audioVerification:run.read(run.local('audio/audio-verification.json')),preAuditSourceReview:source.preAuditSourceReview,disputes:disagreements.disputes,instructions:'Select exactly one existing anonymous option per dispute in packet order. No compromise, new values, totals, winner, primary identities or publication. Assess the prelocked incremental contribution only.',outputContract:{schemaVersion:'1.0-multi-speaker-dispute-adjudication',protocolId:MULTI_SPEAKER_PROTOCOL_ID,status:'complete-and-schema-valid',reviewerRole:'isolated-dispute-only-adjudicator',assessmentModel:TEAM_V2_MODEL.modelLabel,reasoningEffort:TEAM_V2_MODEL.reasoningEffort}});}
  if(stage==='assemble-ledger'){const inputs=validateTeamV2ResolutionInputs(run,source,judgments);return run.put('final-ledger/final-ledger.json',assembleMultiSpeakerFinalLedger(ledgerArgs(source,judgments,inputs.disagreements,inputs.adjudication,inputs.audio)));}
  const resolved=validateTeamV2Resolved(run,source,judgments);
  if(stage==='score-once'){
    assert(!fs.existsSync(inside(run.root,run.local('score-pass/input-manifest.json'))),'A score attempt already exists; never rerun');
    const sourceEligibility=validateTeamV2SourceEligibility(run,source,judgments,resolved);
    const controls=run.manifest.controls.filter(c=>/score|rubric|multi-speaker/.test(c.path));controls.forEach(run.check);const input=run.rec(run.local('final-ledger/final-ledger.json'));
    const inputManifest=run.put('score-pass/input-manifest.json',{status:'frozen-before-single-score-pass',createdAt:new Date().toISOString(),input,controls,sourceEligibility,scorePassOrdinal:1,manualScoreOverrides:0,modelAuthoredTotals:0});
    const scores=deriveMultiSpeakerScores(resolved.finalLedger),output=run.put('score-pass/output.json',scores);run.put('score-pass/attestation.json',{status:'single-score-pass-complete',at:new Date().toISOString(),inputManifest,input,output,controls,sourceEligibility,scorePassOrdinal:1,manualScoreOverrides:0,modelAuthoredTotals:0});
    const uncertainty=deriveMultiSpeakerScoreUncertainty({...source,...judgments,finalScores:scores}),sensitivity=analyzeMultiSpeakerFormatSensitivity({finalLedger:resolved.finalLedger,finalScores:scores});
    run.put('score-pass/uncertainty.json',uncertainty);run.put('score-pass/sensitivity.json',sensitivity);run.put('score-pass/diagnostics.json',buildMultiSpeakerPublicationDiagnostics({finalLedger:resolved.finalLedger,finalScores:scores,uncertainty,sensitivity}));
    const stability=validateMultiSpeakerScoreStability({...source,...judgments,finalScores:scores});run.put('score-pass/stability.json',stability);return {status:'scored-once',scores:output,formatSensitive:sensitivity.formatSensitive};
  }
  const score=validateTeamV2Scores(run,source,judgments,resolved),context={source,judgments,resolved,score};
  if(stage==='audit'){
    assert.equal(run.entry.status,'published-and-frozen');run.check(run.entry.productionLedger);
    const {debates}=await import(pathToFileURL(inside(run.root,'src/data/debates.js')).href),candidate=debates.find(d=>d.number===run.entry.debateNumber&&d.id===run.entry.debateId);assert(candidate,'Published catalogue record is missing');
    const summary=run.read(run.local('validation-summary.json'));assert.equal(summary.status,'passed');assert.equal(summary.debateNumber,run.entry.debateNumber);assert.equal(summary.debateId,run.entry.debateId);assert.equal(summary.workflowProfile,'standalone-team-v2');assert.equal(summary.scorePasses,1);assert.deepEqual(summary.productionLedger,run.entry.productionLedger);
    return validateTeamV2SiteLedgerAdapter({adapter:run.read(run.entry.productionLedger.path),candidate,root:run.root,repositoryOnly:!!options['repository-only']});
  }
  return runTeamV2PublicationStage(run,stage,context,options);
}
export function teamV2EvidencePaths(run) {
  return Object.fromEntries(['authorization.json','manifest.json','source/source-eligibility-review.json','inventory/accepted.json','judgments/judgment-packet.json','judgments/pass-a/execution.json','judgments/pass-b/execution.json','adjudication/execution.json','audio/audio-verification.json','final-ledger/final-ledger.json','score-pass/attestation.json','score-pass/output.json','publication/initial/execution.json','publication/rhetorical-tags/pass-a/execution.json','publication/rhetorical-tags/pass-b/execution.json','publication/rhetorical-tags/adjudication/execution.json','publication/rhetorical-tags/audit.json','publication/output.json','publication/editorial-audit.json','publication/content-parity/execution.json','publication/content-parity-audit.json','rendering/audit.json'].map(p=>[p,run.local(p)]));
}
export function validateTeamV2SiteLedgerAdapter({adapter,candidate,root=process.cwd(),repositoryOnly=true}) {
  const run=openTeamV2Run(candidate.number,root);assert.equal(adapter.schemaVersion,TEAM_V2_ADAPTER_VERSION);assert.equal(adapter.model,TEAM_V2_MODEL.modelLabel);assert.equal(adapter.rubric,MULTI_SPEAKER_RUBRIC);assert.equal(adapter.standalonePostCampaign,true);assert.equal(adapter.campaignBatch,null);assert.equal(adapter.debateNumber,run.entry.debateNumber);assert.equal(adapter.debateId,run.entry.debateId);assert.equal(adapter.audit.scorePasses,1);assert.equal(adapter.audit.manualScoreOverrides,0);assert.equal(adapter.audit.modelAuthoredTotals,0);
  const expected=teamV2EvidencePaths(run);assert.deepEqual(Object.keys(adapter.evidenceLocks),Object.keys(expected));for(const [key,p] of Object.entries(expected)){assert.equal(adapter.evidenceLocks[key].path,p);run.check(adapter.evidenceLocks[key]);}
  const source=validateTeamV2SourceStage(run,{repositoryOnly}),judgments=validateTeamV2Judgments(run,source),resolved=validateTeamV2Resolved(run,source,judgments),score=validateTeamV2Scores(run,source,judgments,resolved);
  assert.deepEqual(adapter.calculated,score.scores);validateTeamCandidate(candidate,source.inventory,score.scores,score.diagnostics);validateTeamV2Publication(run,{source,judgments,resolved,score},{candidate});
  return {status:'passed',debateNumber:candidate.number,mappedMoves:source.inventory.moves.length,repositoryScoreReplayPassed:true};
}
export function validateTeamV2StagingCandidate(candidate,root=process.cwd()) {
  const run=openTeamV2Run(candidate.number,root);assert.notEqual(run.entry.status,'published-and-frozen');const source=validateTeamV2SourceStage(run,{repositoryOnly:true}),judgments=validateTeamV2Judgments(run,source),resolved=validateTeamV2Resolved(run,source,judgments),score=validateTeamV2Scores(run,source,judgments,resolved);
  validateTeamCandidate(candidate,source.inventory,score.scores,score.diagnostics);validateTeamV2Publication(run,{source,judgments,resolved,score},{candidate,staging:true});return {status:'passed-staging-candidate-only',publicationReady:false,mappedMoves:source.inventory.moves.length};
}
