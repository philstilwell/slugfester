// Build-time only. Reuse published prose and scores; never generate new assessments.
import { assessmentAiRoles, renderBiggestGapSummary, renderSiteIntroduction } from "../../src/data/reader-guides.js";
import { publishedDebates as debates } from "../../src/data/debates.js";
import { renderChartsContent } from "../../src/data/charts.js";
import { chartSnapshot } from "../../src/data/chart-snapshot.js";
import { renderAssessmentFaq } from "../../src/data/assessment-faq.js";
import { renderAssessmentProcessGuide } from "../../src/data/assessment-process-guide.js";
import { renderDebateRecommendation } from "../../src/data/debate-recommendation.js";
import { renderCritiqueText } from "../../src/data/critique-format.js";
import { renderResponseOpportunity } from "../../src/data/response-opportunity.js";
import { avatarsForSpeakerText } from "../../src/data/interlocutors.js";
import { topicCategoryDefinitions, creatorTheismScopeNote } from "../../src/data/topics.js";
import { topicPreviewText } from "../../src/data/topic-preview.js";
import { referenceDefinitions, referenceFromUrl } from "../../src/data/references.js";
import { debatePath, debateTitleWithYear, interlocutorPath, referencePath, topicPath } from "../../src/seo.js";
import { readerScopeLanguage } from "./reader-scope-language.mjs";

const escape = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const paragraph = (text) => text ? `<p>${escape(text)}</p>` : "";
const list = (items = []) => `<ul>${items.map((item) => `<li>${escape(typeof item === "string" ? item : item.text)}</li>`).join("")}</ul>`;
const eligible = (debate) => debate.interlocutorRankingEligible !== false && ["pro", "con"].every((key) => avatarsForSpeakerText(debate.sides[key].speaker).length === 1);
const catalogue = [...debates].sort((a, b) => Number(b.number) - Number(a.number));
const people = new Map();
for (const debate of debates) for (const key of ["pro", "con"]) {
  for (const person of avatarsForSpeakerText(debate.sides[key].speaker)) {
    if (!people.has(person.name)) people.set(person.name, { person, records: [] });
    people.get(person.name).records.push({ debate, key });
  }
}
const average = (records) => records.reduce((sum, { debate, key }) => sum + debate.score[key], 0) / records.length;
const number = (score) => String(Number(score.toFixed(1)));

function cards(records, { neutral = false } = {}) {
  return records.map((debate) => `<article class="initial-debate-summary">
    <h3><a href="${escape(debatePath(debate))}">${escape(debateTitleWithYear(debate))}</a></h3>
    ${paragraph(neutral ? topicPreviewText(debate) : debate.summary)}
    ${neutral ? `<p>Speakers: ${escape(debate.sides.pro.speaker)} · ${escape(debate.sides.con.speaker)}</p>` : `<p>${escape(debate.sides.pro.speaker)}: ${escape(debate.score.pro)} · ${escape(debate.sides.con.speaker)}: ${escape(debate.score.con)}. Scores assess the reasoning in this debate.</p>`}
  </article>`).join("");
}

function assessedTagLinks(tags = []) {
  const links = [];
  for (const tag of tags) {
    const ref = referenceFromUrl(tag.url);
    const definition = ref && referenceDefinitions[ref.type]?.[ref.slug];
    if (definition) links.push(`<a href="${referencePath(ref.type, ref.slug)}">${escape(definition.label)}</a>`);
  }
  return links.length ? `<p>Tagged as ${links.join(", ")}.</p>` : "";
}

function debateContent(debate) {
  return `${renderBiggestGapSummary(debate)}<section><h2>Question and assessment context</h2>${paragraph(debate.motion)}${paragraph(readerScopeLanguage(debate.sourceNote))}${paragraph(readerScopeLanguage(debate.scoringNote))}${paragraph(assessmentAiRoles)}
    <p><a href="${escape(debate.podcast?.episodeUrl ?? debate.youtubeUrl)}">${debate.podcast ? "Listen to the original podcast" : "Watch the original debate"}</a></p>${(debate.additionalSources || []).map((source) => `<p><a href="${escape(source.url)}">${escape(source.label)}</a></p>`).join("")}</section>
    <section><h2${renderBiggestGapSummary(debate) ? ' id="overall-heading"' : ""}>Overall assessment</h2><p class="assessment-faq-reference"><a href="/backend/#assessment-questions">About these scores · Q&amp;A</a></p>${["pro", "con"].map((key) => `<section><h3>${escape(debate.sides[key].speaker)} — ${escape(debate.sides[key].name)}: ${escape(debate.score[key])}/100</h3>
      <h4>Published strengths</h4>${list(debate.overall?.[key]?.strengths)}
      <h4>Published weaknesses</h4>${list(debate.overall?.[key]?.blunders)}</section>`).join("")}</section>
    <section><h2>Section-by-section summary</h2><p>These are excerpts from the published assessment, not a new evaluation. Each section shows its score and one representative assessed move from each side.</p>
    ${debate.sections.map((section, index) => `<section id="assessed-section-${index + 1}"><h3>${escape(section.title)}</h3>${paragraph(section.timebox)}
      ${["pro", "con"].map((key) => {
        const move = section.exchanges.find((exchange) => exchange[key])?.[key];
        return `<h4>${escape(debate.sides[key].speaker)} — section score ${escape(section.score[key])}/100</h4>${move ? `${paragraph(move.words)}${renderResponseOpportunity(debate, move, key)}<p class="critique-text">${renderCritiqueText(move.critique)}</p>${assessedTagLinks(move.tags)}` : paragraph("No separate assessed move is recorded for this side in this section.")}`;
      }).join("")}</section>`).join("")}</section>`;
}

