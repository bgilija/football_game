import type { MomentKind } from '@pk/core';
import { expect, test } from '@playwright/test';
import { Thumb } from '../support/thumb.ts';

for (const kind of ['oneOnOne', 'freeKick', 'penalty'] as const) {
  test(`${kind}: a goal can be scored by touch alone`, async ({ page }) => {
    test.setTimeout(90_000);
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    // A free kick is hard on purpose. With this seed the same gesture scores even when the
    // finger is a little off, so the test checks the way from touch to goal, not luck.
    await page.goto(`/?seed=${kind === 'freeKick' ? 180 : 11}&moment=${kind}`);
    const thumb = await Thumb.start(page);
    const outcomes: string[] = [];
    // Errors of the foot and the keeper are part of the game, so it takes a few tries.
    for (let attempt = 0; attempt < 14; attempt++) {
      await thumb.waitFor('live');
      if (kind === 'oneOnOne') await thumb.run(1100);
      if ((await thumb.phase()) === 'live') {
        await thumb.pull(kind === 'freeKick' ? 0.8 : 0.9, attempt % 2 === 0 ? -1 : 1);
        await thumb.waitFor('contact', 'over');
        if ((await thumb.phase()) === 'contact') {
          await thumb.strike(0, kind === 'freeKick' ? -0.36 : 0);
        }
      }
      const result = page.locator('.result');
      await result.waitFor();
      outcomes.push((await result.getAttribute('data-outcome')) ?? '');
      if (outcomes.at(-1) === 'goal') break;
      // The button ignores touches for a moment after a result, so a player may tap twice.
      await expect(async () => {
        if (await result.isVisible()) await result.tap({ timeout: 1000 });
        await expect(page.locator('main')).toHaveAttribute('data-index', String(attempt + 1), {
          timeout: 300,
        });
      }).toPass({ timeout: 10_000 });
    }
    expect(outcomes, outcomes.join(' ')).toContain('goal');
    await expect(page.locator('.score')).toHaveAttribute('data-successes', '1');
    expect(problems).toEqual([]);
  });
}

test('a moment can be left at any time, even when its result is shown', async ({ page }) => {
  await page.goto('/?seed=1');
  await Thumb.start(page);
  await page.locator('.result').waitFor({ timeout: 15_000 });
  await page.locator('.hud button').first().tap();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.locator('.pitch')).toHaveCount(0);
});

const OTHERS = {
  finalPass: 'kick',
  cross: 'kick',
  volley: 'kick',
  header: 'kick',
  corner: 'kick',
  clearance: 'kick',
  interception: 'run',
  block: 'run',
  getOpen: 'run',
  beatOffside: 'run',
  wingRun: 'run',
} as const satisfies Partial<Record<MomentKind, 'kick' | 'run'>>;

for (const [kind, control] of Object.entries(OTHERS)) {
  test(`${kind}: can be played by touch to a result`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto(`/?seed=21&moment=${kind}`);
    const thumb = await Thumb.start(page);
    await thumb.waitFor('live');
    if (control === 'run') {
      await thumb.push(kind === 'getOpen' ? -45 : 0, kind === 'interception' ? 45 : -45, 1200);
    } else if (await thumb.ready()) {
      await thumb.pull(0.8, -1);
      await thumb.waitFor('contact', 'over');
      if ((await thumb.phase()) === 'contact') await thumb.strike(0, -0.2);
    }
    const result = page.locator('.result');
    await result.waitFor({ timeout: 20_000 });
    expect(await result.getAttribute('data-outcome')).toBeTruthy();
    expect(problems).toEqual([]);
  });
}
