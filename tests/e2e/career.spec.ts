import { expect, test, type Page } from '@playwright/test';
import { goOn, saved, screen, startGame } from '../support/career.ts';
import { Thumb } from '../support/thumb.ts';

const back = (page: Page): Promise<void> => page.locator('.page > header button').tap();

for (const drill of ['targets', 'slalom', 'gates'] as const) {
  test(`${drill}: a training can be done by touch`, async ({ page }) => {
    test.setTimeout(120_000);
    await startGame(page);
    await page.locator('[data-go="week"]').tap();
    await page.locator('[data-action="training"]').tap();
    await page.locator(`[data-drill="${drill}"]`).tap();
    const thumb = await Thumb.on(page);
    const result = screen(page, 'drill-result');
    for (let round = 0; round < (drill === 'slalom' ? 2 : 3); round++) {
      await expect(page.locator(`main[data-round="${round}"]`)).toBeVisible();
      await thumb.waitFor('intro', 'live');
      await thumb.waitFor('live');
      if (drill === 'slalom') await thumb.run(1500);
      else {
        await thumb.pull(0.7, 1);
        await thumb.waitFor('contact');
        await thumb.strike(0, 0.1);
      }
      await thumb.waitFor('over');
    }
    await expect(result).toBeVisible({ timeout: 20_000 });
    const value = Number(await result.getAttribute('data-value'));
    expect(value).toBeGreaterThanOrEqual(0.6);
    expect(value).toBeLessThanOrEqual(1.3);
    await result.locator('.play').tap();
    // Once a week is enough.
    await page.locator('[data-go="week"]').tap();
    await expect(page.locator('[data-action="training"]')).toBeDisabled();
    await expect(page.locator('[data-action="training"]')).toContainText(`×${value.toFixed(2)}`);
    await expect(page.locator('[data-actions]')).toHaveAttribute('data-actions', '2');
  });
}

test('a transfer can be asked for, negotiated and signed', async ({ page }) => {
  test.setTimeout(150_000);
  await startGame(page);
  const name = page.locator('.me-strip');
  await expect(name).toContainText('Đorđe Šćepan');
  await page.locator('[data-go="player"]').tap();
  await page.locator('.tabs button').nth(1).tap();
  await expect(page.locator('.facts dd').first()).not.toBeEmpty();
  const club = (await page.locator('.facts dd').first().textContent()) ?? '';
  await page.locator('[data-ask="transfer"]').tap();
  await page.locator('[data-answer="yes"]').tap();
  await expect(page.locator('[data-ask="transfer"]')).toHaveCount(0);
  await back(page);

  // Clubs call in the winter at the latest in the summer, or his contract ends.
  const offers = page.locator('[data-news="offer"], [data-decision="contract"]');
  for (let i = 0; i < 420 && !(await offers.count()); i++) await goOn(page);
  await page.locator('[data-go="offers"]').first().tap();
  await page.locator('[data-offer="transfer"], [data-offer="free"]').first().tap();
  const buyer = (await page.locator('.wide.game b').textContent()) ?? '';
  expect(buyer).not.toBe(club);
  const wage = page.locator('[data-term="wage"]');
  const before = await wage.locator('b').textContent();
  await wage.locator('button').last().tap();
  await expect(wage.locator('b')).not.toHaveText(before ?? '');
  await page.locator('[data-answer="propose"]').tap();
  await expect(page.locator('[data-talks]')).toBeVisible();
  await page.locator('[data-answer="accept"]').tap();

  await expect(screen(page, 'season')).toBeVisible();
  await page.locator('[data-go="player"]').tap();
  await page.locator('.tabs button').nth(1).tap();
  await expect(page.locator('.facts dd').first()).toHaveText(buyer);
  await saved(page);
});
