import { expect, test, type Page } from '@playwright/test';
import { nextWeek, saved, screen, startGame } from '../support/career.ts';

const back = (page: Page): Promise<void> => page.locator('.page > header button').tap();
const go = (page: Page, place: string): Promise<void> =>
  page.locator(`[data-go="${place}"]`).first().tap();

test('a week has three actions, and the rest can be left to a suggestion', async ({ page }) => {
  await startGame(page);
  await go(page, 'week');
  const left = page.locator('[data-actions]');
  await expect(left).toHaveAttribute('data-actions', '3');
  await page.locator('[data-action="family"]').tap();
  await expect(left).toHaveAttribute('data-actions', '2');
  await expect(page.locator('[data-action="family"]')).toBeDisabled();
  // Nobody of sixteen looks for a partner, and there is nothing to do for sponsors yet.
  await expect(page.locator('[data-action="partner"]')).toBeDisabled();
  await expect(page.locator('[data-action="sponsor"]')).toBeDisabled();
  await page.locator('[data-suggest]').tap();
  // One is kept for the exercise, which nobody can do for him.
  await expect(left).toHaveAttribute('data-actions', '1');
  await expect(page.locator('[data-action="training"]')).toBeEnabled();
  await back(page);
  await expect(page.locator('[data-go="week"] .badge')).toHaveText('1');
});

test('an event is read, answered and remembered in the save', async ({ page }) => {
  await startGame(page);
  const event = page.locator('[data-go="event"]');
  for (let week = 0; week < 20 && !(await event.count()); week++) {
    const forward = page.locator('[data-forward]');
    if (await forward.count()) await forward.tap();
    else {
      await page.locator('.next-match .quiet').tap();
      await page.locator('[data-answer="yes"]').tap();
    }
    await page.waitForTimeout(30);
  }
  await event.tap();
  await expect(screen(page, 'event')).toBeVisible();
  const choices = page.locator('[data-choice]');
  expect(await choices.count()).toBeGreaterThanOrEqual(2);
  // The effect is hinted at in words.
  await expect(choices.first().locator('small')).not.toBeEmpty();
  await expect(choices.first().locator('small')).not.toHaveText(/\d/);
  await choices.nth(1).tap();
  await expect(page.locator('.answer .tale')).not.toBeEmpty();
  await page.locator('[data-continue]').tap();
  await expect(event).toHaveCount(0);
  await saved(page);
  await page.reload();
  await page.locator('.title .play').tap();
  await page.locator('[data-slot="1"]').tap();
  await expect(screen(page, 'season')).toBeVisible();
  await expect(event).toHaveCount(0);
});

test('things are bought, worn, put into the room and sold', async ({ page }) => {
  test.setTimeout(90_000);
  await startGame(page);
  for (let week = 0; week < 4; week++) await nextWeek(page);
  await go(page, 'money');
  const balance = page.locator('[data-money]');
  const money = async (): Promise<number> => Number(await balance.getAttribute('data-money'));
  const before = await money();
  expect(before).toBeGreaterThan(100);
  await expect(page.locator('[data-entry="wage"]').first()).toBeVisible();
  await expect(page.locator('[data-entry="tax"]').first()).toBeVisible();
  await back(page);

  await go(page, 'life');
  await go(page, 'shop');
  await page.locator('[data-category="boots"]').tap();
  await page.locator('[data-item="b01"]').tap();
  await page.locator('[data-deal="buy"]').tap();
  await expect(page.locator('.dialog')).toHaveCount(0);
  await expect(page.locator('[data-item="b01"]')).toHaveCount(0);
  // Too dear: the button says why.
  await page.locator('[data-item="b30"]').tap();
  await expect(page.locator('[data-deal="buy"]')).toBeDisabled();
  await expect(page.locator('.dialog .alert')).not.toBeEmpty();
  await page.locator('[data-deal="close"]').tap();
  await back(page);
  await page.locator('[data-category="home"]').tap();
  await page.locator('[data-item="h26"]').tap();
  await page.locator('[data-deal="buy"]').tap();
  await back(page);
  await back(page);

  await go(page, 'wardrobe');
  // Style, the boots, and the two attributes that they help.
  await expect(page.locator('.facts > div')).toHaveCount(4);
  await back(page);
  await go(page, 'home');
  await expect(page.locator('.placed li')).toHaveCount(1);
  await page.locator('[data-category="home"]').tap();
  await page.locator('[data-item="h26"]').tap();
  await page.locator('[data-deal="wear"]').tap();
  await back(page);
  await expect(page.locator('.placed li')).toHaveCount(0);
  await back(page);
  await back(page);
  await go(page, 'money');
  expect(await money()).toBe(before - 45 - 9);
  await saved(page);
});
