export type Confederation =
  'europe' | 'southAmerica' | 'northAmerica' | 'africa' | 'asia' | 'oceania';

export const CONFEDERATIONS = [
  'europe',
  'southAmerica',
  'northAmerica',
  'africa',
  'asia',
  'oceania',
] as const satisfies readonly Confederation[];

/** A country as the content describes it. Clubs are numbers in one list for the whole world. */
export interface CountryData {
  readonly code: string;
  readonly confederation: Confederation;
  /** Strength of an average club of the best league, 1-100. */
  readonly strength: number;
  /** Seasons from spring to autumn. */
  readonly calendarYear: boolean;
  /** Places 3 to 6 play for the last promotion. */
  readonly playoff: boolean;
  /** Clubs of every league at the start, the best league first. */
  readonly leagues: readonly (readonly number[])[];
}

/** Everything about the world that never changes. */
export interface WorldData {
  readonly countries: readonly CountryData[];
  /** Strength of every club at the start. */
  readonly strengths: readonly number[];
}

export type Score = readonly [home: number, away: number];

/** A finished knockout tie. Penalties decide a draw. */
export interface Tie {
  readonly home: number;
  readonly away: number;
  readonly score: Score;
  readonly penalties: Score | null;
  readonly winner: number;
}

export interface TableRow {
  readonly club: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scored: number;
  conceded: number;
  points: number;
}

/** What a country remembers of its last finished season. */
export interface Finals {
  /** The best clubs of the first league in order. */
  readonly order: readonly number[];
  readonly cup: number;
}

/** Winners of one year. */
export interface Honours {
  readonly year: number;
  /** Champion and cup winner of every country, by its place in the list of countries. */
  readonly countries: (readonly [champion: number, cup: number] | null)[];
  /** Winners of both continental cups of every confederation. */
  continental: (readonly [first: number, second: number])[];
  /** Winning country of the tournament of nations in the summer, if there was one. */
  nations: NationsResult[];
}

export interface NationsResult {
  /** Null for the tournament of the whole world. */
  readonly confederation: Confederation | null;
  readonly winner: number;
  readonly finalist: number;
}

/**
 * Plain data for the save file. It is small on purpose: every result follows from the seed,
 * the strengths and the leagues, so tables are calculated when somebody looks at them.
 */
export interface WorldState {
  readonly seed: number;
  /** The year in which the present season began in July. */
  year: number;
  /** 0-51, counted from the first week of July. */
  week: number;
  /** The club that the played person follows. */
  club: number | null;
  /** Present strength and long-term reputation of every club. */
  strengths: number[];
  reputations: number[];
  /** Present clubs of all leagues of every country. */
  leagues: number[][][];
  finals: Finals[];
  /** Clubs in the two cups of every confederation this season. */
  continental: [number[], number[]][];
  /** Results that were played and not calculated, by the key of the match. */
  played: Record<string, Score | readonly [home: number, away: number, winner: number]>;
  honours: Honours[];
}
