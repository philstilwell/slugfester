import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {validateStandalonePrimaryJudgment} from "../../../../../scripts/lib/assessment-production-standalone-debate-v1.mjs";
// Inline this pure function in a new phase checker before its hash is frozen.
// Return review prompts only. Never rewrite text or infer an assessment.
export function draftReviewHints(phase, candidate) {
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
  return hints;
}

const dir=path.dirname(fileURLToPath(import.meta.url));
const bytes=readFileSync(path.join(dir,"../inventory/inventory.json"));
const inventory=JSON.parse(bytes);
const pass=process.argv[2];
const index=process.argv.indexOf("--debate");
if(index<0||process.argv[index+1]!==inventory.debateNumber)throw Error("Explicit matching --debate required");
if(!["pass-a","pass-b"].includes(pass))throw Error("Expected pass-a or pass-b argument");
const candidate=JSON.parse(readFileSync(0,"utf8"));
const result=validateStandalonePrimaryJudgment(candidate,inventory,{expectedPass:pass,expectedInventorySha256:createHash("sha256").update(bytes).digest("hex")});
console.log(JSON.stringify({status:"passed-unsaved-primary-judgment-mechanics",result,reviewHints:draftReviewHints('primary',candidate),canonicalCandidateSha256:createHash("sha256").update(JSON.stringify(candidate)).digest("hex")},null,2));
