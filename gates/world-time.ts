import { chromium } from '@playwright/test';
import { bundle } from '../tests/support/bundle.ts';
import type { WeekTimes } from '../tests/support/world.ts';

/** Weeks of the world in Chromium with the processor slowed down four times. */
export async function measureWeeks(): Promise<WeekTimes> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: await bundle('world.ts', 'weeks') });
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    return await page.evaluate(() => {
      const { weeks } = globalThis as unknown as {
        weeks: typeof import('../tests/support/world.ts');
      };
      return weeks.timeWeeks(2);
    });
  } finally {
    await browser.close();
  }
}
