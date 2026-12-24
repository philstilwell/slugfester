# Controller tools for new two-person debates

Run from the verified checkout with `S="$SKILL_DIR/scripts"`. Use the maintained repository commands as the authority. The helpers never grant approval, submit judgments, change scores or publish. Preserve existing plans. For older or unsupported formats keep all the equivalent original manual checks. Investigate mismatches before continuing. Never work around failed checks.

## Clean exports

At intake after checking the catalogue, run `python3 "$S/package-audit.py" plan`. Check the result before paid work. It measures the current tree, reserves 50 GiB plus working room and prefers internal scratch. When that cannot fit, verify the mounted SANDISK SSD and use a new sparse Apple File System (APFS) image for each export. The file grows as needed. Never unpack a large export directly onto exFAT. Recheck when capacity or mounts change. A plan creates no image.

At the staging and commit boundaries in [efficient execution](efficient-execution.md), first run the appropriate `reconcile` command. It compares every debate file and the registry with the exact Git tree, finds missing local references and flags private paths. Check every unlisted file and every earlier version against preserved bytes or immutable history. Independently reconcile external references, private locks, all intended changes and ignored logs. Resolve any conflict before the corresponding package command. Repeat the staged checks on any changed staged tree.

```sh
python3 "$S/package-audit.py" reconcile --debate NNN --source index
python3 "$S/package-audit.py" package --video VIDEO_ID --source index
python3 "$S/package-audit.py" reconcile --debate NNN --source HEAD
python3 "$S/package-audit.py" package --video VIDEO_ID --source HEAD
```

Each package call remeasures and uses the unchanged release runner with a private temporary directory and a fresh output under `.assessment-cache/intake-VIDEO_ID/exports/`. Check the source, tree, commit, command, log digest, result and cleanup receipt. Match the final staged tree to the committed tree. Reconcile all manifests and required evidence independently before pushing. Preserve earlier attempts. A busy scratch volume belongs to its current run. Never force-detach, erase a volume, or remove a directory by pattern. On interruption use the scratch journal and actual image path, mounted volume identifier and running process to establish ownership. Preserve anything uncertain. Keep the ordinary local link cleanup and remote verification steps.

## Authenticate each reader

Give the worker the exact plan path and numbered read commands from the brief. Include the final numbered line and footer of every batch. As controller, use the actual local worker session and the coordinating chat's identifier. Keep raw session records private.

```sh
python3 "$S/verify-reader.py" --debate NNN --role ROLE --session SESSION --agent /root/NAME --parent THREAD --stage inspect
```

Inspect every tool call for isolation and the actual fresh context. Check the model, effort and literal plan read. The helper checks the worker, parent, model and exact numbered lines including duplicates. Resolve any missing ranges by reading the original lines and footers. After inspection repeat with `--stage reading` to delegate to the maintained authenticator. Inspect the receipt before authoring. After approved submission and another isolation check repeat with `--stage complete`. Never simulate a worker read. Keep both blind pairs separate.

## Return a draft

Preserve the predecessor and findings using the [normal recovery procedure](single-debate-runbook.md). Before sending one consolidated message, save the exact field requests in `corrections.json` beside the preserved predecessor in this role's own `unsaved-review-N/`. Keep the SHA-256 digest in the controller record. Use the actual values in this example.

```json
{
  "debate": "NNN", "role": "publication", "planSha256": "PLAN_HASH",
  "previousSha256": "PRIOR_HASH",
  "requests": [
    {"id":"a","path":["moves",{"move":"MOVE_ID"},"words"],"reason":"Check who proposed the example at the cited event.","excludes":"OLD_PHRASE"},
    {"id":"b","path":["moves",{"move":"MOVE_ID"},"critique"],"reason":"Separate the later clarification from the earlier objection."}
  ]
}
```

Use a separate path for every intended change. Match the comparison's row keys, including move, type and label together for a tag, or `{"events":[FIRST,LAST]}` for coverage. Use zero-based indexes for unkeyed lists. The default action is `changed`. Specify `added`, `removed` or `order` for structural edits. Optional exact `contains` and `excludes` checks apply only to text. Never preselect ratings or labels. Keep factual corrections distinct from invitations to reconsider a judgment.

Provide the original checklist digest with `--checklist-sha256 HASH` on every revision page. Review missing or unchanged requests, stale wording, unexpected edits and linked fields. Even a matched edit requires substantive verification. Record the resolution of each finding, including justified unchanged wording. Read the entire draft through the final footer before deciding. For an ownership or timing error in prose, trace the exact passage, attribution, linked replies, both original judgments, adjudication and locked inputs. Document why the correction is confined to prose before continuing. If an assessment may depend on the error, stop release, preserve the original evidence and follow [exceptional recovery](pre-score-source-review.md). Never edit or recalculate a locked score.

## Browser replay and evidence

After integration and the required site checks, follow [validation and release](validation-release.md) and the Playwright skill. Use the existing offline CLI, installed Chrome and the current repository server. The helper uses one unique session, a private loopback port for local work and the identical repository replay for both targets. Run only the appropriate mode for the current boundary.

```sh
python3 "$S/browser-evidence.py" local --debate NNN
python3 "$S/browser-evidence.py" assemble --debate NNN --run RUN_ID --reviewed-notes FILE
```

Read the full result and inspect every capture directly before assembly. Supply an accurate written visual review. The first command archives and verifies the replay, log, results and screenshots privately. Assembly checks the current publication, score lock, tags, scope, both views, links, controls and distribution. It preserves the screenshots and their hashes, then removes only verified temporary copies. Confirm closure and inspect any failed attempt before recovery. Compare the full catalogue, each side's scores, generated analytics, graph buckets and the new contribution independently. Do not replace a failed record.

After all focused checks, review the logs, source seals, costs, timing and required evidence. Preserve `validation/focused-checks.json` with the actual command results and durable log references, and `validation/timing-at-freeze.json` with closed intervals. Then assemble the initial validation summary with a separate accurate description of checks actually completed.

```sh
python3 "$S/browser-evidence.py" summary --debate NNN --reviewed-notes FILE
```

Review the resulting evidence before registration. Run every later repository, hosting, release and deployment check separately. After both post-merge checks and the matching marker, repeat the browser commands using `live` in place of `local` and the new run ID. Live evidence remains private. Never write back into a frozen debate. Retain the verified archives and remove temporary adapters and owned links only.
