import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {hasStructuredCritique,critiqueLabels} from '../../../../../src/data/critique-format.js';
import {validateStandaloneCandidate} from '../../../../../scripts/lib/assessment-production-standalone-debate-v1.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
const skeleton=read('skeleton.json'), inventory=read('../inventory/inventory.json'), scores=read('../score-pass/output.json'), refs=read('reference-metrics.json');
// Inline this pure function in a new phase checker before its hash is frozen.
// Return review prompts only. Never rewrite text or infer an assessment.
export function draftReviewHints(phase, candidate, {inventory, lock, events, disputes, cautions = []} = {}) {
  const hints = [];
  const rows = phase === 'primary' ? candidate.judgments :
    phase === 'adjudication' ? candidate.resolutions :
    phase === 'rhetorical' ? candidate.candidateReviews :
    phase === 'rhetorical-adjudication' ? candidate.decisions : candidate.moves;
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
  // Search by actual source order, even in a reordered publication packet.
  if (inventory && phase!=='inventory') {
    const terms = text => new Set(words(text ?? '').filter(w=>w.length>=5)
      .map(w=>w.replace(/(?<!s)s$/u,'')));
    const timeline = [];
    const order = [...byId.values()].filter(m=>Number.isInteger(m.sourceSpan?.startEvent))
      .sort((a,b)=>a.sourceSpan.startEvent-b.sourceSpan.startEvent);
    const firstUse = new Map(), local = new Map();
    for (const m of order) {
      const basis = [m.claim,m.inference,m.warrant].join(' ');
      const anchors = terms(basis);
      local.set(m.moveId,terms([m.sourceSpan.excerpt,basis,prompts.get(m.moveId)?.summary,m.speaker].join(' ')));
      for (const w of terms(m.sourceSpan.excerpt))
        if (!firstUse.has(w)) firstUse.set(w,anchors.has(w)?m:null);
    }
    function checkTime(moveId, field, text) {
      const m = byId.get(moveId);
      if (!text || !Number.isInteger(m?.sourceSpan?.endEvent)) return;
      const linked = [moveId,...(m.respondsToIds ?? [])];
      const later = new Map();
      const reply = /\b(?:later|subsequent|anticipat\w*|unanswered|not yet|fails? to (?:answer|engage|address)|ignores?|never (?:addresses|answers)|does not (?:answer|address|engage|reply))\b/iu.test(text);
      const opening = field==='responsiveness' && !m.respondsToIds?.length &&
        /\b(?:objection|rebuttal|challenge|counterexample|criticism)\b/iu.test(text);
      if (!reply && !opening && field!=='words') return;
      for (const w of terms(text)) {
        const next = firstUse.get(w);
        if (!next || next.sourceSpan.startEvent<=m.sourceSpan.endEvent || next.speaker===m.speaker ||
            linked.some(id=>local.get(id)?.has(w))) continue;
        if (!later.has(next)) later.set(next,[]);
        later.get(next).push(w);
      }
      for (const [next,clues] of later) {
        if (clues.length<2 && !(reply && next.respondsToIds?.includes(moveId))) later.delete(next);
      }
      if (opening && reply && !later.size) {
        const next = order.find(n=>n.sourceSpan.startEvent>m.sourceSpan.endEvent && n.respondsToIds?.includes(moveId));
        if (next) later.set(next,[]);
      }
      for (const [next,clues] of later)
        timeline.push({moveId,field,ends:m.sourceSpan.endEvent,compareWith:next.moveId,
          starts:next.sourceSpan.startEvent,terms:clues});
    }
    if (phase==='primary') for (const m of rows) {
      for (const [k,d] of Object.entries(m.dimensions)) checkTime(m.moveId,k,d.rationale);
    } else if (phase==='publication') for (const m of rows) {
      checkTime(m.moveId,'words',m.words);
      checkTime(m.moveId,'critique',m.critique);
    } else if (phase==='adjudication') {
      const ids = new Map((disputes ?? []).map(x=>[x.disputeId,x.moveId]));
      for (const d of rows) checkTime(ids.get(d.disputeId),d.disputeId,d.rationale);
    } else {
      for (const d of [...(candidate.moveReviews??[]),...rows])
        checkTime(d.moveId,d.label??'moveReview',d.rationale);
    }
    if (timeline.length) hints.push({field:'chronology',
      why:'Check later replies or terms against actual speaking order and opportunity to answer. A later clarification may be legitimate.',timeline});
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
      if (quotes.length) hints.push({field:'quoteEligibleExactSpans',why:'Read each selection alone. Identify the claim or question and its referents. Verify the full thought, qualifications and single speaker against adjacent turns before approval.',quotes});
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
    // Account for the whole recording, including intervals where a single selected
    // passage could conceal several different arguments. Gaps are questions only.
    if (events?.length && lock?.retainedIntervals?.length) {
      const gaps = [], boundary = [], stale = [];
      const used = new Set();
      for (const [id,s] of spans) {
        if (!Number.isInteger(s.startEvent) || !Number.isInteger(s.endEvent)) continue;
        for (let i=Math.max(0,s.startEvent); i<=Math.min(events.length-1,s.endEvent); i++) used.add(i);
        const first = events[s.startEvent]?.text ?? '';
        const last = events[s.endEvent]?.text ?? '';
        if (/\b(?:yes|no|well|right|okay|wait|sorry|let me|i mean|you said|i said)\b/iu.test(first+' '+last))
          boundary.push({id,first:first.slice(0,80),last:last.slice(-80)});
      }
      for (const {startEvent:a,endEvent:b,lead} of lock.retainedIntervals) {
        let start=null;
        for (let i=a; i<=b+1; i++) {
          if (i<=b && !used.has(i)) {start??=i;continue;}
          if (start!==null) {
            gaps.push([start,i-1,lead,coverage.flatMap((c,j)=>c.startEvent<i&&c.endEvent>=start?[j+1]:[])]);
            start=null;
          }
        }
      }
      for (const [i,c] of coverage.entries()) {
        const local=rows.filter(m=>{
          const s=spans.get(m.moveId);
          return s.startEvent<=c.endEvent && s.endEvent>=c.startEvent;
        }).map(m=>m.moveId);
        const missing=local.filter(id=>!c.selectedMoveIds?.includes(id));
        const absent=(c.selectedMoveIds??[]).filter(id=>!spans.has(id));
        if (missing.length || absent.length) stale.push({interval:i+1,missing,absent});
      }
      if (gaps.length) hints.push({field:'unselected',why:'Check every remaining range for distinct reasons, objections and replies. Entries give first and last event, interval lead and coverage rows. A lead is not clause ownership. Keep supported exclusions.',gaps});
      if (boundary.length) hints.push({field:'clauseBoundary',why:'Check who spoke the first and last words, including changes within a caption.',boundary});
      if (stale.length) hints.push({field:'coverageLinks',why:'Reconcile coverage rows with the current spans.',stale});
    }
    const boiler = new Map();
    for (const [i,c] of coverage.entries()) {
      const tokens=words(c.rationale??'').map(w=>/^\d+$/u.test(w)?'#':w);
      for(let j=0;j+7<=tokens.length;j++) {
        const part=tokens.slice(j,j+7).join(' ');
        if (!boiler.has(part)) boiler.set(part,new Set());
        boiler.get(part).add(i);
      }
    }
    add('coverageTemplates','Explain each local selection, repetition or exclusion on its own evidence.',
      [...new Set([...boiler.values()].filter(g=>g.size>=3).flatMap(g=>[...g]))],coverage);
    add('replyTargets','Check what each distinct earlier argument elicited.',
      matches(m=>{const replies=(m.responseComponents??[]).map(r=>words(r.description??'').join(' ')).filter(Boolean);
        return new Set(replies).size!==replies.length;}));
    add('distinctReasons','Check whether the speaker gave more than one independent reason or reply here.',
      matches(m=>{
        const passage=byId.get(m.moveId)?.sourceSpan?.excerpt??'';
        return (passage.match(/\b(?:second(?:ly)?|third(?:ly)?|another|furthermore|in addition|a separate|one more|also|next point)\b/giu)??[]).length>=2;
      }));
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
    const overlaps = [], fragments = [], echoes = [], bounds = [];
    for (const [i,m] of rows.entries()) {
      const span = m.sourceSpan ?? m;
      if (m.speaker && Number.isInteger(span.startEvent)) {
        for (const prior of rows.slice(0,i)) {
          const p = prior.sourceSpan ?? prior;
          const a=Math.max(span.startEvent,p.startEvent), b=Math.min(span.endEvent,p.endEvent);
          if (a<=b) overlaps.push({moveId:m.moveId,other:prior.moveId,events:[a,b],sameSpeaker:m.speaker===prior.speaker});
        }
      }
      const range = /\b(?:selected )?(?:events?|captions?)\s+(\d+)\s*(?:[–—-]|to|through)\s*(\d+)/giu;
      for (const hit of (m.sourceSpanSelectionRationale??'').matchAll(range)) {
        const a=Number(hit[1]), b=Number(hit[2]);
        if ((a!==span.startEvent || b!==span.endEvent) && a<=span.endEvent && b>=span.startEvent)
          bounds.push({moveId:m.moveId,selected:[span.startEvent,span.endEvent],mentioned:[a,b]});
      }
      // Find mechanical pastes, including a sliced claim embedded inside punctuation.
      const claim = words(m.claim??'');
      const fields = {voice:m.attributionRationale,span:m.sourceSpanSelectionRationale,
        ownership:ownership.get(m.moveId),importance:m.importanceRationale,bridge:m.burdenContact?.rationale};
      const copied = [];
      for (const [k,v] of Object.entries(fields)) {
        if (!v) continue;
        if (claim.length>=8 && (' '+words(v).join(' ')+' ').includes(' '+claim.slice(0,8).join(' ')+' ')) copied.push(k);
        if (/\b(?:the|a|an|to|and|but|that|because|which|with|from|of|if|or|his|her|their|into|as|about|by|for|does|not|would|could|should|must|when|whether)[\s'’”".,;:–—-]*$/iu.test(v))
          fragments.push({moveId:m.moveId,field:k,tail:v.trim().slice(-55)});
      }
      if (copied.length) echoes.push({moveId:m.moveId,fields:copied});
    }
    if (bounds.length) hints.push({field:'rangeReference',why:'Check the stated bounds after a span edit. References to a specific subpassage may be deliberate.',bounds});
    if (overlaps.length) hints.push({field:'overlap',why:'Check duplicated evidence, split speakers and independent contributions. Keep genuine distinctions.',overlaps});
    if (fragments.length) hints.push({field:'cutoff',why:'Check incomplete explanations after a boundary edit.',fragments});
    if (echoes.length) hints.push({field:'claimReuse',why:'Claim wording reused as a reason. Verify the actual voice cue, endpoint or distinct contribution.',echoes});
    add('quoteReference','Verify whether the reason describes a quotation that was removed.',
      matches(m=>m.quoteEligibleExactSpans?.length===0 && /\b(?:chosen|selected|eligible|featured|retained|exact) quot(?:e|ation)\b/iu.test([m.attributionRationale,m.sourceSpanSelectionRationale,ownership.get(m.moveId)].join(' '))));
  } else if (phase === 'primary' || phase === 'adjudication') {
    // Restrict the search to reasons, never the transcript or the other pass.
    const risks = [];
    const reason = (id,field,value) => {
      if (typeof value !== 'string') return;
      const source = value.match(/\b(?:overlap(?:ping)?|talk(?:ing|ed) over|interrupt(?:ed|ions?)|(?:host|moderator|audience)(?:[’']s)? (?:insult|tone|civility)|brevity|time (?:limit|constraint)s?|brief (?:answer|reply|response)|short (?:answer|reply|response)|cut (?:off|short)|(?:no|little) (?:opportunity|time) to (?:reply|respond)|(?:unclear|missing|garbled|uncertain|corrected) (?:words?|audio|names?|summary|phrasing|language|wording)|garbled|captions?|transcripts?|transcription|restarts?|(?:phone |device )?(?:alerts?|chatter)|cross[- ]?talk|inaudible|excluded|excluding|mapped out|speaker (?:mapping|assignment))\b/iu);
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
    // Compare sentence openings separately. Inspect adjacent runs as well as global repetition.
    const openings=new Map();
    for(const [i,row] of rows.entries()) {
      const parts=row.critique.split(/(?:Main strength|Main limitation|What remains to be shown|Why this score):/u);
      for (let k=1;k<parts.length;k++) {
        let text=parts[k].trim().replace(/^\d+(?:\.\d+)?\s*\/\s*100\b/u,'SCORE');
        const name=byId.get(row.moveId)?.speaker?.split(/\s+/u).at(-1);
        if(name && text.startsWith(name+' ')) text='SPEAKER '+text.slice(name.length+1);
        const first=words(text).slice(0,2);
        if (first.length!==2) continue;
        const key=k+' '+first.join(' ');
        if (!openings.has(key)) openings.set(key,[]);
        openings.get(key).push(i);
      }
    }
    for (const [key,list] of openings) {
      if (list.length>=Math.max(4,Math.ceil(rows.length/4)) || list.some((x,i)=>i>=3 && x===list[i-3]+3))
        add('critiqueOpening','Review repeated opening '+key+' against the specific inference. Keep useful parallelism.',list);
    }
    add('editedSentence','Check the subject and verb, stacked modifiers, repeated headings and substituted clauses.',
      matches(m=>/\b\w{4,}ly[ ,]+\w{4,}ly\b|\b(?:\w+[-–]\w+[ ,]+){2,}|Main limitation:\s*(?:The |Its )?limitation\b|\b\d+\/100\s+(?:preserves?|knows?|argues?|explains?|believes?|claims?)\b/iu.test(m.critique)));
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
    if (inventory) {
      // Only explicit attributions of concrete examples in a summary.
      const unlocated=[];
      for (const row of rows) {
        const m=byId.get(row.moveId);
        const basis=[m.sourceSpan.excerpt,m.claim,m.warrant,m.inference,prompts.get(m.moveId)?.summary].join(' ').toLowerCase();
        for (const match of row.words.matchAll(/\b(?:compar(?:es?|ing|ed)\b[^.!?;]{1,85}?\b(?:with|to)|liken(?:s|ing|ed)?\b[^.!?;]{1,85}?\bto|gives? the example of|cites? the case of|uses? the example of)\s+([^,.!?;]{4,100})/giu)) {
          const phrase=match[1].split(/\s+(?:and|while|as|because|but|to|for|when|that|which)\s+/iu)[0];
          const terms=words(phrase).filter(w=>w.length>=5 && !/^(?:those|these|their|other|about|between)$/u.test(w));
          if (terms.filter(w=>!basis.includes(w.slice(0,5))).length>=2)
            unlocated.push({moveId:m.moveId,phrase});
        }
      }
      if (unlocated.length) hints.push({field:'comparison',why:'Locate this illustration in the actual exchange. Check whether it was offered as a hypothetical.',unlocated});
    }
    // Look for shared descriptions even between just two adjacent cards.
    const prefixes = new Map();
    for (const [i,row] of rows.entries()) {
      const w = words(row.words);
      if (w.length<8) continue;
      const key = w.slice(0,8).join(' ');
      if (!prefixes.has(key)) prefixes.set(key,[]);
      prefixes.get(key).push(i);
    }
    add('sharedDescription','Two descriptions start alike. Check each speaker’s own reason and inference.',
      [...prefixes.values()].filter(group=>group.length>1).flat().sort((a,b)=>a-b));
    const bySpeaker = new Map();
    for (const [i,row] of rows.entries()) {
      const name = byId.get(row.moveId)?.speaker;
      if (!name) continue;
      if (!bySpeaker.has(name)) bySpeaker.set(name,[[],[]]);
      const text = row.words+' '+row.critique;
      for (const [n,rx] of [/\b(?:he|his|him|himself)\b/iu,/\b(?:she|her|hers|herself)\b/iu].entries())
        if (rx.test(text)) bySpeaker.get(name)[n].push(i);
    }
    for (const [speaker,[a,b]] of bySpeaker) if (a.length && b.length) {
      add('pronouns','Check the referents on '+speaker+'’s cards against the source, including quoted people. No gender is inferred.',
        a.length===b.length ? [...new Set([...a,...b])] : a.length<b.length?a:b);
    }
    add('test','Check for a second demand grafted onto the first. Keep independent tests only when the argument requires them.',
      matches(m=>/\b(?:must|should|needs? to|would need|has to)\b.+\band (?:he|she|they|[\p{Lu}][\p{L}’'-]*) (?:must|should|needs? to|would need|has to)\b/iu.test(
        m.critique.split('What remains to be shown:')[1]?.split('Why this score:')[0]??'')));
    add('scoreExplanation','Check that the score explanation identifies the decisive evidence and limitation, beyond general praise.',
      matches(m=>/\b(?:after (?:careful|full|thorough) (?:assessment|review|consideration)|(?:thoroughly|fully|well) (?:deserved|earned)|well-deserved|(?:strong|excellent|solid|good|careful|clear|impressive) (?:move|argument|opening|reply|response|performance))\b/iu.test(
        m.critique.split('Why this score:')[1]??'')));
    add('editorial','Check internal event numbers, editing directions and non-heading punctuation in reader text.',
      matches(m=>/(?:\b(?:events?|at)\s+\d+\s*[–-]\s*\d+\b|\b(?:he|she) actually (?:names|proposes)|\b(?:without (?:inventing|importing|relying on the later)|preserving (?:his|her|their) (?:conditional )?wording)\b|[;:] )/iu.test(
        (m.words+' '+m.critique).replace(/(?:Main strength|Main limitation|What remains to be shown|Why this score):/gu,''))));
  } else if (phase==='rhetorical' || phase==='rhetorical-adjudication') {
    add('proofread','Read the edited explanation for duplicated words or a missing possessive.',
      matches(m=>[m.context,m.rationale].some(t=>t&&/\b(\w+)\s+\1\b|\b[A-Z][a-z]+ (?:actual|narrower|substantive|immediate|hypothetical) \w+/u.test(t))));
    // Only revisit labels the reviewer already proposed. The frozen catalogue governs.
    if (phase==='rhetorical' && candidate.moveReviews?.length) {
      const explanations=candidate.moveReviews;
      const seen=new Map();
      for (const [i,m] of explanations.entries()) {
        const phrase=words(m.rationale).slice(-9);
        if (phrase.length<9) continue;
        const key=phrase.join(' ');
        if (!seen.has(key)) seen.set(key,[]);
        seen.get(key).push(i);
      }
      add('moveReviews','Check the actual inference on each move, including no-tag decisions.',
        [...seen.values()].filter(group=>group.length>=3).flat(),explanations);
    }
    const tests = new Map([
      ['Appeal to authority','What work does status do beyond reporting an expert’s evidence, view or counterexample?'],
      ['Special pleading','Where are comparable cases held to different standards without a relevant reason?'],
      ['Begging the question','Which premise already assumes the conclusion, even if another premise is missing?'],
      ['Argument from ignorance','What conclusion is drawn from lack of proof, and would evidence be expected?'],
      ['Red herring','What substitutes for the contested point and diverts the argument?'],
      ['Ambiguity effect','Is the choice driven by uncertainty itself? Compare how the alternatives are treated.'],
      ['Subjective validation','How does personal significance become a reason to accept the claim?']
    ]);
    const accepted = rows.filter(r=>r.decision==='accepted');
    const groups = new Map();
    for (const d of accepted) {
      if (!groups.has(d.moveId)) groups.set(d.moveId,[]);
      groups.get(d.moveId).push([d.type,d.label]);
    }
    for (const [label,why] of tests) {
      const moveIds = accepted.filter(d=>d.label===label).map(d=>d.moveId);
      if (moveIds.length) hints.push({field:'definition',label,why,moveIds});
    }
    for (const [moveId,labels] of groups) if (labels.length>1)
      hints.push({field:'multipleLabels',moveId,labels,why:'Locate the distinct inference or evidence satisfying each definition.'});
  } else {
    throw new Error('Unknown review phase.');
  }
  // Put narrow, actionable warnings ahead of general style hints. Nothing here
  // supplies missing words, assigns merit, changes a threshold or approves prose.
  const first=[];
  if (phase==='inventory') {
    const recycled=[], links=[];
    const index=new Map(rows.map(m=>[m.moveId,m]));
    for (const m of rows) {
      const reason=' '+words(m.importanceRationale??'').join(' ')+' ';
      const echo=['inference','claim','warrant'].find(key=>{
        const tokens=words(m[key]??'');
        return tokens.length>=5 && reason.includes(' '+tokens.join(' ')+' ');
      });
      if (echo) recycled.push({moveId:m.moveId,from:echo});
      const targets=new Set([...(m.respondsToIds??[]),...(m.responseComponents??[]).map(c=>c.targetMoveId)]);
      for (const id of targets) {
        const t=index.get(id), span=m.sourceSpan??m, target=t?.sourceSpan??t;
        if (!t || id===m.moveId || (m.side && m.side===t.side) || (m.speaker && m.speaker===t.speaker)
            || target.endEvent>=span.startEvent) {
          links.push({moveId:m.moveId,target:id,events:[target?.endEvent,span.startEvent]});
        }
      }
    }
    if (recycled.length) first.push({field:'importanceEcho',count:recycled.length,recycled,
      why:'State what this particular step contributes to the burden and what would be lost without it. Check copied sentences with stock endings together.'});
    if (links.length) first.push({field:'replyOrder',links,
      why:'Verify an earlier opposing target and the exact clause order. Keep genuine replies across mixed captions. Separate development of a speaker’s own case.'});
  }
  if (phase==='inventory' || phase==='publication') {
    // Only event bounds from restrictions already present in this role's packet.
    // Look up by move, never by display position. Quote-only restrictions by
    // themselves are not evidence that a paraphrase is unsafe.
    const basis=new Map((inventory?.moves??[]).map(m=>[m.moveId,m]));
    const restricted=[];
    for (const row of rows) {
      const m=phase==='inventory'?row:(basis.get(row.moveId)??row);
      const span=m.sourceSpan??m;
      const spans=cautions.filter(([a,b])=>a<=span.endEvent && b>=span.startEvent);
      const source=[m.warrant,m.sourceSpanSelectionRationale,m.attributionRationale].join(' ');
      if (!spans.length && !/\b(?:cough|inaudible|unintelligible|obscur(?:e[sd]?|ing)|masked|garbled|misheard|indistinct|unheard)\b/iu.test(source)) continue;
      restricted.push({moveId:row.moveId,events:[span.startEvent,span.endEvent],spans});
    }
    if (restricted.length) first.push({field:'sourceLimits',restricted,
      why:'Verify every concrete detail against the permitted reading at these events, including verbs. Never complete obscured words or credit another voice. Trace dependent replies and summaries.'});
  }
  if (phase==='publication') {
    const wording=[];
    for (const m of rows) {
      const parts=(m.critique??'').split(/(?:Main strength|Main limitation|What remains to be shown|Why this score):/u);
      for (const [i,text] of [m.words,...parts].entries()) {
        if (!text) continue;
        const match=text.match(/\b([\p{L}]{7,}?)(?:ly)?\s+(?:[\p{L}]+\s+){0,2}\1(?:ly)?\b|\b(?:[\p{L}]{4,}(?:ly|al|ed|ive|ary|able|ous|ent|ant|ic|hand)[ ,]+){4}[\p{L}]{4,}|\b[\p{L}]{5,}(?:ed|ic|al|ive),\s+\p{L}{4,}ly\s+\p{L}{5,}ed\s+\p{L}{5,}\b/iu);
        if(match) wording.push({moveId:m.moveId,part:i===0?'words':i===1?'critique':i-1,phrase:match[0]});
      }
    }
    if (wording.length) first.push({field:'compressedWording',wording,
      why:'Read these phrases in their sentences. Replace padding with a concrete source detail or consequence. Keep meaningful repetition and check both length limits.'});
  }
  return [...first,...hints];
}

// Inline in new publication checkers only. Never rewrite the inventory or draft.
export function checkFeaturedQuotes(quotes, inventory, approved) {
  // The controller pins reviewed spans before the writer sees the packet.
  if (!Array.isArray(approved)) throw new Error('Missing complete-thought approvals');
  // Ignore sentence punctuation at word boundaries only. Preserve contractions,
  // hyphens, decimals, thousands separators, word order and repetitions.
  const words = text => text.trim().split(/\s+/u).map(word =>
    word.replace(/[,.!?:;]+$/u, '').toLowerCase());
  const result = [];
  for (const side of ['pro','con']) {
    const text = quotes[side]?.text?.trim();
    if (!text) throw new Error(side+' missing featured quote');
    const key = JSON.stringify(words(text));
    const matches = [];
    for (const {moveId, speaker, span} of approved.filter(r => r.side === side)) {
      if (!speaker?.trim() || !moveId || !span?.trim()) continue;
      const move = inventory.moves.find(m => m.moveId === moveId && m.side === side && m.speaker === speaker);
      if (!move?.quoteEligibleExactSpans.includes(span)) continue;
      if (quotes[side].speaker != null && quotes[side].speaker !== speaker) continue;
      if (JSON.stringify(words(span)) !== key) continue;
      const source = move.sourceSpan.excerpt;
      const start = source.indexOf(span);
      if (start < 0) continue;
      const edge = /[\p{L}\p{N}'’\-]/u;
      if ((edge.test(span[0]) && edge.test(source[start-1] ?? '')) ||
          (edge.test(span.at(-1)) && edge.test(source[start+span.length] ?? ''))) continue;
      matches.push({moveId, speaker, span});
    }
    if (!matches.length) throw new Error(side+' quote must preserve one approved eligible source excerpt');
    if (text.split(/\s+/u).length < 3 || text.split(/\s+/u).length > 18)
      throw new Error(side+' quote outside the 3–18 word limit');
    if (/…|\.{2,}|\.\s+\.\s+\./u.test(text) || matches.every(m=>/…|\.{2,}|\.\s+\.\s+\./u.test(m.span)))
      throw new Error(side+' quote contains omission punctuation');
    if (!/[.!?][”’"')\]]*$/u.test(text) || /(?:\.{2,}|…)[”’"')\]]*$/u.test(text))
      throw new Error(side+' quote needs complete sentence punctuation');
    const review = ['Read alone and confirm the full point and its referents. Recheck qualifications and attribution. Check sentence type, internal commas, clause boundaries and meaning against the source.'];
    if (/^[^\p{L}\p{N}]*\p{Ll}/u.test(text)) review.push('Check opening capitalization.');
    if (/^given (?:the|this|that|these|those) [\p{L}-]+ (?:the|we|I|you|it|there)\b/iu.test(text))
      review.push('Check for a missing comma after the introductory phrase.');
    result.push({side,text,matches,review});
  }
  return result;
}

const approved=[{"moveId": "habits-memory", "side": "pro", "speaker": "Rupert Sheldrake", "span": "I think that they're more like habits, the regularities of nature."}, {"moveId": "blackmore-monism", "side": "con", "speaker": "Susan Blackmore", "span": "I'm not a materialist."}];
export function assemble(parts){
 const c=structuredClone(skeleton), cards=c.sections.flatMap(s=>s.exchanges.flatMap(e=>['pro','con'].filter(k=>e[k]).map(k=>e[k])));
 assert.deepEqual(Object.keys(parts).sort(),['summary','quotes','moves','overall','logicalExtension','noveltyMap','editorialReview'].sort());
 assert.deepEqual(parts.moves.map(m=>m.moveId),cards.map(c=>c.ledgerMoveId),'Card order or count changed');
 for(let i=0;i<cards.length;i++){assert.deepEqual(Object.keys(parts.moves[i]).sort(),['moveId','words','critique'].sort());cards[i].words=parts.moves[i].words;cards[i].critique=parts.moves[i].critique;}
 for(const key of ['summary','quotes','logicalExtension'])c[key]=parts[key];
 for(const side of ['pro','con']){assert.deepEqual(Object.keys(parts.overall[side]).sort(),['blunders','strengths']);Object.assign(c.overall[side],parts.overall[side]);}
 return c;
}
export function check(parts){
 const c=assemble(parts), errors=[],wc=x=>String(x??'').trim().split(/\s+/).filter(Boolean).length, need=(ok,msg)=>{if(!ok)errors.push(msg);}, words=(s,lo,hi,label)=>need(typeof s==='string'&&wc(s)>=lo&&wc(s)<=hi,`${label}: ${wc(s)} words; required ${lo}–${hi}`);
 const featuredQuoteReview=checkFeaturedQuotes(c.quotes,inventory,approved);
 validateStandaloneCandidate(c,scores);words(c.summary,8,35,'summary');
 const cards=c.sections.flatMap(s=>s.exchanges.flatMap(e=>[e.pro,e.con].filter(Boolean))),labels=Object.values(critiqueLabels);
 for(const m of cards){words(m.words,8,55,m.ledgerMoveId+' description');words(m.critique,105,130,m.ledgerMoveId+' critique');need(m.critique.length>=880,`${m.ledgerMoveId}: ${m.critique.length} characters; minimum880`);const ps=m.critique.split(/(?=Main limitation:|What remains to be shown:|Why this score:)/).map(s=>s.trim());need(hasStructuredCritique(m.critique,{labels:Object.values(critiqueLabels)}),m.ledgerMoveId+' four labeled sentences');need(ps[3]?.includes(m.score+'/100'),m.ledgerMoveId+' exact score');need(!/[\u3400-\u9fff\uac00-\ud7af\ufffd]/u.test(m.critique),m.ledgerMoveId+' unexpected characters');}

 const shape=(obj,fields)=>assert.deepEqual(Object.keys(obj).sort(),fields.split(' ').sort());
 for(const key of ['quotes','overall','logicalExtension'])shape(parts[key],'pro con');
 shape(parts.editorialReview,'sourceFidelity completeQuotes scoreConsistency nonformulaicCritiques aiContributionNonformulaic aiPunctuation referenceComparison plainLanguage');
 for(const side of ['pro','con']){
  shape(parts.quotes[side],'text context');
  for(const b of parts.overall[side].blunders)shape(b,'text links');
  const e=parts.logicalExtension[side];shape(e,'newArguments finalArgument');shape(e.finalArgument,'premises thesis conclusion');
  for(const a of e.newArguments)shape(a,'title text');
 }
 for(const x of parts.noveltyMap)shape(x,'side title closestMoveIds distinctInferentialContribution');
 assert.equal(parts.noveltyMap.length,c.logicalExtension.pro.newArguments.length+c.logicalExtension.con.newArguments.length);
 for(const m of cards)need(!/\d+\/100/.test(m.critique.split('Why this score:')[0])&&m.critique.match(/\b\d+\/100\b/g)?.join('')===m.score+'/100',m.ledgerMoveId+' sole exact score');

 const counts=cards.map(m=>wc(m.words)),mean=counts.reduce((a,b)=>a+b)/counts.length;need(mean>=refs.minimumArgumentDescriptionMean,'Description mean too low');need(counts.filter(n=>n<20).length/counts.length<=.25,'Too many short descriptions');
 for(const side of ['pro','con']){const q=c.quotes[side];words(q.text,3,18,side+' quote');words(q.context,12,55,side+' quote context');need(inventory.moves.some(m=>m.side===side&&m.quoteEligibleExactSpans.includes(q.text)),side+' quote not exact frozen choice');const o=c.overall[side];need(o.strengths.length>=3&&o.blunders.length>=2,side+" missing strengths or blunders");o.strengths.forEach((s,i)=>words(s,8,100,side+' strength '+i));o.blunders.forEach((s,i)=>{words(s.text,8,100,side+' blunder '+i);need(Array.isArray(s.links)&&s.links.length===0,'Premature overall tags');});const e=c.logicalExtension[side],f=e.finalArgument;words(f.thesis,12,200,side+' thesis');need(f.premises.length>=4&&f.premises.length<=6,side+' premise count');f.premises.forEach((p,i)=>words(p,12,150,side+' premise '+i));words(f.conclusion,15,200,side+' conclusion');need(e.newArguments.length>=2&&e.newArguments.length<=4,side+' new argument count');e.newArguments.forEach((a,i)=>{words(a.title,2,8,side+' argument title '+i);words(a.text,45,130,side+' new argument '+i);need(parts.noveltyMap.some(n=>n.side===side&&n.title===a.title&&n.closestMoveIds?.every(id=>inventory.moves.some(m=>m.moveId===id))&&wc(n.distinctInferentialContribution)>=12),side+' novelty map '+i);});}
 for(const k of ['sourceFidelity','completeQuotes','scoreConsistency','nonformulaicCritiques','aiContributionNonformulaic','aiPunctuation','referenceComparison','plainLanguage'])need(typeof parts.editorialReview[k]==='string'&&parts.editorialReview[k].length>=40,'Editorial review '+k);
 const toks=cards.map(m=>m.critique.toLowerCase().replace(/[^a-z0-9/]+/g,' ').trim().split(/\s+/)),freq=new Map();for(const t of toks){const seen=new Set();for(let i=0;i<=t.length-6;i++)seen.add(t.slice(i,i+6).join(' '));for(const s of seen)freq.set(s,(freq.get(s)||0)+1);}const common=new Set([...freq].filter(([,n])=>n>=Math.max(3,Math.ceil(cards.length/4))).map(([s])=>s));const ratios=toks.map(t=>{let seen=new Set();for(let i=0;i<=t.length-6;i++)if(common.has(t.slice(i,i+6).join(' ')))for(let j=0;j<6;j++)seen.add(i+j);return seen.size/t.length;});need(ratios.reduce((a,b)=>a+b)/ratios.length<=.15&&Math.max(...ratios)<=.25,'Critique boilerplate exceeds gate');
 assert.equal(errors.length,0,JSON.stringify(errors,null,2));return {featuredQuoteReview,status:'passed-unsaved-publication-mechanics',cards:cards.length,descriptionMean:mean,critiqueBoilerplateMean:ratios.reduce((a,b)=>a+b)/ratios.length};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const n=process.argv.indexOf('--debate');assert(n>=0&&process.argv[n+1]===skeleton.number);const raw=fs.readFileSync(0,'utf8'),parts=JSON.parse(raw);console.log(JSON.stringify({...check(parts),reviewHints:draftReviewHints('publication',parts,{inventory,cautions:read('../source/source-lock.json').sourceRestrictions.cautions}),candidateSha256:createHash('sha256').update(raw).digest('hex')}));}
