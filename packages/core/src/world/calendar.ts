import type { CountryData } from './types.ts';

export const WEEKS = 52;
/** Weeks from the start of a season of a country. */
export const LAST_LEAGUE_PHASE = 40;
/** The champion and the cup winner are known. */
export const HONOURS_PHASE = 41;
/** Clubs change leagues shortly before the next season. */
export const ROLLOVER_PHASE = 51;

const AUTUMN_START = 5;
const SPRING_START = 34;
/** Weeks without league matches in the middle of the winter. */
const BREAK = [21, 22, 23];

const PLAYING = Array.from({ length: LAST_LEAGUE_PHASE + 1 }, (_, phase) => phase).filter(
  (phase) => !BREAK.includes(phase),
);

const startOf = ({ calendarYear }: CountryData): number =>
  calendarYear ? SPRING_START : AUTUMN_START;

/** Weeks since the season of a country began. */
export function phaseOf(country: CountryData, week: number): number {
  return (week - startOf(country) + WEEKS) % WEEKS;
}

/** The season of a country, named after the year in which it began or, in spring, is played. */
export function seasonOf(country: CountryData, year: number, week: number): number {
  if (country.calendarYear) return week >= SPRING_START ? year + 1 : year;
  return week >= AUTUMN_START ? year : year - 1;
}

/** The phase in which a round is played. With many rounds some weeks have two. */
export function phaseOfRound(round: number, rounds: number): number {
  return PLAYING[Math.floor((round * PLAYING.length) / rounds)] ?? LAST_LEAGUE_PHASE;
}

/** Rounds that are over when this phase has been played. */
export function roundsUntil(phase: number, rounds: number): number {
  let done = 0;
  while (done < rounds && phaseOfRound(done, rounds) <= phase) done++;
  return done;
}

/** Phase of a cup round, counted back from the final. */
export function phaseOfCupRound(round: number, rounds: number): number {
  return LAST_LEAGUE_PHASE - 1 - (rounds - 1 - round) * 6;
}

/** Weeks of the group matches and the four knockout rounds of the continental cups. */
export const GROUP_WEEKS = [10, 13, 16, 19, 22, 25];
export const KNOCKOUT_WEEKS = [33, 37, 41, 45];

/** Weeks of the qualifying matches of nations and of the tournament in the summer. */
export const QUALIFIER_WEEKS = [9, 12, 15, 20, 36, 38, 40, 42];
export const TOURNAMENT_WEEKS = [48, 49, 50, 51];
