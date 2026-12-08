# Maintained new-team runner

Use this only for a new registry entry whose `workflowProfile` is `standalone-team-v2`. It keeps the existing 5.6 Sol/low assessment model, the dedicated team calculator, actual speaker ownership, and ordinary publication gates. The controller's separately authorized model is not a substitute assessment model. Commands below make no model or paid calls.

The new controller is `scripts/standalone-team-workflow-v2.mjs`. The existing `scripts/standalone-workflow.mjs` still owns `read`, `authenticate`, `handoff`, and `time`. Keep the frozen core and checker bytes unchanged once any worker plan has been prepared. Later publication/25-debate-comparison plans use the separate later-phase planner so an inventory plan never needs to be edited or re-pinned.

## Source and first inventory

Initialize using `scripts/prepare-standalone-team-source-v2.mjs --debate NNN --identity PATH`. The input includes complete identity, canonical caption directory, actual user authorization, `modelSettings: {model: "gpt-5.6-sol", modelLabel: "5.6 Sol", reasoningEffort: "low"}`, the controller model condition if any, explicit cumulative paid-transcription cap, source notes, and assessed window/exclusions. Source initialization does not launch inference or transcription. It refuses an existing run or duplicate recording.

Before the inventory plan freezes, an additional source review can be pinned with:

```sh
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage source-supplement --input RUN/audio/pilot-source-review.json
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase inventory --dry-run
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase inventory
```

`RUN` means the actual repository-relative registered run directory. It is not a literal command argument. The supplement and its complete contents then appear in all phase readers. The inventory writer follows the shared inventory contract and returns the actual complete candidate through the maintained memory handoff, never through a temporary candidate file.

For **every** worker, retain authenticated reading, the controller's exact-byte source/editorial release, the handoff receipt, and completed authentication as `ROLE/execution.json`. Also save `ROLE/isolation-review.json` with:

```json
{
  "status": "passed-controller-isolation-review",
  "execution": {"path": "ROLE/execution.json", "sha256": "actual hash", "bytes": 123},
  "agentPath": "actual fresh worker path",
  "forkTurns": "none",
  "toolAccessReviewed": true,
  "prohibitedInputsAbsent": true,
  "notes": "Actual source-specific review of the worker's tool access and isolation."
}
```

`execution` is an exact file record, not a manually invented receipt. Session authentication verifies actual model/effort and complete visible reading. The controller separately checks prohibited access; a hash does not establish semantic understanding. Raw session files remain local and uncommitted. Each role has one submission, no automatic retry, and no permission to approve itself.

## Independent inventory audit

After the inventory author's authenticated completion and controller isolation review, optionally finish selected-move audio/source review before the independent first audit:

```sh
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage inventory-audit-packet --input RUN/audio/pre-audit-source-review.json
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase inventory-audit
```

The optional input is embedded in full alongside its exact file lock. Its unresolved material findings cannot be ignored. The independent auditor uses the existing accepted-audit schema. An ordinary accepted first audit has no prior failed cycle, exception authorization, or correction history. A true rejection uses `schemaVersion: 2.0-team-inventory-rejection`, `status: rejected-inventory-preserved`, `verdict: reject`, `approvedForScoring: false`, and the actual identity/model/source locks, isolation claims, reviewed-source claims, and unresolved findings. The checker preserves a valid rejection as evidence without approving scoring.

An accepted first audit permits `stage --stage accept-inventory`. A rejected first audit permits only the authorized bounded correction: `stage --stage inventory-correction-contract`, then `prepare --phase inventory-correction`, authenticated corrected output, `stage --stage inventory-audit-packet --cycle 2` with any updated source review, and `prepare --phase inventory-reaudit`. A genuinely accepted second audit permits `stage --stage accept-inventory --cycle 2`. Preserve the initial inventory, rejection, correction contract, and actual resolved findings. A second rejection stops the run. Never manufacture rejected audits to satisfy a historical gate.

## Primary judgments, adjudication, and scoring

```sh
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage judgment-packet
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase primary
```

Run both primary roles concurrently in fresh mutually blind contexts. Their evidence is byte-identical and their outputs are disjoint. Roles are `judgments/pass-a` and `judgments/pass-b`. Their packets contain the accepted inventory/audit and complete accepted-cycle pre-audit source review, not merely a pointer to that review.

After both complete and authenticate:

```sh
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage disagreements
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage adjudication-packet
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase adjudication
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage assemble-ledger
```

Before the adjudication packet, `audio/audio-verification.json` must pass the unchanged all-selected-move audio schema. Add a precise `method` and one durable verification input record per move in `inputRecords`; ignored local clips alone cannot support a repository-only replay. The packet retains the complete audio review and source qualifications. The adjudicator receives anonymous disputed options and no primary identities or undisputed ratings. Authenticated adjudication is required before assembling the resolved ledger.

