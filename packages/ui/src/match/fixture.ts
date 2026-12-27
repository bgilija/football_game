import { CLUBS, SURNAMES, type ClubName } from '@pk/content';
import {
  createSquad,
  evenAttributes,
  Rng,
  type MatchSetup,
  type PlayablePosition,
  type TeamSide,
} from '@pk/core';

export const RIVALS = { weaker: -7, equal: 0, stronger: 7 } as const;
export type Rival = keyof typeof RIVALS;

export interface Choices {
  readonly position: PlayablePosition;
  readonly rival: Rival;
  readonly starts: boolean;
}

/** A match with the names that the core does not know. */
export interface Fixture {
  readonly setup: MatchSetup;
  readonly clubs: readonly [ClubName, ClubName];
  readonly names: readonly [ReadonlyMap<number, string>, ReadonlyMap<number, string>];
}

const NUMBERS: Readonly<Record<PlayablePosition, readonly [first: number, bench: number]>> = {
  striker: [9, 19],
  winger: [7, 17],
  midfielder: [8, 16],
  fullBack: [2, 13],
  centreBack: [4, 15],
};

const STRENGTH = 58;

/** A single match without a career around it, which comes in M6. */
export function createFixture(seed: number, choices: Choices): Fixture {
  const rng = Rng.fromSeed(seed).fork('fixture');
  const [mine, theirs] = rng.shuffle(CLUBS) as [ClubName, ClubName];
  const surnames = rng.shuffle(SURNAMES);
  const side: TeamSide = rng.chance(0.5) ? 0 : 1;
  const own = createSquad(STRENGTH, rng.fork('own'));
  const other = createSquad(STRENGTH + RIVALS[choices.rival], rng.fork('other'));
  const named = (squad: typeof own, from: number): ReadonlyMap<number, string> =>
    new Map(squad.map(({ number }, i) => [number, surnames[from + i] ?? String(number)]));
  const pair = <T>(a: T, b: T): readonly [T, T] => (side === 0 ? [a, b] : [b, a]);
  return {
    setup: {
      seed,
      squads: pair(own, other),
      me: {
        side,
        number: NUMBERS[choices.position][choices.starts ? 0 : 1],
        position: choices.position,
        attributes: evenAttributes(62),
        foot: 'right',
        energy: 1,
        form: 0.6,
        trust: 0.6,
      },
      surface: 'dry',
      windX: 0,
      windY: 0,
      penaltyHistory: [],
    },
    clubs: pair(mine, theirs),
    names: pair(named(own, 0), named(other, own.length)),
  };
}
