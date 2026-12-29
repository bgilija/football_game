import { expect, test } from '@playwright/test';
import golden from '../golden.json' with { type: 'json' };
import { bundle } from '../support/bundle.ts';
import {
  hashCareer,
  hashMoments,
  hashWorld,
  runProbe,
  runRandomShots,
} from '../support/determinism.ts';

test('the browser and Node reach the same state', async ({ page }) => {
  const seeds = [
    ...Object.keys(golden.probe).map(Number),
    ...Array.from({ length: 200 }, (_, i) => i),
  ];
  await page.goto('/');
  await page.addScriptTag({ content: await bundle('determinism.ts', 'sim') });
  const inBrowser = await page.evaluate((list) => {
    const { sim } = globalThis as unknown as { sim: typeof import('../support/determinism.ts') };
    return {
      probes: list.map((seed) => sim.runProbe(seed)),
      shots: [1, 2, 3].map((seed) => sim.runRandomShots(seed, 500).hash),
      world: sim.hashWorld(11, 20),
      careers: [0, 60, 120].map((nation) => sim.hashCareer(31, nation, 200)),
      moments: [1, 1000].map((seed) => sim.hashMoments(seed, 63)),
    };
  }, seeds);
  expect(inBrowser.probes).toEqual(seeds.map((seed) => runProbe(seed)));
  expect(inBrowser.probes.slice(0, 5)).toEqual(Object.values(golden.probe));
  expect(inBrowser.shots).toEqual([1, 2, 3].map((seed) => runRandomShots(seed, 500).hash));
  expect(inBrowser.shots[0]).toBe(golden.shots500);
  expect(inBrowser.world).toBe(hashWorld(11, 20));
  expect(inBrowser.world).toBe(golden.world);
  expect(inBrowser.careers).toEqual([0, 60, 120].map((nation) => hashCareer(31, nation, 200)));
  expect(inBrowser.moments).toEqual([1, 1000].map((seed) => hashMoments(seed, 63)));
  expect(inBrowser.moments[0]).toBe(golden.moments);
});
