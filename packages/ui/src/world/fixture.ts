import { SPONSOR_INFO } from '@pk/content/life';
import { squadAt, type Career, type Engagement, type Person, type TeamSide } from '@pk/core';
import { inkOn, paintOf } from '@pk/game/people';
import { teamsOf } from '../career/words.ts';
import type { Fixture } from '../match/fixture.ts';
import type { Names } from './names.ts';

/** Names of people who belong to no club are never taken from a list of changed names. */
const NO_CLUB = -1;

/** A match of the career with real squads and the played person in one of them. */
export function careerFixture(career: Career, engagement: Engagement, names: Names): Fixture {
  const { world } = career;
  const setup = career.matchSetup(engagement);
  const { appointment, team } = engagement;
  const sides = [appointment.home, appointment.away] as const;
  const people = career.peopleOf(engagement);
  const lastNames = (side: TeamSide): ReadonlyMap<number, string> => {
    const country = team === 'nation' ? sides[side] : world.homeOf(sides[side]).country;
    const club = team === 'club' ? sides[side] : NO_CLUB;
    const list = people[side].map(
      (person: Person) => [person.number, names.person(club, person, country).last] as const,
    );
    const mine = setup.me?.side === side ? [[setup.me.number, names.me(career).last] as const] : [];
    return new Map([...list, ...mine]);
  };
  const boards = career.life.state.deals.map(({ sponsor }) => {
    const back = paintOf(SPONSOR_INFO.get(sponsor)?.colors[0] ?? 'white');
    return { name: names.sponsor(sponsor), back, ink: inkOn(back) };
  });
  return {
    setup,
    clubs: teamsOf(names, engagement),
    names: [lastNames(0), lastNames(1)],
    boards,
  };
}

export const squadOfClub = squadAt;
