import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { publishedDebates } from '../../src/data/debates.js';
import { avatarsForSpeakerText } from '../../src/data/interlocutors.js';
import { renderBiggestGapSummary } from '../../src/data/reader-guides.js';

const chartPath = '/debate/craig-nugent-god-existence-2017/';
const summaryId = 'dillahunty-ten-bruggencate-reasonable-god-2014';
const sourceId = 'craig-oconnor-god-debate-2026';
const record = id => publishedDebates.find(debate => debate.id === id);
async function open(page, path) {
  await page.goto(path);
  await expect(page.locator('nav[aria-label="Primary"]')).toBeVisible();
  await expect(page.locator('.debate-page')).toBeVisible();
}

for (const width of [1440, 390]) {
  test(`first-visit charts explain counts without changing their values at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, chartPath);
    const chartGrid = page.locator('.debate-score-profile-grid');
    await chartGrid.scrollIntoViewIfNeeded();
    await expect(chartGrid.getByText('Scores across assessed debates', { exact: true })).toHaveCount(2);
    await expect(chartGrid.getByText('Overall score (out of 100)', { exact: true })).toHaveCount(2);
    const pixelsPerCount = [];
    for (const name of ['William Lane Craig', 'Michael Nugent']) {
      const scores = publishedDebates.flatMap(debate => {
        if (debate.interlocutorRankingEligible === false || ['pro', 'con'].some(key => avatarsForSpeakerText(debate.sides[key].speaker).length !== 1)) return [];
        return ['pro', 'con'].filter(key => avatarsForSpeakerText(debate.sides[key].speaker)[0].name === name).map(key => debate.score[key]);
      });
      const profile = chartGrid.locator('.debate-score-profile').filter({ has: page.getByRole('link', { name, exact: true }) });
      await expect(profile.locator('.debate-score-profile-heading span')).toHaveText(`${scores.length} ${scores.length === 1 ? 'debate assessment' : 'debate assessments'}`);
      const expected = Array(10).fill(0);
      scores.forEach(score => expected[Math.min(9, Math.floor((score - 50) / 5))]++);
      expect(await profile.locator('[data-score-count]').evaluateAll(bars => bars.map(bar => +bar.dataset.scoreCount))).toEqual(expected);
      pixelsPerCount.push(...await profile.locator('[data-score-count]').evaluateAll(bars => bars.filter(bar => +bar.dataset.scoreCount > 0).map(bar => bar.querySelector('.profile-score-bar i').getBoundingClientRect().height / +bar.dataset.scoreCount)));
      if (scores.length === 1) await expect(profile.getByText('Only one assessed debate: this cannot show a pattern across debates.', { exact: true })).toBeVisible();
    }
    expect(Math.max(...pixelsPerCount) - Math.min(...pixelsPerCount)).toBeLessThan(0.15);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    expect((await new AxeBuilder({ page }).include('.debate-score-profile-grid').analyze()).violations).toEqual([]);
  });
}

test('biggest-gap summaries match with and without JavaScript and retain the published assessment', async ({ page, browser }) => {
  const debate = record(summaryId);
  await open(page, `/debate/${summaryId}/`);
  // Require a fresh editorial review if the source weaknesses are revised.
  expect(debate.overall.pro.blunders[0].text).toBe('The case repeatedly asserted that God or Christian revelation is necessary for intelligibility without demonstrating exclusivity, reliable access, or the failure of fallibilist alternatives.');
  expect(debate.overall.con.blunders[0].text).toBe('The defense of probabilistic induction successfully rejected certainty demands but did not fully answer the deeper challenge that past success cannot noncircularly validate future projection.');
  const expected = renderBiggestGapSummary(debate);
  expect(expected).toContain('did not fully explain');
  const rendered = await page.locator('.assessment-biggest-gaps').innerText();
  expect((await new AxeBuilder({ page }).include('.assessment-biggest-gaps').analyze()).violations).toEqual([]);
  await expect(page.locator('.assessment-guide-summary')).toHaveText(debate.summary);
  await page.locator('.assessment-biggest-gaps a').click();
  await expect(page).toHaveURL(/#overall-heading$/);
  await expect(page.locator('#overall-heading')).toBeInViewport();
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const plain = await context.newPage();
    await plain.goto(`/debate/${summaryId}/`);
    expect(await plain.locator('.assessment-biggest-gaps').innerText()).toBe(rendered);
    for (const key of ['pro', 'con']) {
      const text = typeof debate.overall[key].blunders[0] === 'string' ? debate.overall[key].blunders[0] : debate.overall[key].blunders[0].text;
      await expect(plain.getByText(text, { exact: true })).toBeVisible();
    }
    await plain.locator('.assessment-biggest-gaps a').click();
    await expect(plain.locator('#overall-heading')).toBeInViewport();
  } finally { await context.close(); }
});

test('source buttons and timestamps open the published video and correct moment', async ({ page, context, browser }) => {
  const debate = record(sourceId);
  await open(page, `/debate/${sourceId}/`);
  const source = page.getByRole('link', { name: 'Open YouTube source', exact: true });
  await expect(source).toHaveAttribute('href', debate.youtubeUrl);
  await expect(source).toHaveAttribute('target', '_blank');
  const timestamp = page.locator('.assessment-guide-side .timestamp-link').first();
  // Derive the expected moment from the text the visitor sees, independently of the URL helper.
  const label = (await timestamp.innerText()).trim();
  const seconds = label.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  const href = await timestamp.getAttribute('href');
  const target = new URL(href);
  expect(target.origin).toBe(new URL(debate.youtubeUrl).origin);
  expect(target.searchParams.get('v')).toBe(new URL(debate.youtubeUrl).searchParams.get('v'));
  expect(target.searchParams.get('t')).toBe(`${seconds}s`);
  // Verify link activation without relying on third-party availability or playing video in CI.
  await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType: 'text/html', body: '<title>Source destination check</title>' }));
  for (const link of [source, timestamp]) {
    const destination = await link.getAttribute('href');
    const popupPromise = page.waitForEvent('popup');
    await link.click();
    const popup = await popupPromise;
    await expect(popup).toHaveURL(destination);
    await popup.close();
  }
  const plainContext = await browser.newContext({ javaScriptEnabled: false });
  try {
    const plain = await plainContext.newPage();
    await plain.goto(`/debate/${sourceId}/`);
    await expect(plain.getByRole('link', { name: 'Watch the original debate', exact: true })).toHaveAttribute('href', debate.youtubeUrl);
  } finally { await plainContext.close(); }
});
