import { readFile } from 'node:fs/promises';
import { WORLD, WORLD_CLUBS } from '@pk/content/world';
import { measure } from '../tools/gate-rules.ts';
import { NameGuard, normalize } from '../tools/world/names.ts';
import { loadThresholds, runJobs } from './pool.ts';
import type { Check } from './types.ts';
import { measureWeeks } from './world-time.ts';

const SEEDS = [101, 202, 303, 404, 505, 606];

async function realNames(): Promise<string[]> {
  const list = async (file: string): Promise<string[]> =>
    (await readFile(`tests/data/${file}`, 'utf8')).split('\n').filter(Boolean);
  const others = (await list('brands-and-competitions.txt')).map(normalize);
  const guard = new NameGuard([...(await list('real-clubs.txt')), ...others]);
  return WORLD_CLUBS.flatMap(({ name }) => {
    const real = guard.match(name);
    return real ? [`${name} is too near to ${real}`] : [];
  });
}

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const matches = await realNames();
  const seasons = threshold('world.seasonsWithoutError.count').min ?? 20;
  // Every world is saved, read and checked after each season. The shortest run counts.
  const runs = await runJobs<{ readonly seasons: number; readonly fault: string | null }>(
    SEEDS.map((seed) => ({ task: 'world' as const, seed, seasons })),
  );
  const times = await measureWeeks();
  const count = (id: string, value: number): Check => measure(id, value, threshold(id));
  return [
    count('world.countries.count', WORLD.countries.length),
    count('world.leagues.count', WORLD.countries.flatMap(({ leagues }) => leagues).length),
    count('world.clubs.count', WORLD_CLUBS.length),
    count(
      'world.confederations.count',
      new Set(WORLD.countries.map(({ confederation }) => confederation)).size,
    ),
    { ...count('world.realNameMatches.count', matches.length), detail: matches.join('\n') },
    {
      ...count('world.seasonsWithoutError.count', Math.min(...runs.map((each) => each.seasons))),
      detail: runs.flatMap(({ fault }) => fault ?? []).join('\n'),
    },
    count('world.weekMs', times.week),
    count('world.seasonEndMs', times.seasonEnd),
  ];
}
