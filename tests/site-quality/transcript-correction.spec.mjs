import { expect, test } from "@playwright/test";
import { publishedDebates } from "../../src/data/debates.js";
import { readerArgumentRole } from "../../src/data/critique-format.js";

const reportAction = "https://formsubmit.co/44a747882839a1240511c0b4bca3bd95";
const successPath = "/corrections/?report=sent#report-scorecard-issue";

for (const [width, debateId, side] of [
  [1440, "craig-oconnor-god-debate-2026", "pro"],
  [390, "knechtle-dillahunty-bowen-biblical-slavery-2021", "con"],
  [320, "craig-oconnor-god-debate-2026", "con"]
]) {
  test(`reports the selected argument privately at ${width}px`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    const debate = publishedDebates.find(item => item.id === debateId);
    const path = `/debate/${debate.id}/`;
    const section = debate.sections[0];
    const move = section.exchanges[0][side];
    const speaker = move.speaker || debate.sides[side].speaker;
    await page.goto(path);
    const article = page.locator(`.debate-section .argument.side-${side}`).first();
    await expect(article.locator(".argument-meta strong")).toHaveText(String(move.score));
    await expect(page.locator(".scoreboard .mini-score strong")).toHaveText([String(debate.score.pro), String(debate.score.con)]);
    await article.getByRole("link", { name: "Did the assessors misunderstand this argument?" }).click();
    const form = page.locator(".correction-report-form");
    await expect(form).toHaveAttribute("action", reportAction);
    await expect(form.getByLabel("Page URL", { exact: false })).toHaveValue(`https://slugfester.com${path}`);
    const argument = form.getByLabel("Selected argument");
    const context = await argument.inputValue();
    for (const text of [section.title, speaker, move.time, readerArgumentRole(move.role), `${move.score}/100`, move.words.slice(0, 30)]) {
      expect(context).toContain(text);
    }
    await expect(argument).toHaveAttribute("readonly", "");
    const error = form.locator('[name="observed_problem"]');
    await expect(error).toHaveValue("");
    expect(await form.evaluate(node => node.checkValidity())).toBe(false);
    const issueType = form.getByLabel("Type of verifiable error");
    await expect(issueType.locator("option")).not.toContainText(["Score or section weighting"]);
    const policy = page.locator("#report-scorecard-issue .correction-report-intro");
    await expect(policy).toContainText("Slugfester intentionally uses AI assessors");
    await expect(policy).toContainText("humans do not determine scores");
    await expect(policy).toContainText("perceived assessor bias");
    const heading = policy.getByRole("heading", { name: "Report an error" });
    expect(await heading.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    const bounds = await form.evaluate(node => {
      const viewport = document.documentElement.clientWidth;
      const fields = [...node.querySelectorAll("select, textarea, input:required, button")];
      return { viewport, page: document.documentElement.scrollWidth, fits: fields.every(field => {
        const { left, right } = field.getBoundingClientRect();
        return left >= -1 && right <= viewport + 1;
      }) };
    });
    expect(bounds.page).toBeLessThanOrEqual(bounds.viewport + 1);
    expect(bounds.fits).toBe(true);
    let sent;
    await page.route(reportAction, async route => {
      expect(route.request().method()).toBe("POST");
      sent = route.request().postDataJSON();
      await route.fulfill({ contentType: "text/html", body: "<h1>Test receiver</h1>" });
    });
    await issueType.selectOption({ label: "Speaker attribution" });
    await error.fill("The reply is assigned to the other speaker.");
    await form.getByLabel("Supporting evidence").fill(`Check the exchange at ${move.time}.`);
    await form.getByLabel("Your email address", { exact: true }).fill("review@example.invalid");
    await form.getByRole("button", { name: "Send private correction report" }).click();
    await expect(page.getByRole("heading", { name: "Test receiver" })).toBeVisible();
    expect(sent).toMatchObject({
      debate_id: debate.id, page_url: `https://slugfester.com${path}`, issue_type: "Speaker attribution",
      observed_problem: "The reply is assigned to the other speaker.", supporting_evidence: `Check the exchange at ${move.time}.`,
      email: "review@example.invalid", _next: `https://slugfester.com${successPath}`, _honey: ""
    });
    expect(sent.argument_context.replaceAll("\r\n", "\n")).toBe(context);
    await page.goto(new URL(successPath, baseURL).href);
    await expect(page.getByRole("status").filter({ hasText: "Report sent." })).toBeVisible();
    await expect(page.locator('[name="argument_context"]')).toHaveCount(0);
  });
}

test("the initial Feedback and Q&A pages use the same transcript-only standard", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto("/corrections/");
    await expect(page.locator("#report-scorecard-issue")).toContainText("Independent AI assessors determine scores");
    await page.goto("/backend/");
    const faq = page.locator("#assessment-questions");
    await faq.locator("summary").click();
    await expect(faq).toContainText("People do not set or override scores");
    await expect(faq).toContainText("Perceived bias, preferences about emphasis or weights");
  } finally {
    await context.close();
  }
});

for (const path of ['/debate/dillahunty-ten-bruggencate-reasonable-god-2014/', '/corrections/']) {
  test(`correction question appears on hover or focus and dismisses with Escape: ${path}`, async ({ page }) => {
    await page.goto(path);
    const link = page.getByRole('link', { name: 'Submit a transcript-based correction', exact: true });
    const question = page.locator('#correction-question');
    await expect(link).toBeVisible();
    await expect(question).toHaveText('Did the assessors misunderstand the arguments as presented?');
    await expect(question).toBeHidden();
    await expect(link).toHaveAccessibleDescription('Did the assessors misunderstand the arguments as presented?');
    await link.hover();
    await expect(question).toBeVisible();
    await question.hover();
    await expect(question).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(question).toBeHidden();
    await page.mouse.move(0, 0);
    await link.focus();
    await expect(question).toBeVisible();
    await link.press('Escape');
    await expect(question).toBeHidden();
    await expect(link).toBeFocused();
    await link.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(question).toBeVisible();
    await link.press('Tab');
    await expect(question).toBeHidden();
    if (path.startsWith('/debate/')) {
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const source = page.getByRole('link', { name: 'Open YouTube source', exact: true });
        const sourceBounds = await source.boundingBox();
        const correctionBounds = await link.boundingBox();
        expect(correctionBounds.y).toBeGreaterThanOrEqual(sourceBounds.y + sourceBounds.height);
        expect(await link.evaluate(el => el.parentElement.previousElementSibling.textContent.trim())).toBe('Open YouTube source');
        await link.hover();
        const bounds = await question.boundingBox();
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
        await page.mouse.move(0, 0);
      }
      await expect(link).toHaveAttribute('href', '/corrections/?debate=dillahunty-ten-bruggencate-reasonable-god-2014#report-scorecard-issue');
    }
  });
}
