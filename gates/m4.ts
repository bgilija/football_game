import { BOTS, type BotName, type LeagueTotals } from '@pk/bots';
import { PLAYABLE_POSITIONS } from '@pk/core';
import { measure } from '../tools/gate-rules.ts';
import { playMatchInBrowser } from './match-time.ts';
import { loadThresholds, runJobs } from './pool.ts';
import { reviewChecks } from './review.ts';
import type { Check } from './types.ts';
import type { MatchSample } from './worker.ts';

const SEASONS = 300;
const PARTS = 10;
const MATCHES = 14;

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const leagues = await runJobs<LeagueTotals>(
    Array.from({ length: PARTS }, (_, i) => ({
      task: 'league',
      seed: 40_000 + (i * SEASONS) / PARTS,
      seasons: SEASONS / PARTS,
    })),
  );
  const sum = (key: keyof LeagueTotals): number =>
    leagues.reduce((total, league) => total + league[key], 0);

  const samples = await runJobs<MatchSample>(
    (Object.keys(BOTS) as BotName[]).flatMap((bot) =>
      PLAYABLE_POSITIONS.map((position) => ({
        task: 'matches' as const,
        bot,
        position,
        seed: 90_000,
        matches: MATCHES,
      })),
    ),
  );
  const seconds = samples.flatMap((sample) => sample.seconds);
  const moments = samples.flatMap((sample) => sample.moments);
  const average = seconds.reduce((total, value) => total + value, 0) / seconds.length;
  // The same limits for the calculated average and for one match played by touch.
  const browser = await playMatchInBrowser();
  const named = (check: Check, note: string): Check => ({ ...check, id: `${check.id} (${note})` });
  return [
    measure(
      'league.goalsPerMatch',
      sum('goals') / sum('matches'),
      threshold('league.goalsPerMatch'),
    ),
    measure(
      'league.drawPercent',
      (sum('draws') / sum('matches')) * 100,
      threshold('league.drawPercent'),
    ),
    measure(
      'league.homeWinPercent',
      (sum('homeWins') / sum('matches')) * 100,
      threshold('league.homeWinPercent'),
    ),
    measure(
      'league.championPoints',
      sum('championPoints') / sum('seasons'),
      threshold('league.championPoints'),
    ),
    named(measure('match.minutes', average / 60, threshold('match.minutes')), 'average'),
    named(measure('match.minutes', browser.seconds / 60, threshold('match.minutes')), 'by touch'),
    named(measure('match.moments', Math.min(...moments), threshold('match.moments')), 'fewest'),
    named(measure('match.moments', Math.max(...moments), threshold('match.moments')), 'most'),
    measure(
      'fun.sameMomentInRow',
      Math.max(...samples.map(({ sameKindInRow }) => sameKindInRow)),
      threshold('fun.sameMomentInRow'),
    ),
    ...(await reviewChecks('M4')),
  ];
}
