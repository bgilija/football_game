import { CLUBS, lookFrom, SURNAMES, type Look } from '@pk/content';
import {
  createSquad,
  evenAttributes,
  Rng,
  seedFromText,
  type MatchSetup,
  type PlayablePosition,
  type TeamSide,
} from '@pk/core';

import type { Board } from '@pk/game/moment';

export const RIVALS = { weaker: -7, equal: 0, stronger: 7 } as const;
export type Rival = keyof typeof RIVALS;

export interface Choices {
  readonly position: PlayablePosition;
  readonly rival: Rival;
  readonly starts: boolean;
}

export interface TeamName {
  readonly name: string;
  /** Three letters for the scoreboard. */
  readonly short: string;
  readonly look: Look;
}

/** A match with the names that the core does not know. */
export interface Fixture {
  readonly setup: MatchSetup;
  readonly clubs: readonly [TeamName, TeamName];
  readonly names: readonly [ReadonlyMap<number, string>, ReadonlyMap<number, string>];
  /** Advertisements of his sponsors. */
  readonly boards?: readonly Board[];
}

const NUMBERS: Readonly<Record<PlayablePosition, readonly [first: number, bench: number]>> = {
  striker: [9, 19],
  winger: [7, 17],
  midfielder: [8, 16],
  fullBack: [2, 13],
  centreBack: [4, 15],
};

const STRENGTH = 58;

/** A quick match outside of the world. */
export function createFixture(seed: number, choices: Choices): Fixture {
  const rng = Rng.fromSeed(seed).fork('fixture');
  const [mine, theirs] = rng
    .shuffle(CLUBS)
    .map((club) => ({ ...club, look: lookFrom(seedFromText(club.name)) })) as [TeamName, TeamName];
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
