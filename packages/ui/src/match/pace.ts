import type { MatchEvent } from '@pk/core';

/** Real time of one simulated minute. */
const MINUTE_MS = 1000;
const FAST_MINUTE_MS = 170;

/** Extra time to read what has happened. */
const READING_MS: Readonly<Partial<Record<MatchEvent['type'], number>>> = {
  goal: 1800,
  chance: 450,
  yellow: 500,
  secondYellow: 1300,
  red: 1300,
  substitution: 400,
  halftime: 2600,
  kickoff: 900,
  setPiece: 1000,
};

/** The announcement before a moment of the played person. */
export const ANNOUNCE_MS = 1100;
/** After this time the match goes on by itself. */
export const RESULT_MS = 2600;

export function pauseAfter(events: readonly MatchEvent[], fast: boolean): number {
  const longest = Math.max(0, ...events.map(({ type }) => READING_MS[type] ?? 0));
  return fast ? FAST_MINUTE_MS + longest * 0.4 : MINUTE_MS + longest;
}

/** Real seconds that a match lasts, given the time spent inside its moments. */
export function matchSeconds(events: readonly MatchEvent[], momentSeconds: number): number {
  const byTick = new Map<number, MatchEvent[]>();
  for (const event of events) byTick.set(event.tick, [...(byTick.get(event.tick) ?? []), event]);
  const last = Math.max(...byTick.keys());
  let milliseconds = 0;
  for (let tick = 0; tick <= last; tick++) {
    milliseconds += pauseAfter(byTick.get(tick) ?? [], false);
  }
  const moments = events.filter(({ type }) => type === 'moment').length;
  return milliseconds / 1000 + (moments * (ANNOUNCE_MS + RESULT_MS)) / 1000 + momentSeconds;
}
