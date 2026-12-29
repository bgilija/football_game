import { LIFE, itemsOf } from '@pk/content/life';
import { CATEGORIES } from '@pk/core';
import { measure } from '../tools/gate-rules.ts';
import { loadThresholds, runJobs } from './pool.ts';
import { reviewChecks } from './review.ts';
import type { Check } from './types.ts';
import type { LifeSample } from './worker.ts';

const JOBS = 8;
const CAREERS_PER_JOB = 5;

const average = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? NaN;
}

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const count = (id: string, value: number): Check => measure(id, value, threshold(id));
  const { events, items, sponsors, stories } = LIFE;
  // Only events that can come by themselves are counted. The later steps of a chain are extra.
  const roots = events.filter(({ step }) => !step);
  const chains = roots.filter(({ choices }) =>
    choices.some(({ next, bad }) => next !== undefined || bad?.next !== undefined),
  );
  const oneOff = items.filter(({ category }) => category !== 'staff');
  // The moderate bot decides about the balance. The others see what he never gets into.
  const others = ['weak', 'top', 'random'] as const;
  const results = await runJobs<LifeSample[]>(
    Array.from({ length: JOBS + others.length }, (_, i) => ({
      task: 'life' as const,
      bot: others[i - JOBS] ?? 'avg',
      seed: 41_000 + i * CAREERS_PER_JOB,
      careers: CAREERS_PER_JOB,
    })),
  );
  const samples = results.flat();
  const moderate = results.slice(0, JOBS).flat();
  const seen = new Set(samples.flatMap((sample) => sample.events));
  const never = events.filter(({ id }) => !seen.has(id)).map(({ id }) => id);
  return [
    count('life.events.count', roots.length),
    count('life.eventChains.count', chains.length),
    count('life.eventRepeatWeeks', Math.min(...samples.map(({ repeat }) => repeat))),
    {
      id: 'events that never came',
      measured: String(never.length),
      threshold: '0',
      ok: never.length === 0,
      detail: never.join(', '),
    },
    count('economy.moderateSavingsPercent', average(moderate.map(({ saved }) => saved))),
    count('economy.spenderWeeksToDebt', median(moderate.flatMap(({ weeksToDebt }) => weeksToDebt))),
    count('shop.items.count', items.length),
    count('shop.totalPriceMillions', oneOff.reduce((sum, { price }) => sum + price, 0) / 1e6),
    ...CATEGORIES.map((category) => count(`shop.${category}.count`, itemsOf(category).length)),
    count('sponsors.count', sponsors.length),
    count('news.templates.count', stories.length),
    ...(await reviewChecks('M7')),
  ];
}
