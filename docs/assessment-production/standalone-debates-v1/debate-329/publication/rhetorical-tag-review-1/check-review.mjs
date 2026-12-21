import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
const arg=k=>{const i=process.argv.indexOf(k);assert(i>=0&&process.argv[i+1],k);return process.argv[i+1];};const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));const packet=read(arg('--packet')),dir=path.dirname(fileURLToPath(import.meta.url)),source=read(path.join(dir,'source-packet.json')),catalog=read(path.join(dir,'catalog.json')),out=JSON.parse(fs.readFileSync(0,'utf8'));
assert.equal(arg('--debate'),packet.debateNumber);assert.equal(out.debateNumber,packet.debateNumber);assert.equal(out.debateId,packet.debateId);assert.equal(out.status,'complete-and-schema-valid');const ids=source.moves.map(m=>m.moveId),key=x=>[x.moveId,x.type,x.label].join('|'),wc=s=>String(s??'').trim().split(/\s+/).filter(Boolean).length,definition=x=>catalog.definitions.find(d=>d.type===x.type&&d.label===x.label);
function checkRows(rows){assert(Array.isArray(rows));assert.equal(new Set(rows.map(key)).size,rows.length);for(const r of rows){assert(ids.includes(r.moveId),r.moveId);assert(definition(r),key(r));assert(['accepted','rejected'].includes(r.decision));assert(wc(r.rationale)>=12,key(r)+' rationale');if(r.decision==='accepted')assert(wc(r.context)>=8&&wc(r.context)<=35,key(r)+' context');else assert.equal(r.context,null);}}
if(packet.mode==='blind-review'){
 assert.deepEqual(out.reviewedMoveIds,packet.expectedMoveIds);assert.deepEqual(out.moveReviews.map(m=>m.moveId),ids);assert(out.moveReviews.every(m=>wc(m.rationale)>=20),'Move review depth');checkRows(out.candidateReviews);const accepted=out.candidateReviews.filter(r=>r.decision==='accepted').map(({decision,...r})=>({...r,url:definition(r).url}));assert.deepEqual(out.acceptedTags,accepted);for(const k of ['existingTagsUnavailable','peerReviewUnavailable','scoresUnavailable'])assert.equal(out.isolation[k],true);assert.equal(out.isolation.contaminationDetected,false);
}else{
 assert.equal(packet.mode,'anonymous-adjudication');assert.equal(out.decisions.length,packet.expectedCandidateCount);assert.deepEqual(out.decisions.map(key),packet.candidates.map(key));checkRows(out.decisions);for(const k of ['reviewerIdentitiesUnavailable','scoresUnavailable'])assert.equal(out.isolation[k],true);assert.equal(out.isolation.contaminationDetected,false);
}

assert.equal(packet.debateNumber,source.debateNumber);assert.equal(packet.debateId,source.debateId);
const shape=(obj,fields)=>assert.deepEqual(Object.keys(obj).sort(),fields.split(' ').sort());
if(packet.mode==='anonymous-adjudication'){
  shape(out,'status debateNumber debateId decisions isolation');
  assert.equal(packet.candidates.length,packet.expectedCandidateCount);
  for(const k of ['minItems','maxItems'])assert.equal(packet.outputSchemaBounds.decisions[k],packet.candidates.length);
} else {
  shape(out,'status debateNumber debateId reviewedMoveIds moveReviews candidateReviews acceptedTags isolation');
  assert.deepEqual(packet.expectedMoveIds,ids);
  for(const m of out.moveReviews)shape(m,'moveId rationale')
}
for(const r of out.decisions||out.candidateReviews)shape(r,'moveId type label decision rationale context')

console.log(JSON.stringify({status:'passed-unsaved-rhetorical-mechanics',mode:packet.mode,moves:ids.length,candidates:(out.candidateReviews||out.decisions).length,accepted:(out.acceptedTags||out.decisions.filter(x=>x.decision==='accepted')).length}));
