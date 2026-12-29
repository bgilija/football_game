import { expect, test, type Page } from '@playwright/test';
import { playWholeMatch } from '../support/match.ts';

/** The newest event is on top, and at least five can be read. Returns how many. */
async function checkLog(page: Page): Promise<number> {
  const lines = await page.locator('.live .feed').evaluate((feed) => {
    const { bottom } = feed.getBoundingClientRect();
    return [...feed.children].map((line) => ({
      minute: parseInt(line.querySelector('time')?.textContent ?? '', 10),
      whole: line.getBoundingClientRect().bottom <= bottom,
    }));
  });
  const whole = lines.filter((line) => line.whole).length;
  expect(whole).toBeGreaterThanOrEqual(Math.min(5, lines.length));
  const minutes = lines.map(({ minute }) => minute);
  expect(minutes).toEqual([...minutes].sort((a, b) => b - a));
  return whole;
}

for (const bench of [false, true]) {
  test(`a whole match can be played by touch ${bench ? 'from the bench' : 'from the start'}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    await page.goto(`/?seed=${bench ? 8 : 5}`);
    // From the bench on a small phone, to see that the log still has room there.
    if (bench) await page.setViewportSize({ width: 360, height: 640 });
    let mostLines = 0;
    const { outcomes } = await playWholeMatch(page, {
      bench,
      fast: true,
      onStage: async (stage) => {
        if (stage === 'announce') mostLines = Math.max(mostLines, await checkLog(page));
      },
    });
    expect(mostLines).toBeGreaterThanOrEqual(5);
    await expect(page.locator('main.match')).toHaveAttribute('data-cue', 'fulltime');
    expect(outcomes.length).toBeGreaterThanOrEqual(bench ? 1 : 3);
    expect(outcomes.every(Boolean)).toBe(true);

    const report = page.locator('.report');
    await expect(report).toBeVisible();
    const rating = Number(await report.locator('[data-rating]').getAttribute('data-rating'));
    expect(rating).toBeGreaterThanOrEqual(1);
    expect(rating).toBeLessThanOrEqual(10);
    // Every goal of the score is listed.
    const [home = 0, away = 0] = (
      (await report.locator('[data-score]').getAttribute('data-score')) ?? ''
    )
      .split(':')
      .map(Number);
    await expect(report.locator('.feed .goal, .feed .against')).toHaveCount(home + away);
    await report.getByRole('button').last().tap();
    await expect(page.locator('[data-screen="setup"]')).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test('leaving a match asks first', async ({ page }) => {
  await page.goto('/?seed=5');
  await page.getByRole('button', { name: /^(Quick match|Brza utakmica)$/ }).tap();
  await page.locator('.setup .play').tap();
  await page.locator('.live header button').first().tap();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button').last().tap();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.live')).toBeVisible();
  await page.locator('.live header button').first().tap();
  await dialog.getByRole('button').first().tap();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});