Before scoring, the controller actually reviews both primary outputs, adjudication, and the resolved ledger against source exclusions, speech recognition findings, and speaker ownership. Save `source/source-eligibility-review.json`:

- `status: passed-source-eligibility-review`, exact `debateNumber`/`debateId`.
- `reviewedInputs`: exact file records named `manifest`, `authorization`, `inventory`, `inventoryAudit`, `passA`, `passB`, `adjudication`, `audio`, `finalLedger`.
- `reviewedMoveIds`: every inventory move in order; `unresolvedAffectedMoveIds: []` only if actually resolved.
- `checks`: `exclusionsRespected`, `speakerOwnershipPreserved`, `recognitionErrorsResolved`, `unscoredMaterialExcluded`, `bothPassesAndAdjudicationReviewed`, `finalLedgerReviewed`; each has `passed: true` and source-specific `notes` of at least 40 characters.
- Overall source-specific `notes` of at least 40 characters.

Then run `stage --stage score-once`. The source review and resolved ledger are pinned before the original dedicated calculator runs. There is no score retry. Stability failure is preserved; a sensitivity change of leading team requires a source-specific `score-pass/sensitivity-review.json` with `approvedForPublication: true`, the exact `sensitivity` file record, and rationale, never a replacement score pass.

## Publication and independent checks

Prepare reviewed `publication/metadata.json` with `date`, `title`, `label`, `topicCategory`, canonical `youtubeUrl`, `duration`, precise `sourceNote`, `scoringNote`, and complete source-exact `quotes.pro`/`quotes.con` containing actual `speaker` and `text`. Do not copy another debate's dates, subjects, scopes, or speaker labels.

```sh
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage publication-skeleton --input RUN/publication/metadata.json
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase publication
```

The writer's role is `publication/initial`, with output `publication/initial/output.json`. It fills only `WRITE` strings in the skeleton. The current writing guide, exact scores, complete source/audio qualifications, and novelty map apply. Final tagged publication has the separate path `publication/output.json`; no initial output is overwritten. An unresolved first-output or later repair failure stops the workflow; no automatic replacement or historical exception is implied by this clean-run route.

After authenticated prose and source/editorial review, prepare two fresh mutually blind tag reviewers and the full-union adjudicator:

```sh
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage rhetorical-packets
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase rhetorical
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage rhetorical-adjudication-packet
node scripts/standalone-team-workflow-v2.mjs prepare --debate NNN --phase rhetorical-adjudication
node scripts/standalone-team-workflow-v2.mjs stage --debate NNN --stage tags
```

Roles are `publication/rhetorical-tags/pass-a`, `pass-b`, and `adjudication`. Existing tag definitions, actual speaker attribution, complete move screening, full candidate union, and empty controller overrides remain mandatory. No tag affects a score.

The rhetorical-only planner also freezes `publication/rhetorical-tags/source-qualifications.json` from the complete accepted pre-audit source review and final audio verification. Both blind reviewers and the anonymous adjudicator receive those exact qualifications and their original file locks. A source record containing primary ratings, totals, worker identities, or peer decisions is rejected rather than silently stripped. Existing phase plans and their frozen checker files remain unchanged.

Next run `stage --stage content-parity-packet`, `prepare --phase content-parity`, authenticate the fresh `publication/content-parity` reviewer, and `stage --stage content-parity`. This preserves the established 25-debate reference selection and all absolute/relative depth tests. The independent reviewer supplies only actual source-specific rationales for relative outliers, never rewrites the metrics or approves a substantive deficiency.

Save the actual controller `publication/editorial-audit.json` under the established team editorial contract, then `stage --stage integrate`. This reuses the maintained integration tool and verifies that earlier public records are unchanged. Run page generation and ordinary site checks. `graph` reuses the maintained all-bucket reconciliation. `browser --origin URL --output .assessment-cache/NAME.js` creates the same local/live team replay for the Playwright CLI, with all individual members' profiles, separate team appearances, ranking exclusion, source disclosure with JavaScript off, primary-pass ranges, exact cards/quotes/tags, keyboard/pointer/mobile controls, and graph buckets. Save actual rendering evidence under the established team `rendering/audit.json` contract and close owned browsers/servers.

`stage --stage build-adapter` requires complete editorial, parity, rendering, authenticated provenance, and unchanged scores; it freezes the dedicated v2 public adapter and registry route locally. It does not publish Git changes or certify a live deployment. `stage --stage audit --repository-only` authenticates the actual public catalogue record and durable evidence without raw caption cache files. Ordinary preflight, protected pull request, green checks, merge, Cloudflare deployment-marker verification, and live replay remain required. Keep deployment settings unchanged and retain the exact committed evidence. Remove disposable generated browser adapters after preserving required results.
