import { mkdir, rm } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { languages } from '@pk/ui';
import { build, preview } from 'vite';

const outDir = 'artifacts/shots';
const site = 'artifacts/shots-site';
const sizes = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];
/** Add every new screen here. */
const screens = [{ name: 'title', path: '/' }];
/** Frozen moments of the physics lab. It has no translations, so one size is enough. */
const labShots = [
  { shot: 'curl', at: 0.75 },
  { shot: 'curl', at: 1.3 },
  { shot: 'long', at: 1.4 },
  { shot: 'rocket', at: 0.8 },
  { shot: 'post', at: 1 },
  { shot: 'bar', at: 0.9 },
  { shot: 'sidenet', at: 0.55 },
  { shot: 'body', at: 0.8 },
];

await build({ mode: 'lab', logLevel: 'warn', build: { outDir: site } });
const server = await preview({
  logLevel: 'warn',
  build: { outDir: site },
  preview: { port: 4174, strictPort: true },
});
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
      for (const { name, path } of screens) {
        await page.goto(`http://localhost:4174${path}`);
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
  const lab = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  for (const { shot, at } of labShots) {
    await lab.goto(`http://localhost:4174/lab.html?shot=${shot}&at=${at}`);
    await lab.getByText(`${at.toFixed(2)} s`).waitFor();
    const file = `${outDir}/lab-${shot}-${at}.png`;
    await lab.screenshot({ path: file });
    console.log(file);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = overflow ? 1 : 0;
