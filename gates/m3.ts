import { AI_SCENARIOS, BOTS, type BotName, type ScenarioName } from '@pk/bots';
import type { Outcome } from '@pk/core';
import { measure } from '../tools/gate-rules.ts';
import { loadThresholds, runJobs } from './pool.ts';
import type { Check } from './types.ts';

const SHOTS = 6000;
const PART = 125;

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const bots = Object.keys(BOTS) as BotName[];
  const conversions = await runJobs<Partial<Record<Outcome, number>>>(
    bots.map((bot) => ({
      task: 'conversion',
      situation: 'shot25m',
      bot,
      seed: 500_000,
      shots: SHOTS,
    })),
  );

  const names = Object.keys(AI_SCENARIOS) as ScenarioName[];
  const seeds = threshold('ai.seedsPerScenario').min ?? 200;
  const scenarios = await runJobs<number>(
    names.map((scenario) => ({ task: 'scenario', scenario, seed: 700_000, seeds })),
  );

  const count = threshold('moments.generated.count').min ?? 5000;
  const parts = Math.ceil(count / PART);
  const unsolvable = (
    await runJobs<string[]>(
      Array.from({ length: parts }, (_, i) => ({ task: 'solvable', first: i * PART, count: PART })),
    )
  ).flat();

  return [
    ...bots.map((bot, i) => {
      const id = `conversion.shot25m.${bot}.percent`;
      return measure(id, ((conversions[i]?.goal ?? 0) / SHOTS) * 100, threshold(id));
    }),
    ...names.map((name, i) => {
      const id = `ai.${name}.percent`;
      return measure(id, scenarios[i] ?? NaN, threshold(id));
    }),
    measure('ai.seedsPerScenario', seeds, threshold('ai.seedsPerScenario')),
    measure('moments.generated.count', parts * PART, threshold('moments.generated.count')),
    {
      ...measure(
        'moments.unsolvable.count',
        unsolvable.length,
        threshold('moments.unsolvable.count'),
      ),
      detail: unsolvable.join('\n'),
    },
  ];
}
