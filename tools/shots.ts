import { mkdir, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { chromium, type Page } from '@playwright/test';
import { ALL_KINDS, MOMENT_KINDS, type MomentKind } from '@pk/core';
import { languages } from '@pk/ui';
import { build, preview } from 'vite';
import { playWholeMatch } from '../tests/support/match.ts';
import { Thumb } from '../tests/support/thumb.ts';

const outDir = 'artifacts/shots';
const site = 'artifacts/shots-site';
const sizes = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];
let problems = false;
/** Kinds named on the command line, to look at a few of them quickly. */
const named = ALL_KINDS.filter((kind) => process.argv.includes(kind));
/** Only menus and a match. */
const menus = process.argv.includes('match');
const kindsToShoot = menus ? [] : named.length > 0 ? named : ALL_KINDS;
const MAIN_KINDS: readonly MomentKind[] =
  menus || named.length > 0 ? [] : ['oneOnOne', 'freeKick', 'penalty', 'cross'];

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

function split<T>(items: readonly T[], parts: number): T[][] {
  return Array.from({ length: parts }, (_, part) => items.filter((_, i) => i % parts === part));
}

/** Menus, with a check that nothing sticks out of the picture. */
async function saveScreens(page: Page, suffix: string): Promise<void> {
  for (const { name, path } of screens) {
    await page.goto(`http://localhost:4174${path}`);
    await page.locator(`[data-screen="${name}"]`).waitFor();
    await saveMenu(page, `${outDir}/${name}-${suffix}.png`);
  }
}

