import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEditorScopedSource } from '../scripts/lib/assessment-editor-scoped-source.mjs';

function fixture(changeScope = () => {}) {
  const scope = {
    protocolId: 'editor-standing-principal-replies-v1',
    standingInstructionDate: '2026-12-18',
    userApproval: 'Score only the two principal debaters, including their replies to third parties, and disclose the exclusions.',
    explicitDebateSpecificApproval: false, twoPrincipalDebatersConfirmed: true,
    videoId: 'fixture', originalRecordingIsStrictlyDyadic: false,
    automaticPrimarySpeakerExceptionClaimed: false, readerDisclosureRequired: true,
    requiredReaderDisclosure: 'We assess Mira and Lee, including their own answers to the guest and audience. The questions and objections from the guest and audience count for neither side. Lee answers the guest’s challenge about sampling.',
    primaryRepliesRemainEligible: true, moderatorArgumentsAssignableToPrimarySpeakers: false,
    moderatorScored: false, contextOnlyParticipants: ['Guest', 'Audience'],
    assessedWindow: {startMs: 0, endMs: 90000, durationMs: 90000}
  };
  changeScope(scope);
  return {
    authorization: {identity: {videoId: 'fixture', pro: {speaker: 'Mira'}, con: {speaker: 'Lee'}, editorApprovedScope: scope}},
    sourceLock: {participants: {pro: 'Mira', con: 'Lee', editorApprovedScope: structuredClone(scope)}},
    inventory: {
      editorApprovedScope: structuredClone(scope), assessedDebateWindowMs: {start: 0, end: 90000},
      moves: [{moveId: 'answer', side: 'con', speaker: 'Lee', sourceSpan: {startEvent: 5, endEvent: 9, startMs: 34000, endMs: 49000}}],
      moderatorContextAudit: {
        protocolId: scope.protocolId, contextOnlyParticipants: scope.contextOnlyParticipants,
        primaryRepliesRemainEligible: true, noModeratorMoveSelected: true,
        allSelectedEvidenceOwnedByAssignedPrimarySpeaker: true,
        questioningAsymmetryTreatment: 'The guest directed the question to Lee alone. Mira had no chance to respond, so the absence of an answer carries no weight.',
        moves: [{moveId: 'answer', hostArgumentNotCredited: true,
          scoredClaimOwnership: 'Lee explains why the survey omits the youngest respondents. Only the guest claims those omissions change the result.',
          moderatorPrompt: {startEvent: 2, endEvent: 4, summary: 'The guest asks whether the sampling method distorted the result.'}}]
      }
    }
  };
}

test('a standing instruction permits a principal’s own answer to a guest', () => {
  const result = validateEditorScopedSource(fixture());
  assert.equal(result.scoredPrimaryMoves, 1);
  assert.equal(result.primaryRepliesRemainEligible, true);
  assert.deepEqual(result.contextOnlyParticipants, ['Guest', 'Audience']);
});

test('all copies must match and agree with the standing instruction', () => {
  for (const change of [
    {explicitDebateSpecificApproval: true}, {standingInstructionDate: undefined},
    {userApproval: 'unrelated approval'}, {twoPrincipalDebatersConfirmed: false},
    {protocolId: 'editor-approved-moderator-context-v1'}, {videoId: 'other'},
    {readerDisclosureRequired: false}, {requiredReaderDisclosure: 'Only Mira scores. '.repeat(12)},
    {contextOnlyParticipants: ['Guest',' lee ']}, {primaryRepliesRemainEligible: false},
    {moderatorArgumentsAssignableToPrimarySpeakers: true}, {moderatorScored: true}
  ]) assert.throws(() => validateEditorScopedSource(fixture(s => Object.assign(s, change))), undefined, JSON.stringify(change));
});

test('a third party cannot become a scored speaker or supply evidence in a reply', () => {
  for (const mutate of [
    x => x.sourceLock.participants.editorApprovedScope.primaryRepliesRemainEligible = false,
    x => x.inventory.editorApprovedScope.videoId = 'other',
    x => x.inventory.moves[0].speaker = 'Guest',
    x => x.inventory.moves[0].side = 'pro',
    x => x.inventory.moderatorContextAudit.moves[0].hostArgumentNotCredited = false,
    x => x.inventory.moderatorContextAudit.moves[0].moderatorPrompt.endEvent = 5,
    x => x.inventory.moderatorContextAudit.moves = [],
    x => x.inventory.moderatorContextAudit.questioningAsymmetryTreatment = ''
  ]) {
    const data = fixture();
    mutate(data);
    assert.throws(() => validateEditorScopedSource(data), undefined, String(mutate));
  }
});
