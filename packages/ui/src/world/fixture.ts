import {
  evenAttributes,
  squadOf,
  type Appointment,
  type MatchSetup,
  type Person,
  type PlayablePosition,
  type TeamSide,
  type World,
} from '@pk/core';
import type { Fixture } from '../match/fixture.ts';
import type { Names } from './names.ts';

const NUMBERS: Readonly<Record<PlayablePosition, number>> = {
  striker: 9,
  winger: 7,
  midfielder: 8,
  fullBack: 2,
  centreBack: 4,
};

export function squadOfClub(world: World, club: number): Person[] {
  return squadOf(
    world.state.seed,
    club,
    world.season(world.homeOf(club).country),
    world.strength(club),
  );
}

/** A match of the followed club with real squads. The played person takes one of the places. */
export function worldFixture(
  world: World,
  appointment: Appointment,
  names: Names,
  position: PlayablePosition,
): Fixture {
  const clubs = [appointment.home, appointment.away] as const;
  const mine = world.state.club ?? clubs[0];
  const side: TeamSide = clubs[1] === mine ? 1 : 0;
  const squads = [squadOfClub(world, clubs[0]), squadOfClub(world, clubs[1])] as const;
  const number = NUMBERS[position];
  const lastNames = (team: TeamSide): ReadonlyMap<number, string> => {
    const club = clubs[team];
    const { country } = world.homeOf(club);
    return new Map(
      squads[team].map((person) => [person.number, names.person(club, person, country).last]),
    );
  };
  const setup: MatchSetup = {
    seed: appointment.seed,
    squads,
    me: {
      side,
      number,
      position,
      // Until careers arrive in M6 he is a little better than his club.
      attributes: evenAttributes(Math.min(95, Math.round(world.strength(mine)) + 3)),
      foot: 'right',
      energy: 1,
      form: 0.6,
      trust: 0.6,
    },
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
  };
  return {
    setup,
    clubs: [names.club(clubs[0]), names.club(clubs[1])],
    names: [lastNames(0), lastNames(1)],
  };
}