/** A picture of a screen without a pitch, with a check that nothing sticks out of it. */
async function saveMenu(page: Page, file: string): Promise<void> {
  await page.screenshot({ path: file });
  const clipped = await page.evaluate(
    () =>
      [...document.querySelectorAll('body *')].filter((element) => {
        // Long lists scroll, and the pitch waits behind other screens.
        if (element.closest('.feed, .details, .match > .moment, .scroll > *, .hidden'))
          return false;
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

/** A whole match by touch, with a picture of every screen on the way. */
async function saveMatch(page: Page, suffix: string): Promise<void> {
  await page.goto('http://localhost:4174/?seed=3');
  const taken = new Set<string>();
  const save = async (name: string): Promise<void> => {
    if (taken.has(name)) return;
    taken.add(name);
    await page.waitForTimeout(350);
    await saveMenu(page, `${outDir}/match-${name}-${suffix}.png`);
  };
  await playWholeMatch(page, {
    fast: true,
    onStage: async (stage) => {
      const tick = Number((await page.locator('main').getAttribute('data-tick')) ?? 0);
      if (stage === 'feed') {
        if (tick > 50) await save('3-live');
      } else if (stage === 'result') await save('2b-result');
      else
        await save({ setup: '0-setup', announce: '1-chance', report: '4-report' }[stage] ?? stage);
    },
  });
}

/** A new game and every page of the season and the world. */
async function saveSeason(page: Page, suffix: string): Promise<void> {
  await page.goto('http://localhost:4174/?seed=7');
  let count = 0;
  const save = async (name: string): Promise<void> => {
    await page.waitForTimeout(200);
    const number = String(++count).padStart(2, '0');
    await saveMenu(page, `${outDir}/season-${number}-${name}-${suffix}.png`);
  };
  const tap = (selector: string): Promise<void> => page.locator(selector).first().tap();
  const back = (): Promise<void> => tap('.page > header button');
  await tap('.title .play');
  await page.locator('[data-slot="1"]').waitFor();
  await tap('[data-slot="1"]');
  await save('person');
  await tap('[data-choose="nation"]');
  await save('country');
  await tap('[data-country="RS"]');
  await tap('.page > footer button');
  await save('club');
  await tap('[data-club]');
  await saveTraining(page, save, tap);
  // Results only, until clubs have called and the first season is over, so that every page has
  // something to show. Then on to the middle of the next season.
  const waiting = new Map([
    ['injury', '[data-decision="injury"]'],
    ['news', '[data-news="loan"], [data-news="offer"], [data-news="renewal"]'],
    ['end', '.season-end'],
  ]);
  let last = 90;
  for (let i = 0; i < last; i++) {
    for (const [name, selector] of waiting) {
      if (!(await page.locator(selector).count())) continue;
      waiting.delete(name);
      await save(name);
      if (name === 'end') last = Math.min(last, i + 18);
      if (name !== 'news') continue;
      await tap('.week [data-go="offers"]');
      await save('offers');
      const offer = page.locator('[data-offer]:not([disabled])');
      if (await offer.count()) {
        await offer.first().tap();
        await save('talks');
        await back();
      }
      await back();
    }
    if (await page.locator('[data-decision="injury"]').count()) {
      await tap('[data-decision="injury"] .keep');
      continue;
    }
    if (await page.locator('[data-decision="contract"]').count()) break;
    const skip = page.locator('.next-match .quiet');
    if (await skip.count()) {
      await skip.tap();
      if (i === 0) await save('skip');
      await tap('[data-answer="yes"]');
    } else await tap('.next-match .play');
    await page.waitForTimeout(20);
  }
  await save('season');
  await tap('[data-go="player"]');
  for (const [index, name] of ['player', 'contract', 'seasons', 'awards'].entries()) {
    await page.locator('.tabs button').nth(index).tap();
    await save(name);
  }
  await back();
  await tap('[data-go="country"]');
  await save('table');
  for (const [index, name] of ['results', 'scorers', 'cup'].entries()) {
    await page
      .locator('.tabs')
      .first()
      .locator('button')
      .nth(index + 1)
      .tap();
    await save(name);
  }
  await back();
  await tap('[data-go="world"]');
  await save('world');
  await tap('.page .wide');
  await save('continent');
  await back();
  await back();
  await tap('.team');
  await save('club-page');
  await page.locator('.actions button').last().tap();
  await save('editor');
  await page.goto('http://localhost:4174/');
  await tap('.title .play');
  await page.locator('.slots .game').waitFor();
  await save('slots');
  await tap('[data-go="hall"]');
  await save('hall');
}

/** Every exercise that is not also a moment of a match, played by a thumb. */
async function saveTraining(
  page: Page,
  save: (name: string) => Promise<void>,
  tap: (selector: string) => Promise<void>,
): Promise<void> {
  await tap('[data-go="training"]');
  await save('training');
  for (const drill of ['targets', 'gates', 'slalom'] as const) {
    await tap(`[data-drill="${drill}"]`);
    const thumb = await Thumb.on(page);
    await thumb.waitFor('live');
    await save(`drill-${drill}`);
    if (drill !== 'slalom') {
      await tap('.hud .icon');
      await tap('[data-go="training"]');
    }
  }
  // Standing still is the quickest way to a result.
  await page.locator('[data-screen="drill-result"]').waitFor({ timeout: 60_000 });
  await save('drill-result');
  await tap('.drill-result .play');
}

/** Plays every kind of moment by touch and stops at the situations worth judging. */
async function playMoments(
  page: Page,
  suffix: string,
  kinds: readonly MomentKind[],
): Promise<void> {
  for (const kind of kinds) {
    const info = MOMENT_KINDS[kind];
    const save = async (stage: string): Promise<void> => {
      const file = `${outDir}/${kind}-${stage}-${suffix}.png`;
      const image = await page.screenshot({ path: file });
      const holes = await transparentShare(page, image);
      if (holes > 0) problems = true;
      console.log(`${file}${holes > 0 ? `  HOLES ${(holes * 100).toFixed(1)}%` : ''}`);
    };
    await page.goto(`http://localhost:4174/?seed=5&moment=${kind}`);
    let thumb = await Thumb.start(page);
    /** On a slow computer a picture can outlast the moment. Then it is started again. */
    const waitForPlay = async (): Promise<void> => {
      await thumb.waitFor('live', 'over');
      for (let i = 0; i < 4 && (await thumb.phase()) !== 'live'; i++) {
        await page.reload();
        thumb = await Thumb.start(page);
        await thumb.waitFor('live', 'over');
      }
    };
    await thumb.waitFor('intro');
    await page.waitForTimeout(500);
    await save('1-intro');
    await waitForPlay();
    if (info.side === 'defence' && info.meetAt === null) {
      await thumb.push(0, -50, 700, () => save('2-run'));
      await thumb.tapAction();
    } else if (kind === 'oneOnOne' || kind === 'counter') {
      await thumb.run(900, () => save('2-run'));
    } else if (info.group === 'movement') {
      await thumb.push(kind === 'getOpen' ? -45 : 0, -45, 900, () => save('2-run'));
    }
    if (info.meetAt !== null) {
      await thumb.meet(() => save('2-circle'));
      // Taking a picture lasts longer than the ball flies, so the tap needs a second try.
      await page.reload();
      thumb = await Thumb.start(page);
      await waitForPlay();
      await thumb.meet();
      if ((await thumb.phase()) === 'meet') await thumb.tapBall(-0.4, 0.2, () => save('4-ball'));
      await page.waitForTimeout(260);
      await save('5-flight');
    } else if (info.group !== 'movement' && info.side === 'attack') {
      if (await thumb.ready()) {
        const high = kind === 'freeKick' || kind === 'corner' || kind === 'cross';
        await thumb.pull(high ? 0.78 : 0.85, -1, () => save('3-aim'));
        await thumb.waitFor('contact', 'over');
        if ((await thumb.phase()) === 'contact') {
          await thumb.strike(0, high ? -0.42 : 0.1, async () => {
            await page.waitForTimeout(150);
            await save('4-contact');
          });
          await page.waitForTimeout(260);
          await save('5-flight');
        }
      }
    }
    await page.locator('.result').waitFor({ timeout: 20_000 });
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
    sizes.flatMap((viewport) => {
      // Every kind once per language, shared between a few pages, and the main ones on every phone.
      const parts = viewport.width === 390 ? split(kindsToShoot, 3) : [MAIN_KINDS];
      return parts.map((kinds, part) => ({ language, viewport, kinds, first: part === 0 }));
    }),
  );
  // Every page draws a whole game. More of them than processors would almost stand still.
  const shoot = async ({
    language,
    viewport,
    kinds,
    first,
  }: (typeof jobs)[number]): Promise<void> => {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
      locale: language,
    });
    const page = await context.newPage();
    const suffix = `${language}-${viewport.width}x${viewport.height}`;
    if (first) await saveScreens(page, suffix);
    if (first && named.length === 0) {
      await saveSeason(page, suffix);
      await saveMatch(page, suffix);
    }
    await playMoments(page, suffix, kinds);
    await context.close();
  };
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: Math.min(jobs.length, availableParallelism()) }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await shoot(job);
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
