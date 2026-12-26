import { expect, test } from '@playwright/test';

test('the physics lab plays shots chosen by touch', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));

  await page.goto('/lab.html?shot=post');
  const readout = page.locator('#readout');
  await expect(readout).toContainText('Off the post');
  await expect(readout).toContainText('post');
  await page.getByRole('button', { name: 'Next' }).tap();
  await expect(readout).toContainText('Off the bar');
  await expect(readout).toContainText(/ bar/);
  await page.getByRole('button', { name: 'Next' }).tap();
  await expect(readout).toContainText('goal net');
  await page.getByRole('button', { name: 'Pitch' }).tap();
  await expect(readout).toContainText('rain');

  const canvas = page.locator('canvas');
  const { cssWidth, width } = await canvas.evaluate((node: HTMLCanvasElement) => ({
    cssWidth: node.getBoundingClientRect().width,
    width: node.width,
  }));
  const physical = (cssWidth * (await page.evaluate(() => devicePixelRatio))) / width;
  expect(physical).toBeCloseTo(Math.round(physical), 5);
  expect(problems).toEqual([]);
});

test('the game itself does not contain the lab', async () => {
  const { access } = await import('node:fs/promises');
  const { build } = await import('vite');
  await build({ logLevel: 'silent', build: { outDir: 'artifacts/release-check' } });
  await access('artifacts/release-check/index.html');
  await expect(access('artifacts/release-check/lab.html')).rejects.toThrow();
});
