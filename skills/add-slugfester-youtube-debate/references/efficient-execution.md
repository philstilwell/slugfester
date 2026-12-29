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
| Inventory in progress | Prepare the next empty checker and contract from the existing schema. Check the proposed disclosure and catalogue identities separately. | Approved inventory, exclusions, row capacity and all locked inputs before preparing primary plans. |
| Primary or tag passes | Launch the two independent reviewers together. Authenticate and release each reader as soon as ready. Review each held draft promptly while the other reviewer works. Keep every response private to its worker. | Both authenticated submissions before extracting disputes or the tag union. Keep required audio checks and fresh adjudication. |
| Score locked | Report the result. While the writer works, inspect upstream changes, confirm references and prepare the independent comparison window and release tools. | Approved writing and frozen critiques before starting the two tag reviews. Keep one writer and one score calculation. |
| Tag review | Prepare independent historical comparisons and check hosting prerequisites. Keep the candidate and every worker input unchanged. | Adjudicated tags, final editorial review and comparison before integration. One controller owns edits to shared pages and data. |
| Generated site ready | Run independent read-only focused validations together. Inspect them, then run repository and early website checks together on the same unchanged files. | All required results before dependent work. Keep browser replays with shared ports or result folders separate. Run hosting tests before building. |
| After merge | Track Site Quality and Cloudflare deployment for the same revision together. | Both successes, matching live marker and full live replay before reporting completion. |

### Batch evidence without skipping lines

For a new isolated plan, the controller runs `node "$SKILL_DIR/scripts/reading-ranges.mjs" PLAN` in the checkout. Give the corresponding worker just the numeric batches with its existing plan instructions. Each batch contains one or two `[start,count]` pairs. After reading its entire plan, the worker runs the existing `node scripts/standalone-workflow.mjs read --debate NNN --plan PLAN --start FIRST --count COUNT` for each pair. Use the literal plan path in each tool call. Issue paired reads concurrently in one response only when both complete outputs fit. Present both numbered outputs in order, with footers, and read every line before continuing. Never share a session or evidence across reviewers.

The helper checks the reader hash and budgets up to 40,000 bytes per batch, including numbering. Bytes and tokens differ. Lower the optional byte limit or split ranges for smaller tool limits, dense text or truncation. Read any uncovered lines in full. For an unsupported plan use the existing individual reads. Investigate a hash mismatch before continuing. Only the unchanged authenticator and controller inspection can release a worker. A range list or local replay cannot prove reviewer reading.

## Route and prepare once

For two individuals, use `standalone-workflow.mjs`. For an explicitly authorized new team record, use `standalone-team-workflow-v2.mjs` and `docs/assessment-standalone-team-v2-runner.md`; the common runner still owns reading, authentication, handoff, and timing. Do not rediscover or rebuild the team lane from the historical approximation experiment. Preserve an older unfinished run's registered workflow instead of migrating it mid-assessment.

Resolve source coverage, assessed scope, speaker ownership, complete featured quotations, and disclosures before judgment. Verify that the selected layout and reader-scope disclosure can represent the inventory before freezing it. Keep hosting/control instructions out of blind evidence packets. Run a representative audio pilot before a new transcription route; project the total from actual usage within the existing cumulative cap, without automatic paid retries.

Before the writer's first submission, read the entire unsaved candidate. Check each claim, supporting reason, and resulting inference against its source, including negations and qualifications; distinguish, for example, a claim about influence from one about origins. Review both sides' AI Contribution together for repeated reasoning templates. Inspect tag decisions against the actual catalogue definition and compare outlier rationales with the exact field being justified. These are editorial reviews, not extra model attempts. A saved failure keeps its bytes and consumed attempt; later repair remains within its authorized scope and shard limit.

## Reduce avoidable revisions

Apply these steps to new two-person runs. Preserve already frozen plans. Set `SKILL_DIR` to the folder containing this skill's `SKILL.md`. The controller prepares the checks. Workers keep their existing evidence boundaries.

* Before preparing each inventory, primary or publication plan, inline the pure function from [draft-review.mjs](../scripts/draft-review.mjs) once at module scope in its new checker. Add `reviewHints: draftReviewHints(phase, candidate)` to the existing success result after validation, using the phase literal `'inventory'`, `'primary'` or `'publication'` and the original parsed input. Keep the original checks, result fields, exit behavior, candidate bytes and hash. Use the same checker for both primary passes. Test on disposable inputs before pinning. Never import a local skill path in repository code or give workers access to the skill or another review.
* Put the relevant instruction below in each phase contract. After authenticated reading, have the worker check the first few items for specificity in memory before carrying the style across the whole set. Run the pinned checker on the complete candidate via standard input. Examine its hints before handoff. Hints flag possible problems for inspection, carry no scoring weight, and never require a rewrite just to silence a pattern. A clean report still needs full source and editorial review.
  * Inventory. Give actual turn cues for each speaker. In mixed passages, distinguish who said what. Never put quotation marks around an argument summary as evidence of identity.
  * Primary. For each criterion, explain the particular inference or evidence that justifies the rating. A changed subject label on a stock reason is insufficient. Recheck exclusions and deliberate excerpt endings before attributing a weakness to the speaker.
  * Publication. Explain the actual remaining question and how the answer bears on the score. Check both word and character counts together. If short, develop a specific missing comparison or qualification. Avoid length-only endings and mechanically varied score phrases. Read the revised sentence with its neighbors and check for changed burdens, truncated words and repeated words.
