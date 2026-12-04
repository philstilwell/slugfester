# Response-opportunity badges

The claim-level **No opportunity to respond** badge explains a documented limit
on the opposing speaker's chance to answer. It is a presentation annotation,
not a new assessment, a fallacy label, a concession, or a score adjustment.

The initial annotations use these existing records:

- Debate 304, Swinburne–Ehrman: `swinburne-final-heaven-sequence` at 1:15:19 and
  `swinburne-final-prebirth-choice-parable` at 1:17:24. The
  [reader-scope restrictions](assessment-production/standalone-debates-v1/debate-304/source/reader-scope-disclosure.json)
  explicitly identify both closing arguments and state that Ehrman has no later
  reply opportunity.
- Debate 303, Craig–Nugent: `resurrection-development` at 1:46:12. The
  [reader-scope restrictions](assessment-production/standalone-debates-v1/debate-303/source/reader-scope-disclosure.json)
  explicitly preserve Nugent's final reply and Craig's lack of a further formal
  reply opportunity. The explanation preserves the exclusion of the later
  audience discussion.

`src/data/response-opportunity.js` keeps annotations separate from the frozen
assessment data. A badge requires an exact debate ID, move ID, side, timestamp,
claim text and opposing speaker match. Changed or unannotated records receive
no badge. Never infer the limitation from an empty opposing card, an unanswered
claim, a score, a final timestamp, or a generic scope warning. Add future cases
only after identifying explicit evidence for that claim and the affected speaker,
and extend the evidence checks in `tests/response-opportunity.test.mjs`.

The native details control supports mouse, touch and keyboard interaction. The
static summary uses the same renderer for any annotated claim it includes; it
does not introduce an annotation for claims omitted from that summary.

Run the annotation tests, browser tests, and normal repository checks after
changes. Regenerate the site with `npm run seo` so the annotation module, styles
and page content receive a consistent cache version.
