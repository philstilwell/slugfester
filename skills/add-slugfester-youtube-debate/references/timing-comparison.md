# Next five debates

Use [five-runs.mjs](../scripts/five-runs.mjs) only in the coordinating chat. Keep times, targets, reports and logs out of reviewer packets. The private folder is `~/Library/Application Support/SlugfesterTiming/next-five/`. The earlier single-run comparison stays intact. Installation arms this series once on this Mac. Never rearm or reset it on a refresh.

## At intake

Keep the actual start of Phil's request for the addition, including source preparation. Use the original coordinating turn's time with its time zone, converting Unix seconds to UTC when needed. Preserve it through pauses. After ordinary duplicate, active-work and eligibility checks, run the following for the next five new two-person assessments. Exclude exploratory checks, tests, duplicates, panels, teams, previously started work and skipped links.

```sh
TRACK="$SKILL_DIR/scripts/five-runs.mjs"
node "$TRACK" status
node "$TRACK" start --video VIDEO_ID --requested-at REQUEST_UTC
```

Use the 11-character video ID. A different chat may own another slot. An existing slot follows the same video through a resume or renumbering. Never claim it again to reset the time. For an already tracked resume, match the original slot in status. Leave interrupted slots open, explain any permanent cancellation and preserve its history. A full series, historical ID or inactive installation needs no new observation. Timing never reserves a catalogue number.

## During work

Continue ordinary stage timers. Use distinctive IDs on the existing intervals below. Give each interval a new lowercase ID ending in the role and sequence number. Use the same stage, kind and ID for the matching stop. Close before changing activities. Time only actual waiting, excluding productive parallel work. Keep first draft, repair work, correction checking and interrupted transfers distinct. Never backdate a missing start.

```sh
node scripts/standalone-workflow.mjs time --debate NNN --stage inventory --kind repair --id correction-check-inventory-1 --event start
node scripts/standalone-workflow.mjs time --debate NNN --stage inventory --kind repair --id correction-check-inventory-1 --event stop
node scripts/standalone-workflow.mjs time --debate NNN --stage judgments --kind wait --id reviewer-wait-primary-1 --event start
node scripts/standalone-workflow.mjs time --debate NNN --stage judgments --kind wait --id reviewer-wait-primary-1 --event stop
```

Preserve first holds, requests and submission receipts. Check for open intervals on resume and before freeze. The [package wrapper](controller-tools.md#clean-exports) times each file preparation separately. Keep the same private cache through measurement. Record unusual source recovery, delays and quality findings in private notes.

## After live verification

After all gates including the live marker, browser replay, direct visual inspection and normal tool cleanup, use the verified checkout with fetched origin/main just before reporting. Retain the final branch commit and actual merge, both full hashes.

```sh
node "$TRACK" finish --debate NNN --head BRANCH_COMMIT --merge MERGED_COMMIT
```

Read and link the private report. Give elapsed time for the twelve phases, time through merge and wrap-up, per-ten-argument figures, correction checks, reviewer waits, preparation time and returned drafts. Compare with the seven historical medians and the last pre-change run. Count overlaps once within each measure. The historical endpoint includes the final reply. Identify missing measures, interruptions and unusual workloads. Check that reading, attribution, independent review, single scoring, editorial and release safeguards were maintained. After the fifth, summarize the five-run medians, per-phase changes, quality findings and remaining bottlenecks. Avoid causal claims from this small sample.

Timing failures never justify rerunning assessment, audio or release work. Keep original receipts, report unresolved gaps, and recover only from verified evidence. No timing result grants approval.
