import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { debateSummaries } from "../../src/data/debate-summaries.js";

const representativeRoutes = [
  "/",
  "/search/?q=god",
  "/rankings/?compare-a=Alex+O%27Connor&compare-b=William+Lane+Craig",
  "/interlocutor/alex-carter/",
  "/debate/craig-oconnor-god-debate-2026/",
  "/debate/horn-bertuzzi-oconnor-schmid-problem-evil-2022/",
  "/backend/",
  "/insights/",
  "/insights/data-and-methods/",
  "/insights/debate-evidence/",
  "/corrections/",
  "/reference/fallacy/equivocation/"
];

async function openRenderedPage(page, route) {
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await page.locator("main h1").first().waitFor();
  // The first heading can belong to the static fallback; wait for the live shell.
  await expect(page.locator('nav[aria-label="Primary"]')).toBeVisible();
  await page.waitForLoadState("networkidle");
}

for (const route of representativeRoutes) {
  test(`has no automatically detectable accessibility violations: ${route}`, async ({ page }) => {
    await openRenderedPage(page, route);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const route of [
  "/",
  "/rankings/?compare-a=Alex+O%27Connor&compare-b=William+Lane+Craig",
  "/interlocutor/alex-carter/",
  "/debate/craig-oconnor-god-debate-2026/",
  "/backend/",
  "/insights/",
  "/insights/data-and-methods/",
  "/insights/debate-evidence/",
  "/corrections/"
]) {
  test(`fits a narrow phone viewport: ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: route === "/" ? 320 : 390, height: 844 });
    await openRenderedPage(page, route);
    if (route === "/") await page.locator(".debate-card").first().scrollIntoViewIfNeeded();
    const widths = await page.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth
    }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.client + 1);
  });
}

// Shared catalogue files grow with each published debate. Rebase the count and route bases
// together after a deliberate review instead of reacting to every expected small increase.
// Measured catalogue review for debate 347 in docs/assessment-production/standalone-debates-v1/
// debate-347/validation/performance-review.json. All effective byte ceilings are unchanged.
const catalogueBudget = {
  baselineDebates: 347,
  bytesPerAddedDebate: 5_000,
  reviewAfterAddedDebates: 10
};
const addedDebates = Math.max(0, debateSummaries.length - catalogueBudget.baselineDebates);
const catalogueGrowthAllowance = addedDebates * catalogueBudget.bytesPerAddedDebate;

test("reviews the browser data baseline after ten added debates", () => {
  expect(addedDebates).toBeLessThanOrEqual(catalogueBudget.reviewAfterAddedDebates);
});

const routeBudgets = [
  { route: "/", baseDataBytes: 945_000, required: "debate-summaries.js" },
  { route: "/rankings/", baseDataBytes: 995_000, required: "debate-analytics.js" },
  {
    route: "/debate/craig-oconnor-god-debate-2026/",
    baseDataBytes: 1_030_000,
    required: "debate-details/craig-oconnor-god-debate-2026.js"
  },
  {
    route: "/reference/fallacy/equivocation/",
    baseDataBytes: 1_035_000,
    required: "reference-appearances/fallacy-equivocation.js"
  }
];

for (const { route, baseDataBytes, required } of routeBudgets) {
  test(`stays within its browser data budget: ${route}`, async ({ page }) => {
    await openRenderedPage(page, route);
    const resources = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((entry) => entry.name.includes("/src/data/"))
        .map((entry) => ({
          name: new URL(entry.name).pathname,
          bytes: entry.decodedBodySize
        }))
    );
    const loadedNames = resources.map(({ name }) => name);
    const loadedBytes = resources.reduce((total, resource) => total + resource.bytes, 0);

    expect(loadedNames.some((name) => name.endsWith(required))).toBe(true);
    expect(loadedNames.some((name) => name.endsWith("/src/data/debates.js"))).toBe(false);
    expect(loadedBytes).toBeLessThanOrEqual(baseDataBytes + catalogueGrowthAllowance);
  });
}

test("applies the generated content security policy without blocking site code", async ({ page }) => {
  const securityErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /Content Security Policy|Refused to/i.test(message.text())) {
      securityErrors.push(message.text());
    }
  });

  await openRenderedPage(page, "/debate/craig-oconnor-god-debate-2026/");
  await expect(page.locator("meta[http-equiv='Content-Security-Policy']")).toHaveCount(1);
  expect(securityErrors).toEqual([]);
});

test("the Backend guide distinguishes current replies from earlier exclusions", async ({ page }) => {
  await openRenderedPage(page, "/backend/");
  await page.locator("details.backend-process-text > summary").click();
  const scope = page.locator("#speaker-scope");
  await page.getByRole("link", { name: "Whose arguments count?" }).click();
  await expect(scope).toBeVisible();
  await expect(scope).toBeInViewport();
  const current = scope.locator("p").filter({ hasText: "Current rule" });
  await expect(current).toContainText("answers to hosts, guests and audience members");
  await expect(current).toContainText("provide context");
  await expect(current).not.toContainText("5%");
  await expect(scope).toContainText("before the first score");
  const earlier = scope.locator("p").filter({ hasText: "Earlier scorecards" });
  await expect(earlier).toContainText("at most 5% of the assessed time");
  await expect(earlier).toContainText("replies that depended directly on them");
  await expect(scope).toContainText("no individual score is inferred from a team score");
});

test("links the Backend selection disclosure to the working Feedback recommendation form", async ({ page }) => {
  await openRenderedPage(page, "/");
  await page.getByRole("navigation", { name: "Primary", exact: true })
    .getByRole("link", { name: "Backend" }).click();

  await expect(page.locator(".backend-selection-copy")).toContainText(
    "not a random or representative sample"
  );

  await expect(page.locator(".backend-selection form")).toHaveCount(0);
  const recommendationLink = page.getByRole("link", { name: "Go to the Feedback form" });
  await expect(recommendationLink).toHaveAttribute("href", "/corrections/#recommend-a-debate");
  await recommendationLink.click();
  await expect(page).toHaveURL(/\/corrections\/#recommend-a-debate$/);
  await expect(page.locator("#feedback-recommendation-heading")).toBeInViewport();

  const form = page.locator(".feedback-recommendation-form");
  await expect(form).toHaveAttribute("method", "post");
  await expect(form).toHaveAttribute(
    "action",
    "https://formsubmit.co/44a747882839a1240511c0b4bca3bd95"
  );
  await expect(form.locator("input[name='debate_url']")).toHaveAttribute("required", "");
  await expect(form.locator("input[name='email']")).toHaveAttribute("required", "");

  const feedbackPolicy = await page
    .locator("meta[http-equiv='Content-Security-Policy']")
    .getAttribute("content");
  expect(feedbackPolicy).toContain("form-action 'self' https://formsubmit.co");

  let submitted;
  await page.route("https://formsubmit.co/**", async (route) => {
    submitted = route.request().postDataJSON();
    await route.fulfill({
      contentType: "text/html",
      body: "<h1>Submission intercepted</h1>"
    });
  });
  await form.locator("input[name='debate_url']").fill("https://www.youtube.com/watch?v=audit-only");
  await form.locator("input[name='email']").fill("audit@example.com");
  await form.getByRole("button", { name: "Send recommendation" }).click();
  await expect(page.getByRole("heading", { name: "Submission intercepted" })).toBeVisible();
  expect(submitted).toMatchObject({
    debate_url: "https://www.youtube.com/watch?v=audit-only",
    email: "audit@example.com",
    _next: "https://slugfester.com/corrections/?recommendation=sent#recommend-a-debate"
  });

  await openRenderedPage(page, "/");
  const landingPolicy = await page
    .locator("meta[http-equiv='Content-Security-Policy']")
    .getAttribute("content");
  expect(landingPolicy).toContain("form-action 'self'");
  expect(landingPolicy).toContain("form-action 'self' https://formsubmit.co");
});

test("the rubric quality check offers six closed-by-default section examples", async ({ page }) => {
  await openRenderedPage(page, "/backend/");

  const axisPeak = Number(
    (await page.locator(".section-score-y-axis span").first().textContent())?.replaceAll(",", "")
  );
  const barCounts = (await page.locator(".section-score-bar-column > span").allTextContents())
    .map((count) => Number(count.replaceAll(",", "")));
  expect(axisPeak).toBeGreaterThanOrEqual(Math.ceil(Math.max(...barCounts) * 1.1));

  const barStyles = await page.locator(".section-score-bar-column").evaluateAll((bars) =>
    bars.map((bar) => bar.getAttribute("style"))
  );
  const middleStart = Math.floor((barStyles.length - 1) / 2);
  const middleEnd = Math.ceil((barStyles.length - 1) / 2);
  const redExtensionIndex = Math.floor((barStyles.length - 1) * 0.65);
  const goldAnchorIndex = Math.round((barStyles.length - 1) * 0.7);
  const goldAnchorWeight = Number(
    barStyles.at(goldAnchorIndex)?.match(/var\(--gold\) ([\d.]+)%/)?.[1]
  );
  expect(barStyles.at(0)).toContain("var(--rubric-chart-red) 100.0%");
  expect(barStyles.at(redExtensionIndex)).toContain("var(--rubric-chart-red)");
  // The nearest discrete bucket can sit half a bucket away from the gold stop.
  expect(goldAnchorWeight).toBeGreaterThanOrEqual(100 - 100 / (2 * (barStyles.length - 1) * 0.3));
  expect(barStyles.slice(middleStart, middleEnd + 1).every((style) => style?.includes("var(--gold)"))).toBe(true);
  expect(barStyles.at(-1)).toContain("var(--teal) 100.0%");

  const accordion = page.locator(".rubric-extremes-accordion");
  await expect(accordion).not.toHaveAttribute("open", "");
  await accordion.locator("summary").click();
  await expect(accordion).toHaveAttribute("open", "");
  await expect(accordion.locator(".rubric-extremes-column--top .rubric-extreme-card")).toHaveCount(3);
  await expect(accordion.locator(".rubric-extremes-column--bottom .rubric-extreme-card")).toHaveCount(3);
  await expect(accordion.locator(".rubric-extreme-assessment")).toHaveCount(6);
  await expect(accordion.locator(".rubric-extreme-move-score")).toHaveCount(6);
  await expect(accordion.locator(".rubric-extreme-analysis")).toHaveCount(6);
  await expect(accordion.locator(".rubric-extreme-analysis p")).toHaveCount(12);
  await expect(accordion.locator(".rubric-extremes-column--top")).toContainText("Score-raising features");
  await expect(accordion.locator(".rubric-extremes-column--bottom")).toContainText("Score-lowering features");
  await expect(accordion).toContainText(/Why this move received \d+\/100/);
  await expect(accordion).toContainText("These scores describe one side’s performance in a section, not the whole debate.");
});

test("the comparison selectors include the boxing-gloves divider", async ({ page }) => {
  await openRenderedPage(page, "/rankings/");

  const divider = page.locator(".ranking-comparison-versus img");
  await expect(divider).toHaveCount(1);
  await expect(divider).toHaveAttribute("src", "/assets/debate-gloves.png");
  await expect(divider).toHaveAttribute("alt", "");
});

test("carries a scorecard into the private report form and displays the return confirmation", async ({ page }) => {
  const debatePath = "/debate/craig-oconnor-god-debate-2026/";
  await openRenderedPage(page, debatePath);

  const reportLink = page.getByRole("link", { name: "Submit a transcript-based correction" });
  await expect(reportLink).toHaveAttribute(
    "href",
    "/corrections/?debate=craig-oconnor-god-debate-2026#report-scorecard-issue"
  );
  await reportLink.click();
  await expect(page).toHaveURL(/\/corrections\/\?debate=craig-oconnor-god-debate-2026#report-scorecard-issue$/);

  const form = page.locator(".correction-report-form");
  await expect(form).toHaveAttribute("method", "post");
  await expect(form).toHaveAttribute(
    "action",
    "https://formsubmit.co/44a747882839a1240511c0b4bca3bd95"
  );
  await expect(form.locator("input[name='page_url']")).toHaveValue(
    `https://slugfester.com${debatePath}`
  );
  await expect(form.locator("input[name='_subject']")).toHaveValue(
    "Slugfester scorecard issue: Debate 01"
  );
  await expect(form.locator("input[name='debate_id']")).toHaveValue(
    "craig-oconnor-god-debate-2026"
  );

  for (const field of ["page_url", "issue_type", "observed_problem", "supporting_evidence", "email"]) {
    await expect(form.locator(`[name='${field}']`)).toHaveAttribute("required", "");
  }

  const correctionsPolicy = await page
    .locator("meta[http-equiv='Content-Security-Policy']")
    .getAttribute("content");
  expect(correctionsPolicy).toContain("form-action 'self' https://formsubmit.co");

  await openRenderedPage(page, "/corrections/?report=sent#report-scorecard-issue");
  await expect(page.locator(".correction-report-success")).toContainText("Report sent");
});

test("serves every URL advertised in the sitemap", async ({ request }) => {
  test.setTimeout(120_000);
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.ok()).toBe(true);
  const sitemap = await sitemapResponse.text();
  const paths = [...sitemap.matchAll(/<loc>https:\/\/slugfester\.com([^<]+)<\/loc>/g)].map(
    (match) => match[1]
  );

  expect(paths.length).toBeGreaterThan(400);
  for (const path of paths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }

  for (const path of ["/feed.xml", "/robots.txt", "/site.webmanifest"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
});

test("keyboard users can skip directly to the main content", async ({ page }) => {
  await openRenderedPage(page, "/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("the selected primary navigation item has a thin black border", async ({ page }) => {
  await openRenderedPage(page, "/search/");
  const selectedLink = page.locator('nav[aria-label="Primary"] [aria-current="page"]');
  await expect(selectedLink).toHaveText("Search");
  await expect(selectedLink).toHaveCSS("border-top-width", "1px");
  await expect(selectedLink).toHaveCSS("border-top-color", "rgb(0, 0, 0)");
});

for (const route of ["/", "/rankings/", "/interlocutor/alex-o-connor/", "/corrections/"]) {
  test(`remains usable with text enlarged to 200 percent: ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openRenderedPage(page, route);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const widths = await page.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth
    }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.client + 1);
  });
}

test("core navigation remains available in forced-colors mode", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await openRenderedPage(page, "/corrections/");
  await expect(page.getByRole("link", { name: "Debates", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Submit a transcript-based correction" })).toBeVisible();
});
