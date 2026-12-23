# One-run timing comparison

Only the coordinating chat uses [phase-timing.mjs](../scripts/phase-timing.mjs). It reads milestones already recorded by the normal workflow. Keep all evidence, review, timing, spending and publication rules. Never give a reviewer these statistics or a time target. The measurement is separate from the assessment and cannot grant or withhold approval.

## At intake

Check the private observation after normal duplicate and active-work checks. Set `SKILL_DIR` to this installed skill directory. An `inactive` or `complete` result needs no further action for a new video.

```sh
node "$SKILL_DIR/scripts/phase-timing.mjs" status
```

For `ready`, use the first eligible new two-person assessment on this Mac. Exclude duplicate lookups, exploratory reviews, previously started assessments and unrelated work. Use the start of the user's original request for this addition, including any time spent preparing sources. Read the coordinating turn's `startedAt` via the Codex thread tool and convert from Unix seconds to UTC. Keep the timestamp in private intake notes across interruptions. After confirming scope, claim this video once. Use the 11-character ID and an ISO timestamp with its time zone.

```sh
node "$SKILL_DIR/scripts/phase-timing.mjs" start --video VIDEO_ID --requested-at REQUEST_UTC
```

For `tracking`, compare the returned video ID to this one. Continue the recorded observation on a match, including after a pause or renumbering. A different video continues its ordinary workflow without touching this observation. Never reset a start, claim a second observation or reserve a catalogue number through the timing tool.

## During the run

Keep the standard stage timers and record private checkpoints as usual. Preserve actual waiting intervals, repair records, first held drafts and submission receipts. The phase comparison uses the later completion of each pair of parallel reviews. Overlapping correction periods count once and remain included in elapsed time. Record any unusual source recovery, interruptions, editorial difficulties, changes in controls or delays due to other publications for the final interpretation. Keep the final reviewed branch commit and the actual merged commit.

## After verified publication

After the live marker, live page replay and all other checks succeed, close temporary tools and finish the ordinary cleanup. Run this immediately before reporting while the verified checkout still exists, with the final catalogue number and both full commit hashes. Then finish any remaining checkout cleanup. The tool reads the merged evidence and timestamps. It never runs scoring, validates a live deployment or writes to the repository.

```sh
node "$SKILL_DIR/scripts/phase-timing.mjs" finish --debate NNN --head BRANCH_COMMIT --merge MERGED_COMMIT
```

Read the returned private report. Include a link in the final response, plus a concise table comparing every phase with the seven-debate median, showing elapsed minutes and changes. Summarize time through merge and through wrap-up, time per ten arguments from inventory to tag decisions, the number of drafts returned and time from first drafts to approval. Identify gains, regressions and confounding factors. Check that attribution, independent assessments, quality and release checks were preserved. The historical endpoint includes the final reply, so treat the final few seconds as approximate. One observation gives an initial indication, not a causal estimate.

If measurement fails, preserve the original timestamps and resolve the discrepancy from existing evidence. Report any missing phase or unverified endpoint explicitly. Never repeat an assessment, a playback or a release just to recover timing. For an incomplete run, give the available progress and keep the observation open. Keep the private baseline, start, observation and reports under `~/Library/Application Support/SlugfesterTiming/next/`. Never commit those files.
