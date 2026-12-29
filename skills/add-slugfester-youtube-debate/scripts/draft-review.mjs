// Inline this pure function in a new phase checker before its hash is frozen.
// Return review prompts only. Never rewrite text or infer an assessment.
export function draftReviewHints(phase, candidate, {inventory, cautions = []} = {}) {
  const hints = [];
  const rows = phase === 'primary' ? candidate.judgments : candidate.moves;
  const add = (field, why, indices) => {
    if (indices.length) hints.push({field, why, count: indices.length, firstRows: indices.slice(0, 5).map(i => i + 1)});
  };
  const matches = test => rows.flatMap((row, i) => test(row, i) ? [i] : []);
  const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  // Long shared passages catch templates even when names and labels differ.
  // Thresholds only control what is highlighted for inspection.
  function repeated(field, texts) {
    const groups = new Map();
    for (const [i, text] of texts.entries()) {
      const w = words(text);
      for (let j = 0; j + 10 <= w.length; j++) {
        const phrase = w.slice(j, j + 10).join(' ');
        if (!groups.has(phrase)) groups.set(phrase, new Set());
        groups.get(phrase).add(i);
      }
    }
    const affected = new Set();
    for (const group of groups.values()) {
      if (group.size >= Math.max(3, Math.ceil(rows.length / 4))) {
        for (const i of group) affected.add(i);
      }
    }
    add(field, 'Repeated explanation. Check whether the evidence is specific to each argument.', [...affected]);
  }
  if (phase === 'inventory') {
    repeated('attributionRationale', rows.map(row => row.attributionRationale));
    add('attributionRationale', 'Check quoted wording against the speaker’s actual words.',
      matches(row => row.claim && (row.attributionRationale.includes('“' + row.claim + '”') ||
                                    row.attributionRationale.includes('"' + row.claim + '"'))));
  } else if (phase === 'primary') {
    for (const key of Object.keys(rows[0]?.dimensions || {})) {
      repeated(key, rows.map(row => row.dimensions[key].rationale));
    }
  } else if (phase === 'publication') {
    const endings = matches(row => /\b(?:earn(?:s|ing)?|merit(?:s|ing)?|warrant(?:s|ing)?|justif(?:ies|ying)|support(?:s|ing)?|receiv(?:es|ing))\s+(?:an?\s+)?\d{1,3}\/100[.!?]?\s*$/iu.test(row.critique));
    if (endings.length >= Math.max(3, Math.ceil(rows.length / 3))) {
      add('critique', 'Similar score endings. Explain what the evidence establishes and why the limitation matters.', endings);
    }
    add('words or critique', 'Check a repeated word in context.',
      matches(row => [row.words, row.critique].some(t => /\b([a-z]+)\s+\1\b/iu.test(t))));
  } else {
    throw new Error('Expected inventory, primary or publication.');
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
