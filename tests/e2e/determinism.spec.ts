import { fileURLToPath } from 'node:url';
import { runProbe } from '@pk/core';
import { expect, test } from '@playwright/test';
import { build } from 'vite';
import golden from '../golden.json' with { type: 'json' };

/** Bundles core on its own, so nothing test-only ships with the game. */
async function bundleCore(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: {
        entry: fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
        name: 'core',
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
  await page.addScriptTag({ content: `${await bundleCore()};globalThis.core = core;` });
  const inBrowser = await page.evaluate((list) => {
    const { core } = globalThis as unknown as { core: { runProbe(seed: number): string } };
    return list.map((seed) => core.runProbe(seed));
  }, seeds);
  expect(inBrowser).toEqual(seeds.map((seed) => runProbe(seed)));
  expect(inBrowser.slice(0, 5)).toEqual(Object.values(golden.probe));
});
