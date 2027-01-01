# Attribution and transcript review

For every new two-person or authorized team debate, the controller must clear two checks. First establish what can be attributed to each speaker **before anyone rates it**. Then verify that every judgment and the resolved result respect those limits **before calculation**. A clean transcript report, high confidence, two reviewers agreeing or a reader disclaimer cannot establish either result.

## Plan listening by exchange

For new two-person debates, read every timed turn first. While reading, mark introductions and voice anchors, floor changes, gaps, cross-talk, questionable captions, quoted or conditional speech, disputed details, possible missing responses, and any passage that could change either side’s case. Include the setup, actual answer and later qualifications, even if far apart. Hear all material risks and establish speaker boundaries before freezing source notes. Use continuous listening where voices are hard to separate, captions are unreliable, context is uncertain or the required passages run together. Do not fill the rest of the recording just to achieve a coverage percentage.

With the source established, the controller may check further clear passages while the isolated inventory worker reads the frozen evidence. Keep new listening notes private. Never change that worker’s inputs or send a proposed selection. Before accepting any inventory, compare its complete contents against the recording, including all additions and changes. If a new issue arises, apply the source correction and stop rules below. No primary starts until all required listening and source review are complete. Keep the existing team procedure.

For the standard caption cache, use [listening-plan.mjs](../scripts/listening-plan.mjs) from the authenticated checkout. Supply JSON on standard input from controller memory. An input may contain additional ranges, the current complete inventory, or both.

```sh
node "$SKILL_DIR/scripts/listening-plan.mjs" "$VIDEO_ID" "$MEDIA"
```

- Supply `videoId`, `recordingSha256` from the verified recording and `eventsSha256` from the verified caption manifest. In `ranges`, give each need a `label` and inclusive `startEvent` and `endEvent` or half-open `startMs` and `endMs`. Include nonselected risks, distant qualifications and any outside prompts, reply opportunities or quotation context beyond the selected spans.
- For `inventory`, pass the actual proposed object read from the verified hold in memory. Repeat with the complete changed proposal and reconcile the frozen inventory. Never save an unapproved draft for this tool. The plan joins overlapping ranges, associates move IDs and recorded prompts with listening notes, and lists uncovered time. Every reply target has its own row. Check the actual words and speaker of each quotation separately.
- The initial 12 seconds on each side are a planning allowance. Increase `contextMs` or add ranges to cover complete turns. Review each finding against the exact question at issue. Missing, pending or failed deliveries need the checkpoint below. An empty gap list proves neither attribution nor sufficiency. The planner never authorizes audio. For other source formats perform the same interval reconciliation with the authenticated timeline. Investigate changed hashes or incomplete mappings before continuing.

## Playback checkpoint

Use this for controller listening in both individual and team additions, starting at intake. Read the full timed exchange and plan the necessary listening with surrounding turns. Combine overlapping needs so one listen can check several speakers, claims and reply targets. When continuous listening is needed, work forward once in manageable windows. Save findings after each window, before requesting another. Do not batch audio returns, loop through a playlist or rely on chat memory.

Run the [playback helper](../scripts/audio-review.mjs) from the authenticated checkout with the canonical video ID and the same verified original recording. Use original timeline milliseconds, start inclusive and end exclusive, regardless of playback speed. Set `SKILL_DIR` to this installed skill's folder. These are separate controller actions.

```sh
AUDIO="$SKILL_DIR/scripts/audio-review.mjs"
node "$AUDIO" status "$VIDEO_ID" "$MEDIA" "$START_MS" "$END_MS"
node "$AUDIO" request "$VIDEO_ID" "$MEDIA" "$START_MS" "$END_MS"
```

- **Before listening or resuming**, inspect `status` for the relevant interval. Match the source hash and read the dated records in `.assessment-cache/intake-<videoId>/audio-review/` as needed. Preserve this private directory with the source across handoffs and cleanup. If the expected records are missing or the media changed, recover the authenticated evidence or investigate the difference before proceeding. Never erase progress, switch checkouts to reset it or reconstruct approvals from clip requests.
- **Gate playback at the point of use.** Call `request` inside the controller's playback routine. Only a successful response with top-level `action` equal to `play` permits audio. Use exactly its returned `start` and `end` once. The helper releases the first uncovered interval with up to three seconds of adjacent context. On `reuse` read the earlier findings and move on. On `pending` reconcile the outstanding clip first. On error stop playback and diagnose. Never fall back to the requested times. Keep audio bytes out of text and logs.
- **After actual listening**, record the returned request ID and a time-specific note with audible speaker anchors, handoffs, wording, qualifications, reply links and any remaining doubt. If delivery failed, was cut short or cannot be confirmed, record `missed` with the reason. It adds no coverage. Recover only what is missing, using smaller clips if necessary. A tool result, elapsed time or a transcript alone cannot establish listening.

