import { clamp } from '../dmath.ts';
import type { Position } from '../matchday/index.ts';
import { mixSeed, Rng } from '../rng.ts';
import type { World } from '../world/world.ts';
import { squadAt } from './squads.ts';

/** Shares of the goals of a club that belong to the men of the first eleven. */
const SHARES: Readonly<Record<Position, number>> = {
  striker: 0.33,
  winger: 0.16,
  midfielder: 0.08,
  fullBack: 0.02,
  centreBack: 0.03,
  keeper: 0,
};

export interface Scorer {
  readonly club: number;
  /** Shirt number in the squad, null for the played person. */
  readonly number: number | null;
  readonly goals: number;
}

/** The played person as the list of scorers sees him. */
export interface MyGoals {
  readonly club: number;
  readonly goals: number;
}

/**
 * The best scorers of a league. Goals of others are not recorded, so everybody gets a share of
 * those of his club that stays the same through the season.
 */
export function topScorers(
  world: World,
  country: number,
  level: number,
  me: MyGoals | null,
  count = 10,
): Scorer[] {
  const season = world.season(country);
  const list: Scorer[] = [];
  for (const { club, scored } of world.table(country, level)) {
    const others = scored - (me?.club === club ? me.goals : 0);
    const strength = world.strength(club);
    for (const { number, position, skill } of squadAt(world, club).slice(0, 11)) {
      if (SHARES[position] < 0.05) continue;
      const rng = Rng.fromSeed(mixSeed(world.state.seed, 41, club, season, number));
      const luck = rng.range(0.55, 1.45) * clamp(1 + (skill - strength) * 0.04, 0.6, 1.5);
      list.push({ club, number, goals: Math.floor(Math.max(0, others) * SHARES[position] * luck) });
    }
  }
  if (me) list.push({ club: me.club, number: null, goals: me.goals });
  return list
    .sort((a, b) => b.goals - a.goals || (a.number ?? 0) - (b.number ?? 0) || a.club - b.club)
    .slice(0, count);
}

/** Average rating that is needed for an honour, a little different every time. */
export function standard(world: World, usual: number, spread: number, ...label: number[]): number {
  const { seed, year } = world.state;
  return usual + clamp(Rng.fromSeed(mixSeed(seed, 43, year, ...label)).normal(), -2, 2) * spread;
}
