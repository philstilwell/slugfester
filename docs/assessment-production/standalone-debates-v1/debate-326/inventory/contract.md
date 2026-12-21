# Score-blind inventory contract

Produce one JSON object with exactly motion, routes, sections, moves, coverageAudit, speakerAttributionReview, selectionBalanceAudit, publicationCapacityAudit. No ratings, totals, winner, critiques, tags or AI contribution. The controller mechanically adds identity and exact source excerpts.

Read the execution plan and complete maintained reader through bounded untruncated calls, including every canonical source event, source restriction and shared block. Transcript event indices are ZERO-BASED. The reader adds separate ONE-BASED line labels. startEvent/endEvent use canonical zero-based indices. Never inspect other debates, assessments, peer outputs, credentials, session logs or external sources. Checker implementation is pinned executable input, not mandatory reading.

## Identity and scope

Use the exact motion “Is moral realism true?” Pro is Apollo (P), con is Darth Arianus (D). There are only two substantive speakers. Distinguish the case for realism from challenges to the other side’s particular account. Preserve both logical and probabilistic burdens. Use only what was actually argued in this video. Apply all of the source notes, including the scope, corrections, qualifications, and both effective closings.

Canonical lines give zero-based event, start and end milliseconds, then floor code P or D, mixed/uncertain boundary M or excluded X, then raw caption text. Begin and end moves on the assigned speaker’s clear speech. Never span X. Keep breaks at changes of speaker. Where a brief interjection is necessary inside an argument, identify it and exclude it from claims and quotes. Confirm raw quote substrings after joining cue texts with single spaces. Keep only independently intelligible complete thoughts, retaining needed context. Do not quote personal or graphic examples. Do not treat hypothetical illustrations as admissions or adopt an opponent’s description of a position in place of its actual qualifications.

## Routes and sections

Exactly two routes {side,speaker,bridges}, each with 3–7 unique {bridgeId,tier,description}: exactly one motion tier, at least one central and one subsidiary. Bridge IDs globally unique and side-owned. Describe burdens and observable success criteria, not achievements.

Use 4–7 coherent topical sections {sectionId,title,weightPercent,rationale}. Unique descriptive lowercase-slug IDs, never s1/s2. Positive integer weights total 100, reflecting motion importance before judgment. Each section has genuine moves from both sides. Three selected moves per side is ordinary, four maximum. Each fourth needs a source-specific distinct/nonmergeable/independently-assessable rationale. Keep coherent paired exchanges together and preserve chronology and reply meaning; do not manufacture symmetry or omit a material distinction for display.

## Moves

Select 8–48 load-bearing moves in chronological order. Each has:
- moveId: unique descriptive lowercase slug, never m1/m2.
- side, speaker, sectionId: exact identities.
- moveKind: constructive or reply.
- claim, warrant, inference: separate faithful descriptions without ratings.
- startEvent,endEvent: inclusive ZERO-BASED event indices, smallest complete contiguous passage supplying claim and reason.
- sourceSpanSelectionRationale: specific boundaries, at least 40 characters. Over 2200 source characters needs a compelling complete-argument rationale of at least 100 characters.
- quoteEligibleExactSpans: zero to two exact complete 3–18 word source substrings, [] when unsuitable. At least one complete-thought candidate per side. Clear referents, necessary qualifications; never silently fix caption words.
- attributionConfidence: high/medium/low; attributionRationale; audioVerificationReason. Do not blanket-certify uncertain ownership. Below-high requires verification later.
- importance: integer 1–3 and importanceRationale based on burden, not quality.
- burdenContact: {bridgeId,tier,rationale}, side-owned.
- respondsToIds: earlier selected IDs, or [] for constructive moves.
- responseComponents: replies require {targetMoveId,description} for every selected target; constructive moves use [].

Retain load-bearing selected reply targets. Repetition alone is not another move; new distinctions and substantive later answers matter. Review all concluding replies, without creating scored rows for simple recapitulation. Mixed spans must identify the scored voice and exclude other-speaker words from claims and quotations. Account for changes of view, role-play and the distinction between an actual commitment and a position explored for argument.

## Audits

coverageAudit is an array of contiguous intervals accounting for every event from first through last. Use {startEvent,endEvent,selectedMoveIds,rationale}. Trace the local reasoning, later refinements, returns to earlier exchanges, omissions, repetition and exclusions. Distinguish connections between ideas from local evidence. Include the final replies and closing.

speakerAttributionReview is an object explaining actual handoffs, voice cues, address, continuity and mixed spans. The controller listened. Do not claim human review. Flag any residual attribution uncertainty.

selectionBalanceAudit: {thresholds:{totalAbsoluteDifference:3,sectionAbsoluteDifference:2},totals:{pro:N,con:N,absoluteDifference:N},sections:[{sectionId,pro:N,con:N,absoluteDifference:N}],rationaleRequired:boolean,rationale:string}. Sections in locked order. Rationale required when total difference >=3 or any section difference >=2; explain why asymmetric moves are load-bearing.

publicationCapacityAudit: {maximumSelectedMovesPerSidePerSection:4,sections:[{sectionId,pro:N,con:N,withinCapacity:boolean,fourthRowRequired:boolean,fourthRowAuthorized:boolean,rationale:string}],allSectionsWithinCapacity:boolean,allFourthRowsPreauthorized:boolean}. fourthRowRequired means either side has four. fourthRowAuthorized true for ordinary rows or justified fourth rows. Controller independently recomputes every count.


## One submission

Confirm the plan's absolute destination. Read the complete packet, report a complete-reading checkpoint and WAIT for controller authentication before authoring. Then prepare the candidate in memory, check through stdin and send exact bytes to handoff hold. No candidate draft file. Controller alone reviews and releases its first save. Never self-approve, revise a saved output, spawn agents, make paid calls or inspect session logs. One fresh context, one attempt, zero automatic retries. Unsaved corrections remain within that same context and attempt.

## Review before handing off

After authenticated reading, check the first few moves in memory for specificity and fidelity before continuing. Work through every round in source order. For each coverage interval, compare the actual local claim with the cited moves. If all are elsewhere, identify a genuine recap, a justified omission or a distinct argument. Do not force symmetry. Test at least one mixed exchange when present. Give each move its own voice cue, reason for the span, importance, burden and reply link. Identify the outside prompt and its event range for each affected reply, including second answers. Keep only complete exact quotations. Never place a paraphrase in quotation marks. No outside substantive prompt occurs here. Inspect the full checker report and every reviewHints item. Hints prompt inspection and have no scoring effect. A clean report is not approval.
