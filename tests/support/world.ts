import { WORLD } from '@pk/content/world';
import { CAREER_BOTS, liveWeek, startCareer } from '@pk/bots';
import { createWorld, hashState } from '@pk/core';

/** Fingerprint of the world after some years. */
export function hashWorld(seed: number, years: number): string {
  const world = createWorld(WORLD, seed, 2026);
  for (let week = 0; week < years * 52; week++) world.advance();
  return hashState(world.state);
}

/** Fingerprint of a career after some weeks. */
export function hashCareer(seed: number, nation: number, weeks: number): string {
  const career = startCareer(WORLD, seed, nation);
  for (let week = 0; week < weeks; week++) liveWeek(career, CAREER_BOTS.avg);
  return hashState(career.state);
}

export interface WeekTimes {
  /** Milliseconds of the slowest ordinary week, with the table that the screen shows. */
  readonly week: number;
  /** The slowest week in which seasons end or clubs change leagues. */
  readonly seasonEnd: number;
}

/** How long weeks take on this device, with a followed club that plays in the largest country. */
export function timeWeeks(years: number): WeekTimes {
  const world = createWorld(WORLD, 4, 2026);
  world.state.club = 0;
  let [slowest, end] = [0, 0];
  for (let week = 0; week < years * 52; week++) {
    const ending = world.data.countries.some((_, country) => world.phase(country) >= 41);
    const start = performance.now();
    for (const appointment of world.appointments()) {
      const tie = world.outcome(appointment);
      world.record(appointment, tie.score, appointment.knockout ? tie.winner : null);
    }
    world.advance();
    const { country, level } = world.homeOf(0);
    world.table(country, level);
    const time = performance.now() - start;
    if (ending) end = Math.max(end, time);
    else slowest = Math.max(slowest, time);
  }
  return { week: slowest, seasonEnd: end };
}
