import type { FunName } from '../fun/types.ts';
import { parseEffects } from './effects.ts';
import type { Effects } from './types.ts';

/** Places on the map of the city, plan section 10.8. The casino comes with its own switch. */
export const PLACES = [
  'park',
  'gym',
  'spa',
  'restaurant',
  'cinema',
  'arcade',
  'mall',
  'beach',
  'karting',
  'golf',
  'bowling',
  'billiards',
  'museum',
  'concert',
  'arena',
  'auction',
  'charity',
  'airport',
] as const;
export type PlaceName = (typeof PLACES)[number];

/** Why a place is closed for him. */
export interface Lock {
  readonly kind: 'fame' | 'town' | 'savings';
  readonly value: number;
}

export interface PlaceData {
  /** Fame that opens the door. */
  readonly fame?: number;
  /** Size of the town that has such a place: 1 for every one, 2 for larger ones. */
  readonly town?: 1 | 2 | 3;
  /** Savings that are needed, in weekly wages. */
  readonly savings?: number;
}

const PLACE_DATA: Readonly<Partial<Record<PlaceName, PlaceData>>> = {
  golf: { town: 2, fame: 12 },
  concert: { town: 2 },
  auction: { town: 2, fame: 25 },
  airport: { savings: 6 },
};

export const placeData = (place: PlaceName): PlaceData => PLACE_DATA[place] ?? {};

/** Something to do in a place. It takes one of the actions of the week. */
export interface VisitData {
  readonly id: string;
  readonly place: PlaceName;
  /** Share of the weekly income, and the least in euros. */
  readonly share: number;
  readonly least: number;
  readonly effects: Effects;
  readonly fame: number;
  /** Only with a partner. */
  readonly couple: boolean;
  readonly game: FunName | null;
}

type Row = readonly [
  id: string,
  share: number,
  least: number,
  effects: string,
  more?: { readonly fame?: number; readonly couple?: boolean },
];

const ROWS: readonly Row[] = [
  ['park.juggling', 0, 0, 'fans+2 calm+1'],
  ['park.walk', 0, 0, 'family+3 calm+1'],
  ['park.minigolf', 0.01, 5, 'family+2 calm+2'],
  ['park.chess', 0, 0, 'calm+3'],
  ['gym.weights', 0.01, 5, 'coach+3 energy-6'],
  ['gym.yoga', 0.01, 5, 'calm+2 energy+3'],
  ['spa.massage', 0.05, 25, 'energy+11 calm+1'],
  ['spa.sauna', 0.04, 20, 'mates+3 energy+5'],
  ['restaurant.dinner', 0.05, 30, 'partner+7 calm+1', { couple: true }],
  ['restaurant.lunch', 0.04, 25, 'family+6 calm+1'],
  ['restaurant.agent', 0.05, 30, 'agent+5 sponsors+2'],
  ['restaurant.pancakes', 0.02, 10, 'family+4 partner+2'],
  ['cinema.film', 0.015, 8, 'calm+3'],
  ['cinema.premiere', 0.04, 40, 'media+5 fame+0.2 calm-1', { fame: 20 }],
  ['arcade.evening', 0.015, 10, 'mates+4 calm+1'],
  ['arcade.drums', 0.015, 8, 'calm+2 mates+2'],
  ['mall.gifts', 0.05, 30, 'family+3 partner+4'],
  ['mall.drone', 0.015, 8, 'calm+2 fans+1'],
  ['mall.signing', 0, 0, 'fans+4 fame+0.2 energy-3', { fame: 8 }],
  ['beach.fishing', 0.01, 5, 'calm+2 family+1'],
  ['beach.rowing', 0.01, 5, 'mates+3 energy-3'],
  ['beach.photos', 0.01, 5, 'calm+2 media+1'],
  ['beach.swim', 0, 0, 'energy+5 calm+1'],
  ['karting.race', 0.025, 15, 'mates+3 calm+1'],
  ['golf.round', 0.06, 60, 'sponsors+5 agent+2'],
  ['bowling.match', 0.02, 12, 'mates+3 calm+1'],
  ['billiards.evening', 0.015, 8, 'mates+5 energy-2'],
  ['museum.tour', 0.01, 6, 'calm+3'],
  ['museum.quiz', 0.01, 6, 'family+2 calm+1'],
  ['museum.support', 0.08, 60, 'media+4 fans+2'],
  ['concert.show', 0.05, 30, 'calm+4 mates+2 energy-4'],
  ['concert.date', 0.07, 50, 'partner+6 calm+2 energy-4', { couple: true }],
  ['arena.hoops', 0.01, 5, 'mates+4 energy-3'],
  ['arena.futsal', 0.01, 5, 'mates+4 energy-4'],
  ['arena.basketball', 0.03, 15, 'mates+3 media+2'],
  ['auction.charity', 0.1, 100, 'sponsors+3 media+4'],
  ['charity.visit', 0, 0, 'fans+4 media+1 calm+1'],
  ['charity.donation', 0.15, 50, 'fans+5 media+4'],
  ['airport.weekend', 0.2, 150, 'calm+5 energy+4 partner+3'],
];

const GAME_VISITS: Readonly<Record<string, FunName>> = {
  'park.juggling': 'juggling',
  'beach.fishing': 'fishing',
  'karting.race': 'karting',
  'bowling.match': 'bowling',
  'arena.hoops': 'basketball',
  'billiards.evening': 'pool',
  'park.minigolf': 'golf',
  'golf.round': 'golf',
  'arcade.evening': 'bricks',
  'restaurant.pancakes': 'cooking',
  'arcade.drums': 'drums',
  'park.chess': 'chess',
  'arena.futsal': 'futsal',
  'beach.rowing': 'rowing',
  'beach.photos': 'photos',
  'mall.drone': 'drone',
  'museum.quiz': 'quiz',
};

export const VISITS: readonly VisitData[] = ROWS.map(([id, share, least, effects, more = {}]) => ({
  id,
  place: PLACES.find((place) => id.startsWith(`${place}.`)) ?? 'park',
  share,
  least,
  effects: parseEffects(effects),
  fame: more.fame ?? 0,
  couple: more.couple ?? false,
  game: GAME_VISITS[id] ?? null,
}));

export const visitsOf = (place: PlaceName): readonly VisitData[] =>
  VISITS.filter((visit) => visit.place === place);

/** Where a small game is played. */
export const placeOfGame = (game: FunName): PlaceName =>
  VISITS.find((visit) => visit.game === game)?.place ?? 'park';

export type VisitProblem = 'locked' | 'time' | 'done' | 'money' | 'fame' | 'single';

export interface GameRecord {
  /** The best result, also from games without an entrance fee. */
  best: number;
  /** Medals for which he has had a prize, 0-3. */
  prize: number;
  played: number;
}

/** Everything that the city remembers about him. */
export interface CityState {
  /** What he has done this week. */
  done: string[];
  /** How often he has been somewhere, for proposals later. */
  visits: Partial<Record<PlaceName, number>>;
  games: Partial<Record<FunName, GameRecord>>;
}

export const newCity = (): CityState => ({ done: [], visits: {}, games: {} });

/** Prizes for bronze, silver and gold as a share of the weekly income, and the least in euros. */
export const PRIZES = [
  [0.05, 10],
  [0.12, 25],
  [0.25, 60],
] as const;
