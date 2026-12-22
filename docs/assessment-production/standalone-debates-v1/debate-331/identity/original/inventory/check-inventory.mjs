import assert from 'node:assert/strict';
import {validateEditorScopedSource} from '../../../../../scripts/lib/assessment-editor-scoped-source.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateStandaloneInventory} from '../../../../../scripts/lib/assessment-production-standalone-debate-v1.mjs';

// Inline this pure function in a new phase checker before its hash is frozen.
// Return review prompts only. Never rewrite text or infer an assessment.
export function draftReviewHints(phase, candidate) {
  const hints = [];
  const rows = phase === 'primary' ? candidate.judgments : candidate.moves;
  const add = (field, why, indices, source = rows) => {
    if (!indices.length) return;
    const moveIds = indices.map(i => source[i]?.moveId).filter(Boolean);
    hints.push({field, why, count: indices.length, firstRows: indices.slice(0, 5).map(i => i + 1),
      ...(moveIds.length ? {moveIds} : {}),
      ...(field === 'coverageAudit' ? {intervals: indices.map(i => [source[i].startEvent, source[i].endEvent])} : {})});
  };
  const matches = test => rows.flatMap((row, i) => test(row, i) ? [i] : []);
  const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  // Long shared passages catch templates even when names and labels differ.
  // Thresholds only control what is highlighted for inspection.
  function repeated(field, texts, minimum = Math.max(3, Math.ceil(rows.length / 4))) {
    const groups = new Map();
    for (const [i, text] of texts.entries()) {
      const w = words(text ?? '').map(s => /^\d+$/.test(s) ? '#' : s);
      for (let j = 0; j + 10 <= w.length; j++) {
        const phrase = w.slice(j, j + 10).join(' ');
        if (!groups.has(phrase)) groups.set(phrase, new Set());
        groups.get(phrase).add(i);
      }
    }
    const affected = new Set();
    for (const group of groups.values()) {
      if (group.size >= minimum) {
        for (const i of group) affected.add(i);
      }
    }
    add(field, 'Repeated explanation. Check whether the evidence is specific to each argument.', [...affected]);
  }
  if (phase === 'inventory') {
    repeated('attributionRationale', rows.map(row => row.attributionRationale));
    const ownership = new Map((candidate.moderatorContextAudit?.moves ?? [])
      .map(m => [m.moveId, m.scoredClaimOwnership]));
    for (const [field, get] of [
      ['scoredClaimOwnership', m => ownership.get(m.moveId)],
      ['sourceSpanSelectionRationale', m => m.sourceSpanSelectionRationale],
      ['importanceRationale', m => m.importanceRationale],
      ['burdenContact.rationale', m => m.burdenContact?.rationale],
      ['responseComponents', m => m.responseComponents?.map(r =>
        r.targetMoveId ? r.description?.replaceAll(r.targetMoveId, 'target') : r.description).join(' ')]
    ]) repeated(field, rows.map(get), 3);
    const spans = new Map(rows.map(m => [m.moveId, m.sourceSpan ?? m]));
    const coverage = Array.isArray(candidate.coverageAudit) ? candidate.coverageAudit : [];
    add('coverageAudit', 'Only other intervals are cited. Check the local argument, prompt and answer. Explain genuine repetition or exclusion without adding a move to satisfy this hint.',
      coverage.flatMap((r, i) => Array.isArray(r.selectedMoveIds) && r.selectedMoveIds.length &&
        Number.isInteger(r.startEvent) && Number.isInteger(r.endEvent) &&
        !r.selectedMoveIds.some(id => {
          const span = spans.get(id);
          return span && span.startEvent <= r.endEvent && span.endEvent >= r.startEvent;
        }) ? [i] : []), coverage);
    add('attributionRationale', 'Check quoted wording against the speaker’s actual words.',
      matches(row => row.claim && (row.attributionRationale.includes('“' + row.claim + '”') ||
                                    row.attributionRationale.includes('"' + row.claim + '"'))));
  } else if (phase === 'primary') {
    for (const key of Object.keys(rows[0]?.dimensions || {})) {
      repeated(key, rows.map(row => row.dimensions[key].rationale));
    }
    add('dimensions', 'Check whether the speaker had a fair opportunity. A time limit, short turn or missing audio cannot itself reduce credit.',
      matches(row => Object.values(row.dimensions).some(d =>
        /\b(?:brevity|time (?:limit|constraint)s?|brief (?:answer|reply|response)|short (?:answer|reply|response)|cut (?:off|short)|(?:no|little) (?:opportunity|time) to (?:reply|respond)|(?:unclear|missing|garbled) (?:words|audio|captions?|transcript))\b/iu.test(d.rationale))));
  } else if (phase === 'publication') {
    // Rotating stock clauses can pass whole-critique frequency and length checks.
    // Compare distinct moves, including the end of each sentence before the next heading.
    const tails = new Map();
    for (const [i, m] of rows.entries()) {
      const parts = m.critique.split(/(?:Main strength|Main limitation|What remains to be shown|Why this score):/u);
      for (const part of parts) {
        const w = words(part.replace(/\b\d{1,3}\/100\b/g, ''));
        if (w.length < 7) continue;
        const tail = w.slice(-7).join(' ');
        if (!tails.has(tail)) tails.set(tail, new Set());
        tails.get(tail).add(i);
      }
    }
    const boilerplate = new Set();
    for (const group of tails.values()) if (group.size >= 3) for (const i of group) boilerplate.add(i);
    add('critique', 'A sentence closing recurs on at least three cards. Check for rotated filler, unsupported burdens and automatic lengthening.', [...boilerplate].sort((a,b) => a-b));
    repeated('critique', rows.map(m => m.critique), 3);
    const endings = matches(row => /\b(?:earn(?:s|ing)?|merit(?:s|ing)?|warrant(?:s|ing)?|justif(?:ies|ying)|support(?:s|ing)?|receiv(?:es|ing))\s+(?:an?\s+)?\d{1,3}\/100[.!?]?\s*$/iu.test(row.critique));
    if (endings.length >= Math.max(3, Math.ceil(rows.length / 3))) {
      add('critique', 'Similar score endings. Explain what the evidence establishes and why the limitation matters.', endings);
    }
    add('words or critique', 'Check a repeated word in context.',
      matches(row => [row.words, row.critique].some(t => /\b([a-z]+)\s+\1\b/iu.test(t))));
  } else {
    throw new Error('Expected inventory, primary or publication.');
  }
  return hints;
}

