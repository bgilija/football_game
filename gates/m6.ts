import { ATTRIBUTES, significance, type AttributeEffect, type CareerBotName } from '@pk/bots';
import { ACTIVE_WEEKS, START_ABILITY, START_AGE, weeklyGrowth } from '@pk/core';
import { measure } from '../tools/gate-rules.ts';
import { loadThresholds, runJobs } from './pool.ts';
import type { Check } from './types.ts';
import type { CareerSample } from './worker.ts';

/** Quality of the matches and the potential that belongs to it, plan section 9.2. */
const LEVELS = {
  weak: { potential: 80, quality: 0.25 },
  average: { potential: 86, quality: 0.6 },
  excellent: { potential: 92, quality: 1 },
} as const;
const AGES = [19, 21, 24, 27, 33, 36];

const PARTS = 4;
const RUNS = 1800;
const CAREERS_PER_JOB = 5;

/** Overall ability at the end of the years of life that the plan names. */
function growthTable(level: keyof typeof LEVELS): Map<number, number> {
  const { potential, quality } = LEVELS[level];
  const table = new Map<number, number>();
  let ability = START_ABILITY;
  for (let age = START_AGE; age <= Math.max(...AGES); age++) {
    for (let week = 0; week < ACTIVE_WEEKS; week++) {
      ability += weeklyGrowth(ability, potential, age, 1, quality);
    }
    table.set(age, ability);
  }
  return table;
}

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const growth = (Object.keys(LEVELS) as (keyof typeof LEVELS)[]).flatMap((level) => {
    const table = growthTable(level);
    return AGES.map((age) => {
      const id = `growth.${level}.age${age}`;
      return measure(id, table.get(age) ?? NaN, threshold(id));
    });
  });

  const effects = await runJobs<AttributeEffect>(
    ATTRIBUTES.flatMap((attribute) =>
      Array.from({ length: PARTS }, (_, part) => ({
        task: 'attribute' as const,
        attribute,
        seed: 3_000_000 + part * RUNS,
        runs: RUNS,
      })),
    ),
  );
  const attributes = ATTRIBUTES.map((attribute, index): Check => {
    const parts = effects.slice(index * PARTS, (index + 1) * PARTS);
    const id = 'attributes.effect.standardErrors';
    return { ...measure(id, significance(parts), threshold(id)), id: `${id} (${attribute})` };
  });

  const wanted = threshold('careers.simulated.count').min ?? 200;
  const bots: readonly CareerBotName[] = ['weak', 'avg', 'top', 'random'];
  const samples = (
    await runJobs<CareerSample[]>(
      Array.from({ length: Math.ceil(wanted / CAREERS_PER_JOB) }, (_, i) => ({
        task: 'careers' as const,
        bot: bots[i % bots.length] ?? 'avg',
        seed: 7000 + i * CAREERS_PER_JOB,
        careers: CAREERS_PER_JOB,
      })),
    )
  ).flat();
  const faults = samples.flatMap(({ fault }) => fault ?? []);
  const most = (key: 'megabytes' | 'loadMs'): number =>
    Math.max(...samples.map((sample) => sample[key]));
  return [
    ...growth,
    ...attributes,
    measure('careers.simulated.count', samples.length, threshold('careers.simulated.count')),
    {
      ...measure('careers.failures', faults.length, threshold('careers.failures')),
      detail: faults.join('\n'),
    },
    measure('save.careerMegabytes', most('megabytes'), threshold('save.careerMegabytes')),
    measure('save.loadMs', most('loadMs'), threshold('save.loadMs')),
  ];
}
