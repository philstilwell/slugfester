import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {validateStandaloneInventory,sha256} from '../../../../../scripts/lib/assessment-production-standalone-debate-v1.mjs'
import {validateEditorScopedSource} from '../../../../../scripts/lib/assessment-editor-scoped-source.mjs'
// Inline this pure function in a new phase checker before its hash is frozen.
// Return review prompts only. Never rewrite text or infer an assessment.
export function draftReviewHints(phase, candidate, {inventory, lock, events} = {}) {
  const hints = [];
  const rows = phase === 'primary' ? candidate.judgments :
    phase === 'adjudication' ? candidate.resolutions : candidate.moves;
  const byId = new Map(inventory?.moves.map(m => [m.moveId,m]));
  const prompts = new Map(inventory?.moderatorContextAudit?.moves.map(m => [m.moveId,m.moderatorPrompt]));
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
    const size = phase === 'inventory' ? 7 : 10;
    const groups = new Map();
    for (const [i, text] of texts.entries()) {
      const w = words(text ?? '').map(s => /^\d+$/.test(s) ? '#' : s);
      for (let j = 0; j + size <= w.length; j++) {
        const phrase = w.slice(j, j + size).join(' ');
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
    // These are navigation aids. A lead never identifies every clause in a caption.
    if (inventory && lock && events) {
      const spans = [], quotes = [];
      for (const row of rows) {
        const {moveId,speaker} = row;
        const {startEvent:a,endEvent:b,excerpt} = byId.get(moveId).sourceSpan;
        const inside = lock.retainedIntervals.filter(t => t.startEvent<=b && t.endEvent>=a && t.lead!==speaker)
          .map(t => [Math.max(a,t.startEvent),Math.min(b,t.endEvent),t.lead]);
        const prior = events[a-1]?.text ?? '';
        const tail = events[b]?.text ?? '';
        const risks = {};
        if (inside.length) risks.otherLeads = inside;
        if (excerpt.length>2200) risks.characters = excerpt.length;
        if (/\b(?:no|not|never|unless|only if|if|[a-z]+n['’]t)\b(?:\s+\S+){0,3}\s*[.?!,]*$/iu.test(prior.trim()))
          risks.checkPrior = [a-1,prior.slice(-70)];
        const nextLead = lock.retainedIntervals.some(t=>t.startEvent===b+1 && t.lead!==speaker);
        const sharedTail = nextLead && /^(?:\S+\s+){1,4}(?:yes|no|well|right|okay|i['’]m)\b/iu.test(events[b+1]?.text ?? '');
        if (events[b+1] && (sharedTail || /\b(?:an?|the|to|if|and|but|because|that|would|of|for|with|is|was|in|on|this|their|his|her|my|our)\s*$/iu.test(tail)))
          risks.checkContinuation = [b,tail.slice(-45),events[b+1].text.slice(0,55)];
        if (Object.keys(risks).length) spans.push({moveId,events:[a,b],...risks});
        for (const quote of row.quoteEligibleExactSpans) {
          const context = events.slice(Math.max(0,a-1),b+2).map(e=>e.text).join(' ').replace(/\s+/gu,' ');
          const index = context.indexOf(quote);
          const item = {moveId,quote};
          if (index<0 || context.indexOf(quote,index+1)>=0) item.checkExactLocation=true;
          else {
            item.before=context.slice(0,index).trim().split(' ').slice(-7).join(' ');
            item.after=context.slice(index+quote.length).trim().split(' ').slice(0,7).join(' ');
          }
          quotes.push(item);
        }
      }
      if (spans.length) hints.push({field:'sourceSpan',why:'Check each voice change, omitted qualifier, cutoff or long passage against the clause notes.',spans});
      if (quotes.length) hints.push({field:'quoteEligibleExactSpans',why:'Check complete thoughts and ownership. Neighbouring captions may change speaker.',quotes});
    }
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
  } else if (phase === 'primary' || phase === 'adjudication') {
    // Restrict the search to reasons, never the transcript or the other pass.
    const risks = [];
    const reason = (id,field,value) => {
      if (typeof value !== 'string') return;
      const source = value.match(/\b(?:brevity|time (?:limit|constraint)s?|brief (?:answer|reply|response)|short (?:answer|reply|response)|cut (?:off|short)|(?:no|little) (?:opportunity|time) to (?:reply|respond)|(?:unclear|missing|garbled|uncertain|corrected) (?:words?|audio|names?|summary|phrasing|language|wording)|garbled|captions?|transcripts?|transcription|restarts?|(?:phone |device )?(?:alerts?|chatter)|cross[- ]?talk|inaudible|excluded|excluding|mapped out|speaker (?:mapping|assignment))\b/iu);
      if (source) risks.push({id,field,match:source[0]});
    };
    if (phase==='primary') {
      for (const key of Object.keys(rows[0]?.dimensions || {})) {
        repeated(key, rows.map(row => row.dimensions[key].rationale));
      }
      for (const row of rows) {
        for (const [key,d] of Object.entries(row.dimensions)) reason(row.moveId,key,d.rationale);
        reason(row.moveId,'confidence',row.confidenceRationale);
      }
      for (const [side,adjustment] of Object.entries(candidate.burdenCompletionAdjustment ?? {}))
        reason(side,'burden',adjustment.rationale);
    } else {
      for (const row of rows) reason(row.disputeId,'resolution',row.rationale);
    }
    if (risks.length) hints.push({field:phase==='primary'?'dimensions':'resolutions',
      why:'Recheck the decision itself, confidence, burden and reply opportunity. Source cleanup and interruptions carry no credit or penalty.',
      ...(phase==='primary'?{moveIds:[...new Set(risks.filter(r=>r.field!=='burden').map(r=>r.id))]}:{}),risks});
  } else if (phase === 'publication') {
    if (inventory) {
      // Look up provenance by ID, even when neighbouring cards are from different rounds.
      const normalize = w => w.length>5 ? w.replace(/(?<!s)s$/,'') : w;
      const terms = text => new Set(words(text).filter(w=>w.length>=5).map(normalize));
      const owners = new Map(), local = new Map(), named = new Set();
      for (const m of byId.values()) {
        const basis = [m.claim,m.warrant,m.inference].join(' ');
        const excerpt = m.sourceSpan.excerpt.toLowerCase();
        const joined = excerpt.replace(/\s+/gu,'');
        local.set(m.moveId,terms([basis,excerpt,prompts.get(m.moveId)?.summary].join(' ')));
        for (const name of basis.matchAll(/\s(\p{Lu}\p{Ll}{4,})\b/gu)) named.add(normalize(name[1].toLowerCase()));
        for (const term of terms(basis)) {
          if (!joined.includes(term)) continue;
          if (!owners.has(term)) owners.set(term,new Set());
          owners.get(term).add(m.moveId);
        }
      }
      const descriptions = rows.map(m=>terms(m.words+' '+m.critique.split('Main limitation:')[0]));
      const examples = [];
      for (const [i,row] of rows.entries()) {
        const m = byId.get(row.moveId);
        const linked = [m.moveId,...m.respondsToIds];
        const related = new Map();
        for (const term of descriptions[i]) {
          if (owners.get(term)?.size!==1 || linked.some(id=>local.get(id).has(term)) ||
              descriptions.filter(s=>s.has(term)).length>2) continue;
          const [other] = owners.get(term);
          if (!related.has(other)) related.set(other,[]);
          related.get(other).push(term);
        }
        for (const [other,terms] of related) {
          if (terms.length>=2 || terms.some(t=>named.has(t)))
            examples.push({moveId:m.moveId,terms,compareWith:other});
        }
      }
      if (examples.length) hints.push({field:'examples',why:'Another passage contains these terms. Verify the example here before attributing it.',examples});
      add('moderatorPrompt','Trace the outside premise separately from the reply. Check who asked the question.',
        matches(m=>prompts.get(m.moveId) && /\b(?:answers?|responds?|response|asked|objection|challenge|replies|reply|comparison|premise)\b/iu.test(m.words+' '+m.critique.split('Main limitation:')[0])
          && !/\b(?:audience|viewer|questioner|host|moderator|caller|listener)\b/iu.test(m.words+' '+m.critique)));
      add('ownership','Check the owner of each demand or objection and whether a cited concession came before the reply.',
        matches(m=>/\b(?:had (?:already |independently )?(?:allowed|granted|conceded|acknowledged|admitted|accepted)|\p{Lu}[\p{L}-]+['’]s (?:demand|requirement|objection|test|challenge) (?:for|to|that|of|about))\b/u.test(m.words+' '+m.critique)));
    }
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
    add('words or critique', 'Check punctuation, articles and possible instructions left in the prose.',
      matches(row => [row.words,row.critique].some(t=>/;|\ba [aeio][a-z]{3,}\b|\b(?:rewrite|rephrase|insert here|replace this|edit this)\b/iu.test(t))));
  } else {
    throw new Error('Expected inventory, primary, adjudication or publication.');
  }
  return hints;
}

const load=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const number=process.argv[process.argv.indexOf('--debate')+1]
const entry=load('docs/assessment-production/standalone-debates-v1/registry.json').debates.find(e=>e.debateNumber===number)
const base=entry.root
assert.equal(path.dirname(fileURLToPath(import.meta.url)),path.resolve(base,'inventory'))
const auth=load(base+'/authorization.json'),id=auth.identity,lock=load(base+'/source/source-lock.json'),man=load(base+'/manifest.json')
for(const k of ['debateId','videoId','debateNumber'])assert.equal(id[k],entry[k])
const file=man.sourceLocks.events
const bytes=fs.readFileSync(file.path);assert.equal(sha256(bytes),file.sha256)
const events=JSON.parse(bytes),p=load(0)
assert.deepEqual(Object.keys(p).sort(),['motion','routes','sections','moves','coverageAudit','speakerAttributionReview','selectionBalanceAudit','publicationCapacityAudit','moderatorContextAudit'].sort())
assert.equal(p.motion,id.motion)
const moves=p.moves.map(({startEvent:a,endEvent:b,...m})=>{
 assert(Number.isInteger(a)&&Number.isInteger(b)&&events[a]&&events[b]&&a<=b,m.moveId)
 const sourceSpan={startEvent:a,endEvent:b,startMs:events[a].startMs,endMs:events[b].startMs+events[b].durationMs,excerpt:events.slice(a,b+1).map(x=>x.text).join(' ').replace(/\s+/g,' ').trim()}
 assert.equal(id[m.side].speaker,m.speaker)
 assert(m.sourceSpanSelectionRationale?.length>=(sourceSpan.excerpt.length>2200?100:40),m.moveId)
 const owned=lock.retainedIntervals.filter(t=>t.lead===m.speaker&&t.startEvent<=b&&t.endEvent>=a)
 assert(owned.some(t=>t.startEvent<=a)&&owned.some(t=>t.endEvent>=b),'Check both endpoints '+m.moveId)
 assert(!lock.excludedIntervals.some(t=>t.startEvent<=b&&t.endEvent>=a),'Excluded passage '+m.moveId)
 const restricted=new Set(lock.sourceRestrictions.noQuoteEvents)
 assert(m.quoteEligibleExactSpans.length<=2)
 for(const q of m.quoteEligibleExactSpans)assert(owned.some(t=>{
   const start=Math.max(t.startEvent,a)
   return events.slice(start,Math.min(t.endEvent,b)+1).map((x,j)=>restricted.has(j+start)?'\u0000':x.text).join(' ').replace(/\s+/g,' ').includes(q)
 }),'Quote crosses a restricted boundary '+m.moveId)
 const bridge=p.routes.find(r=>r.side===m.side).bridges.find(z=>z.bridgeId===m.burdenContact.bridgeId)
 assert(bridge&&bridge.tier===m.burdenContact.tier,'Burden '+m.moveId)
 assert.deepEqual([...new Set(m.responseComponents.map(x=>x.targetMoveId))].sort(),[...m.respondsToIds].sort())
 return {...m,sourceSpan}
})
const inventory={schemaVersion:man.inventoryControls.schemaVersion,protocolId:auth.protocolId,status:'complete-and-frozen',debateNumber:number,debateId:entry.debateId,assessmentModel:auth.execution.recordedDisplayModel,reasoningEffort:auth.execution.reasoningEffort,assessedDebateWindowMs:lock.participants.assessedDebateWindowMs,editorApprovedScope:id.editorApprovedScope,...p,moves,audit:{calculatedTotalsAbsent:true,completeTranscriptReviewed:true,allSpansSourceExact:true}}
for(const s of ['pro','con'])assert(moves.some(m=>m.side===s&&m.quoteEligibleExactSpans.length))
validateEditorScopedSource({authorization:auth,sourceLock:lock,inventory})
const result=validateStandaloneInventory(inventory,events)
console.log(JSON.stringify({status:'passed-unsaved-inventory-mechanics',result,reviewHints:draftReviewHints('inventory',p,{inventory,lock,events}),audioTriggers:moves.filter(m=>m.attributionConfidence!=='high').map(m=>({moveId:m.moveId,reason:m.audioVerificationReason}))},null,2))
