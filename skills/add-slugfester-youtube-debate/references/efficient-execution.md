# Efficient execution and recovery

Read at intake and use again at release. These controller checks make no paid calls and do not replace source review, isolated assessment, editorial judgment, or any release gate. Use the existing authority for ordinary steps; ask only when scope, spending, attempts, or frozen substance actually requires a new decision.

## Intake and readiness

Use an authenticated current checkout. If the current folder predates these tools or the latest catalogue, fetch and inspect existing worktrees for an unfinished run; otherwise use a clean checkout of fetched `origin/main`. Do not rebuild a missing helper or classify a URL using a stale catalogue.

```sh
node scripts/standalone-release.mjs intake --url 'YOUTUBE_URL'
node scripts/standalone-release.mjs doctor --output .assessment-cache/intake-readiness.json
```

Intake recognizes watch, shortened, live, shorts, and embed URLs. `published-no-op` ends successfully; `resume-existing-run` requires the existing run's status, branch, costs, plans, attempts, and open timers. A candidate in the catalogue with an active registry entry is still unfinished. A registry/catalogue conflict requires inspection. `new-source-review-needed` is not eligibility approval.

Before paid work or preparing a worker plan, resolve the readiness report and run baseline compatibility once in the authenticated checkout:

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

### Batch evidence without skipping lines

For a new isolated plan, the controller runs `node "$SKILL_DIR/scripts/reading-ranges.mjs" PLAN` in the checkout. Give the corresponding worker just the numeric batches with its existing plan instructions. Each batch contains one or two `[start,count]` pairs. After reading its entire plan, the worker runs the existing `node scripts/standalone-workflow.mjs read --debate NNN --plan PLAN --start FIRST --count COUNT` for each pair. Use the literal plan path in each tool call. Issue paired reads concurrently in one response only when both complete outputs fit. Present both numbered outputs in order, with footers, and read every line before continuing. Never share a session or evidence across reviewers.

The helper checks the reader hash and budgets up to 40,000 bytes per batch, including numbering. Bytes and tokens differ. Lower the optional byte limit or split ranges for smaller tool limits, dense text or truncation. Read any uncovered lines in full. For an unsupported plan use the existing individual reads. Investigate a hash mismatch before continuing. Only the unchanged authenticator and controller inspection can release a worker. A range list or local replay cannot prove reviewer reading.

When two ranges fit, send the two literal reads together in one tool call with an adequate output allowance for each and for their combined result. Emit both outputs in order. A narrower tool limit takes precedence. Retain the full plan path on every call and verify the worker actually saw the complete text. Never batch listening requests.

## Route and prepare once

For two individuals, use `standalone-workflow.mjs`. For an explicitly authorized new team record, use `standalone-team-workflow-v2.mjs` and `docs/assessment-standalone-team-v2-runner.md`; the common runner still owns reading, authentication, handoff, and timing. Do not rediscover or rebuild the team lane from the historical approximation experiment. Preserve an older unfinished run's registered workflow instead of migrating it mid-assessment.

Resolve source coverage, assessed scope, speaker ownership, complete featured quotations, and disclosures before judgment. Verify that the selected layout and reader-scope disclosure can represent the inventory before freezing it. Keep hosting/control instructions out of blind evidence packets. Run a representative audio pilot before a new transcription route; project the total from actual usage within the existing cumulative cap, without automatic paid retries.

Before the writer's first submission, read the entire unsaved candidate. Check each claim, supporting reason, and resulting inference against its source, including negations and qualifications; distinguish, for example, a claim about influence from one about origins. Review both sides' AI Contribution together for repeated reasoning templates. Inspect tag decisions against the actual catalogue definition and compare outlier rationales with the exact field being justified. These are editorial reviews, not extra model attempts. A saved failure keeps its bytes and consumed attempt; later repair remains within its authorized scope and shard limit.

## Reduce avoidable revisions

Apply these steps to new two-person runs. Preserve already frozen plans. Set `SKILL_DIR` to the folder containing this skill's `SKILL.md`. The controller prepares the checks. Workers keep their existing evidence boundaries.

Inline the pure function from [draft-review.mjs](../scripts/draft-review.mjs) once at module scope before freezing each new checker below. After the original validation succeeds, add `reviewHints` to the existing success result. Use the original parsed candidate with these arguments. Use only the phase's pinned inputs. Test on disposable data before pinning. Preserve all checks, result fields, exit behavior, candidate bytes and hashes. Never import a local skill path from repository code.