* Group all identified issues from a complete review into one precise response to that same isolated worker where possible. Preserve rejected bytes, recheck the full candidate and review any remaining problems under the original limits. Never share peer feedback, negotiate judgments or authorize extra submissions.
* Before freezing publication inputs, check the proposed note with the repository's `hasInternalDebateMetadata(note, 'sourceNote')` from `scripts/lib/publication-source-language.mjs`. Use plain, accurate wording for source limitations and preserve the exact required scope disclosure. Resolve any conflict before writing. Keep the production validator intact.

### Catch costly draft errors early

Before freezing a new two-person inventory or writing plan, use the focused warnings in the [draft checker](../scripts/draft-review.mjs). Pass the assembled inventory for that stage and `cautions` as the optional third argument `{inventory, cautions}`, alongside any other required inputs. Cautions are zero-based inclusive event pairs from the role's existing, verified source restrictions. Include narrow ranges where a concrete detail, qualification or speaker is unsafe. Keep quotation-only restrictions distinct. Never supply guessed words, extra evidence, reviewer opinions or a suggested selection. Check the cited bounds before pinning. If that input is unavailable use the existing manual trace. Preserve every normal validation and review.

Before freezing the new contract, use the controller command `node "$SKILL_DIR/scripts/draft-brief.mjs" inventory` or `node "$SKILL_DIR/scripts/draft-brief.mjs" publication`. Review its output against the current contract and include that role’s [draft guidance](../scripts/draft-brief.mjs) once. Replace duplicate reminders. Keep the full source and all original instructions. Never change a frozen contract. These checks belong to the current unsaved attempt.

- In the complete pinned check, inspect `sourceLimits`, `importanceEcho`, `replyOrder` and `compressedWording` first, then all other hints and unflagged material. Correct substantive problems before the first hold. Keep justified wording and links. Mention material exceptions in the ordinary handoff. No warning determines a judgment.
- Retain the checked object in that same worker’s private memory until release. On a permitted return, change the named fields and affected dependencies there. Preserve unrelated text. Recheck the complete candidate, serialize once, and use those exact checked bytes for the next hold. Keep the complete independent controller review of every version and all preservation and attempt rules. A lost in-memory draft requires normal recovery.

## Detect concurrent publication early

Run this from the isolated checkout as soon as the score locks, before integrating any shared catalogue files. It can run during independent work on writing. Refresh again before page generation if time has passed. Keep the normal pre-push fetch.

```sh
git fetch origin main && node "$SKILL_DIR/scripts/check-upstream.mjs" --debate NNN
```

[check-upstream.mjs](../scripts/check-upstream.mjs) compares committed history with the fetched main branch and never changes files. A result of 2 calls for inspection. Other failures require diagnosis. Check the actual differences and local edits, including uncommitted evidence. On a new number, video or slug collision, changed locked controls or uncertain ownership, apply the existing identity and recovery rules before integration. Do not automatically merge, renumber or restart. For independent changes, reconcile them in the topic checkout before generating pages, preserve original evidence and upstream corrections, and verify prior catalogue entries against the updated base. Do not change an active worker's inputs. If files would overlap, wait for authenticating that worker and preserve the local changes before reconciliation. Confirm no unresolved paths or conflict markers remain before generating pages. Build once on the combined inputs and keep all required release checks.

## Bounded checks and exact packages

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

Once scores and the scope are verified, report the provisional result in the next progress update and identify what remains before publication. Track intake, assessment, publication preparation and online waiting separately from timestamps. After evidence freezes, use release receipts and check timestamps outside the frozen record. Count parallel intervals once for elapsed time. Distinguish time spent reviewing and revising a draft from any estimate of avoidable delay.

Follow all protected-branch and Cloudflare gates in `validation-release.md`. Use normally verified `curl` for the live deployment marker as documented in the hosting guide; a local Python certificate error is not permission to disable HTTPS verification. Publication and deployment repairs never restart judgment or scoring.

Close owned browsers/servers and remove disposable adapters/builds after preserving required evidence. Remove reusable dependency links with:

```sh
node scripts/standalone-release.mjs clean-local --receipt .assessment-cache/local-links.json
```

Cleanup refuses replaced links and never deletes their source. Close timers, distinguish elapsed time from active work and parallel worker time, and report actual source limitations, cost, revision, validation, and any unresolved issue.
