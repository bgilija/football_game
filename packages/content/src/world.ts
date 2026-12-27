import type { Confederation, CountryData, WorldData } from '@pk/core';
import type { Look } from './look.ts';
import source from './world.json' with { type: 'json' };

export interface ClubInfo {
  /** Never changes, also when the club is renamed: country and place at the start. */
  readonly id: string;
  readonly name: string;
  readonly short: string;
  readonly city: string;
  readonly founded: number;
  readonly look: Look;
}

export interface CountryInfo {
  readonly code: string;
  readonly name: Readonly<Record<'en' | 'sr', string>>;
  readonly tier: 'A' | 'B' | 'C';
  readonly confederation: Confederation;
  readonly tongue: string;
}

type ClubRow = readonly [
  name: string,
  short: string,
  city: string,
  first: number,
  second: number,
  pattern: number,
  shape: number,
  division: number,
  symbol: number,
  founded: number,
  strength: number,
];

const countries = source.countries as unknown as readonly (Omit<CountryInfo, 'name'> & {
  readonly en: string;
  readonly sr: string;
  readonly strength: number;
  readonly calendarYear?: boolean;
  readonly playoff?: boolean;
  readonly leagues: readonly (readonly ClubRow[])[];
})[];

const clubs: ClubInfo[] = [];
const strengths: number[] = [];

const countryData: CountryData[] = countries.map((country) => {
  let place = 0;
  return {
    code: country.code,
    confederation: country.confederation,
    strength: country.strength,
    calendarYear: country.calendarYear ?? false,
    playoff: country.playoff ?? false,
    leagues: country.leagues.map((league) =>
      league.map((row) => {
        const [name, short, city, first, second, pattern, shape, division, symbol] = row;
        clubs.push({
          id: `${country.code}-${++place}`,
          name,
          short,
          city,
          founded: row[9],
          look: { first, second, pattern, shape, division, symbol },
        });
        strengths.push(row[10]);
        return clubs.length - 1;
      }),
    ),
  };
});

/** What the simulation needs to know. */
export const WORLD: WorldData = { countries: countryData, strengths };

export const WORLD_CLUBS: readonly ClubInfo[] = clubs;

export const WORLD_COUNTRIES: readonly CountryInfo[] = countries.map(
  ({ code, en, sr, tier, confederation, tongue }) => ({
    code,
    name: { en, sr },
    tier,
    confederation,
    tongue,
  }),
);

/** Given names and surnames by group of languages. */
export const PEOPLE: Readonly<
  Record<string, { readonly first: readonly string[]; readonly last: readonly string[] }>
> = source.people;
