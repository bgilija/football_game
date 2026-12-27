import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
import { playWholeMatch, type TouchedMatch } from '../tests/support/match.ts';

const SITE = 'artifacts/match-site';
const PORT = 4177;

/** One whole match at normal speed, played by real touches. */
export async function playMatchInBrowser(): Promise<TouchedMatch> {
  await build({ logLevel: 'error', build: { outDir: SITE } });
  const server = await preview({
    logLevel: 'error',
    build: { outDir: SITE },
    preview: { port: PORT, strictPort: true },
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await page.goto(`http://localhost:${PORT}/?seed=3`);
    return await playWholeMatch(page);
  } finally {
    await browser.close();
    await server.close();
  }
}
