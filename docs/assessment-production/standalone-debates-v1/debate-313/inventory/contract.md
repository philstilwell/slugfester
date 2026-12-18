# Score-blind inventory contract

Produce one JSON object with exactly motion, routes, sections, moves, coverageAudit, speakerAttributionReview, selectionBalanceAudit, publicationCapacityAudit, moderatorContextAudit. No ratings, totals, winner, critiques, tags or AI contribution. The controller mechanically adds identity and exact source excerpts.

Read the execution plan and complete maintained reader through bounded untruncated calls, including every canonical source event, source restriction and shared block. Transcript event indices are ZERO-BASED. The reader adds separate ONE-BASED line labels. startEvent/endEvent use canonical zero-based indices. Never inspect other debates, assessments, peer outputs, credentials, session logs or external sources. Checker implementation is pinned executable input, not mandatory reading.

## Identity and scope

Motion: Is Christianity better for society than a secular framework?
Pro: Michael Jones. Con: Stephen Woodford. Host: Justin Brierley.

Use the exact retained intervals and exclusions from the source notes. Only Jones and Woodford are assessed. Keep their distinct burdens and their own replies to the host. The host’s arguments are unscored context. Do not mistake one guest’s reconstruction of the other’s outlook for endorsement.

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

coverageAudit accounts for every major retained line with selected IDs or source-specific reasons for omission (repetition, logistics, peripheral material). Account for excluded intervals without scoring them. Cover the cultural and constitutional definitions, historical origins, abolition, data and rival causes, measurable values, charity and crime, women’s rights, fertility and the closing clarifications. Distinguish a new qualification from a courtesy or repetition.

speakerAttributionReview explains actual handoffs, named addressees, first-person continuity and mixed spans. No audio checks or human listening have occurred. Material selected uncertainty must remain below high.

selectionBalanceAudit: {thresholds:{totalAbsoluteDifference:3,sectionAbsoluteDifference:2},totals:{pro:N,con:N,absoluteDifference:N},sections:[{sectionId,pro:N,con:N,absoluteDifference:N}],rationaleRequired:boolean,rationale:string}. Sections in locked order. Rationale required when total difference >=3 or any section difference >=2; explain why asymmetric moves are load-bearing.

publicationCapacityAudit: {maximumSelectedMovesPerSidePerSection:4,sections:[{sectionId,pro:N,con:N,withinCapacity:boolean,fourthRowRequired:boolean,fourthRowAuthorized:boolean,rationale:string}],allSectionsWithinCapacity:boolean,allFourthRowsPreauthorized:boolean}. fourthRowRequired means either side has four. fourthRowAuthorized true for ordinary rows or justified fourth rows. Controller independently recomputes every count.

moderatorContextAudit: {protocolId:"editor-approved-moderator-context-v1",contextOnlyParticipants:["Justin Brierley"],primaryRepliesRemainEligible:true,noModeratorMoveSelected:true,allSelectedEvidenceOwnedByAssignedPrimarySpeaker:true,questioningAsymmetryTreatment:string,moves:[...]}. questioningAsymmetryTreatment has at least 80 source-specific characters. Audit moves exactly match selected move order and IDs. Each is {moveId,hostArgumentNotCredited:true,scoredClaimOwnership:string,moderatorPrompt:null|{startEvent,endEvent,summary}}. Ownership >=60 characters and specific to that move's actual voice; no boilerplate replacing review. Prompt indices must precede the selected move's startEvent and summary >=40 characters. Use null if no substantive host prompt applies; a mixed initial prompt inside the selected source window is described in ownership instead. Never fabricate a separate prior interval.

## One submission

Confirm the plan's absolute destination. Read the complete packet, report a complete-reading checkpoint and WAIT for controller authentication before authoring. Then prepare the candidate in memory, check through stdin and send exact bytes to handoff hold. No candidate draft file. Controller alone reviews and releases its first save. Never self-approve, revise a saved output, spawn agents, make paid calls or inspect session logs. One fresh context, one attempt, zero automatic retries. Unsaved corrections remain within that same context and attempt.

## Source checks before selection

Use the exact question “Is Christianity better for society than a secular framework?” Jones affirms a comparative claim about Christian culture. Woodford defends constitutional neutrality and tests Jones’s causal claim. Do not impute a comprehensive rival worldview to Woodford or compulsory religion to Jones. Distinguish Christianity as culture from church–state arrangements.

Use only the guests’ own words within zero-based inclusive events 450–482, 535–1631, 1644–2927, 2942–3621 and 3636–5276. Caption display times overlap changes of turn. Follow the event boundaries and actual voice. Excluded events 0–449, 483–534, 1632–1643, 2928–2941, 3622–3635 and 5277–5353 supply no scored evidence, quotation, burden, response target, concession, penalty, credit or missing-answer inference.

Justin Brierley is unscored context only. His summaries, illustrations, objections and reasoning may clarify why a guest responds but may never be assigned to either guest. Evaluate each guest’s own words in response. Allow for uneven opportunities to answer. Do not convert a host question into an opponent argument.

Check the schooling objection at 910–938, historical framing at 1275–1311, rights at 1672–1684, Enlightenment at 2186–2191, the values restatement at 3185–3206, charity at 3636–3653, the argument about the origin of moral standards at 4082–4101 and the Japan example near 4315–4325. Brierley’s versions remain context. Check each speaker change throughout.

Use full continuity, self-reference and explicit handoffs for speaker ownership. Give no evidential weight to uncertain interjections, particularly 3841–3842, 4152–4157 and 4712. The automatic captions lack speaker labels. Do not fill the eight-second gap after 812 or evaluate a claim that depends on that gap. No listening or paid transcription has occurred.

Never rely on recognition-corrupted wording, names, missing speech or suspect numbers, including 1415–1419, 2973–2974, 4420–4427 and 4736–4737. Evaluate reasoning the guests offer, without silently repairing captions, penalizing a transcription defect or introducing outside research. Distinguish correlation, interpretation, explanation and policy.

Consider closing concessions and new reasoning, especially events 5065–5114, 5137–5192, 5195–5248, 5249–5259 and 5260–5276. Never score edited highlights or the courtesy exchange. Featured quotes must be exact complete thoughts understandable on their own, with any necessary qualification. Choose a different excerpt if one cannot fit.
