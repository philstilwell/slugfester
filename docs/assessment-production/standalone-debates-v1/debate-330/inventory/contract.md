# Score-blind inventory contract

Produce one JSON object with exactly motion, routes, sections, moves, coverageAudit, speakerAttributionReview, selectionBalanceAudit, publicationCapacityAudit, moderatorContextAudit. No ratings, totals, winner, critiques, tags or AI contribution. The controller mechanically adds identity and exact source excerpts.

Read the execution plan and complete maintained reader through bounded untruncated calls, including every canonical source event, source restriction and shared block. Transcript event indices are ZERO-BASED. The reader adds separate ONE-BASED line labels. startEvent/endEvent use canonical zero-based indices. Never inspect other debates, assessments, peer outputs, credentials, session logs or external sources. Checker implementation is pinned executable input, not mandatory reading.

## Identity and scope

Exact motion “Do consciousness and near-death experiences support belief in an afterlife?” Pro is Sharon Dirckx. Con is Emily Qureshi-Hurst. Dirckx argues that conscious experience and reports near death challenge a brain-only account and fit a theistic view of life beyond death. Qureshi-Hurst disputes the inference and urges suspended judgment. Neither claims that these reports prove an afterlife. Neither has to prove its impossibility. We score only Sharon Dirckx and Emily Qureshi-Hurst, including their replies to host Andy Kind. His questions, examples and arguments provide context only. We checked the automatic captions against the recording and excluded the opening montage, introductions, promotions and unclear speech. Neither guest loses points for an interruption or a reply time did not allow.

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

Retain load-bearing selected reply targets. Repetition alone is not another move; new distinctions and substantive later answers matter. Review all concluding replies, without creating scored rows for simple recapitulation. Mixed spans must identify the scored voice and exclude other-speaker words from claims and quotations. Moderator prompts cannot become fictitious earlier primary-speaker moves. A primary answer to host context may be constructive unless it also answers an earlier selected opponent move. Preserve all mixed-caption ownership restrictions and the automatic caption limitations.

## Audits

coverageAudit is a contiguous array of {startEvent,endEvent,selectedMoveIds,rationale} for the complete timeline in zero-based event order. Record specific omissions, recaps and reply opportunities. Track both closing turns, changes of emphasis and the role of earlier discussions in the central inference. Connect every move to its local coverage interval. Do not invent missing answers or concessions.

speakerAttributionReview is an object explaining the actual handoffs, named addressees, first-person continuity and mixed spans. The controller listened to the spoken exchange. Do not claim human review. Flag any remaining uncertainty. No benefit or penalty from captions or a third party’s point.

selectionBalanceAudit: {thresholds:{totalAbsoluteDifference:3,sectionAbsoluteDifference:2},totals:{pro:N,con:N,absoluteDifference:N},sections:[{sectionId,pro:N,con:N,absoluteDifference:N}],rationaleRequired:boolean,rationale:string}. Sections in locked order. Rationale required when total difference >=3 or any section difference >=2; explain why asymmetric moves are load-bearing.

publicationCapacityAudit: {maximumSelectedMovesPerSidePerSection:4,sections:[{sectionId,pro:N,con:N,withinCapacity:boolean,fourthRowRequired:boolean,fourthRowAuthorized:boolean,rationale:string}],allSectionsWithinCapacity:boolean,allFourthRowsPreauthorized:boolean}. fourthRowRequired means either side has four. fourthRowAuthorized true for ordinary rows or justified fourth rows. Controller independently recomputes every count.

moderatorContextAudit: {protocolId:"editor-standing-principal-replies-v1",contextOnlyParticipants:["Andy Kind"],primaryRepliesRemainEligible:true,noModeratorMoveSelected:true,allSelectedEvidenceOwnedByAssignedPrimarySpeaker:true,questioningAsymmetryTreatment:string,moves:[...]}. questioningAsymmetryTreatment has at least 80 source-specific characters. Audit moves exactly match selected move order and IDs. Each is {moveId,hostArgumentNotCredited:true,scoredClaimOwnership:string,moderatorPrompt:null|{startEvent,endEvent,summary}}. Ownership >=60 characters and specific to that move's actual voice; no boilerplate replacing review. Prompt indices must precede the selected move's startEvent and summary >=40 characters. Use null if no substantive outside prompt applies; a mixed initial prompt inside the selected source window is described in ownership instead. Never fabricate a separate prior interval.

## One submission

Confirm the plan's absolute destination. Read the complete packet, report a complete-reading checkpoint and WAIT for controller authentication before authoring. Then prepare the candidate in memory, check through stdin and send exact bytes to handoff hold. No candidate draft file. Controller alone reviews and releases its first save. Never self-approve, revise a saved output, spawn agents, make paid calls or inspect session logs. One fresh context, one attempt, zero automatic retries. Unsaved corrections remain within that same context and attempt.

## Before handoff

After authentication, check the first few items in memory for source specificity. Record concrete cues for each speaker, distinguish turns in mixed passages, and never put quotation marks around a paraphrase to establish who spoke. The quoted words must come from that speaker. Use the checker via standard input on the full candidate and inspect reviewHints before handoff. These hints prompt inspection only. A clean result still requires full source review. Use the separate source documents for the complete boundaries.

Use the single motion word for word. Track who actually introduced each point and distinguish a new inference from repetition. Only the two principals can supply moves. For a response to an outside question, record the prior prompt or describe its mixed boundary in ownership. Explain actual cues such as address, explicit self-reference, the continuity of an example or named replies for each attribution. Avoid garbled wording, incomplete quotations, orphan pronouns and fragments. Use exact quotations only when suitable. D is Dirckx and E is Qureshi-Hurst. Never cross H or X. Use only the guest’s own clauses even when the assigned letter includes a handoff. Record the exact boundary for a mixed statement. When two guests speak at a boundary the index allows the lead only as the selected move endpoint. Preserve the reply in the explanation or from an adjacent clear cue. Exclude from quotation all mixed, damaged, reported and qualified fragments including the following cue indices 261, 272, 274, 275, 354, 443, 497, 584, 592, 653, 690, 774, 779, 780, 781, 782, 783, 784, 806, 861, 912, 951, 960, 963, 995, 1031, 1037, 1047, 1069, 1078, 1102, 1126, 1143, 1166, 1167, 1168, 1169, 1170, 1171, 1176, 1177, 1211, 1213, 1214, 1226, 1252, 1366, 1367, 1370, 1425, 1466, 1467, 1468, 1469, 1470, 1482, 1491, 1571, 1603, 1604, 1649, 1676, 1678, 1742, 1792. Keep the guest’s own necessary qualifications inside the span or specify exactly where the speaker adds them.
Work through every round in source order. For each coverage interval, compare the local claim with the cited moves. If all are elsewhere, identify a genuine recap, a justified omission or a distinct argument. Do not force symmetry. Test at least one mixed exchange. Give each move its own voice cue, reason for the span, importance, burden and reply link. Identify the outside prompt and its event range for each affected reply, including second answers. Keep only complete exact quotations. Never place a paraphrase in quotation marks.
