import { clamp } from '../dmath.ts';
import type { Position, SquadPlayer } from '../matchday/index.ts';
import { Rng } from '../rng.ts';
import { mixSeed } from './results.ts';

/** A player of a club. Names are numbers here: the content turns them into words. */
export interface Person extends SquadPlayer {
  /** The same through his whole time at the club: place in the squad and generation. */
  readonly id: string;
  readonly age: number;
  readonly first: number;
  readonly last: number;
}

/** Shirt number and position of every place in a squad. The first eleven start. */
const PLACES: readonly (readonly [number, Position])[] = [
  [1, 'keeper'],
  [2, 'fullBack'],
  [4, 'centreBack'],
  [5, 'centreBack'],
  [3, 'fullBack'],
  [6, 'midfielder'],
  [8, 'midfielder'],
  [10, 'midfielder'],
  [7, 'winger'],
  [11, 'winger'],
  [9, 'striker'],
  [12, 'keeper'],
  [13, 'fullBack'],
  [15, 'centreBack'],
  [16, 'midfielder'],
  [18, 'midfielder'],
  [17, 'winger'],
  [19, 'striker'],
];
const FIRST_ELEVEN = 11;
/** Years from the first to the last season of a player at his club. */
const SHORTEST = 6;
const LONGEST = 13;

/** Strength of a player of this age compared with his best years. */
function ageCurve(age: number): number {
  if (age < 24) return -(24 - age) * 1.3;
  return age > 30 ? -(age - 30) * 1.4 : 0;
}

/**
 * The squad of a club in a season. It is calculated from the seed, so nothing about players
 * has to be saved, and yet everybody stays, ages and leaves like a real person.
 */
export function squadOf(seed: number, club: number, year: number, strength: number): Person[] {
  const persons = PLACES.map(([number, position], place) => {
    const rng = Rng.fromSeed(mixSeed(seed, 9, club, place));
    const years = rng.int(SHORTEST, LONGEST);
    const since = year + 1000 + rng.int(0, years - 1);
    const generation = Math.floor(since / years);
    const own = Rng.fromSeed(mixSeed(seed, 10, club, place, generation));
    const age = own.int(17, 34 - years) + (since % years);
    const talent = own.normal(0, 3.2);
    return {
      id: `${place}.${generation}`,
      number,
      position,
      age,
      first: own.uint32(),
      last: own.uint32(),
      raw: talent + ageCurve(age) - (place < FIRST_ELEVEN ? 0 : 3.5),
    };
  });
  const average =
    persons.slice(0, FIRST_ELEVEN).reduce((sum, { raw }) => sum + raw, 0) / FIRST_ELEVEN;
  return persons.map(({ raw, ...person }) => ({
    ...person,
    skill: Math.round(clamp(strength + raw - average, 1, 99)),
  }));
}
