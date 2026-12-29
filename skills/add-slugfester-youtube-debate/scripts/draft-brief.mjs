// Controller tool. Insert only this role's text before freezing its contract.
// Contains no debate evidence, target counts, score instructions or time limits.
import {realpathSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function draftBrief(role) {
  const common='Check a difficult exchange on each side in memory first. Inspect every warning in the pinned check and verify the unflagged material too. Resolve real errors before holding. Retain justified exceptions and identify them briefly in the usual handoff. Keep your own complete checked candidate in private memory. For an authorized unsaved revision, edit only the affected fields and dependencies there, preserve the rest, and check the whole candidate again. Hold exactly the checked bytes. Never write a draft to disk or start a new attempt.';
  let focus;
  if (role==='inventory') {
    focus='Map the entire exchange before counting. For each passage identify the distinct reason, objection, reply or development it adds. Point a genuine restatement to the earlier argument and explain the repetition locally. Retain every independent contribution and qualification. Derive counts from that map, with no quota. Verify both voices, the earlier opposing target, clause order and any outside prompt. Check narrowed details against the source notes. For each importance reason, explain what this step contributes to the burden. If removing the copied inference leaves only a generic claim of importance, rethink the explanation before continuing.';
  } else if (role==='publication') {
    focus='Work by move ID. Start from the permitted claim, speaker and qualification. Trace each concrete verb and example to the evidence and respect what was already known at the time. Leave masked words unresolved. Compose each critique around a specific contribution, limit, remaining test and score explanation. Check both length rules early. Fix a short passage with a concrete consequence or comparison. Rewrite crowded sentences as complete thoughts and check every edited sentence for changed attribution and burden.';
  } else throw new Error('Choose inventory or publication');
  return focus+' '+common;
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url) {
  if (process.argv.length!==3) throw new Error('Use draft-brief.mjs inventory or publication');
  console.log(draftBrief(process.argv[2]));
}