| Checker | Value of `reviewHints` | Input already available to the checker |
|---|---|---|
| Inventory | `draftReviewHints('inventory', candidate, {inventory: inv, lock, events})` | The just-assembled inventory with exact excerpts, source lock and complete indexed caption events. Use the actual variable names. |
| Both primaries | `draftReviewHints('primary', candidate)` | Each reviewer sees only their own reasons. Use one identical checker for both. |
| Dispute adjudication | `draftReviewHints('adjudication', candidate)` | Only the proposed resolutions. Keep anonymous options and existing dispute limits. |
| Publication | `draftReviewHints('publication', candidate, {inventory})` | The scored inventory from the writer's frozen inputs. |

Put only the relevant instructions in each phase contract. Within the same authenticated, unsaved attempt, test the approach on a difficult exchange from each applicable side before applying a pattern to the rest. Keep working notes in memory. Never send a partial candidate to the handoff or add a separate approval round.

* **Inventory.** Work from the full timed source in order. Start with a mixed handoff, a conditional or a third-party exchange when present. For each such exchange locate the last words before the span and the first words after it, each intervening voice, any split denial and the source of the premise. A caption's lead can change mid-line. Check each proposed quotation with the words on either side. Keep only exact, complete thoughts and never put paraphrases in quotation marks. Give every move its own voice cue, span rationale, importance, burden and actual reply links. Trace even second answers to the outside prompt and its event range. For every coverage interval, check whether moves cited elsewhere really account for the local argument. Distinguish a recap, an omission and a distinct contribution. Preserve all genuine distinctions and recompute counts and capacity after edits.
* **Primaries and adjudicator.** Before assigning a value or choosing an option, isolate the clear argument and what the speaker could have answered at that point. Use later qualifications to clarify positions. Never require anticipation. Keep editorial work, caption damage, excluded names, alerts and restarts out of reasons for merit, confidence and burden. Test the decision again without that material. Reconsider every dependent judgment if the basis changes. Escalate unresolved source effects before submission. Keep the full criterion-by-criterion review and the adjudicator's dispute-only scope.
* **Publication.** Use the index below to draft by move ID, then assemble in the exact skeleton order. For every example, concession and challenge, locate the speaker's own words, reply target, qualifications, later corrections and outstanding burden before writing. Separate a prompt from an answer and a hypothetical from a report. Check that the example belongs to this exchange even when the same speaker uses it elsewhere. Check both word and character counts as each card is written. If short, develop the actual evidence or limitation. Never pad, rotate endings, truncate or join clauses automatically to meet a limit. Read each edited sentence in full for grammar, missing conditions and leftover instructions. Review the entire set of endings and both sides of the AI Contribution together.
* **Blind tags.** For each serious possibility, check which specific inference would satisfy the local definition. Separate a missing premise or unresolved alternative from a positive claim that a conclusion follows. Preserve the full independent review, rejected candidates and fresh adjudication of the union.

Run the pinned checker on the complete candidate via standard input. Inspect all warnings before holding the bytes. Review source spans and quotation context as navigation aids. Inspect possible cross-exchange examples against both passages. Shared words alone cannot settle ownership. The worker checks affected decisions and related fields within the original attempt, then rechecks the complete candidate after any edit. Include a brief account of material findings and remaining uncertainties with the ordinary handoff message. Legitimate repetitions and comparisons may stand. Never revise merely to clear a warning. The controller still reviews the entire held candidate, including unflagged passages and agreements.

