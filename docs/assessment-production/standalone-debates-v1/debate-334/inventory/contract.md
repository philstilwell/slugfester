# Score-blind inventory contract

Produce one JSON object with exactly motion, routes, sections, moves, coverageAudit, speakerAttributionReview, selectionBalanceAudit, publicationCapacityAudit, moderatorContextAudit. No ratings, totals, winner, critiques, tags or AI contribution. The controller mechanically adds identity and exact source excerpts.

Read the execution plan and complete maintained reader through bounded untruncated calls, including every canonical source event, source restriction and shared block. Transcript event indices are ZERO-BASED. The reader adds separate ONE-BASED line labels. startEvent/endEvent use canonical zero-based indices. Never inspect other debates, assessments, peer outputs, credentials, session logs or external sources. Checker implementation is pinned executable input, not mandatory reading.

## Identity and scope

Exact motion “Is morality without religion bankrupt?” Pro is Keith Ward. Con is Alex O'Connor. Ward defends theism as a resource for understanding why compassion binds and why doing good matters. He does not deny the possibility of morality without belief in God. O'Connor disputes the necessity of religion, distinguishing indispensability from comparative advantage. He need not defend every form of secular ethics. We score only Keith Ward and Alex O'Connor, including their replies to audience questions. The chair and questioners provide context only. We checked the automatic captions against the recording and excluded unclear wording. Neither speaker loses points for a reply he had no chance to give.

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

coverageAudit is a contiguous array of {startEvent,endEvent,selectedMoveIds,rationale} for the complete timeline in zero-based event order. Record specific omissions, recaps and reply opportunities. Track the last exchanges (there were no formal closings), changes of emphasis and the role of earlier discussions in the central inference. Connect every move to its local coverage interval. Do not invent missing answers or concessions.

speakerAttributionReview is an object explaining the actual handoffs, named addressees, first-person continuity and mixed spans. The controller listened to the spoken exchange. Do not claim human review. Flag any remaining uncertainty. No benefit or penalty from captions or a third party’s point.

selectionBalanceAudit: {thresholds:{totalAbsoluteDifference:3,sectionAbsoluteDifference:2},totals:{pro:N,con:N,absoluteDifference:N},sections:[{sectionId,pro:N,con:N,absoluteDifference:N}],rationaleRequired:boolean,rationale:string}. Sections in locked order. Rationale required when total difference >=3 or any section difference >=2; explain why asymmetric moves are load-bearing.

publicationCapacityAudit: {maximumSelectedMovesPerSidePerSection:4,sections:[{sectionId,pro:N,con:N,withinCapacity:boolean,fourthRowRequired:boolean,fourthRowAuthorized:boolean,rationale:string}],allSectionsWithinCapacity:boolean,allFourthRowsPreauthorized:boolean}. fourthRowRequired means either side has four. fourthRowAuthorized true for ordinary rows or justified fourth rows. Controller independently recomputes every count.

moderatorContextAudit: {protocolId:"editor-standing-principal-replies-v1",contextOnlyParticipants:["Oxford Forum chair", "Audience questioners"],primaryRepliesRemainEligible:true,noModeratorMoveSelected:true,allSelectedEvidenceOwnedByAssignedPrimarySpeaker:true,questioningAsymmetryTreatment:string,moves:[...]}. questioningAsymmetryTreatment has at least 80 source-specific characters. Audit moves exactly match selected move order and IDs. Each is {moveId,hostArgumentNotCredited:true,scoredClaimOwnership:string,moderatorPrompt:null|{startEvent,endEvent,summary}}. Ownership >=60 characters and specific to that move's actual voice; no boilerplate replacing review. Prompt indices must precede the selected move's startEvent and summary >=40 characters. Use null if no substantive outside prompt applies; a mixed initial prompt inside the selected source window is described in ownership instead. Never fabricate a separate prior interval.

## One submission

Confirm the plan's absolute destination. Read the complete packet, report a complete-reading checkpoint and WAIT for controller authentication before authoring. Then prepare the candidate in memory, check through stdin and send exact bytes to handoff hold. No candidate draft file. Controller alone reviews and releases its first save. Never self-approve, revise a saved output, spawn agents, make paid calls or inspect session logs. One fresh context, one attempt, zero automatic retries. Unsaved corrections remain within that same context and attempt.

## Before handoff

After authentication, check the first few items in memory for source specificity. Record concrete cues for each speaker, distinguish turns in mixed passages, and never put quotation marks around a paraphrase to establish who spoke. The quoted words must come from that speaker. Use the checker via standard input on the full candidate and inspect reviewHints before handoff. These hints prompt inspection only. A clean result still requires full source review. Use the separate source documents for the complete boundaries.

Use the single motion word for word. Track who actually introduced each point and distinguish a new inference from repetition. Only the two principals can supply moves. For a response to an outside question, record the prior prompt or describe its mixed boundary in ownership. Explain actual cues such as address, explicit self-reference, the continuity of an example or named replies for each attribution. Avoid garbled wording, incomplete quotations, orphan pronouns and fragments. Use exact quotations only when suitable.

W denotes Ward, A denotes O'Connor. Take one mixed handoff and a conditional reply first. Check the last words before and first after each selection, the intervening voices, split denials and who introduced the premise. Start and end on your speaker's lead. Exclude the chair and questioners from all selections, identifying the separate earlier prompt in each applicable audit row. If the tail of a question or start of an answer shares a caption, explain it in ownership. When a reply turns on a correction or a condition, cover that too, or locate it precisely in the notes. Preserve the distinctions raised in later replies. The whole timeline runs from 0 to 1787. Give coverage intervals local IDs and explain any distant links. Check quotations against their context for self-contained meaning and voice. The following captions cannot be used for quotations because of overlap, uncertainty or repairs. This restriction concerns quotations only.
17, 26, 76, 242, 249, 254, 257, 263, 274, 275, 282, 327, 328, 329, 412, 587, 589, 603, 614, 640, 648, 655, 671, 680, 701, 711, 724, 755, 767, 784, 791, 803, 810, 824, 830, 831, 832, 835, 851, 857, 864, 873, 875, 882, 910, 924, 930, 946, 948, 961, 992, 1004, 1014, 1044, 1048, 1065, 1105, 1115, 1116, 1127, 1131, 1136, 1137, 1144, 1148, 1156, 1161, 1172, 1186, 1214, 1219, 1220, 1221, 1222, 1223, 1257, 1260, 1314, 1317, 1337, 1392, 1413, 1444, 1454, 1461, 1502, 1510, 1553, 1566, 1576, 1604, 1630, 1709, 1732, 1754, 1761, 1763, 1765, 1768, 1769, 1785.
