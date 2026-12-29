import { CLUBS, SURNAMES } from '@pk/content';
import { EVENT_WORDS, ITEM_INFO, SPONSOR_INFO, STORY_WORDS, WOMEN } from '@pk/content/life';
import { PEOPLE, WORLD_CLUBS } from '@pk/content/world';
import { languages } from '@pk/ui';
import { expect, test } from '@playwright/test';
import { appConfig } from '../../app.config.ts';

// Blocking them, as the other tests do, would be reported in the console.
test.use({ serviceWorkers: 'allow' });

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

test('the pixel font has every letter of both languages', async ({ page }) => {
  await page.goto('/');
  const letters = [
    ...new Set(
      [
        ...Object.values(languages).flatMap(({ messages }) => Object.values(messages)),
        ...SURNAMES,
        ...WORLD_CLUBS.flatMap(({ name, city }) => [name, city]),
        ...Object.values(PEOPLE).flatMap(({ first, last }) => [...first, ...last]),
        ...CLUBS.map(({ name }) => name),
        ...[...EVENT_WORDS.values()].flatMap(({ title, text, choices }) => [
          ...title,
          ...text,
          ...choices.flatMap(({ label, result, bad }) => [...label, ...result, ...bad]),
        ]),
        ...[...STORY_WORDS.values()].flat(),
        ...[...ITEM_INFO.values()].flatMap(({ name }) => [...name]),
        ...[...SPONSOR_INFO.values()].map(({ name }) => name),
        ...Object.values(WOMEN).flat(),
      ].join(''),
    ),
  ].filter((letter) => letter.trim() !== '');
  const missing = await page.evaluate(async (all) => {
    const font = "'Jersey 15'";
    await document.fonts.load(`40px ${font}`, all.join(''));
    const canvas = new OffscreenCanvas(60, 60);
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) return ['no canvas'];
    // Where the font has no letter, the two fallbacks look different.
    const picture = (letter: string, fallback: string): string => {
      g.clearRect(0, 0, 60, 60);
      g.font = `40px ${font}, ${fallback}`;
      g.fillText(letter, 5, 45);
      return g.getImageData(0, 0, 60, 60).data.join();
    };
    return all.filter((letter) => picture(letter, 'serif') !== picture(letter, 'monospace'));
  }, letters);
  expect(letters).toContain('đ');
  expect(missing).toEqual([]);
});
