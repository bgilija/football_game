import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { Thumb } from '../support/thumb.ts';

/** Everything is written, so the app may be closed. */
const saved = (page: Page): Promise<void> =>
  expect(page.locator('html:not([data-saving])')).toHaveCount(1);

const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

/** From the title to the season of a club in Serbia. */
async function startGame(page: Page): Promise<void> {
  await page.goto('/?seed=7');
  await page.locator('.title .play').tap();
  await page.locator('[data-slot="1"]').tap();
  await screen(page, 'new-position').locator('footer button').tap();
  await page.locator('[data-choose="country"]').tap();
  await page.locator('[data-country="RS"]').tap();
  await screen(page, 'new-club').locator('[data-club]').first().tap();
  await expect(screen(page, 'season')).toBeVisible();
}

/** Skips a match, or goes on when there is none. */
async function goOn(page: Page): Promise<void> {
  const title = page.locator('.page h2');
  const before = await title.textContent();
  const skip = page.locator('.next-match .quiet');
  if (await skip.count()) {
    await skip.tap();
    await page.locator('[data-answer="yes"]').tap();
  } else await page.locator('.next-match .play').tap();
  await expect(title)
    .not.toHaveText(before ?? '', { timeout: 5000 })
    .catch(() => {});
}

test('a whole season can be followed, saved and continued', async ({ page }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await startGame(page);
  for (let i = 0; i < 80 && !(await page.locator('.season-end').count()); i++) await goOn(page);
  const end = page.locator('.season-end');
  await expect(end).toBeVisible();
  const place = Number(await end.getAttribute('data-place'));
  expect(place).toBeGreaterThanOrEqual(1);
  expect(place).toBeLessThanOrEqual(16);
  const title = await page.locator('.page h2').textContent();

  await saved(page);

  // Another start of the app continues at the same place.
  await expect(async () => {
    await page.reload();
    await page.locator('.title .play').tap();
    await page.locator('[data-slot="1"]').tap();
    await expect(page.locator('.page h2')).toHaveText(title ?? '', { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.locator('.season-end')).toHaveAttribute('data-place', String(place));

  // The tables of the country are complete, and the next season begins from zero.
  await page.locator('[data-go="country"]').tap();
  await expect(page.locator('.league-table tbody tr')).toHaveCount(16);
  await page.locator('.page > header button').tap();
  await goOn(page);
  await expect(page.locator('.season-end')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('a match is skipped only after a second yes', async ({ page }) => {
  await startGame(page);
  const title = page.locator('.page h2');
  const before = (await title.textContent()) ?? '';
  await page.locator('.next-match .quiet').tap();
  await expect(page.locator('.dialog')).toBeVisible();
  await page.locator('[data-answer="no"]').tap();
  await expect(page.locator('.dialog')).toHaveCount(0);
  await expect(page.locator('.last-result')).toHaveCount(0);
  await expect(title).toHaveText(before);
  await page.locator('.next-match .quiet').tap();
  await page.locator('[data-answer="yes"]').tap();
  await expect(page.locator('.last-result')).toBeVisible();
});

test('a match that was left goes on after the last moment', async ({ page }) => {
  test.setTimeout(150_000);
  await startGame(page);
  await page.locator('.next-match .play').tap();
  await page.locator('.live footer button').last().tap();
  const match = page.locator('main.match');
  await expect(match).toHaveAttribute('data-stage', 'moment', { timeout: 40_000 });
  const thumb = await Thumb.on(page);
  await thumb.waitFor('intro', 'live');
  await thumb.playMoment(
    (await match.getAttribute('data-kind')) as Parameters<Thumb['playMoment']>[0],
  );
  await expect(match).toHaveAttribute('data-moments', '1');
  const tick = Number(await match.getAttribute('data-tick'));
  await saved(page);

  await page.reload();
  await page.locator('.title .play').tap();
  await page.locator('[data-slot="1"]').tap();
  await expect(page.locator('.next-match .quiet')).toHaveCount(0);
  await page.locator('.next-match .play').tap();
  await expect(match).toHaveAttribute('data-moments', '1');
  expect(Number(await match.getAttribute('data-tick'))).toBeGreaterThanOrEqual(tick);
});

test('names can be changed, taken along and loaded, and bad files change nothing', async ({
  page,
}) => {
  await startGame(page);
  await page.locator('.next-match .team').first().tap();
  await page.locator('.actions button').last().tap();
  await page.locator('input[name="club"]').fill('Ždral Đakovac');
  await page.locator('input[name="short"]').fill('žđć');
  await page.locator('.colors button').nth(3).tap();
  await page.locator('.editor .keep').tap();
  await expect(page.locator('.page h2')).toHaveText('Ždral Đakovac');
  await page.locator('.page > header button').tap();
  await expect(page.locator('.team').first()).toContainText('Ždral Đakovac');

  await page.locator('[data-go="world"]').tap();
  const waiting = page.waitForEvent('download');
  await page.locator('.page > footer button').first().tap();
  const text = await readFile(await (await waiting).path(), 'utf8');
  expect(text).toContain('Ždral Đakovac');

  const load = async (content: string): Promise<void> => {
    await page.locator('input[type="file"]').setInputFiles({
      name: 'names.json',
      mimeType: 'application/json',
      buffer: Buffer.from(content),
    });
  };
  const message = page.locator('[data-message]');
  await load(text.replace('"version": 1', '"version": 7'));
  await expect(message).toHaveAttribute('data-message', 'import.wrongFormat');
  await load('no json');
  await expect(message).toHaveAttribute('data-message', 'import.notJson');
  await page.locator('.page > header button').tap();
  await expect(page.locator('.team').first()).toContainText('Ždral Đakovac');

  await page.locator('[data-go="world"]').tap();
  await load(text.replace('Ždral Đakovac', 'Novo Ime'));
  await expect(message).toHaveAttribute('data-message', 'import.done');
  await page.locator('.page > header button').tap();
  await expect(page.locator('.team').first()).toContainText('Novo Ime');
});

test('a damaged save is replaced by its backup', async ({ page }) => {
  await startGame(page);
  await goOn(page);
  await goOn(page);
  await saved(page);
  const damage = (names: readonly string[]) =>
    page.evaluate(async (files) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('pixel-career');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error('no database'));
      });
      await new Promise<void>((resolve) => {
        const transaction = database.transaction('files', 'readwrite');
        for (const name of files) transaction.objectStore('files').put('{"cut off', name);
        transaction.oncomplete = () => resolve();
      });
      database.close();
    }, names);
  await damage(['slot-1']);
  await page.reload();
  await page.locator('.title .play').tap();
  await expect(page.locator('[data-slot="1"] small')).toHaveCount(2);
  await damage(['slot-1', 'slot-1.backup']);
  await page.reload();
  await page.locator('.title .play').tap();
  await expect(page.locator('[data-content="problem"]')).toBeVisible();
  // It can be deleted, and the place is free again.
  await page.locator('[data-content="problem"] .quiet').tap();
  await page.locator('.actions button').first().tap();
  await page.locator('[data-slot="1"]').tap();
  await expect(screen(page, 'new-position')).toBeVisible();
});
