const internalDebateMetadataPattern =
  /(?:SHA-?256|\.assessment-cache|locally cached|timestamped events|below-high-confidence|audio checks?|adjudicated-consensus|disputed-field adjudication|quote-eligible|locked source spans?|repository code|isolated judgments?|source-exact|manifest\.json|transcript\.txt|events\.json)/i;

// This disclosure explains source quality to readers without exposing workflow data.
const automatedAudioDisclosures = [
  "Automatic captions were supplemented by targeted automated audio checks; this was not direct human listening.",
  "Automatic captions were supplemented by targeted automated audio checks, not direct human listening.",
  "Public automatic captions were supplemented by five targeted automated audio checks, not direct human listening.",
  "Public automatic captions were supplemented by five targeted automated audio checks; these were not direct human listening.",
  "One long automated audio check ended before its clip ended; no independent audio verification is claimed beyond the text actually returned.",
  "Public automatic captions were supplemented by targeted automated audio checks; these were not direct human listening.",
  "The source uses automatic captions and supplementary automated audio checks where available; no direct human listening is claimed."
];

const captionOnlyDisclosure = /(?<!\S)We used YouTube’s automatic English captions without an audio check\.(?=\s|$)/gu;

export function hasInternalDebateMetadata(value, fieldName) {
  const reviewedText = fieldName === "sourceNote"
    ? automatedAudioDisclosures.reduce((text, disclosure) => text.replaceAll(disclosure, ""), value.replace(captionOnlyDisclosure, ""))
    : value;
  return internalDebateMetadataPattern.test(reviewedText);
}
