import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
import { Thumb } from '../tests/support/thumb.ts';

const SITE = 'artifacts/fps-site';
const PORT = 4176;

export interface Smoothness {
  /** Frames per second over whole moments, in the slowest of the kinds. */
  readonly fps: number;
  /** Share of frames that took longer than two refreshes. */
  readonly slowFrames: number;
}

/** Plays moments with the processor slowed down four times and counts frames. */
export async function measureSmoothness(): Promise<Smoothness> {
  await build({ logLevel: 'error', build: { outDir: SITE } });
  const server = await preview({
    logLevel: 'error',
    build: { outDir: SITE },
    preview: { port: PORT, strictPort: true },
  });
  const browser = await chromium.launch();
  let fps = Infinity;
  let slowFrames = 0;
  try {
    for (const kind of ['oneOnOne', 'freeKick'] as const) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      });
      await page.goto(`http://localhost:${PORT}/?seed=5&moment=${kind}`);
      const thumb = await Thumb.start(page);
      await thumb.waitFor('live');
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.evaluate(() => {
        const times: number[] = [];
        const tick = (now: number): void => {
          times.push(now);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        (globalThis as unknown as { frameTimes: number[] }).frameTimes = times;
      });
      if (kind === 'oneOnOne') await thumb.run(1600);
      if ((await thumb.phase()) === 'live') {
        await thumb.pull(0.9, -1);
        await thumb.waitFor('contact');
        await thumb.strike(0, -0.1);
      }
      await page.locator('.result').waitFor();
      await page.waitForTimeout(1500);
      const times = await page.evaluate(
        () => (globalThis as unknown as { frameTimes: number[] }).frameTimes,
      );
      const seconds = ((times.at(-1) ?? 0) - (times[0] ?? 0)) / 1000;
      const gaps = times.slice(1).map((time, i) => time - (times[i] ?? 0));
      fps = Math.min(fps, (times.length - 1) / seconds);
      slowFrames = Math.max(slowFrames, gaps.filter((gap) => gap > 34).length / gaps.length);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  return { fps, slowFrames };
}
