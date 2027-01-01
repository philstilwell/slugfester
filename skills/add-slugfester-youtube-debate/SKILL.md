---
name: add-slugfester-youtube-debate
description: Assess and publish one new YouTube debate or Premier Plus podcast episode to SLUGFESTER using locked evidence, isolated judgments, adjudication, deterministic scores, and checked publication. Resume unfinished additions; treat published duplicates as a no-op. Not for rescoring or panels.
---

# Add a SLUGFESTER debate from YouTube or Premier Plus

Complete one audited addition through verified live publication. Use the repository's current controls and the run's frozen settings. Use the maintained `scripts/standalone-workflow.mjs` runner; do not reconstruct temporary controllers from a previous debate.

The website is hosted by Cloudflare Pages; GitHub remains the source and review system. When entering release, read the target repository's `docs/hosting/cloudflare-pages-publication.md`. Keep these hosting instructions out of the blind assessment packets.

## Reviewer model for new debates

Use **6 Sol** (`gpt-6-sol`) at **medium** reasoning effort through the user's ChatGPT subscription, with API credentials removed. This is the standing choice for each new two-person addition, including the inventory, both independent judgments, dispute resolution, writing, both rhetorical reviews and their adjudication. Use it for the separate availability check as well. Keep teams on their separate procedure.

For a new two-person entry, set `reviewerProfile` to `sol-6-medium` in the standalone registry and check the resulting `modelSettings` in the manifest. Before freezing a new plan, match the authorization, manifest, contracts, checks and public credit to these settings. Verify each fresh local worker’s actual model and effort against the plan and authenticate its reading. If the required model is unavailable or a check disagrees, pause and report the specific problem. Never silently substitute a worker or label. The public byline names `6 Sol`. Older examples of `5.6 Sol` in shared reassessment references apply to the earlier assessments. Keep all existing frozen settings, credits, evidence and attempt limits on resumption.

## Premier Plus

For a link to a Premier Plus podcast episode, follow [Premier podcasts](references/premier-podcasts.md) alongside the standard assessment and publication requirements. Use the official episode and audio links in place of YouTube and its captions. The returned source key replaces the video ID in all commands and cache paths.

## Start or resume

Read applicable `AGENTS.md`, the installed `reassess-slugfester-debates` skill, and [the runner guide](references/single-debate-runbook.md). Read phase references only when entering that phase; do not load the entire workflow into every reviewer. For new publication contracts and prose, read the repository’s `docs/assessment-writing-guide.md`; freeze it with the writing packet and follow its clearer labels without changing scoring or source restrictions.

1. Run `node scripts/standalone-release.mjs intake --url URL` to canonicalize the source key and check the catalogue and standalone registry. A published duplicate is a successful no-op. Resume an unfinished run with its existing branch, hashes, costs, exclusions, and consumed attempts; never restart assessment to repair publication.
2. For a new run, create a clean isolated checkout and topic branch based on fetched `origin/main`, and record that starting revision. Preserve unrelated work; do not reset the user's checkout or require moving its local `main`. For a resumed run, authenticate the existing checkout and inspect upstream changes without resetting it.
3. Follow [efficient execution](references/efficient-execution.md): establish local prerequisites and baseline compatibility before paid work or frozen worker plans. Record the selected workflow and existing approvals once. The local readiness check does not prove model availability; honor any user-specified model condition separately.
4. Read current production workflow, rubric, publication contract, score policy, schemas, relevant validators, package commands, registry, and newest accepted standalone record. Freeze exact model, effort, source/control hashes, allowed outputs, cost estimate, and attempt limits before assessment.

For a new eligible two-person assessment or a matching resume, check the [one-run timing comparison](references/timing-comparison.md) at intake. If armed, preserve the original request time and track the video through verified publication. Finish the comparison and report every phase before closing the run. Keep timing private and outside reviewer packets.

## Phase routing

| Phase | Read and do |
|---|---|
| Source, inventory, judgments, scoring | [Source and assessment](references/source-assessment.md). Follow [attribution and transcript review](references/pre-score-source-review.md) before freezing evidence, before either primary and before scoring. |
| Writing, fallacies, cognitive biases | [Publication and rhetorical review](references/publication-review.md). Start only after scores lock. |
| Pages, graph, validation, publication | [Validation and release](references/validation-release.md). Test static and interactive pages before the first publication commit. |
| Explicitly authorized two-team recording | [Team runbook](references/team-debate-runbook.md), plus repository team controls. Use its dedicated assessment tools. |

## Mandatory checks before scoring