```sh
node "$AUDIO" heard "$VIDEO_ID" "$MEDIA" "$REQUEST_ID" "$FINDING"
# Instead, for an unconfirmed delivery
node "$AUDIO" missed "$VIDEO_ID" "$MEDIA" "$REQUEST_ID" "$REASON"
```

**Targeted rechecks.** If the earlier evidence cannot settle a specific point, use the same playback routine with the following request. Give the question a stable identifier tied to the move or timestamp. State what remains uncertain and why the earlier evidence is insufficient. Use the shortest passage that includes the necessary surrounding turns. Widen it or slow down when clarity requires it.

```sh
node "$AUDIO" recheck "$VIDEO_ID" "$MEDIA" "$START_MS" "$END_MS" "$ISSUE" "$REASON"
```

On `inspect-prior`, examine the previous finding. On `inspect-missed`, check the delivery failure and split the missing interval or change the listening method before a targeted recovery. Never automatically retry unconfirmed audio. A further listen needs a distinct documented reason, such as a newly identified earlier antecedent or a still inaudible negation needing a different listening method. Do not rename an issue to repeat it. A phase change, shifted clip boundary, changed speed, context reset or new worker alone never justifies replay.

**Before judgment**, match every proposed passage, reply target and quotation to actual listening notes with enough context, including handoffs and immediate qualifications. Check `status` for remaining gaps and pending requests. Keep move-to-record references and specific findings in the controller's evidence. A covered interval means it was heard, not that ownership or meaning is settled. Reconcile new or changed moves against the audio findings and listen again wherever needed. Carry every uncertainty through the correction, narrowing, exclusion and stop rules below. Keep the independent team audit, mandatory formal audio checks, paid-attempt limits and both source review gates intact. No playback record substitutes for any of them.

## Establish the evidence while score-blind

1. Before locking the source, read the entire timed exchange. Check track and language, timing against the recording, missing or repeated intervals, overlaps, introductions, interruptions, resumptions and both closings. Listen to gaps and suspect passages. Compare alternate tracks where useful. Identify each principal or teammate from audible introductions, direct address and sustained turns. Map other voices separately. Never infer ownership from the side a statement appears to support.
2. At each exchange separate speaker, quoted person, person addressed and person who actually adopted a claim. Split mixed captions at the clause boundary. Follow pronouns and back-references, questions, hypotheticals, irony, reported speech, objections and explicit disavowals through the answer and immediate qualification. A guest reporting a view does not commit a debater to it. “It could be wrong” does not concede that it is wrong. Declining to rule something out does not endorse it.
3. Before accepting the inventory, independently listen to **every proposed scored passage**, even high-confidence ones. Your documented earlier listening to the identical source counts only where the audible findings cover the exact point and its context. Include enough on both sides to hear handoffs, the claim and its reason, the challenge being answered and any follow-up that changes its meaning. Check each reply target, claimed concession, featured quotation and alleged missed reply. Verify that the speaker had a real chance to respond. Check negatives, reversals such as start/stop, names, references, quantities, comparisons and modal words. Reconcile each speaker, side, claim, warrant, inference, importance, burden and link against that evidence. Reassess additions or changes individually and replay only the necessary passages.
4. Start with available original audio and verified existing evidence. A second automatic transcript alone cannot resolve a doubtful turn. If audio is unavailable for a candidate, use the exclusion and materiality rules below. Never claim to have listened based on captions. Widen the listening window or consult another reliable source when needed. Preserve source time ranges, basis, clip or verification references and any required hashes. Do not make a paid call without the existing estimate and spending authority. Reuse verified identical inputs. Keep every separately required formal audio check, its exact trigger list, and the team's independent inventory audit.
5. Correct only what the evidence establishes. Preserve original words, timestamps and hashes. Put the supported reading and its basis alongside the raw evidence. Never present a repaired paraphrase as an exact quotation. Otherwise narrow to an independently supported claim or exclude the unsafe words, turn or link. Trace the effect through dependent replies, omissions, weights, selection balance, burdens, confidence and quotations on **both** sides. Give no credit, penalty, inferred silence, evasiveness, incoherence or concession for a recording defect, transcription error, clipped excerpt or uncertain ownership. If excluding it would still distort a side's case, stop before judgment and report the specific gap.
6. Put each restriction in the common evidence before it freezes. Use the locked source notes for known issues, and explicit supported qualifications in the inventory for newly identified issues. For teams carry applicable findings through the accepted pre-audit review and the audio verification embedded in the anonymous dispute packet. The team adjudicator cannot rely on separate source notes. Check the actual packets for identical applicable instructions, including anonymous disputes. Keep raw material intact, keep controller records outside blind packets and never patch a frozen input. If a qualification cannot reach all affected reviewers under their contracts, stop.

## Record the review before judgments

