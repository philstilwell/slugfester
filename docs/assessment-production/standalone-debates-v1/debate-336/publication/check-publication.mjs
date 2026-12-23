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
 assert.equal(errors.length,0,JSON.stringify(errors,null,2));return {status:'passed-unsaved-publication-mechanics',cards:cards.length,descriptionMean:mean,critiqueBoilerplateMean:ratios.reduce((a,b)=>a+b)/ratios.length};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const n=process.argv.indexOf('--debate');assert(n>=0&&process.argv[n+1]===skeleton.number);const raw=fs.readFileSync(0,'utf8'),parts=JSON.parse(raw);console.log(JSON.stringify({...check(parts),reviewHints:draftReviewHints('publication',parts,{inventory}),candidateSha256:createHash('sha256').update(raw).digest('hex')}));}
