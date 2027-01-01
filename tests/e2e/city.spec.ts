import { expect, test, type Page } from '@playwright/test';
import type { FunName } from '@pk/core';
import { nextWeek, saved, screen, startGame } from '../support/career.ts';
import { FunThumb } from '../support/fun.ts';

const back = (page: Page): Promise<void> => page.locator('.page > header button').tap();

async function toCity(page: Page): Promise<void> {
  await page.locator('[data-go="week"]').first().tap();
  await page.locator('[data-go="city"]').tap();
  await expect(screen(page, 'city')).toBeVisible();
}

test('the city has open and closed places, and a visit uses an action', async ({ page }) => {
  await startGame(page);
  await toCity(page);
  await expect(page.locator('[data-place]')).toHaveCount(18);
  await page.locator('[data-place="auction"]').tap();
  await expect(page.locator('[data-lock]')).toBeVisible();
  await expect(page.locator('[data-visit]').first()).toBeDisabled();
  await back(page);
  await page.locator('[data-place="park"]').tap();
  await page.locator('[data-visit="park.walk"]').tap();
  await expect(page.locator('[data-visited="park.walk"] .up').first()).toBeVisible();
  await expect(page.locator('[data-visit="park.walk"]')).toBeDisabled();
  await page.locator('[data-leave]').tap();
  await expect(page.locator('[data-actions]')).toHaveAttribute('data-actions', '2');
  // It is still done after the app was closed, and possible again in the next week.
  await saved(page);
  await page.reload();
  await page.locator('.title .play').tap();
  await page.locator('[data-slot="1"]').tap();
  await toCity(page);
  await expect(page.locator('[data-actions]')).toHaveAttribute('data-actions', '2');
  await back(page);
  await back(page);
  await nextWeek(page);
  await toCity(page);
  await page.locator('[data-place="park"]').tap();
  await expect(page.locator('[data-visit="park.walk"]')).toBeEnabled();
});

const GAMES: readonly (readonly [game: FunName, place: string, visit: string])[] = [
  ['karting', 'karting', 'karting.race'],
  ['bowling', 'bowling', 'bowling.match'],
  ['fishing', 'beach', 'beach.fishing'],
  ['juggling', 'park', 'park.juggling'],
  ['basketball', 'arena', 'arena.hoops'],
  ['pool', 'billiards', 'billiards.evening'],
  ['golf', 'park', 'park.minigolf'],
  ['bricks', 'arcade', 'arcade.evening'],
  ['cooking', 'restaurant', 'restaurant.pancakes'],
  ['drums', 'arcade', 'arcade.drums'],
  ['chess', 'park', 'park.chess'],
  ['futsal', 'arena', 'arena.futsal'],
  ['rowing', 'beach', 'beach.rowing'],
  ['photos', 'beach', 'beach.photos'],
  ['drone', 'mall', 'mall.drone'],
  ['quiz', 'museum', 'museum.quiz'],
];

for (const [game, place, visit] of GAMES) {
  test(`${game} is played to the end by touch and waits in the arcade`, async ({ page }) => {
    test.setTimeout(150_000);
    await startGame(page);
    await toCity(page);
    await page.locator(`[data-place="${place}"]`).tap();
    await page.locator(`[data-visit="${visit}"]`).tap();
    await expect(page.locator('[data-rules] .medals li')).toHaveCount(3);
    const thumb = await FunThumb.on(page);
    const result = await thumb.play(game);
    expect(Number.isFinite(result)).toBe(true);
    if (game === 'karting') expect(result).toBeLessThan(60);
    if (game === 'juggling') expect(result).toBeGreaterThanOrEqual(5);
    if (
      [
        'bowling',
        'basketball',
        'bricks',
        'cooking',
        'drums',
        'chess',
        'photos',
        'drone',
        'quiz',
      ].includes(game)
    ) {
      expect(result).toBeGreaterThan(0);
    }
    await page.locator('[data-continue]').tap();
    await expect(page.locator('[data-actions]')).toHaveAttribute('data-actions', '2');
    // In the arcade it is open now, and the others are not.
    await back(page);
    await back(page);
    await page.locator('[data-go="life"]').tap();
    await page.locator('[data-go="arcade"]').tap();
    await expect(page.locator('[data-game]:enabled')).toHaveCount(1);
    await page.locator(`[data-game="${game}"]`).tap();
    await expect(page.locator('[data-start]')).toBeEnabled();
    await page.locator('.hud [data-back]').tap();
    await expect(screen(page, 'arcade')).toBeVisible();
  });
}

test('a game that was paid can be left only after a question', async ({ page }) => {
  await startGame(page);
  await toCity(page);
  await page.locator('[data-place="beach"]').tap();
  await page.locator('[data-visit="beach.fishing"]').tap();
  await page.locator('[data-start]').tap();
  await page.locator('.hud [data-back]').tap();
  await page.locator('[data-answer="no"]').tap();
  await expect(screen(page, 'fun')).toBeVisible();
  await page.locator('.hud [data-back]').tap();
  await page.locator('[data-answer="yes"]').tap();
  await expect(screen(page, 'city')).toBeVisible();
  await expect(page.locator('[data-actions]')).toHaveAttribute('data-actions', '2');
});
