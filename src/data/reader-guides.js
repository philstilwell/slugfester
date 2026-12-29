// Reader aids derived only from the published record. No new scoring or model calls.
export const assessmentAiRoles = "An AI coordinator starts separate AI reviewers to assess the arguments and resolve disagreements.";
export const assessmentAiIndependence = "Separate reviews use separate AI sessions and specified evidence. The reviewers may use the same model and share biases. Review arrangements vary across assessment periods.";

// Share the same introduction with readers and crawlers before and after JavaScript loads.
export function renderSiteIntroduction() {
  return `<section class="site-introduction" id="about-slugfester" aria-labelledby="about-slugfester-heading">
    <h2 id="about-slugfester-heading">About Slugfester</h2>
<p><a href="/insights/debate-evidence/">Read what Slugfester’s debate assessments reveal about evidence</a>.</p>
    <p>Slugfester is an independent debate-analysis website at <a href="/">slugfester.com</a>. We use AI to analyze debates about what people mean by God, whether God exists, and what evidence supports or challenges those views. We also cover related questions in religion, science, ethics and philosophy.</p>
    <p>Each debate scorecard brings together claims, rebuttals, reasoning scores, detailed critiques and links to the original sources. You can <a href="/topics/">explore debates by topic</a>, <a href="/search/">find a speaker or debate</a>, and <a href="/rankings/">compare speakers’ published records</a>.</p>
    <p>The scores assess the reasoning presented in these debates. They are revisable judgments, not proof that a worldview is true or that an AI reviewer is free from bias. <a href="/backend/">Read how Slugfester’s assessments work</a>, <a href="/insights/">explore the research findings</a>, or <a href="/corrections/">send feedback</a>.</p>
  </section>`;
}

export function debateSectionAnchor(index) {
  return `assessed-section-${index + 1}`;
}

// Reader summaries are reviewed against the published weaknesses, not inferred
// from score differences or the lowest-scoring individual contribution.
const biggestGapSummaries = {
  "dillahunty-ten-bruggencate-reasonable-god-2014": {
    pro: "Ten Bruggencate did not show that Christian revelation is the only possible basis for knowledge or how people can reliably recognize it.",
    con: "Dillahunty did not fully explain why past success justifies trusting future predictions without using that same assumption in the explanation."
  }
};

export function renderBiggestGapSummary(debate) {
  const gaps = biggestGapSummaries[debate.id];
  if (!gaps) return "";
  return `<aside class="assessment-biggest-gaps" aria-labelledby="biggest-gaps-heading">
    <h2 id="biggest-gaps-heading">Biggest gaps at a glance</h2>
    <p>${gaps.pro}</p>
    <p>${gaps.con}</p>
    <p class="source-note">One main unresolved weakness from each side’s published assessment, including the higher-scoring case. <a href="#overall-heading">Read the full strengths and weaknesses</a>.</p>
  </aside>`;
}

export function assessmentGuide(debate) {
  const sides = ["pro", "con"].map((key) => {
    const moves = (debate.sections || []).flatMap((section, sectionIndex) =>
      (section.exchanges || []).flatMap((exchange) => exchange[key]
        ? [{ argument: exchange[key], section, sectionIndex }] : [])
    );
    // Stable tie-break: the first displayed move with the highest published score.
    const strongest = moves.filter(({ argument }) => Number.isFinite(argument.score))
      .sort((a, b) => b.argument.score - a.argument.score)[0];
    const critique = strongest?.argument.critique || "";
    const explicitStrength = critique.match(/(?:Strongest feature|Main strength):\s*([\s\S]*?)(?=\s*(?:Principal limitation|Main limitation|Live burden|What remains to be shown|Locked score|Why this score):|$)/i)?.[1]?.trim();
    const limitation = debate.overall?.[key]?.blunders?.[0];
    return {
      key,
      speaker: debate.sides[key].speaker,
      score: debate.score[key],
      strongest,
      // Older records use free-form critiques; retain their existing overall strength.
      strength: explicitStrength || debate.overall?.[key]?.strengths?.[0] || "",
      strengthIsMove: Boolean(explicitStrength),
      limitation: typeof limitation === "string" ? limitation : limitation?.text || ""
    };
  });
  return {
    question: debate.motion,
    summary: debate.summary,
    gap: Math.abs(debate.score.pro - debate.score.con),
    higherSide: debate.score.pro === debate.score.con ? null : debate.score.pro > debate.score.con ? "pro" : "con",
    sides
  };
}

const ignoredWords = new Set("does do is are the a an of to and or in for on with god debate existence exist".split(" "));
function topicWords(debate) {
  return new Set([debate.motion, debate.label, ...(debate.sections || []).map((s) => s.title)]
    .join(" ").toLowerCase().match(/[a-z]{3,}/g)?.filter((word) => !ignoredWords.has(word)) || []);
}

function sourceKey(debate) {
  try {
    const url = new URL(debate.podcast?.episodeUrl ?? debate.youtubeUrl);
    return url.searchParams.get("v") || url.pathname;
  } catch { return debate.id; }
}

export function relatedDebates(current, catalogue, peopleForDebate) {
  const currentPeople = new Set(peopleForDebate(current).map((person) => person.name));
  const words = topicWords(current);
  const candidates = catalogue.filter((debate) => debate.id !== current.id && sourceKey(debate) !== sourceKey(current))
    .map((debate) => {
      const people = peopleForDebate(debate).map((person) => person.name);
      const shared = people.filter((name) => currentPeople.has(name));
      const sameCast = people.length === currentPeople.size && shared.length === people.length;
      const overlap = [...topicWords(debate)].filter((word) => words.has(word)).length;
      return { debate, shared, sameCast, sameTopic: debate.topicCategory === current.topicCategory, overlap };
    }).sort((a, b) => b.overlap - a.overlap || Number(b.debate.number) - Number(a.debate.number) || a.debate.id.localeCompare(b.debate.id));
  const selected = [];
  const usedSources = new Set([sourceKey(current)]);
  const take = (predicate, label, reason) => {
    const match = candidates.find((item) => !usedSources.has(sourceKey(item.debate)) && predicate(item));
    if (!match) return;
    usedSources.add(sourceKey(match.debate));
    selected.push({ debate: match.debate, label, reason: reason(match) });
  };
  take((item) => item.sameTopic, "Explore the same topic", () => "Shares this debate’s primary topic; selected for overlap in its question and section headings.");
  take((item) => item.shared.length && !item.sameCast, "A different matchup", (item) => `Another debate featuring ${item.shared.join(" and ")}, with a different participant lineup.`);
  take((item) => item.sameTopic && !item.shared.length, "Hear other speakers", () => "Different speakers discussing the same main topic.");
  while (selected.length < 3) {
    const before = selected.length;
    take((item) => item.sameTopic, "More on this topic", () => "Another assessment in the same primary topic, with overlapping questions or section headings.");
    if (selected.length === before) break;
  }
  return selected;
}
