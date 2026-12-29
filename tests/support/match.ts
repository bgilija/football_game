import type { MomentKind } from '@pk/core';
import type { Page } from '@playwright/test';
import { Thumb } from './thumb.ts';

export interface TouchedMatch {
  /** Real seconds from the kick-off to the report. */
  readonly seconds: number;
  readonly outcomes: readonly string[];
}

/** From the title screen to the report of a whole match, by touch only. */
export async function playWholeMatch(
  page: Page,
  options: {
    readonly bench?: boolean;
    readonly fast?: boolean;
    readonly onStage?: (stage: string) => Promise<void>;
  } = {},
): Promise<TouchedMatch> {
  await page.getByRole('button', { name: /^(Quick match|Brza utakmica)$/ }).tap();
  await options.onStage?.('setup');
  if (options.bench) await page.getByRole('button', { name: /^(On the bench|Sa klupe)$/ }).tap();
  await page.locator('.setup .play').tap();
  const thumb = await Thumb.on(page);
  const match = page.locator('main.match');
  const start = Date.now();
  if (options.fast) await page.locator('.live footer button').last().tap();
  const outcomes: string[] = [];
  let seen = '';
  const read = async (name: string): Promise<string> =>
    (await match.getAttribute(`data-${name}`)) ?? '';
  for (;;) {
    const stage = await read('stage');
    // Two moments can follow each other so quickly that no other stage is seen in between.
    const step = `${stage} ${await read('moments')}`;
    if (step !== seen) {
      seen = step;
      if (stage !== 'moment') await options.onStage?.(stage);
      else {
        const before = await read('moments');
        await thumb.waitFor('intro', 'live');
        await thumb.playMoment((await read('kind')) as MomentKind);
        // The pitch knows the result a little before the page counts it.
        await page.locator(`main.match:not([data-moments="${before}"])`).waitFor();
        outcomes.push(await read('outcome'));
        await options.onStage?.('result');
        seen = `moment ${await read('moments')}`;
        if (options.fast) {
          // The result ignores touches for a moment, then it can be skipped.
          await page.waitForTimeout(700);
          const result = page.locator('.result');
          if (await result.isVisible()) await result.tap({ timeout: 1000 }).catch(() => {});
        }
      }
      if (stage === 'report') return { seconds: (Date.now() - start) / 1000, outcomes };
    }
    await page.waitForTimeout(40);
  }
}
