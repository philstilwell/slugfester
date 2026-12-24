# Efficient execution and recovery

Read at intake and use again at release. These controller checks make no paid calls and do not replace source review, isolated assessment, editorial judgment, or any release gate. Use the existing authority for ordinary steps; ask only when scope, spending, attempts, or frozen substance actually requires a new decision.

## Intake and readiness

Use an authenticated current checkout. If the current folder predates these tools or the latest catalogue, fetch and inspect existing worktrees for an unfinished run; otherwise use a clean checkout of fetched `origin/main`. Do not rebuild a missing helper or classify a URL using a stale catalogue.

```sh
node scripts/standalone-release.mjs intake --url 'YOUTUBE_URL'
node scripts/standalone-release.mjs doctor --output .assessment-cache/intake-readiness.json
```

Intake recognizes watch, shortened, live, shorts, and embed URLs. `published-no-op` ends successfully; `resume-existing-run` requires the existing run's status, branch, costs, plans, attempts, and open timers. A candidate in the catalogue with an active registry entry is still unfinished. A registry/catalogue conflict requires inspection. `new-source-review-needed` is not eligibility approval.

Set `SKILL_DIR` to the installed skill directory. For an eligible addition use the [private timing series](timing-comparison.md) and [plan clean export storage](controller-tools.md#clean-exports) at intake. Before paid work or preparing a worker plan, resolve the readiness report and run baseline compatibility once in the authenticated checkout:

```sh
node scripts/standalone-release.mjs check --suite compatibility --output .assessment-cache/baseline-compatibility
```

This checks the published registry, calibration, campaign closure, content parity, and rhetorical audits independently and reports all failures in one execution. Repair an existing baseline/control problem before entangling it with a new assessment. If shared assessment tools must change, verify the change and exact historical snapshot compatibility before freezing new plans. Never rewrite pinned evidence or accept an arbitrary snapshot to silence drift. A source review may proceed during local setup; paid calls and frozen worker execution wait for readiness.

The doctor checks pinned browser tools against the Site Quality workflow, the browser executable, Python/Node, free disk space, and manifest-derived historical cache paths. Its cache check proves presence only; the full validators still authenticate their bytes. It does not discover or authorize assessment models: separately verify the user's required controller and frozen reviewer settings. Pause if a required model is unavailable.

An isolated checkout may reuse the user's existing tools and historical caches without another download:

```sh
node scripts/standalone-release.mjs link-local --from 'EXISTING_CHECKOUT' --receipt .assessment-cache/local-links.json
node scripts/standalone-release.mjs doctor --output .assessment-cache/ready.json
```

This links `node_modules` and only manifest-required historical folders inside `.assessment-cache/captions` and `output/transcribe`, refuses existing link destinations, and journals their exact targets. Do not link the entire caption archive: optional corpus rechecks can otherwise trigger unrelated cloud-file downloads. The two cache parent folders remain owned by the new checkout, so a new video's folder does not get written into the source checkout. Treat linked historical items as read-only. If a destination already exists, inspect it and resolve only the missing dependency; do not replace it or remove another run's files. If the browser tools are absent everywhere, use the existing pinned Site Quality installation procedure. Do not download historical media again merely to satisfy a local check. Clean package audits never receive these links.

## Run independent work together

Start the next independent task as soon as its inputs are ready. Preserve the original phase order wherever one result depends on another. Treat 60 minutes from intake to verified publication as a target. Never use it as a timeout or a reason to change the required model, reading, scope, number of reviews, allowed attempts or checks.

| When | Run together | Wait for |
|---|---|---|
| New, unique video | Check local readiness and run baseline probes while reviewing free public sources, attribution and scope. | Readiness, scope and any required spending authority before paid work. Lock evidence before inventory. |
| Inventory in progress | Check remaining candidate audio against the [listening plan](pre-score-source-review.md#plan-listening-by-exchange) while the isolated worker reads. Prepare the next empty checker and contract and check the disclosure and catalogue identities. | Complete source review, approved inventory, exclusions, row capacity and all locked inputs before preparing primary plans. |
| Primary or tag passes | Launch the two independent reviewers together. Authenticate and release each reader as soon as ready. Review each held draft promptly while the other reviewer works. Keep every response private to its worker. | Both authenticated submissions before extracting disputes or the tag union. Keep required audio checks and fresh adjudication. |
| Score locked | Report the result. While the writer works, inspect upstream changes, confirm references and prepare the independent comparison window and release tools. | Approved writing and frozen critiques before starting the two tag reviews. Keep one writer and one score calculation. |
| Tag review | Prepare independent historical comparisons and check hosting prerequisites. Keep the candidate and every worker input unchanged. | Adjudicated tags, final editorial review and comparison before integration. One controller owns edits to shared pages and data. |
| Generated site ready | Run independent read-only focused validations together. Inspect them, then run repository and early website checks together on the same unchanged files. | All required results before dependent work. Keep browser replays with shared ports or result folders separate. Run hosting tests before building. |
| After merge | Track Site Quality and Cloudflare deployment for the same revision together. | Both successes, matching live marker and full live replay before reporting completion. |

### Prepare each reviewer once

Set `SKILL_DIR` to the directory containing this skill's `SKILL.md`. In the verified checkout use one role directory relative to the debate. The choices are `inventory`, `judgments/pass-a`, `judgments/pass-b`, `adjudication`, `publication`, or `publication/rhetorical-tag-review-1/` followed by `pass-a`, `pass-b` or `adjudication`. Use [review-handoff.mjs](../scripts/review-handoff.mjs) as the controller, never inside a worker.

```sh
node "$SKILL_DIR/scripts/review-handoff.mjs" --debate NNN --role ROLE --brief
```

After freezing a new two-person plan, use this one result to supply just that worker's plan path, model, effort, literal read commands and numeric batches, checker arguments, hold command and instructions. Check them against the manifest. Retain fresh isolated contexts, existing permissions and phase boundaries. The brief grants no authority. For other layouts use the [original commands](single-debate-runbook.md) and [reading ranges](../scripts/reading-ranges.mjs) where supported. Investigate any identity, hash or output conflict.

Each worker reads the entire plan first. For each batch, fill in the literal `FIRST` and `COUNT` for each `[start,count]` pair. Keep the plan path literal on every call. Run a pair concurrently in one tool response when both full outputs fit. Display both numbered outputs with footers in order and read every line. Batches budget up to 40,000 bytes including numbering. Bytes and tokens differ. Split for smaller limits or dense text. Recover any truncated or missing lines in full. Never batch listening requests.

Use [numbered reading verification](controller-tools.md#authenticate-each-reader) as the controller. Check isolation and authenticate the worker's real reading before authoring. A range list, brief or replay cannot prove reading. Release each worker as soon as verified. Never wait for its peer to finish reading or share responses across reviewers.

## Route and prepare once

For two individuals, use `standalone-workflow.mjs`. For an explicitly authorized new team record, use `standalone-team-workflow-v2.mjs` and `docs/assessment-standalone-team-v2-runner.md`; the common runner still owns reading, authentication, handoff, and timing. Do not rediscover or rebuild the team lane from the historical approximation experiment. Preserve an older unfinished run's registered workflow instead of migrating it mid-assessment.

Resolve source coverage, assessed scope, speaker ownership, complete featured quotations, and disclosures before judgment. Verify that the selected layout and reader-scope disclosure can represent the inventory before freezing it. Keep hosting/control instructions out of blind evidence packets. Run a representative audio pilot before a new transcription route; project the total from actual usage within the existing cumulative cap, without automatic paid retries.

Before the writer's first submission, read the entire unsaved candidate. Check each claim, supporting reason, and resulting inference against its source, including negations and qualifications; distinguish, for example, a claim about influence from one about origins. Review both sides' AI Contribution together for repeated reasoning templates. Inspect tag decisions against the actual catalogue definition and compare outlier rationales with the exact field being justified. These are editorial reviews, not extra model attempts. A saved failure keeps its bytes and consumed attempt; later repair remains within its authorized scope and shard limit.

## Reduce avoidable revisions

Use this for new two-person plans. Preserve frozen plans and their helpers on resume. The controller inserts the pure function from [draft-review.mjs](../scripts/draft-review.mjs) once at module scope in each new checker, before pinning it. Read the code directly from the skill file during preparation. Never import a local skill path from repository code. After all original validation succeeds add only `reviewHints` to the existing success result. Test with disposable inputs including an invalid one. Preserve all validations, fields, exit behavior, candidate bytes and hashes.

| Checker | Expression for the parsed candidate | Already permitted evidence |
|---|---|---|
| Inventory | `draftReviewHints('inventory', candidate, {inventory, lock, events})` | Assembly with exact excerpts, source lock and complete indexed events. |
| Both primaries | `draftReviewHints('primary', candidate, {inventory})` | Same checker, locked inventory and that pass's own reasons. |
| Adjudication | `draftReviewHints('adjudication', candidate, {inventory, disputes: packet.disputes})` | Already pinned inventory and anonymous disputes. Review only those disputes. |
| Publication | `draftReviewHints('publication', candidate, {inventory})` | Scored inventory from the writing packet. |
| Both tag passes and tag adjudication | `draftReviewHints(packet.mode === 'blind-review' ? 'rhetorical' : 'rhetorical-adjudication', out, {inventory: source})` | Use only the stripped `source-packet.json` for this lookup. Never open the scored inventory, original judgments or peer decisions. |

Use the actual variable names. Only use evidence already pinned for that role. If an input is absent, omit the optional lookup and inspect the issue manually within the existing scope. Do not expand a packet for a hint.

### Draft from the evidence once

Put only the relevant instructions in each phase contract. In the same authenticated, unsaved attempt, test the approach on a difficult exchange from each applicable side. Keep notes in memory. Avoid a partial handoff or extra approval. Build each entry from that argument's evidence. Derive only mechanical values such as counts, order and exact boundaries automatically. Never manufacture explanations by slicing claims, rotating clauses, swapping names or appending stock text.

* **Inventory.** Before drafting, map every substantive exchange in memory across the complete timed source in order. Within long turns separate independent reasons, objections and replies from restatements. Account for every retained span including the opening and closing clauses and mixed captions. For each passage identify a selected move, a supported repetition or a specific reason for exclusion. Trace earlier targets separately from later replies. Reconcile the map to coverage before the first hold. No target counts or forced balance. For each proposed move check the preceding and following words, voice changes inside captions, split denials and conditions. Identify who supplied the premise, including an outside question behind a second answer. Give the actual voice cue, endpoint, importance, burden and earlier target separately. Confirm complete exact quotations with surrounding words. Resolve overlap and account for local material in every coverage interval, including repetitions and exclusions. Check every unselected range, distinct-reason cue, repeated rationale and stale coverage link in context. After any boundary or ownership change revisit the claim, warrant, inference, source and voice reasons, quotes, prompt range, earlier targets, later replies, coverage, listening requirements, counts and capacity together. Keep genuine distinctions.
* **Primaries and adjudication.** For each decision establish what the speaker argued, what had already been put to them, and their actual opportunity to respond. Use later replies for clarification only. Never charge a speaker for failing to anticipate one. Exclude caption defects, repairs, uncertain names, restarts, alerts, interruptions and third-party conduct from merit, confidence and burden. Reconsider the decision itself and every dependent field if removing that material changes its basis. Escalate unresolved attribution or transcript effects before submission. Keep full criterion review and the adjudicator's dispute limits.
* **Publication.** Draft by move ID from the index below. Verify identity and pronoun referents, each example, the actual speaker's reason and inference, concessions, timing, qualifications, hypothetical status and remaining burden before composing the description and critique. Trace any third-party premise separately. Adjacent cards need independent summaries. Make the remaining test coherent and explain the score through the contribution and limitation. Inspect repeated openings and endings across headings, ownership cues and edited sentences for grammar, drift and mechanical substitutions. Check word and character counts while drafting. Develop the substance if short. Assemble in skeleton order, read each edited sentence for grammar and review all endings and both sides of the AI Contribution together.
* **Blind tags.** Assess every move independently against the frozen catalogue and critique. Locate the actual inference for each serious possibility, including what distinguishes it from a missing premise or an open alternative. Explain no-tag decisions specifically. Check each label on its own evidence. Preserve rejected candidates, the full union, and fresh anonymous adjudication. No target rate.

Run the pinned checker on the complete candidate via standard input. Inspect every hint in context before holding it. A shared word, a timing match, mixed pronouns or a missing phrase cannot establish an error. Check both source locations, actual speaker and definition where applicable. Keep justified wording. Recheck the complete candidate after any edit and mention material findings or uncertainties once in the handoff message. The checker never assigns a rating or label and a clean result grants no approval.

Use the same retained UTF-8 JSON and exact final newline for checking and holding, without an interactive terminal. Report the raw byte count and SHA-256 hash, not a character count or a digest of reserialized JSON. Keep the holder alive for controller review.

### Review a held draft or revision

The controller can use the same helper for every new two-person handoff. The first command displays all fields in pages. Use the second instead for a revision with an already preserved, unsubmitted predecessor from this same role. Use its recorded hash and actual filename. Supported filenames are `reviewed-unsubmitted-candidate.json`, `rejected-unsaved.json` and `rejected.json`.

```sh
node "$SKILL_DIR/scripts/review-handoff.mjs" --debate NNN --role ROLE --sha256 HASH --bytes BYTES
node "$SKILL_DIR/scripts/review-handoff.mjs" --debate NNN --role ROLE --sha256 HASH --bytes BYTES --previous unsaved-review-1/rejected.json --previous-sha256 PRIOR_HASH --checklist-sha256 CHECKLIST_HASH
```

Each call checks the plan, authenticated reading record, absent output and held state, reads the full draft in memory and verifies the exact bytes. The display uses parsed fields. Formatting and JSON key order remain covered by the byte hash. Follow `next` with `--start N` until null, checking the last numbered row and footer on each page. Adjust `--count N` to fit the output window. For truncated results repeat only the missing rows. Page numbers start at one and array paths at zero.

Before requesting changes, prepare the [correction checklist](controller-tools.md#return-a-draft) and retain its digest. For a revision use the second command alone. Check each request and unexpected edit before the earlier values. For an older preserved review without a checklist, omit the checklist option and reconcile every change manually. Read the changed paths, prior values and related inventory links first. The full current draft follows at row `fullStarts`, so the new values need only be displayed once. Check every difference against its source, including additions, removals, reordering, unrelated edits, linked fields and changes to tag context. Check all unchanged fields, agreements and unflagged passages too. Never send the comparison to a peer. Preserve earlier bytes and consumed attempts. For unsupported layouts use the original bounded reads. Resolve a mismatch or unavailable holder through [the existing recovery process](single-debate-runbook.md#2-hold-review-then-save-exact-bytes).

After a complete review, consolidate corrections in one message to the same worker where possible. Give the exact move ID, field, event, speaker, relevant qualification and, for tags, type and name. Never supply a preferred rating or label. Reconsider affected decisions and related fields together within the existing attempt. Preserve unrelated text. Only the controller can authorize recovery or release after the full source and editorial checks. The helper cannot save, approve, release or restart anything.

Before freezing publication inputs check the proposed note with the repository's `hasInternalDebateMetadata(note, 'sourceNote')` from `scripts/lib/publication-source-language.mjs`. Keep accurate source limitations and exact required scope wording. Resolve conflicts before writing. Keep the production validator intact.

### Prepare the writer's index

After verifying the score lock and building the publication skeleton, run [writing-order.mjs](../scripts/writing-order.mjs) from the authenticated checkout before freezing the writing contract.

```sh
node "$SKILL_DIR/scripts/writing-order.mjs" --debate NNN --template
node "$SKILL_DIR/scripts/writing-order.mjs" --debate NNN --annotations VERIFIED_FILE
```

Save the template privately. From the permitted evidence assign every move one or more roles from `own`, `hypothetical`, `attributed`, `quotation`, `clarification` and `concession`. In `note` name whose claim or example it is and identify any change of speaker, condition or timing. Leave it empty only for an unqualified own claim. Use `later` for linked later move IDs and cite unselected or same-caption qualifications by event in the note. No new sources, judgments or guesses. Verify the annotations in the second command. Check the output against the skeleton and include the short table once in the writer's contract. This replaces reconstructing the order from memory. The first column counts displayed cards from one. All event ranges use the original zero-based index. The two reply columns show explicit links in the inventory, which may differ from what appears on the adjacent card. A dash means no recorded link in that column. Check the full evidence for indirect replies, mixed lines and distant qualifications. Never infer an omission from a dash. Resolve identity, input or order mismatches against the frozen evidence before writing. For an unsupported layout, verify the same links manually. Keep the full authenticated reader. Never put publication order, scores or prose into a blind judgment packet.

## Detect concurrent publication early

Run this from the isolated checkout as soon as the score locks, before integrating any shared catalogue files. It can run during independent work on writing. Refresh again before page generation if time has passed. Keep the normal pre-push fetch.

```sh
git fetch origin main && node "$SKILL_DIR/scripts/check-upstream.mjs" --debate NNN
```

[check-upstream.mjs](../scripts/check-upstream.mjs) compares committed history with the fetched main branch and never changes files. A result of 2 calls for inspection. Other failures require diagnosis. Check the actual differences and local edits, including uncommitted evidence. On a new number, video or slug collision, changed locked controls or uncertain ownership, apply the existing identity and recovery rules before integration. Do not automatically merge, renumber or restart. For independent changes, reconcile them in the topic checkout before generating pages, preserve original evidence and upstream corrections, and verify prior catalogue entries against the updated base. Do not change an active worker's inputs. If files would overlap, wait for authenticating that worker and preserve the local changes before reconciliation. Confirm no unresolved paths or conflict markers remain before generating pages. Build once on the combined inputs and keep all required release checks.

The same report forecasts the next scheduled catalogue performance review from the fetched site test and assigned number. If due or unrecognized, inspect the actual test and generated catalogue count before the early website check. When due, measure all required routes, preserve the results and effective limits and follow the existing site policy. Never update a baseline from this forecast or suppress a failure.

## Bounded checks and exact packages

Once the local page checks, graph comparison, and desktop and mobile review pass, save the rendering audit and `validation-summary.json` with the completed checks and actual direct cost. Both assessment audits read these files. Run them next and keep their results and later release evidence separately. Never claim a pending check has passed.

Use [the browser replay and evidence tools](controller-tools.md#browser-replay-and-evidence) and [the clean export wrapper](controller-tools.md#clean-exports) for new two-person runs. The wrapper calls the same release command once per required boundary. Use a fresh output directory for every execution. The runner never replaces a failed record or reruns it automatically. It stores full logs with hashes, commands, input revision/diff, start/finish times, and elapsed time; normal output contains only a short result. Inspect a failing log's relevant tail or search matches, not the entire echoed browser script. Preserve interruption evidence and inspect any `running` receipt before deciding whether its process is still alive.

```sh
node scripts/standalone-release.mjs check --suite verification --output .assessment-cache/verification-final
node scripts/standalone-release.mjs check --suite hosting --output .assessment-cache/hosting-final
python3 "$SKILL_DIR/scripts/package-audit.py" package --video VIDEO_ID --source index
node scripts/standalone-release.mjs check --suite precommit --output .assessment-cache/immediate-precommit
```

The verification suite runs `npm run check` and the earlier `npm run site:preflight` together. Check both results and preserve both logs. On checkouts that lack `verification` in the release help, use the existing `repository` and `precommit` suites in separate directories for these early checks. Always run the fresh immediate precommit check at its own boundary. No other browser job may use the same port or output folder during either preflight.

For the final repository checks, compare the current `postcheck` commands and their successful log entries with the compatibility suite. Record matching results once when the command, inputs, environment, evidence requirements and boundary are identical. Run any missing checks separately. Preserve intake compatibility, target-specific and full audits, both site checks, both package exports and all online checks.

Use focused tests while repairing a defect. Read their result before launching a dependent full check. Dependent commands stop on failure. Independent compatibility and verification checks collect failures, with at most two jobs in each suite. Reuse successful evidence while its relevant inputs remain unchanged, except at explicit precommit, committed-package, and deployment boundaries. A recorded revision is evidence, not an automatic cache of passing results. None of these suites substitutes for the source/editorial, target-specific local/live replay, staging reconciliation, or independent comparison requirements.

Stage the intended durable evidence before `package --source index`. This exports exactly the index (Git's staged file set) into a different directory and runs the published registry audit with authentic history, no local caches, and no untracked files. It catches omitted evidence and absolute-path assumptions before the first commit. Review staging independently, including required ignored logs; do not broadly force-add caches. If adding the immediate precommit record changes the staged tree, repeat the staged package audit on that final tree. After committing, run:

```sh
python3 "$SKILL_DIR/scripts/package-audit.py" package --video VIDEO_ID --source HEAD
```

The committed replay remains mandatory before push. Never copy missing working files into an export. Export cleanup occurs even after failure, while the result and log remain outside it. The export requires enough disk space to retain 50 GiB free. Promote reviewed durable records out of scratch storage before cleanup, and verify their hashes and actual committed inclusion.

Browser tests now own `scripts/serve-site.py`, with a larger request queue, fresh responses, and a loopback address. They refuse an occupied test port instead of silently testing another checkout. Close an identified server owned by this run; do not kill an unknown process. Keep the maintained browser replay's resource-settling checks before screenshots and navigation; a failed asset remains a failure.

## Completion and cleanup

Record the intake start in private run evidence even before a debate number exists. Record source review, first inventory, calculation, writing, tags, release checks, online checks and final verification from their actual boundaries. Keep private progress pointers to the last verified artifact and outstanding dependency. On resumption reconcile them with the source hash, listening journal, worker status, remaining attempts and open timers. Do not recreate an active handoff or rerun a completed check to reconstruct timing. Count simultaneous activities once. Report elapsed time separately from recorded repair time, confirmed audio duration and untracked intervals.

Use the intake timestamp and private listening journal for the period before the first assessment timer. Record the first draft hold, first correction request and final acceptance separately using existing timestamps. Time original drafting as work, and distinguish reviewer corrections from interrupted transfers. Close the integration timer and inspect open intervals before registering the assessment as frozen. Keep subsequent release timestamps outside it. Once the scores and scope are verified, report the result in the next update and identify the remaining checks. At completion distinguish intake to score lock, writing, tag review, local checks, remote checks and live verification. Give the duration of the recording reviewed separately. Count overlapping intervals once and leave gaps unattributed. Time spent checking corrections includes necessary review and cannot be claimed as time saved.

Follow all protected-branch and Cloudflare gates in `validation-release.md`. Use normally verified `curl` for the live deployment marker as documented in the hosting guide; a local Python certificate error is not permission to disable HTTPS verification. Publication and deployment repairs never restart judgment or scoring.

Close owned browsers/servers and remove disposable adapters/builds after preserving required evidence. Remove reusable dependency links with:

```sh
node scripts/standalone-release.mjs clean-local --receipt .assessment-cache/local-links.json
```

Cleanup refuses replaced links and never deletes their source. Close timers, distinguish elapsed time from active work and parallel worker time, and report actual source limitations, cost, revision, validation, and any unresolved issue.
