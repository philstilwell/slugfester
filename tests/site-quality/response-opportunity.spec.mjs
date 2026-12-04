import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const path = '/debate/swinburne-ehrman-god-suffering-2009/';

for (const width of [1440, 390]) {
  test(`response-opportunity badges explain the right claims at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    await expect(page.locator('.debate-page')).toBeVisible();
    const badges = page.locator('.argument .response-opportunity');
    await expect(badges).toHaveCount(2);
    await expect(page.locator('.argument.side-con .response-opportunity')).toHaveCount(0);
    const heaven = page.locator('.argument').filter({ hasText: 'Swinburne argues earthly consequential freedom' });
    await expect(heaven.locator('.argument-meta strong')).toHaveText('84');
    const badge = heaven.locator('.response-opportunity');
    const summary = badge.locator('summary');
    await expect(summary).toHaveText('No opportunity to respond');
    await expect(badge.locator('p')).not.toBeVisible();
    await summary.focus();
    await summary.press('Enter');
    await expect(badge.locator('p')).toBeVisible();
    await expect(badge.locator('p')).toContainText('Bart Ehrman had no later turn');
    await expect(badge.locator('p')).toContainText('does not imply agreement, evasion or inability to answer');
    await expect(summary).toBeFocused();
    expect((await new AxeBuilder({ page }).include('.response-opportunity').analyze()).violations).toEqual([]);
    await summary.press('Space');
    await expect(badge.locator('p')).not.toBeVisible();
    await summary.click();
    await expect(badge.locator('p')).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const zoomLayout = await page.evaluate(() => {
      const notes = [...document.querySelectorAll('.response-opportunity')];
      const pageWidthWithNotes = document.documentElement.scrollWidth;
      const noteBounds = notes.map(note => {
        const rect = note.getBoundingClientRect();
        return { left: rect.left, right: rect.right, overflow: note.scrollWidth - note.clientWidth };
      });
      // Compare against the same page without annotations: older page content
      // can have its own text-zoom limits with different operating-system fonts.
      notes.forEach(note => { note.hidden = true; });
      const pageWidthWithoutNotes = document.documentElement.scrollWidth;
      notes.forEach(note => { note.hidden = false; });
      return { pageWidthWithNotes, pageWidthWithoutNotes, viewport: document.documentElement.clientWidth, noteBounds };
    });
    expect(zoomLayout.pageWidthWithNotes).toBeLessThanOrEqual(zoomLayout.pageWidthWithoutNotes + 1);
    for (const bounds of zoomLayout.noteBounds) {
      expect(bounds.left).toBeGreaterThanOrEqual(0);
      expect(bounds.right).toBeLessThanOrEqual(zoomLayout.viewport + 1);
      expect(bounds.overflow).toBeLessThanOrEqual(1);
    }
    await expect(summary).toBeVisible();
  });
}

test('formal-round limit names Craig and an unannotated scorecard has no badges', async ({ page }) => {
  await page.goto('/debate/craig-nugent-god-existence-2017/');
  await expect(page.locator('.debate-page')).toBeVisible();
  const badge = page.locator('.argument .response-opportunity');
  await expect(badge).toHaveCount(1);
  await badge.locator('summary').click();
  await expect(badge.locator('p')).toContainText('William Lane Craig had no further formal turn');
  await expect(badge.locator('p')).toContainText('later audience discussion is outside this assessment');
  await page.goto('/debate/craig-oconnor-god-debate-2026/');
  await expect(page.locator('.debate-page')).toBeVisible();
  await expect(page.locator('.response-opportunity')).toHaveCount(0);
});

test('the badge also works without JavaScript for the claim in the static summary', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(path);
    const badge = page.locator('.response-opportunity');
    await expect(badge).toHaveCount(1);
    await badge.locator('summary').click();
    await expect(badge.locator('p')).toContainText('Bart Ehrman had no later turn');
    await expect(badge.locator('p')).toBeVisible();
  } finally { await context.close(); }
});
