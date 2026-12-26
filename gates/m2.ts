import { BOTS, type BotName, type Situation } from '@pk/bots';
import type { Outcome } from '@pk/core';
import { measure } from '../tools/gate-rules.ts';
import { measureSmoothness } from './fps.ts';
import { loadThresholds, runJobs } from './pool.ts';
import { reviewChecks } from './review.ts';
import type { Check } from './types.ts';

const SHOTS = 6000;

/** Shots from 25 m belong to M3. */
const SITUATIONS: readonly Situation[] = ['penalty', 'shot12m', 'shot16m'];

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const jobs = SITUATIONS.flatMap((situation) =>
    (Object.keys(BOTS) as BotName[]).map((bot) => ({
      task: 'conversion' as const,
      situation,
      bot,
      seed: 500_000,
      shots: SHOTS,
    })),
  );
  const results = await runJobs<Partial<Record<Outcome, number>>>(jobs);
  const conversion = jobs.map(({ situation, bot }, i) => {
    const id = `conversion.${situation}.${bot}.percent`;
    return measure(id, ((results[i]?.goal ?? 0) / SHOTS) * 100, threshold(id));
  });
  // Goals by real touches are part of `verify`: tests/e2e/moment.spec.ts.
  const { fps } = await measureSmoothness();
  return [
    ...conversion,
    measure('match.fpsAt4xThrottle', fps, threshold('match.fpsAt4xThrottle')),
    ...(await reviewChecks('M2')),
  ];
}