Run from the authenticated checkout. Set `SKILL_DIR` to the installed folder containing this skill's `SKILL.md`. Set `GUARD="$SKILL_DIR/scripts/source-review.mjs"`. Include this helper's hash and both review records and receipts in the run's controller evidence. Use this helper for the stages below in place of direct runner calls. It checks the review, then invokes the existing runner for the registered format. It cannot listen or judge the accuracy of your findings.

After freezing the checked inventory (for teams, the independently accepted cycle), before creating the judgment packet, use a new private scratch path for `FORM`. The controller completes the template, without changing its identity, file records, move order or evidence fields.

```sh
FORM=$(mktemp)
node "$GUARD" template --debate NNN --phase inventory > "$FORM"
# Complete and inspect the form before sealing.
node "$GUARD" seal --debate NNN --phase inventory < "$FORM"
node "$GUARD" stage --debate NNN --stage judgment-packet
node "$GUARD" prepare --debate NNN --phase primary
```

- Give specific findings for coverage, gaps, voice anchors and the audio method. For every move, record a distinct `audioAndContext` cue supporting ownership, meaning and any response link at the listed times. Set `disposition` to `verified`, `corrected` or `narrowed`. An excluded move cannot remain in the scored inventory.
- Record every issue, including exclusions without a retained move. Each entry needs `location` (event or time range and speaker), `finding` (problem and raw reading), `basis` (evidence and why the remedy suffices), `action` (`corrected`, `narrowed` or `excluded`), `instruction` (exact controlling text from shared notes or inventory), and `affectedMoveIds` (all retained dependencies, empty only if none). Explicitly use `issues: []` only after finding none.
- Confirm `allRestrictionsShared` only after checking the common inputs. Inspect the prepared packet again before dispatch. A nonempty or unreviewed `unresolved` list blocks both phases. Never generate approvals from defaults, copy stock confirmations or clear an issue to satisfy the checker.

## Review ratings before calculation

Require each primary and adjudicator to apply the restrictions to the rating itself and its reasons. Independently inspect each complete held submission before release, keeping reviewers blind. Check every dimension and evidence link, even agreements, plus confidence, burden adjustments and every disputed option and selection. Ask whether the same judgment is supported using only eligible, correctly attributed evidence. Also check for wrongly withheld credit. If a premise fails, the same authorized worker must independently reconsider every affected unsaved judgment within its existing limits. Give a source-specific explanation without suggesting a rating, preserving a number by default or revealing a peer's view. Recheck the complete candidate. A wording fix alone cannot clear a rating based on a false premise.

1. Use `node "$GUARD" prepare --debate NNN --phase adjudication` only after ordinary dispute and audio requirements pass. Preserve source compliance records against the exact submitted files. For two opponents, each role’s `source-eligibility-review.json` must include `input` (the exact output file record), `reviewedIds` (move IDs in inventory order for each primary, dispute IDs in resolution order for adjudication), status and violations.
2. **Two opponents.** After the three compliance reviews run `node scripts/standalone-workflow.mjs mechanical --step source-eligibility --debate NNN`. Inspect the deterministic resolutions and expected ledger while still in memory. Seal the resolved review below **before** `assemble-ledger`, which also freezes the score input.
3. **Authorized teams.** After authenticated adjudication run `node "$GUARD" stage --debate NNN --stage assemble-ledger` first. Review the actual ledger and complete the existing team `source/source-eligibility-review.json` before sealing the resolved review. The team runner freezes the score input later.
4. Use a fresh `FORM`. Mark each move's two passes and resolved judgments, each dispute and both sides' burden and confidence checks true only after review. Record concrete findings. Complete each issue’s `outcome` with the effect check for that issue and its dependencies. Confirm no remaining source error influences any judgment and `unresolved` is empty. Stop at the first failed check.

```sh
FORM=$(mktemp)
node "$GUARD" template --debate NNN --phase resolved > "$FORM"
# Complete and inspect this second form.
node "$GUARD" seal --debate NNN --phase resolved < "$FORM"
# Only two-opponent runs assemble here.
node "$GUARD" stage --debate NNN --stage assemble-ledger
# Both formats, exactly once.
node "$GUARD" stage --debate NNN --stage score-once
```

Retain `source/{inventory,resolved}-source-review.json` and their `.receipt.json` files. Recheck both against the frozen inputs and remove only redundant scratch forms after successful sealing. On resumption inspect workflow status first. Only before a score attempt, run `node "$GUARD" check --debate NNN --phase inventory` or `--phase resolved` for the completed phase. After calculation the guard refuses new work. Verify the saved review hashes, receipts, score attestation and their order read-only, then resume publication. Never repeat a completed stage, backfill a missing earlier approval or bypass a failed check. A new material finding invalidates affected reviews and downstream decisions even when files have not changed. Preserve frozen evidence, attempts and failures. Use only authorized recovery. If discovery comes after calculation, stop release and follow exceptional recovery without editing or rerunning scores. Leave published duplicates and already scored runs on their existing read-only or publication paths.
