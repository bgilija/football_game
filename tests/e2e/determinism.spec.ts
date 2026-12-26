import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { build } from 'vite';
import golden from '../golden.json' with { type: 'json' };
import { hashMoments, runProbe, runRandomShots } from '../support/determinism.ts';

/** Bundles the simulation on its own, so nothing test-only ships with the game. */
async function bundle(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: {
        entry: fileURLToPath(new URL('../support/determinism.ts', import.meta.url)),
        name: 'sim',
        formats: ['iife'],
      },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!output || !('output' in output)) throw new Error('unexpected build result');
  return output.output[0].code;
}

test('the browser and Node reach the same state', async ({ page }) => {
  const seeds = [
    ...Object.keys(golden.probe).map(Number),
    ...Array.from({ length: 200 }, (_, i) => i),
  ];
  await page.goto('/');
  await page.addScriptTag({ content: `${await bundle()};globalThis.sim = sim;` });
  const inBrowser = await page.evaluate((list) => {
    const { sim } = globalThis as unknown as { sim: typeof import('../support/determinism.ts') };
    return {
      probes: list.map((seed) => sim.runProbe(seed)),
      shots: [1, 2, 3].map((seed) => sim.runRandomShots(seed, 500).hash),
      moments: [1, 1000, 2000].map((seed) => sim.hashMoments(seed, 60)),
    };
  }, seeds);
  expect(inBrowser.probes).toEqual(seeds.map((seed) => runProbe(seed)));
  expect(inBrowser.probes.slice(0, 5)).toEqual(Object.values(golden.probe));
  expect(inBrowser.shots).toEqual([1, 2, 3].map((seed) => runRandomShots(seed, 500).hash));
  expect(inBrowser.shots[0]).toBe(golden.shots500);
  expect(inBrowser.moments).toEqual([1, 1000, 2000].map((seed) => hashMoments(seed, 60)));
  expect(inBrowser.moments[0]).toBe(golden.moments60);
});