* After a complete review, return one consolidated list to that same worker wherever possible. Key each issue by exact move ID and field, plus label type and name for tag decisions. Include the source event, speaker and qualification to verify. Distinguish the underlying claim from an opponent’s hypothetical, and an unsupported claim from a fallacy. Give no preferred rating or label. The worker must reconsider every dependent field and preserve unrelated text. Compare the entire revision to the preserved prior bytes, inspect every difference in context and recheck the whole candidate before release. Keep original attempts, limits and rejected bytes. Never share peer feedback or authorize another submission.
* For the memory handoff, use the same retained UTF-8 JSON plus its exact final newline on standard input for checking and holding, with no interactive terminal. Compare byte counts and hashes. JavaScript string length counts UTF-16 units. It can differ from the byte count even for identical text. Leave the holder alive for controller review. Only the controller may authorize a release or [documented recovery](single-debate-runbook.md#2-hold-review-then-save-exact-bytes).
* Before freezing publication inputs, check the proposed note with the repository's `hasInternalDebateMetadata(note, 'sourceNote')` from `scripts/lib/publication-source-language.mjs`. Use plain, accurate wording for source limitations and preserve the exact required scope disclosure. Resolve any conflict before writing. Keep the production validator intact.

### Prepare the writer's index

After verifying the score lock and building the publication skeleton, run [writing-order.mjs](../scripts/writing-order.mjs) from the authenticated checkout before freezing the writing contract.

```sh
node "$SKILL_DIR/scripts/writing-order.mjs" --debate NNN
```

Check the output against the skeleton and include the short table once in the writer's contract. This replaces reconstructing the order from memory. The first column counts displayed cards from one. All event ranges use the original zero-based index. The two reply columns show explicit links in the inventory, which may differ from what appears on the adjacent card. A dash means no recorded link in that column. Check the full evidence for indirect replies, mixed lines and distant qualifications. Never infer an omission from a dash. Resolve identity, input or order mismatches against the frozen evidence before writing. For an unsupported layout, verify the same links manually. Keep the full authenticated reader. Never put publication order, scores or prose into a blind judgment packet.

## Detect concurrent publication early

Run this from the isolated checkout as soon as the score locks, before integrating any shared catalogue files. It can run during independent work on writing. Refresh again before page generation if time has passed. Keep the normal pre-push fetch.

```sh
git fetch origin main && node "$SKILL_DIR/scripts/check-upstream.mjs" --debate NNN
```

[check-upstream.mjs](../scripts/check-upstream.mjs) compares committed history with the fetched main branch and never changes files. A result of 2 calls for inspection. Other failures require diagnosis. Check the actual differences and local edits, including uncommitted evidence. On a new number, video or slug collision, changed locked controls or uncertain ownership, apply the existing identity and recovery rules before integration. Do not automatically merge, renumber or restart. For independent changes, reconcile them in the topic checkout before generating pages, preserve original evidence and upstream corrections, and verify prior catalogue entries against the updated base. Do not change an active worker's inputs. If files would overlap, wait for authenticating that worker and preserve the local changes before reconciliation. Confirm no unresolved paths or conflict markers remain before generating pages. Build once on the combined inputs and keep all required release checks.

## Bounded checks and exact packages

Once the local page checks, graph comparison, and desktop and mobile review pass, save the rendering audit and `validation-summary.json` with the completed checks and actual direct cost. Both assessment audits read these files. Run them next and keep their results and later release evidence separately. Never claim a pending check has passed.

Use a fresh output directory for every execution. The runner never replaces a failed record or reruns it automatically. It stores full logs with hashes, commands, input revision/diff, start/finish times, and elapsed time; normal output contains only a short result. Inspect a failing log's relevant tail or search matches, not the entire echoed browser script. Preserve interruption evidence and inspect any `running` receipt before deciding whether its process is still alive.

```sh
node scripts/standalone-release.mjs check --suite verification --output .assessment-cache/verification-final
node scripts/standalone-release.mjs check --suite hosting --output .assessment-cache/hosting-final
node scripts/standalone-release.mjs package --source index --output .assessment-cache/staged-package
node scripts/standalone-release.mjs check --suite precommit --output .assessment-cache/immediate-precommit
```

The verification suite runs `npm run check` and the earlier `npm run site:preflight` together. Check both results and preserve both logs. On checkouts that lack `verification` in the release help, use the existing `repository` and `precommit` suites in separate directories for these early checks. Always run the fresh immediate precommit check at its own boundary. No other browser job may use the same port or output folder during either preflight.

Use focused tests while repairing a defect. Read their result before launching a dependent full check. Dependent commands stop on failure. Independent compatibility and verification checks collect failures, with at most two jobs in each suite. Reuse successful evidence while its relevant inputs remain unchanged, except at explicit precommit, committed-package, and deployment boundaries. A recorded revision is evidence, not an automatic cache of passing results. None of these suites substitutes for the source/editorial, target-specific local/live replay, staging reconciliation, or independent comparison requirements.

Stage the intended durable evidence before `package --source index`. This exports exactly the index (Git's staged file set) into a different directory and runs the published registry audit with authentic history, no local caches, and no untracked files. It catches omitted evidence and absolute-path assumptions before the first commit. Review staging independently, including required ignored logs; do not broadly force-add caches. If adding the immediate precommit record changes the staged tree, repeat the staged package audit on that final tree. After committing, run:

```sh
node scripts/standalone-release.mjs package --source HEAD --output .assessment-cache/committed-package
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