export function initialPageContent(path) {
  if (path === "/") return `${renderSiteIntroduction()}<section><h2>Latest Assessments</h2><p class="section-summary">The year shown is when the debate took place.</p>${cards(catalogue.slice(0, 12))}<p><a href="/search/">Read all debate summaries</a></p></section>`;
  if (path === "/corrections/") return `<section id="report-scorecard-issue"><h2>Report an error</h2><p>Enable JavaScript to use the private Corrections form. For a score challenge, identify the passage and timestamp that demonstrate the AI assessors misunderstood the transcript. For a technical error, include the page and steps to reproduce it. Independent AI assessors determine scores. Perceived bias and preferences about emphasis or weights do not qualify for score changes. Submitting a report does not guarantee an individual reply or an immediate correction. <a href="/backend/#assessment-questions">Read the Q&amp;A</a>. You can recommend a debate using the form below without JavaScript.</p></section>${renderDebateRecommendation()}`;
  const topic = topicCategoryDefinitions.find((item) => topicPath(item) === path);
  if (topic) return `<section><h2>About this topic</h2>${paragraph(topic.description)}<p>Debates are grouped by their main question. Scores assess the reasoning presented, not the truth of a position. <a href="/backend/">Read the assessment method</a>.</p></section><section><h2>Explore the assessments</h2>${cards(catalogue.filter((debate) => debate.topicCategory === topic.id))}</section><nav aria-label="Explore other topics"><h2>Explore other topics</h2>${topicCategoryDefinitions.filter((item) => item.id !== topic.id).map((item) => `<p><a href="${topicPath(item)}">${escape(item.title)}</a></p>`).join("")}</nav>`;
  const referenceMatch = path?.match(/^\/reference\/(fallacy|bias)\/([a-z0-9-]+)\/$/);
  if (referenceMatch) return referenceContent(referenceMatch[1], referenceMatch[2]);
  if (path === "/backend/") return `${renderAssessmentFaq((people.get("Tom Jump")?.records || []).filter(({ debate }) => eligible(debate)).map(({ debate, key }) => debate.score[key]))}${renderAssessmentProcessGuide()}<section id="rubric-quality-check"><h2>Explore the assessments</h2><p>The live distribution graph is available with JavaScript enabled. <a href="/insights/data-and-methods/">Read the research methods and limitations</a>, <a href="/search/">browse all debate summaries</a>, or <a href="/corrections/">report a possible scorecard issue</a>.</p><p>Have a debate in mind? <a href="/corrections/#recommend-a-debate">See which debates qualify and suggest a debate on the Feedback page</a>.</p></section>${renderChartsContent(chartSnapshot, "", false)}`;
  const debate = debates.find((item) => debatePath(item) === path);
  if (debate) return debateContent(debate);
  const profile = [...people.values()].find(({ person }) => interlocutorPath(person) === path);
  if (profile) {
    const individual = profile.records.filter(({ debate }) => eligible(debate));
    const team = profile.records.filter(({ debate }) => !eligible(debate));
    return `<section><h2>Published debate record</h2>${paragraph(individual.length ? `${individual.length} one-on-one scorecards included in individual rankings. Average published score: ${number(average(individual))}/100. Scores describe these debates, not the person's overall ability or worth.` : "No one-on-one scorecards that qualify for individual rankings are available. Shared side scores are excluded from individual averages.")}
      ${cards(individual.map(({ debate }) => debate))}</section>${team.length ? `<section><h2>Team and other excluded appearances</h2><p>These records do not contribute to individual averages.</p>${cards(team.map(({ debate }) => debate))}</section>` : ""}`;
  }
  if (path === "/" || path === "/search/") return `<section><h2>${path === "/" ? "Newest debate additions" : "Browse all debate summaries"}</h2><p>These summaries and links work without JavaScript. Use your browser’s Find command to locate a speaker or subject; interactive filtering requires JavaScript.</p>${cards(path === "/" ? catalogue.slice(0, 12) : catalogue)}${path === "/" ? '<p><a href="/search/">Read all debate summaries</a></p>' : ""}</section>`;
  if (path === "/topics/") return paragraph(creatorTheismScopeNote) + topicCategoryDefinitions.map((topic) => `<section><h2><a href="${topicPath(topic)}">${escape(topic.title)}</a></h2>${paragraph(topic.description)}${cards(catalogue.filter((debate) => debate.topicCategory === topic.id), { neutral: true })}</section>`).join("");
  if (path === "/rankings/") {
    const rows = [...people.values()].map(({ person, records }) => ({ person, records: records.filter(({ debate }) => eligible(debate)) })).filter(({ records }) => records.length).sort((a, b) => average(b.records) - average(a.records) || b.records.length - a.records.length || a.person.name.localeCompare(b.person.name));
    return `<section><h2>One-on-one scorecard averages</h2><p class="assessment-faq-reference"><a href="/backend/#assessment-questions">About these scores · Q&amp;A</a></p><p>Group debate scores are excluded. These averages summarize the published sample, not a definitive ranking of ability. Small samples and different opponents limit comparisons. Interactive filters and comparisons require JavaScript.</p><table><caption>All eligible interlocutors, ordered by published average</caption><thead><tr><th scope="col">Interlocutor</th><th scope="col">Scorecards</th><th scope="col">Average /100</th></tr></thead><tbody>${rows.map(({ person, records }) => `<tr><th scope="row"><a href="${escape(interlocutorPath(person))}">${escape(person.name)}</a></th><td>${records.length}</td><td>${number(average(records))}</td></tr>`).join("")}</tbody></table></section>`;
  }
  if (path === "/backend/" || path === "/assessment/") return `<section><h2>How to read an assessment</h2><p>Slugfester assesses the reasoning presented in a debate, not the worth of its speakers or the final truth of their worldviews. Published scores are AI-generated, revisable estimates. Read the arguments, critiques, and original source alongside the numbers.</p><h3>From transcript to scorecard</h3><p>The workflow starts from a complete transcript and a defined debate question. An AI coordinator starts separate AI reviewers to assess the selected arguments and replies and resolve disagreements before software calculates the scores. Published critiques explain strengths, limitations, and the remaining argumentative burden. Logical-fallacy and cognitive-bias labels describe specific defects rather than automatically imposing additional numerical penalties.</p><h3>Selection and comparison limits</h3><p>The catalogue is curated, not random or representative. Available complete sources, topic fit, reader interest, and reliable processing influence selection. Group and panel side scores are kept separate from individual one-on-one averages. Different opponents, topics, sample sizes, and assessment processes limit direct comparisons.</p><h3>Inspect the evidence</h3><p><a href="/insights/data-and-methods/">Read the research methods, classifications, and limitations</a>, <a href="/search/">browse the debate summaries</a>, or <a href="/corrections/">report a possible scorecard issue</a>. Detailed methodological controls and interactive forms are available when JavaScript is enabled.</p></section>`;
  return "";
}

function referenceContent(type, slug) {
  const reference = referenceDefinitions[type]?.[slug];
  if (!reference) return "";
  const examples = [];
  for (const debate of catalogue) for (const section of debate.sections) for (const exchange of section.exchanges) {
    for (const side of ["pro", "con"]) for (const tag of exchange[side]?.tags || []) {
      const match = referenceFromUrl(tag.url);
      if (match?.type === type && match.slug === slug) examples.push({ debate, section, argument: exchange[side], tag, side });
    }
  }
  return `<section><h2>How to interpret this label</h2><p>A label identifies a specific problem in the reasoning, not a judgment about the person. It adds no separate numerical penalty. <a href="/backend/">See the assessment standards</a>.</p></section>
    <section><h2>Examples from published debates</h2><p>${examples.length} assessed ${examples.length === 1 ? "occurrence" : "occurrences"} in the current catalogue. These excerpts preserve the published wording and link to the complete assessment.</p>
    ${examples.slice(0, 6).map(({debate, section, argument, tag, side}) => `<article class="initial-debate-summary"><h3><a href="${debatePath(debate)}">${escape(debateTitleWithYear(debate))}</a></h3><p><span class="reference-interlocutor">${escape(argument.speaker || debate.sides[side].speaker)}</span> · ${escape(section.title)} · ${escape(argument.time)}</p><blockquote>${escape(argument.words)}</blockquote>${paragraph(tag.context)}<p><a href="${escape(debate.podcast?.episodeUrl ?? debate.youtubeUrl)}">${debate.podcast ? "Listen to the original podcast" : "Watch the original source"}</a></p></article>`).join("") || "<p>No occurrences are currently published for this definition.</p>"}</section>`;
}
