import { expect, test } from '@playwright/test';
import { appConfig } from '../../app.config.ts';

test('the title screen switches language by touch and remembers it', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));

  await page.goto('/');
  await expect(page).toHaveTitle(appConfig.title);
  await expect(page.getByText('Every touch counts')).toBeVisible();

  const serbian = page.getByRole('button', { name: 'Srpski' });
  const box = await serbian.boundingBox();
  expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  await page.touchscreen.tap((box?.x ?? 0) + 20, (box?.y ?? 0) + 20);
  await expect(page.getByText('Svaki dodir se računa')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Svaki dodir se računa')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'sr');
  expect(problems).toEqual([]);
});
