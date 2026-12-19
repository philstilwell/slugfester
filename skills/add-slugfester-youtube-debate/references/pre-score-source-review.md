# Attribution and transcript review

For every new two-person or authorized team debate, the controller must clear two checks. First establish what can be attributed to each speaker **before anyone rates it**. Then verify that every judgment and the resolved result respect those limits **before calculation**. A clean transcript report, high confidence, two reviewers agreeing or a reader disclaimer cannot establish either result.

## Establish the evidence while score-blind

1. Before locking the source, read the entire timed exchange. Check track and language, timing against the recording, missing or repeated intervals, overlaps, introductions, interruptions, resumptions and both closings. Listen to gaps and suspect passages. Compare alternate tracks where useful. Identify each principal or teammate from audible introductions, direct address and sustained turns. Map other voices separately. Never infer ownership from the side a statement appears to support.
2. At each exchange separate speaker, quoted person, person addressed and person who actually adopted a claim. Split mixed captions at the clause boundary. Follow pronouns and back-references, questions, hypotheticals, irony, reported speech, objections and explicit disavowals through the answer and immediate qualification. A guest reporting a view does not commit a debater to it. “It could be wrong” does not concede that it is wrong. Declining to rule something out does not endorse it.
3. Before accepting the inventory, independently listen to **every proposed scored passage**, even high-confidence ones. Include enough on both sides to hear handoffs, the claim and its reason, the challenge being answered and any follow-up that changes its meaning. Check each reply target, claimed concession, featured quotation and alleged missed reply. Verify that the speaker had a real chance to respond. Check negatives, reversals such as start/stop, names, references, quantities, comparisons and modal words. Reconcile each speaker, side, claim, warrant, inference, importance, burden and link against that evidence. Repeat for additions or changes.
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

Retain `source/{inventory,resolved}-source-review.json` and their `.receipt.json` files. Recheck both against the frozen inputs and remove only redundant scratch forms after successful sealing. On resumption run `node "$GUARD" check --debate NNN --phase inventory` or `--phase resolved` for the completed phase before continuing. Never repeat a completed stage, backfill a missing earlier approval or bypass a failed check. A new material finding invalidates affected reviews and downstream decisions even when files have not changed. Preserve frozen evidence, attempts and failures. Use only authorized recovery. If discovery comes after calculation, stop release and follow exceptional recovery without editing or rerunning scores. Leave published duplicates and already scored runs on their existing read-only or publication paths.
