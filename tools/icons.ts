import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { appConfig } from '../app.config.ts';

/** Makes every icon of the app from the one drawing, `npm run icons`. */
const drawing = await readFile(appConfig.icon, 'utf8');
/** The ball without the grass behind it. */
const ball = drawing.replace(/<path fill="#2f6b3c"[^>]*>/, '');
const GRASS = '#2f6b3c';
const RES = 'android/app/src/main/res';

const browser = await chromium.launch();
const page = await browser.newPage();

/** `share` is the part of the width that the picture takes. */
async function save(
  file: string,
  size: number,
  { picture = drawing, share = 1, back = GRASS, round = false } = {},
): Promise<void> {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round((size * share) / 16) * 16 || size;
  await page.setContent(`<style>
    html, body { margin: 0; height: 100%; background: transparent; }
    body { display: grid; place-items: center; background: ${back}; overflow: hidden;
      border-radius: ${round ? '50%' : '0'}; }
    svg { width: ${Math.min(size, inner)}px; height: ${Math.min(size, inner)}px; }
  </style>${picture}`);
  await writeFile(file, await page.screenshot({ omitBackground: true }));
}

await save('public/icon-192.png', 192);
await save('public/icon-512.png', 512);
// Phones cut these into circles and other shapes: only the middle is sure to be seen.
await save('public/icon-maskable.png', 512, { picture: ball, share: 0.62 });
await save('public/icon-apple.png', 180, { picture: ball, share: 0.8 });
for (const [density, scale] of [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
] as const) {
  const folder = `${RES}/mipmap-${density}`;
  await save(`${folder}/ic_launcher.png`, 48 * scale, { picture: ball, share: 0.85 });
  await save(`${folder}/ic_launcher_round.png`, 48 * scale, {
    picture: ball,
    share: 0.7,
    round: true,
  });
  await save(`${folder}/ic_launcher_foreground.png`, 108 * scale, {
    picture: ball,
    share: 0.5,
    back: 'transparent',
  });
}
await browser.close();
