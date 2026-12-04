// Presentation annotations reviewed against the existing assessment records.
// Missing replies, closing speeches, scores and card ordering are not evidence
// of a missing opportunity. Add entries only for explicitly documented cases.
export const responseOpportunityNotes = [
  {
    debateId: "swinburne-ehrman-god-suffering-2009",
    moveId: "swinburne-final-heaven-sequence",
    side: "pro",
    time: "1:15:19",
    words: "Swinburne argues earthly consequential freedom forms character suited for heaven, where settled goodness can later coexist with no serious possibility of evil.",
    respondent: "Bart Ehrman",
    explanation: "Bart Ehrman had no later turn after Swinburne’s closing answer about heaven in the portion of the debate assessed here."
  },
  {
    debateId: "swinburne-ehrman-god-suffering-2009",
    moveId: "swinburne-final-prebirth-choice-parable",
    side: "pro",
    time: "1:17:24",
    words: "Swinburne’s parable contrasts passive intense pleasure with painful participation in great good, arguing experiential comfort is not the sole measure of life’s value.",
    respondent: "Bart Ehrman",
    explanation: "Bart Ehrman had no later turn after Swinburne’s closing illustration about choosing a life in the portion of the debate assessed here."
  },
  {
    debateId: "craig-nugent-god-existence-2017",
    moveId: "resurrection-development",
    side: "con",
    time: "1:46:12",
    words: "In his final closing, Nugent proposes that portrayals of Jesus develop from Paul through successive Gospels, offering a nonmiraculous explanation for increasingly elevated claims.",
    respondent: "William Lane Craig",
    explanation: "William Lane Craig had no further formal turn after Nugent’s closing argument about the development of resurrection accounts. The later audience discussion is outside this assessment."
  }
];

const escape = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function responseOpportunityFor(debate, argument, side) {
  if (!argument) return null;
  // Fail closed if a later publication changes the claim or its speaker/time.
  return responseOpportunityNotes.find((note) =>
    note.debateId === debate.id && note.moveId === argument.ledgerMoveId &&
    note.side === side && note.time === argument.time && note.words === argument.words &&
    debate.sides?.[side === "pro" ? "con" : "pro"]?.speaker === note.respondent
  ) || null;
}

export function renderResponseOpportunity(debate, argument, side) {
  const note = responseOpportunityFor(debate, argument, side);
  if (!note) return "";
  return `<details class="response-opportunity">
    <summary>No opportunity to respond</summary>
    <p>${escape(note.explanation)} Their lack of a reply does not imply agreement, evasion or inability to answer. This note does not change the published scores.</p>
  </details>`;
}