const base=path.dirname(path.dirname(fileURLToPath(import.meta.url))),root=process.cwd(),read=p=>JSON.parse(fs.readFileSync(p));
const auth=read(path.join(base,'authorization.json')),lock=read(path.join(base,'source/source-lock.json')),id=auth.identity;
assert.equal(process.argv[process.argv.indexOf('--debate')+1],id.debateNumber);
const entry=read('docs/assessment-production/standalone-debates-v1/registry.json').debates.find(x=>x.debateNumber===id.debateNumber);
assert.equal(path.resolve(entry.root),base);assert.equal(entry.debateId,id.debateId);assert.equal(entry.videoId,id.videoId);
const e=read(path.join(root,'.assessment-cache/captions',id.videoId,'events.json')),p=JSON.parse(fs.readFileSync(0,'utf8'));
assert.deepEqual(Object.keys(p).sort(),['motion','routes','sections','moves','coverageAudit','speakerAttributionReview','selectionBalanceAudit','publicationCapacityAudit','moderatorContextAudit'].sort());assert.equal(p.motion,id.motion);
const inv={schemaVersion:'1.2-standalone-score-blind-inventory',protocolId:auth.protocolId,status:'complete-and-frozen',debateNumber:id.debateNumber,debateId:id.debateId,assessmentModel:auth.execution.recordedDisplayModel,reasoningEffort:auth.execution.reasoningEffort,assessedDebateWindowMs:lock.participants.assessedDebateWindowMs,...p,audit:{calculatedTotalsAbsent:true,completeTranscriptReviewed:true,allSpansSourceExact:true},moves:p.moves.map(m=>{const {startEvent,endEvent,...rest}=m;assert(Number.isInteger(startEvent)&&Number.isInteger(endEvent)&&e[startEvent]&&e[endEvent]);return {...rest,sourceSpan:{startEvent,endEvent,startMs:e[startEvent].startMs,endMs:e[endEvent].startMs+e[endEvent].durationMs,excerpt:e.slice(startEvent,endEvent+1).map(x=>x.text).join(' ').replace(/\s+/g,' ').trim()}}})};
inv.editorApprovedScope=id.editorApprovedScope;validateEditorScopedSource({authorization:auth,sourceLock:lock,inventory:inv});
for(const m of inv.moves){assert(lock.retainedIntervals.some(t=>t.lead===m.speaker&&t.startEvent<=m.sourceSpan.startEvent&&t.endEvent>=m.sourceSpan.startEvent)&&lock.retainedIntervals.some(t=>t.lead===m.speaker&&t.startEvent<=m.sourceSpan.endEvent&&t.endEvent>=m.sourceSpan.endEvent),'Check voice boundaries for '+m.moveId);assert.equal(m.speaker,id[m.side].speaker);assert(m.sourceSpan.startMs>=inv.assessedDebateWindowMs.start&&m.sourceSpan.endMs<=inv.assessedDebateWindowMs.end);for(const x of lock.excludedIntervals)assert(!(m.sourceSpan.startEvent<=x.endEvent&&m.sourceSpan.endEvent>=x.startEvent),'Excluded source overlap: '+m.moveId);assert(p.routes.find(x=>x.side===m.side).bridges.some(x=>x.bridgeId===m.burdenContact.bridgeId));assert.deepEqual([...new Set(m.responseComponents.map(x=>x.targetMoveId))].sort(),[...m.respondsToIds].sort());assert(m.sourceSpanSelectionRationale?.length>=40);if(m.sourceSpan.excerpt.length>2200)assert(m.sourceSpanSelectionRationale.length>=100);}
for (const m of inv.moves) {
  const a=m.sourceSpan.startEvent,b=m.sourceSpan.endEvent;
  const turns=lock.retainedIntervals.filter(t=>t.startEvent<=b&&t.endEvent>=a);
  for(const q of m.quoteEligibleExactSpans){
    assert(turns.some(t=>t.lead===m.speaker&&e.slice(Math.max(t.startEvent,a),Math.min(b,t.endEvent)+1).map((v,i)=>[80, 81, 82, 83, 84, 107, 108, 111, 112, 140, 212, 217, 224, 281, 370, 371, 374, 379, 415, 428, 490, 491, 492, 527, 618, 729, 745, 785, 820, 826, 827, 849, 855, 870, 871, 872, 873, 898, 927, 933, 951, 1013, 1026, 1033, 1036, 1039, 1055, 1090, 1118, 1121, 1137, 1141, 1142, 1152, 1153, 1159, 1171, 1184, 1212, 1216, 1249, 1250, 1268, 1279, 1289, 1330, 1356, 1360, 1361, 1362, 1365, 1441, 1455, 1488, 1489, 1493, 1503, 1504, 1506, 1507, 1508, 1509, 1558, 1559, 1595, 1629, 1734, 1735, 1736, 1873, 1881, 1912].includes(i+Math.max(t.startEvent,a))?' [inauditable caption] ':v.text).join(' ').replace(/\s+/g,' ').includes(q)), 'Require an exact quotation entirely in the assigned voice, excluding mixed or uncertain captions.');
  }
}
for(const side of ['pro','con'])assert(inv.moves.some(m=>m.side===side&&m.quoteEligibleExactSpans.length));
console.log(JSON.stringify({status:'passed-unsaved-inventory-mechanics',result:validateStandaloneInventory(inv,e),reviewHints:draftReviewHints('inventory',p),audioTriggers:inv.moves.filter(m=>m.attributionConfidence!=='high').map(m=>({moveId:m.moveId,reason:m.audioVerificationReason}))},null,2));
