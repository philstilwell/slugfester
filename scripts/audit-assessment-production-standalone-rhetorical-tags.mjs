import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { debates } from "../src/data/debates.js";
import {
  getReferenceDefinition,
  referenceFromUrl
} from "../src/data/references.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registry = JSON.parse(
  readFileSync(
    path.join(
      ROOT,
      "docs/assessment-production/standalone-debates-v1/registry.json"
    ),
    "utf8"
  )
);

const json = (relativePath) =>
  JSON.parse(readFileSync(path.join(ROOT, relativePath), "utf8"));
const bytes = (relativePath) => readFileSync(path.join(ROOT, relativePath));
const sha256 = (value) =>
  createHash("sha256").update(value).digest("hex");
const verifyFileRecord = (record) => {
  const value = bytes(record.path);
  assert.equal(record.sha256, sha256(value), `${record.path}: SHA-256 changed`);
  assert.equal(record.bytes, value.length, `${record.path}: byte count changed`);
};

const wordCount = (value) =>
  String(value ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

const moves = (debate) =>
  debate.sections
    .flatMap((section) => section.exchanges)
    .flatMap((exchange) => [exchange.pro, exchange.con])
    .filter(Boolean);

const publicTag = (move, tag) => ({
  moveId: move.ledgerMoveId,
  label: tag.label,
  type: tag.type,
  url: tag.url,
  context: tag.context
});

const baselineDebates = debates.filter(
  (debate) => Number(debate.number) >= 171 && Number(debate.number) <= 195
);
const baselinePerDebate = baselineDebates.map((debate) => {
  const debateMoves = moves(debate);
  return {
    debateNumber: debate.number,
    moves: debateMoves.length,
    taggedArguments: debateMoves.filter((move) => move.tags.length > 0).length,
    tags: debateMoves.reduce((sum, move) => sum + move.tags.length, 0)
  };
});
const baselineTotals = baselinePerDebate.reduce(
  (totals, debate) => ({
    moves: totals.moves + debate.moves,
    taggedArguments: totals.taggedArguments + debate.taggedArguments,
    tags: totals.tags + debate.tags
  }),
  { moves: 0, taggedArguments: 0, tags: 0 }
);
const sortedTagCounts = baselinePerDebate
  .map((debate) => debate.tags)
  .sort((left, right) => left - right);
const expectedBaseline = {
  debateCount: baselineDebates.length,
  debateNumbers: baselineDebates.map((debate) => debate.number),
  moves: baselineTotals.moves,
  taggedArguments: baselineTotals.taggedArguments,
  tags: baselineTotals.tags,
  taggedArgumentRate: Number(
    (baselineTotals.taggedArguments / baselineTotals.moves).toFixed(3)
  ),
  perDebateTagMinimum: sortedTagCounts[0],
  perDebateTagMedian: sortedTagCounts[Math.floor(sortedTagCounts.length / 2)],
  perDebateTagMaximum: sortedTagCounts.at(-1),
  zeroTagDebates: baselinePerDebate
    .filter((debate) => debate.tags === 0)
    .map((debate) => debate.debateNumber)
};

for (const record of registry.debates) {
  if (record.workflowProfile === "standalone-team-v2") {
    const { openTeamV2Run } = await import("./lib/standalone-team-v2-core.mjs");
    const { runTeamV2Stage } = await import("./lib/standalone-team-v2-pipeline.mjs");
    const run = openTeamV2Run(record.debateNumber, ROOT);
    // The dedicated audit authenticates both complete blind reviews, their
    // anonymous candidate union, adjudication, and exact public tags.
    await runTeamV2Stage(run, "audit", { "repository-only": true });
    const audit = run.read(run.local("publication/rhetorical-tags/audit.json"));
    for (const lock of [audit.baseline, ...audit.blindOutputs, audit.completeCandidateUnion, audit.executionReview]) run.check(lock);
    const baseline = run.read(audit.baseline.path);
    assert.deepEqual(baseline.referenceWindow.debateNumbers, expectedBaseline.debateNumbers);
    assert.equal(baseline.referenceWindow.allStandaloneTargetsExcluded, true);
    const rows = baselineDebates.map(debate => {
      const cards = moves(debate), tags = cards.flatMap(card => card.tags);
      return { debateNumber: debate.number, moves: cards.length,
        fallacies: tags.filter(tag => tag.type === "fallacy").length,
        biases: tags.filter(tag => tag.type === "bias").length,
        taggedMoves: cards.filter(card => card.tags.length).length };
    });
    assert.deepEqual(baseline.rows, rows);
    const execution = run.read(audit.executionReview.path);
    assert.equal(execution.status, "passed-two-blind-reviews-adjudication-and-final-definition-check");
    assert.equal(execution.model, "gpt-5.6-sol");
    assert.equal(execution.reasoningEffort, "low");
    assert.equal(execution.authentication, "ChatGPT subscription");
    assert.equal(execution.directIncrementalCostUsd, 0);
    assert.deepEqual(execution.contexts.map(context => context.role), ["pass-a", "pass-b", "adjudication"]);
    for (const context of execution.contexts) {
      assert.equal(context.forkTurns, "none");
      assert.equal(context.savedSubmissions, 1);
      assert.equal(context.automaticRetries, 0);
      for (const lock of [context.execution, context.isolationReview, context.output]) run.check(lock);
    }
    for (const lock of [execution.catalogSnapshot, execution.sourceQualifications, execution.completeCandidateUnion, execution.baseline]) run.check(lock);
    console.log(`Standalone team rhetorical-tag review passed: Debate ${record.debateNumber}; ${audit.reviewedMoveIds.length} moves reviewed, ${audit.acceptedTags.length} tags accepted, complete anonymous union authenticated.`);
    continue;
  }
  assert.ok(
    record.rhetoricalTagReview,
    `Debate ${record.debateNumber}: missing rhetorical-tag review registry entry`
  );
  const publication = json(`${record.root}/publication/output.json`).candidate;
  const production = debates.find(
    (debate) =>
      debate.number === record.debateNumber && debate.id === record.debateId
  );
  assert.ok(production, `Debate ${record.debateNumber}: production record missing`);
  const audit = json(record.rhetoricalTagReview.auditPath);
  const execution = json(record.rhetoricalTagReview.executionPath);
  const publicationMoves = moves(publication);
  const productionMoves = moves(production);

  assert.equal(audit.status, "passed-rhetorical-tag-review");
  assert.equal(audit.debateNumber, record.debateNumber);
  assert.equal(audit.debateId, record.debateId);
  assert.equal(
    execution.status,
    "passed-two-blind-reviews-adjudication-and-final-definition-check"
  );
  assert.equal(execution.debateNumber, record.debateNumber);
  assert.equal(
    execution.model.label ?? execution.model.display,
    record.rhetoricalTagReview.modelLabel ?? "5.6 Sol"
  );
  assert.equal(
    execution.model.slug,
    record.rhetoricalTagReview.modelSlug ?? "gpt-5.6-sol"
  );
  assert.equal(
    execution.model.reasoningEffort,
    record.rhetoricalTagReview.reasoningEffort ?? "low"
  );
  assert.equal(execution.audit.blindReviews, 2);
  assert.equal(execution.audit.retries, 0);
  if (Object.hasOwn(execution.isolation, "existingTagsUnavailable")) {
    assert.equal(execution.isolation.existingTagsUnavailable, true);
    assert.equal(execution.isolation.reviewerOutputsUnavailableToOtherReviewer, true);
    assert.equal(execution.isolation.scoresUnavailable, true);
  } else {
    assert.equal(execution.isolation.blindReviewContexts, 2);
    assert.equal(execution.isolation.freshAnonymousAdjudicator, true);
    assert.equal(execution.isolation.otherReviewOutputsUnavailableToEachBlindReviewer, true);
    assert.equal(execution.isolation.otherDebatesAndTagFrequenciesUnavailableToModels, true);
  }
  verifyFileRecord(execution.catalogSnapshot);
  verifyFileRecord(execution.sourcePacket);
  const executionContexts = Array.isArray(execution.contexts)
    ? execution.contexts
    : [
        { role: "blind-review-a", ...execution.contexts.passA, output: execution.contexts.passA },
        { role: "blind-review-b", ...execution.contexts.passB, output: execution.contexts.passB },
        {
          role: "anonymous-adjudication",
          ...execution.contexts.adjudication,
          output: execution.contexts.adjudication
        }
      ];
  executionContexts.forEach((context) => {
    if (context.input) verifyFileRecord(context.input);
    verifyFileRecord(context.output);
    assert.equal(context.attempts, 1);
    assert.equal(context.retries, 0);
  });
  assert.equal(audit.independentReview.executionPath, record.rhetoricalTagReview.executionPath);
  assert.equal(
    audit.independentReview.executionSha256,
    sha256(bytes(record.rhetoricalTagReview.executionPath))
  );
  for (const key of [
    "debateCount",
    "debateNumbers",
    "moves",
    "taggedArguments",
    "tags",
    "perDebateTagMinimum",
    "perDebateTagMedian",
    "perDebateTagMaximum"
  ]) {
    assert.deepEqual(audit.baselineComparison[key], expectedBaseline[key]);
  }
  assert.equal(
    Number(audit.baselineComparison.taggedArgumentRate.toFixed(3)),
    expectedBaseline.taggedArgumentRate
  );
  if (audit.baselineComparison.zeroTagDebates) {
    assert.deepEqual(
      audit.baselineComparison.zeroTagDebates,
      expectedBaseline.zeroTagDebates
    );
  }
  assert.deepEqual(
    audit.reviewedMoveIds,
    publicationMoves.map((move) => move.ledgerMoveId),
    `Debate ${record.debateNumber}: rhetorical-tag review is not move-complete`
  );
  assert.equal(new Set(audit.reviewedMoveIds).size, publicationMoves.length);
  const blindPacket = json(execution.sourcePacket.path);
  assert.deepEqual(
    blindPacket.moves.map((move) => move.moveId),
    audit.reviewedMoveIds,
    `Debate ${record.debateNumber}: blind-review packet is not move-complete`
  );
  blindPacket.moves.forEach((move) => {
    assert.equal("tags" in move, false);
    assert.equal("references" in move, false);
  });
  const blindReviews = executionContexts
    .filter((context) => context.role.startsWith("blind-review-"))
    .map((context) => json(context.output.path));
  assert.equal(blindReviews.length, 2);
  blindReviews.forEach((review) =>
    assert.deepEqual(review.reviewedMoveIds, audit.reviewedMoveIds)
  );
  const candidateIdentity = (candidate) =>
    candidate.candidateKey?.replaceAll("|", "\u0000") ??
    `${candidate.moveId ?? candidate.candidateId ?? candidate.blunderId}\u0000${candidate.type}\u0000${candidate.label}`;
  const candidateUnion = new Set(
    blindReviews.flatMap((review) =>
      [
        ...review.candidateReviews,
        ...(review.overallBlunderCandidateReviews ?? [])
      ].map(candidateIdentity)
    )
  );
  const auditedCandidateRows = audit.completeCandidateUnion ?? [
    ...audit.candidateReviews,
    ...(audit.overallBlunderCandidateReviews ?? [])
  ];
  const auditedCandidates = new Set(
    auditedCandidateRows.map(candidateIdentity)
  );
  assert.equal(auditedCandidates.size, auditedCandidateRows.length);
  assert.deepEqual(
    [...auditedCandidates].sort(),
    [...candidateUnion].sort(),
    `Debate ${record.debateNumber}: final definition check omitted a blind-review candidate`
  );

  const publishedTags = publicationMoves.flatMap((move) =>
    move.tags.map((tag) => publicTag(move, tag))
  );
  const productionTags = productionMoves.flatMap((move) =>
    move.tags.map((tag) => publicTag(move, tag))
  );
  assert.deepEqual(productionTags, publishedTags);
  assert.deepEqual(
    audit.acceptedTags.map(({ rationale, ...tag }) => tag),
    publishedTags,
    `Debate ${record.debateNumber}: accepted audit tags differ from publication`
  );

  const reviewedCandidates = new Set();
  for (const review of audit.candidateReviews) {
    const moveId = review.moveId ?? review.candidateId;
    const decision = review.finalDecision ?? review.decision;
    assert.equal(audit.reviewedMoveIds.includes(moveId), true);
    assert.equal(["accepted", "rejected"].includes(decision), true);
    assert.equal(wordCount(review.rationale) >= 12, true);
    const key = `${moveId}\u0000${review.type}\u0000${review.label}`;
    assert.equal(reviewedCandidates.has(key), false, `duplicate candidate ${key}`);
    reviewedCandidates.add(key);
    if (decision === "accepted") {
      assert.equal(
        publishedTags.some(
          (tag) =>
            tag.moveId === moveId &&
            tag.type === review.type &&
            tag.label === review.label
        ),
        true,
        `Debate ${record.debateNumber}: accepted candidate is not published`
      );
    }
  }

  for (const accepted of audit.acceptedTags) {
    assert.equal(wordCount(accepted.context) >= 8, true);
    assert.equal(wordCount(accepted.context) <= 35, true);
    assert.equal(wordCount(accepted.rationale) >= 12, true);
    const reference = referenceFromUrl(accepted.url);
    assert.ok(reference, `${accepted.moveId}: unrecognized reference URL`);
    assert.equal(reference.type, accepted.type);
    const definition = getReferenceDefinition(reference.type, reference.slug);
    assert.ok(definition, `${accepted.moveId}: unknown reference definition`);
    assert.equal(definition.label, accepted.label);
    assert.equal(definition.externalUrl, accepted.url);
    assert.equal(
      reviewedCandidates.has(
        `${accepted.moveId}\u0000${accepted.type}\u0000${accepted.label}`
      ),
      true,
      `${accepted.moveId}: accepted tag lacks a candidate review`
    );
  }

  if (audit.acceptedOverallBlunderLinks) {
    const publishedOverallLinks = ["pro", "con"].flatMap((side) =>
      publication.overall[side].blunders.flatMap((blunder, index) =>
        blunder.links.map((link) => ({
          blunderId: `overall-${side}-blunder-${index + 1}`,
          label: link.label,
          url: link.url
        }))
      )
    );
    assert.deepEqual(
      publishedOverallLinks,
      audit.acceptedOverallBlunderLinks.map(({ blunderId, label, url }) => ({
        blunderId,
        label,
        url
      })),
      `Debate ${record.debateNumber}: accepted overall-blunder links differ from publication`
    );
    for (const accepted of audit.acceptedOverallBlunderLinks) {
      if (accepted.context) {
        assert.equal(wordCount(accepted.context) >= 8, true);
        assert.equal(wordCount(accepted.context) <= 35, true);
      }
      assert.equal(wordCount(accepted.rationale) >= 12, true);
      const reference = referenceFromUrl(accepted.url);
      assert.ok(reference, `${accepted.blunderId}: unrecognized reference URL`);
      if (accepted.type) assert.equal(reference.type, accepted.type);
      const definition = getReferenceDefinition(reference.type, reference.slug);
      assert.ok(definition, `${accepted.blunderId}: unknown reference definition`);
      assert.equal(definition.label, accepted.label);
      assert.equal(definition.externalUrl, accepted.url);
    }
  }

  assert.equal(audit.audit.judgmentChanges, 0);
  assert.equal(audit.audit.scoreChanges, 0);
  assert.equal(audit.audit.moveChanges, 0);
  assert.equal(audit.audit.acceptedTagCount, publishedTags.length);
  const moveRejectedCount = audit.candidateReviews.filter(
    (review) => (review.finalDecision ?? review.decision) === "rejected"
  ).length;
  const overallRejectedCount = (audit.overallBlunderCandidateReviews ?? []).filter(
    (review) => (review.finalDecision ?? review.decision) === "rejected"
  ).length;
  const rejectedCountIncludesOverall =
    audit.audit.overallBlunderRejectedCandidateCount === undefined;
  assert.equal(
    audit.audit.rejectedCandidateCount,
    moveRejectedCount + (rejectedCountIncludesOverall ? overallRejectedCount : 0)
  );
  if (!rejectedCountIncludesOverall) {
    assert.equal(audit.audit.overallBlunderRejectedCandidateCount, overallRejectedCount);
  }

  console.log(
    `Standalone rhetorical-tag review passed: Debate ${record.debateNumber}; ` +
      `${publicationMoves.length} moves reviewed, ${publishedTags.length} tags accepted, ` +
      `${audit.audit.rejectedCandidateCount} plausible candidates rejected.`
  );
}
