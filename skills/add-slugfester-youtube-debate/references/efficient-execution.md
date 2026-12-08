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

## Route and prepare once

For two individuals, use `standalone-workflow.mjs`. For an explicitly authorized new team record, use `standalone-team-workflow-v2.mjs` and `docs/assessment-standalone-team-v2-runner.md`; the common runner still owns reading, authentication, handoff, and timing. Do not rediscover or rebuild the team lane from the historical approximation experiment. Preserve an older unfinished run's registered workflow instead of migrating it mid-assessment.

Resolve source coverage, assessed scope, speaker ownership, complete featured quotations, and disclosures before judgment. Verify that the selected layout and reader-scope disclosure can represent the inventory before freezing it. Keep hosting/control instructions out of blind evidence packets. Run a representative audio pilot before a new transcription route; project the total from actual usage within the existing cumulative cap, without automatic paid retries.

Before the writer's first submission, read the entire unsaved candidate. Check each claim, supporting reason, and resulting inference against its source, including negations and qualifications; distinguish, for example, a claim about influence from one about origins. Review both sides' AI Contribution together for repeated reasoning templates. Inspect tag decisions against the actual catalogue definition and compare outlier rationales with the exact field being justified. These are editorial reviews, not extra model attempts. A saved failure keeps its bytes and consumed attempt; later repair remains within its authorized scope and shard limit.

## Bounded checks and exact packages

Use a fresh output directory for every execution. The runner never replaces a failed record or reruns it automatically. It stores full logs with hashes, commands, input revision/diff, start/finish times, and elapsed time; normal output contains only a short result. Inspect a failing log's relevant tail or search matches, not the entire echoed browser script. Preserve interruption evidence and inspect any `running` receipt before deciding whether its process is still alive.

```sh
node scripts/standalone-release.mjs check --suite repository --output .assessment-cache/repository-final
node scripts/standalone-release.mjs check --suite hosting --output .assessment-cache/hosting-final
node scripts/standalone-release.mjs package --source index --output .assessment-cache/staged-package
node scripts/standalone-release.mjs check --suite precommit --output .assessment-cache/immediate-precommit
```

Use focused tests while repairing a defect. Read their result before launching a dependent full check. Dependent suites stop on failure; only the independent baseline compatibility probes continue to collect diagnoses. Reuse successful evidence while its relevant inputs remain unchanged, except at explicit precommit, committed-package, and deployment boundaries. A recorded revision is evidence, not an automatic cache of passing results. None of these suites substitutes for the source/editorial, target-specific local/live replay, staging reconciliation, or independent comparison requirements.

Stage the intended durable evidence before `package --source index`. This exports exactly the index (Git's staged file set) into a different directory and runs the published registry audit with authentic history, no local caches, and no untracked files. It catches omitted evidence and absolute-path assumptions before the first commit. Review staging independently, including required ignored logs; do not broadly force-add caches. If adding the immediate precommit record changes the staged tree, repeat the staged package audit on that final tree. After committing, run:

```sh
node scripts/standalone-release.mjs package --source HEAD --output .assessment-cache/committed-package
```

The committed replay remains mandatory before push. Never copy missing working files into an export. Export cleanup occurs even after failure, while the result and log remain outside it. The export requires enough disk space to retain 50 GiB free. Promote reviewed durable records out of scratch storage before cleanup, and verify their hashes and actual committed inclusion.

Browser tests now own `scripts/serve-site.py`, with a larger request queue, fresh responses, and a loopback address. They refuse an occupied test port instead of silently testing another checkout. Close an identified server owned by this run; do not kill an unknown process. Keep the maintained browser replay's resource-settling checks before screenshots and navigation; a failed asset remains a failure.

## Completion and cleanup

Follow all protected-branch and Cloudflare gates in `validation-release.md`. Use normally verified `curl` for the live deployment marker as documented in the hosting guide; a local Python certificate error is not permission to disable HTTPS verification. Publication and deployment repairs never restart judgment or scoring.

Close owned browsers/servers and remove disposable adapters/builds after preserving required evidence. Remove reusable dependency links with:

```sh
node scripts/standalone-release.mjs clean-local --receipt .assessment-cache/local-links.json
```

Cleanup refuses replaced links and never deletes their source. Close timers, distinguish elapsed time from active work and parallel worker time, and report actual source limitations, cost, revision, validation, and any unresolved issue.
