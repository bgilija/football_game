import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { goOn, saved, screen, startGame } from '../support/career.ts';

test.describe('as an installed game', () => {
  test.use({ serviceWorkers: 'allow' });

  test('it starts and plays without a connection after the first visit', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      // The first visit is not controlled until the worker has taken over.
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
        );
      }
    });
    await context.setOffline(true);
    await page.reload();
    await startGame(page);
    await expect(screen(page, 'season')).toBeVisible();
    // The large part with the pitch was never opened before.
    await page.locator('.next-match .play').tap();
    await expect(page.locator('main.match .pitch canvas')).toHaveCount(1);
  });

  test('a new version waits until it is wanted', async ({ page, context }) => {
    let version = 'first';
    await context.route('**/sw.js', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/ [0-9a-f]{12}'/, ` ${version}'`);
      await route.fulfill({ response, body });
    });
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    await page.reload();
    await expect(page.locator('.title .play')).toBeVisible();
    await expect(page.locator('[data-update]')).toHaveCount(0);
    version = 'second';
    await page.reload();
    const update = page.locator('[data-update]');
    await expect(update).toBeVisible();
    const names = (): Promise<string> => page.evaluate(async () => (await caches.keys()).join('|'));
    expect(await names()).toContain('first');
    await update.tap();
    await expect(update).toHaveCount(0);
    // The old one is gone. The browser may meanwhile have found the file without the change above.
    await expect.poll(names).toMatch(/^game \S+ (?!first)\S+$/);
  });

  test('it can be installed', async ({ page, request }) => {
    await page.goto('/');
    const link = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = (await (await request.get(`/${link}`)).json()) as {
      display: string;
      orientation: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest).toMatchObject({ display: 'fullscreen', orientation: 'portrait' });
    for (const { src, sizes } of manifest.icons) {
      const size = await page.evaluate(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return `${image.naturalWidth}x${image.naturalHeight}`;
      }, `/${src}`);
      expect(size).toBe(sizes);
    }
  });
});

test('the back button of the phone goes back inside the game', async ({ page }) => {
  await startGame(page);
  await page.locator('[data-go="life"]').tap();
  await page.locator('[data-go="shop"]').tap();
  await page.locator('[data-category="boots"]').tap();
  await page.locator('[data-item="b01"]').tap();
  await expect(page.locator('.dialog')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.dialog')).toHaveCount(0);
  await expect(screen(page, 'category')).toBeVisible();
  await page.goBack();
  await expect(screen(page, 'shop')).toBeVisible();
  await page.goBack();
  await page.goBack();
  await expect(screen(page, 'season')).toBeVisible();
  await page.goBack();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});

test('a saved game can be taken along in a file', async ({ page }) => {
  await startGame(page);
  await goOn(page);
  await saved(page);
  await page.locator('.page > header button').tap();
  await page.locator('.title .play').tap();
  const waiting = page.waitForEvent('download');
  await page.locator('[data-store]').tap();
  const text = await readFile(await (await waiting).path(), 'utf8');

  const load = async (content: string): Promise<void> => {
    const chooser = page.waitForEvent('filechooser');
    await page.locator('[data-load="2"]').tap();
    await (
      await chooser
    ).setFiles({ name: 'game.json', mimeType: 'application/json', buffer: Buffer.from(content) });
  };
  await load(text.replace('"energy":', '"energy":1'));
  await expect(page.locator('[data-problem]')).toHaveAttribute('data-problem', 'damaged');
  await expect(page.locator('[data-load="2"]')).toBeVisible();
  await load(text);
  await expect(page.locator('[data-problem]')).toHaveCount(0);
  const second = page.locator('button[data-slot="2"]');
  await expect(second).toContainText('Đorđe Šćepan');
  await second.tap();
  await expect(screen(page, 'season')).toBeVisible();
});
