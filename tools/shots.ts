import { mkdir, rm } from 'node:fs/promises';
import { chromium, type Page } from '@playwright/test';
import { languages } from '@pk/ui';
import { build, preview } from 'vite';
import { Thumb } from '../tests/support/thumb.ts';

const outDir = 'artifacts/shots';
const site = 'artifacts/shots-site';
const sizes = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];
let problems = false;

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

/** Plays one of each moment by touch and stops at the situations worth judging. */
async function playMoments(page: Page, suffix: string): Promise<void> {
  for (const kind of ['oneOnOne', 'freeKick', 'penalty'] as const) {
    const save = async (stage: string): Promise<void> => {
      const file = `${outDir}/${kind}-${stage}-${suffix}.png`;
      const image = await page.screenshot({ path: file });
      const holes = await transparentShare(page, image);
      if (holes > 0) problems = true;
      console.log(`${file}${holes > 0 ? `  HOLES ${(holes * 100).toFixed(1)}%` : ''}`);
    };
    await page.goto(`http://localhost:4174/?seed=5&moment=${kind}`);
    const thumb = await Thumb.start(page);
    await thumb.waitFor('intro');
    await page.waitForTimeout(650);
    await save('1-intro');
    await thumb.waitFor('live');
    if (kind === 'oneOnOne') await thumb.run(900, () => save('2-run'));
    await thumb.pull(kind === 'freeKick' ? 0.78 : 0.9, -1, () => save('3-aim'));
    await thumb.waitFor('contact');
    await thumb.strike(0, kind === 'freeKick' ? -0.42 : -0.05, async () => {
      await page.waitForTimeout(150);
      await save('4-contact');
    });
    await page.waitForTimeout(260);
    await save('5-flight');
    await page.locator('.result').waitFor();
    await page.waitForTimeout(400);
    await save('6-result');
  }
}

/** The page must be opaque everywhere: a hole means that the browser lost part of the canvas. */
async function transparentShare(page: Page, image: Buffer): Promise<number> {
  return page.evaluate(
    async (source) => {
      const picture = new Image();
      picture.src = source;
      await picture.decode();
      const canvas = new OffscreenCanvas(picture.width / 4, picture.height / 4);
      const context = canvas.getContext('2d');
      if (!context) return 1;
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let holes = 0;
      for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) < 250) holes++;
      return holes / (data.length / 4);
    },
    `data:image/png;base64,${image.toString('base64')}`,
  );
}

await build({ mode: 'lab', logLevel: 'warn', build: { outDir: site } });
const server = await preview({
  logLevel: 'warn',
  build: { outDir: site },
  preview: { port: 4174, strictPort: true },
});
const browser = await chromium.launch();
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
try {
  const jobs = Object.keys(languages).flatMap((language) =>
    sizes.map((viewport) => ({ language, viewport })),
  );
  await Promise.all(
    jobs.map(async ({ language, viewport }) => {
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 3,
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
        if (clipped > 0) problems = true;
        console.log(`${file}${clipped > 0 ? `  OVERFLOW in ${clipped} elements` : ''}`);
      }
      await playMoments(page, `${language}-${viewport.width}x${viewport.height}`);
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
process.exitCode = problems ? 1 : 0;
