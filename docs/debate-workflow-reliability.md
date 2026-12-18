# Debate intake and release reliability

The debate 309 release was ultimately verified, but preventable setup and release failures caused repeated work. Its assessment, score pass, evidence, approvals, and rejected attempts remain unchanged. The improvements below apply to future additions and resumptions.

| Observed problem | Prevention now in place |
|---|---|
| Missing browser tools and historical sources appeared in separate late validation attempts. | `standalone-release.mjs doctor` reports dependencies and manifest-derived cache prerequisites together. `link-local` reuses existing files without downloading media and records reversible links. |
| Historical control compatibility was discovered after the new assessment. | An independent compatibility suite runs at intake, before paid work or frozen worker plans; it collects all baseline failures. |
| A broad check started before its prerequisite's failure was inspected. | Dependent release commands stop at the first failure. Each execution has a new directory, retained logs, exact exit status, and start/finish times; no automatic retries. |
| The test server reset concurrent asset connections; a reused port could serve another checkout. | The maintained loopback server has a 128-request queue and fresh responses. Playwright owns it and refuses an occupied port. |
| The first clean committed replay found checkout-specific output paths. | In addition to the existing published-plan portability fix, the maintained package command audits the exact staged files in a different directory before commit, then the actual committed files before push. Neither receives local caches or untracked evidence. |
| Complete-quote and writing instructions had diverged between installed and repository copies. | Both copies now agree, retain complete-thought/source-fidelity checks, and explicitly route authorized new team records to the maintained team-v2 tools. |
| Repeated prose repairs and an inaccurate comparison rationale consumed time. | The instructions require full unsaved review of source meaning, qualifications, inferential steps, both sides' prose patterns, tag definitions, and field-specific outlier explanations before first submission. Saved failures and attempt limits remain binding. |
| An activity timer stayed open across later phases. | Phase transitions and resume/completion checks must close or explicitly qualify open intervals; release commands time themselves. |

The release helper has no model, paid-service, scoring, retry, commit, or publishing command. It complements the existing controllers and audits. Source eligibility, fresh isolated reviewers, the single score pass, complete quotations, independent comparison, local/live replay, protected-branch checks, and production verification remain required. Faster processing does not mean fewer assessment safeguards.

## Parallel work and elapsed time

Debate 313 took about 39 minutes from intake to the score and 99 minutes to verified publication. The two primary passes already overlapped, as did the two tag passes. The new [schedule](../skills/add-slugfester-youtube-debate/references/efficient-execution.md#run-independent-work-together) overlaps preparation with isolated reviews and keeps all evidence and approval boundaries. Record intake, score lock, writing, tags, release and live verification separately. Compare elapsed time across similar runs, counting overlaps once. An hour is a target for the full process, never a cutoff for review.

In a local replay of the eight reading assignments, pairing bounded reads yielded 135 batches for the same 4,259,542 bytes, compared with 171 recorded evidence responses. Each reconstructed reader matched byte for byte. The helper supplies line ranges only. Real reviewers must still read and authenticate the full inputs. The same 79 browser tests passed once each in 132 seconds with one worker and 67 seconds with two. These component measurements do not predict end-to-end time.

Use `check --suite verification` only after the generated site's focused checks pass. It runs repository checks alongside the earlier website preflight, preserving separate logs. The fresh immediate precommit preflight, package audits, production deployment and live verification remain separate. Browser tests use two workers across files and keep the original order within a file. Baseline compatibility checks run at most two at a time. Tests retain the same assertions, thresholds and zero retries.

Run `node scripts/standalone-release.mjs help` for its commands. The operational instructions are in [efficient execution](../skills/add-slugfester-youtube-debate/references/efficient-execution.md). Regression coverage is in `tests/standalone-release.test.mjs` and runs in the existing workflow test command and Site Quality job.
