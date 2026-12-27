import { parentPort, workerData } from 'node:worker_threads';
import {
  BOTS,
  generateMoment,
  measureScenario,
  measureShots,
  momentSetup,
  runRandomShots,
  SOLVER,
  successRate,
  VARIATIONS,
  type BotName,
  type ScenarioName,
  type Situation,
} from '@pk/bots';
import { ALL_KINDS } from '@pk/core';

export type ShotJob =
  | { readonly task: 'physics'; readonly seed: number; readonly shots: number }
  | {
      readonly task: 'conversion';
      readonly situation: Situation;
      readonly bot: BotName;
      readonly seed: number;
      readonly shots: number;
    }
  | {
      readonly task: 'scenario';
      readonly scenario: ScenarioName;
      readonly seed: number;
      readonly seeds: number;
    }
  | { readonly task: 'solvable'; readonly first: number; readonly count: number };

const LEAST = 0.15;

/**
 * Generates moments and measures again, with luck that the generator never saw, whether
 * some way of playing them works at least 15% of the time. Returns those that do not.
 */
function findUnsolvable(first: number, count: number): string[] {
  const levels = Object.keys(BOTS) as BotName[];
  const unsolvable: string[] = [];
  for (let i = first; i < first + count; i++) {
    const kind = ALL_KINDS[i % ALL_KINDS.length] ?? 'oneOnOne';
    const level = levels[Math.floor(i / ALL_KINDS.length) % levels.length] ?? 'avg';
    const { setup, variation } = generateMoment(momentSetup(kind, level, 2_000_000 + i * 31));
    // Clear cases are settled quickly, the others with 400 runs and every way of playing.
    const quick = successRate(setup, SOLVER, variation, 60, 18, 500_000);
    if (quick.successes >= 18) continue;
    let best = 0;
    for (let way = 0; way < VARIATIONS && best < LEAST; way++) {
      const played = (variation + way) % VARIATIONS;
      best = Math.max(best, successRate(setup, SOLVER, played, 400, 60, 600_000).successes / 400);
    }
    if (best < LEAST)
      unsolvable.push(`${kind} ${level} ${setup.seed}: ${(best * 100).toFixed(1)}%`);
  }
  return unsolvable;
}

function run(job: ShotJob): unknown {
  switch (job.task) {
    case 'physics':
      return runRandomShots(job.seed, job.shots);
    case 'conversion':
      return measureShots(job.situation, job.bot, job.seed, job.shots);
    case 'scenario':
      return measureScenario(job.scenario, job.seed, job.seeds);
    case 'solvable':
      return findUnsolvable(job.first, job.count);
  }
}

parentPort?.postMessage(run(workerData as ShotJob));