Read the complete timed transcript first. For new two-person debates, use the [listening plan](references/pre-score-source-review.md#plan-listening-by-exchange) to cover source risks, every proposed passage, its reply targets, prompts, quotations and surrounding context in as few separate listens as the evidence permits. Extend to continuous listening wherever needed. Reconcile every change before accepting the inventory.

Before the first clip and after any interruption or chat condensation, use the [playback checkpoint](references/pre-score-source-review.md#playback-checkpoint) in the same checkout. Route every controller listening request through [audio-review.mjs](scripts/audio-review.mjs). Play only the range it releases. Save what you heard immediately, then continue from uncovered audio or a specific unresolved question. Never restart a pass because earlier messages disappeared.

For every new debate, including authorized teams, [verify ownership and wording](references/pre-score-source-review.md) before judgment. Check all selected arguments and reply targets against audio and surrounding turns, regardless of confidence. Correct supported readings or narrow or exclude unreliable evidence and all dependent inferences. Preserve the original source. Stop if a material effect remains. Never reward or penalize a speaker for a source defect.

Use the controller’s [source review helper](scripts/source-review.mjs) for judgment packets, primary and adjudication plans, ledger assembly and the single score call. It requires a recorded inventory review before judgments and a separate review of every rating and reason before calculation. Verify agreements as well as disputes. Preserve all standard checks and attempt limits. Never bypass failure with a direct runner call.

## Authority and safeguards

- Standing instruction for new debates with two clearly identified opponents (December 18, 2026). Score only the two principal debaters, including their replies to third parties, and disclose the exclusions. Hosts, guests and audience members supply context only, even when they introduce a distinct argument. No fresh permission is needed for this scope. Freeze speaker boundaries before judging and show the exclusions and reply rule before the first score. Preserve frozen scopes on resumption. Genuine panels and third sides remain outside this workflow. Use the separate team procedure only for authorized teams.
- Prefer complete public captions. Inspect timed coverage, alternate tracks, both closings, speaker attribution, and material gaps. Use `transcribe` only when recovery or audio verification requires it. Report a frozen cumulative estimate before paid work; the default transcription cap remains $1.00 unless explicitly overridden for the run. No other paid service, automatic paid retries, or avatars.
- Continue ordinary authorized steps without repeated user approvals. Ask only for a material scope decision, new spending/attempt authority, or a substantive change to frozen assessment. Internal reading and submission releases are controller work, not user approvals.
- Featured quotations must express a complete thought on their own. Select complete source excerpts before freezing the inventory, and retain any qualification or challenge needed to represent the speaker fairly.
- Preserve the complete source, qualifications, exclusions, and exact quotations. Give no credit, penalty, or absence inference from excluded material. Keep the motion byte-identical and positions distinct from speaker names.
- Freeze inventory, semantic sections, burden links, balanced-selection rationale, and independently checked row capacity before judgment. Never drop or rearrange scored moves to fit publication.
- Use two fresh mutually blind primary reviewers on identical evidence, in parallel. Preserve isolation and authenticated reading. A fresh adjudicator resolves only the deterministically extracted disputes after required audio checks. Review source eligibility before running the unchanged calculator exactly once. No manual scores or automatic reruns.
- After scores and critiques freeze, use two fresh mutually blind move-complete tag reviews in parallel, then fresh anonymous adjudication of their entire candidate union. Source-specific no-tag reasoning matters. Tags never change scores; overrides start empty.
- Mechanical checks do not replace source/editorial review. Inspect unsaved candidate prose before first submission. The memory handoff saves exactly the reviewed bytes once; saved failures consume their attempt. Preserve rejected bytes. Subsequent repairs remain limited to authorized shards of at most two fields with one attempt each.
- Preserve frozen historical campaign, calibration, and prior-debate evidence. Route reusable tools by explicit `--debate NNN`; derive identity and counts from the registry, never copied constants.

## Efficient execution and completion

Use the [first-draft checks](references/efficient-execution.md#reduce-avoidable-revisions) for each new two-person phase, including both blind tag passes and tag adjudication. Resolve source and timing issues before scoring. Give the writer the [speaking order and reply links](references/efficient-execution.md#prepare-the-writers-index) after score lock. Use the [reviewer brief](references/efficient-execution.md#prepare-each-reviewer-once) and [held draft comparison](references/efficient-execution.md#review-a-held-draft-or-revision) to avoid rebuilding commands and tracing edits by hand. Review each complete draft against the source, including unflagged and unchanged material. Keep frozen plans intact.

Follow the [parallel schedule](references/efficient-execution.md#run-independent-work-together) from intake through deployment. Give each reviewer only their own reading ranges and release them individually after authentication. Check for upstream changes before editing the shared catalogue and generating pages. Keep those checks outside blind contexts. After interruption, resume at the first unfinished dependency using the recorded evidence. Report the locked result and verified publication as separate milestones. Aim for an hour without cutting evidence, review, or release checks.

Use lossless role packets: each shared evidence block is present once and fully read, with reversible references where duplicated. Keep executable checker source hash-pinned as tool input; reviewers need its result and contract, not repeated implementation reads. Never compact by summarizing away source evidence or exposing peer judgments.

Record active work, waiting, and repairs with stage timers; close each interval when its activity ends, before changing phases. Check for open intervals on resume and before completion. Preserve an accidentally open interval with an honest qualification, never backdate it. Overlapping worker time is reported separately from elapsed time. Inspect each focused-check result before starting a dependent broad check. Use the maintained release runner for durable execution logs and clean staged/committed-package audits. Preserve an interrupted attempt and resume valid artifacts; status reporting is not permission to rerun.

Completion requires all assessment, publication, corpus comparison, prose, rendering, graph, repository, and committed-evidence checks; green required pull-request checks and merge; successful post-merge Site Quality and Cloudflare Pages production deployment; and the matching live deployment marker plus verification against committed data. The legacy GitHub Pages run is not the hosting gate. Close temporary browsers/servers and remove runtime adapters while retaining hashed evidence. Report result, source limitations, cost, validation, publication revision, timing, and cleanup.

After updating this installed skill, validate it and reread this file plus every changed reference in the current chat. That is the in-place refresh; a new chat is unnecessary.
