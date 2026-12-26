import { mkdir, rm } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { languages } from '@pk/ui';
import { build, preview } from 'vite';

const outDir = 'artifacts/shots';
const sizes = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];
/** Add every new screen here, with the steps that open it from a fresh start. */
const screens = [{ name: 'title' }];

await build({ logLevel: 'warn' });
const server = await preview({ logLevel: 'warn', preview: { port: 4174, strictPort: true } });
const browser = await chromium.launch();
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
let overflow = false;
try {
  const jobs = Object.keys(languages).flatMap((language) =>
    sizes.map((viewport) => ({ language, viewport })),
  );
  await Promise.all(
    jobs.map(async ({ language, viewport }) => {
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
        locale: language,
      });
      const page = await context.newPage();
      for (const { name } of screens) {
        await page.goto('http://localhost:4174/');
        await page.locator(`[data-screen="${name}"]`).waitFor();
        const file = `${outDir}/${name}-${language}-${viewport.width}x${viewport.height}.png`;
        await page.screenshot({ path: file });
        const clipped = await page.evaluate(
          () =>
            [...document.querySelectorAll('body *')].filter((element) => {
              const box = element.getBoundingClientRect();
              return (
                element.scrollWidth > element.clientWidth + 1 ||
                box.right > innerWidth + 1 ||
                box.bottom > innerHeight + 1 ||
                box.left < -1
              );
            }).length,
        );
        if (clipped > 0) overflow = true;
        console.log(`${file}${clipped > 0 ? `  OVERFLOW in ${clipped} elements` : ''}`);
      }
      await context.close();
    }),
  );
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = overflow ? 1 : 0;
