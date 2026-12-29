import { clamp } from '../dmath.ts';
import { squadOf, type Person } from '../world/people.ts';
import type { World } from '../world/world.ts';

/** Squads that are no clubs get numbers far above them, so that their people differ. */
const YOUTH = 100_000;
const NATIONS = 200_000;

/** The people of a club this season. */
export function squadAt(world: World, club: number): Person[] {
  const season = world.season(world.homeOf(club).country);
  return squadOf(world.state.seed, club, season, world.strength(club));
}

/** Strength of the youth side of a club. Even great clubs have boys there. */
export function youthStrength(world: World, club: number): number {
  return clamp(28 + world.strength(club) * 0.22, 32, 50);
}

export function youthSquadAt(world: World, club: number): Person[] {
  const season = world.season(world.homeOf(club).country);
  return squadOf(world.state.seed, YOUTH + club, season, youthStrength(world, club));
}

export function nationSquadAt(world: World, nation: number): Person[] {
  return squadOf(world.state.seed, NATIONS + nation, world.state.year, world.nation(nation));
}
