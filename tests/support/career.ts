import { expect, type Page } from '@playwright/test';

/** Everything is written, so the app may be closed. */
export const saved = (page: Page): Promise<void> =>
  expect(page.locator('html:not([data-saving])')).toHaveCount(1);

export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

/** From the title to the season of a club in Serbia. */
export async function startGame(page: Page): Promise<void> {
  await page.goto('/?seed=7');
  await page.locator('.title .play').tap();
  await page.locator('[data-slot="1"]').tap();
  await page.locator('[data-choose="nation"]').tap();
  await page.locator('[data-country="RS"]').tap();
  await page.locator('input[name="first"]').fill('Đorđe');
  await page.locator('input[name="last"]').fill('Šćepan');
  await screen(page, 'new-person').locator('footer button').tap();
  await screen(page, 'new-club').locator('[data-club]').first().tap();
  await expect(screen(page, 'season')).toBeVisible();
}

/** Decides what has to be decided, skips a match, or ends the week when nothing is left to do. */
export async function goOn(page: Page): Promise<void> {
  const title = page.locator('.page h2');
  const injury = page.locator('[data-decision="injury"] .keep');
  const contract = page.locator('[data-decision="contract"] .play');
  const event = page.locator('[data-go="event"]');
  const skip = page.locator('.next-match .quiet');
  if (await injury.count()) {
    await injury.tap();
    return;
  }
  if (await contract.count()) {
    await contract.tap();
    await page.locator('[data-offer]').first().tap();
    await page.locator('[data-answer="accept"]').tap();
    return;
  }
  if (await event.count()) {
    await event.tap();
    await page.locator('[data-choice]').first().tap();
    await page.locator('[data-continue]').tap();
    return;
  }
  if (await skip.count()) {
    await skip.tap();
    await page.locator('[data-answer="yes"]').tap();
    return;
  }
  const before = await title.textContent();
  await page.locator('.next-match .play').tap();
  await expect(title)
    .not.toHaveText(before ?? '', { timeout: 400 })
    .catch(() => {});
}

/** Lets the present week pass, whatever it still brings. */
export async function nextWeek(page: Page): Promise<void> {
  const title = page.locator('.page h2');
  const before = await title.textContent();
  for (let i = 0; i < 12 && (await title.textContent()) === before; i++) await goOn(page);
}

/** Puts a saved career into the second slot. */
export async function putSave(page: Page, save: string): Promise<void> {
  await page.evaluate(async (text) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pixel-career', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('no database'));
    });
    await new Promise<void>((resolve) => {
      const transaction = database.transaction('files', 'readwrite');
      transaction.objectStore('files').put(text, 'slot-2');
      transaction.oncomplete = () => resolve();
    });
    database.close();
  }, save);
}
