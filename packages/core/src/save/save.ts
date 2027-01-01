import {
  abilityOf,
  changeAbility,
  emptyLine,
  usualTerms,
  type CareerState,
  type Engagement,
} from '../career/index.ts';
import { hashState } from '../hash.ts';
import { newCity, type CityState } from '../life/city.ts';
import { evenAttributes } from '../match/attributes.ts';
import type { MatchState, PlayablePosition } from '../matchday/index.ts';
import type { WorldState } from '../world/index.ts';

/** Raised whenever the content of a save changes. Every older version needs a migration. */
export const SAVE_VERSION = 5;

/** A match that was interrupted. It goes on after the last finished moment. */
export interface MatchInProgress {
  readonly engagement: Engagement;
  readonly state: MatchState;
}

export interface SaveGame {
  readonly world: WorldState;
  readonly career: CareerState;
  readonly match: MatchInProgress | null;
}

/** What is written into a file. The hash finds files that were cut off or changed. */
export interface SaveFile {
  readonly saveVersion: number;
  /** Milliseconds since 1970, given by the app. */
  readonly savedAt: number;
  readonly hash: string;
  readonly game: unknown;
}

type Migration = (game: unknown) => unknown;

/** `MIGRATIONS[n]` turns a save of version n into one of version n + 1. */
const MIGRATIONS: Readonly<Record<number, Migration>> = {
  1: addCareer,
  2: addLife,
  3: addCity,
  4: addHobbies,
};

/** Before careers existed, somebody without a name followed a club and played its matches. */
function addCareer(old: unknown): unknown {
  const { world, position } = old as {
    readonly world: WorldState;
    readonly position: PlayablePosition;
  };
  const club = world.club ?? 0;
  const strength = world.strengths[club] ?? 50;
  const nation = Math.max(
    0,
    world.leagues.findIndex((leagues) => leagues.some((clubs) => clubs.includes(club))),
  );
  // He was three points better than his club, at an age at which that is nothing special.
  const even = evenAttributes(50);
  const wanted = Math.min(90, strength + 3) - abilityOf(even, position);
  const age = 22;
  const terms = usualTerms(strength, 'starter', strength + 3, strength, age, 2);
  const career: Omit<CareerState, 'life'> & { trust: number; fans: number; earned: number } = {
    person: { name: null, nation, position, foot: 'right' },
    born: (world.year - age) * 52,
    attributes: changeAbility(even, position, wanted, null),
    potential: Math.min(94, strength + 12),
    energy: 100,
    trust: 55,
    fans: 50,
    status: 'starter',
    recent: [],
    week: null,
    contract: { ...terms, club, until: world.year + 1 },
    loan: null,
    injury: null,
    fragile: 0,
    banned: 0,
    yellows: 0,
    training: { done: null, focus: 'targets', best: {} },
    offers: [],
    nextOffer: 1,
    wantsAway: false,
    earned: 0,
    season: emptyLine(world.year, club, false),
    history: [],
    awards: [],
    month: [],
    penalties: [],
    news: [],
    retired: null,
  };
  return { world, career, match: null };
}

/** Before life existed, only the coach and the supporters had an opinion, and money was counted. */
function addLife(old: unknown): unknown {
  const game = old as { readonly career: { readonly training: { readonly done: unknown } } };
  const { career } = game;
  const done = career.training.done as { readonly drill: string } | null;
  // A day of rest used to be a kind of training. The career makes the rest when it is opened.
  const training = { ...career.training, done: done?.drill === 'rest' ? null : done };
  return { ...game, career: { ...career, training, life: null } };
}

/** Before the city existed, he spent his free time only with the actions of the week. */
function addCity(old: unknown): unknown {
  const game = old as { readonly career: { readonly life: object | null } };
  const { career } = game;
  const life = career.life && { ...career.life, city: newCity() };
  return { ...game, career: { ...career, life } };
}

/** Before hobbies and journeys existed. What he had done in the city was counted only by place. */
function addHobbies(old: unknown): unknown {
  const game = old as {
    readonly career: { readonly life: { readonly city: Partial<CityState> } | null };
  };
  const { career } = game;
  const life = career.life && {
    ...career.life,
    city: { ...career.life.city, tried: career.life.city.tried ?? [] },
    hobbies: {},
    album: [],
  };
  return { ...game, career: { ...career, life } };
}

export function writeSave(game: SaveGame, savedAt: number): string {
  // A round trip first: undefined and other things that JSON drops must not enter the hash.
  const plain = JSON.parse(JSON.stringify(game)) as object;
  const file: SaveFile = {
    saveVersion: SAVE_VERSION,
    savedAt,
    hash: hashState(plain),
    game: plain,
  };
  return JSON.stringify(file);
}

export type LoadProblem = 'damaged' | 'newer';

export type LoadResult =
  | { readonly ok: true; readonly game: SaveGame; readonly savedAt: number }
  | { readonly ok: false; readonly problem: LoadProblem };

/** Never throws: a damaged file is an answer and not an accident. */
export function readSave(
  text: string,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  version = SAVE_VERSION,
): LoadResult {
  try {
    const file = JSON.parse(text) as Partial<SaveFile> | null;
    if (!file || typeof file.saveVersion !== 'number' || typeof file.savedAt !== 'number') {
      return { ok: false, problem: 'damaged' };
    }
    if (file.saveVersion > version) return { ok: false, problem: 'newer' };
    if (hashState(file.game) !== file.hash) return { ok: false, problem: 'damaged' };
    let { game } = file;
    for (let from = file.saveVersion; from < version; from++) {
      const migrate = migrations[from];
      if (!migrate) return { ok: false, problem: 'damaged' };
      game = migrate(game);
    }
    return { ok: true, game: game as SaveGame, savedAt: file.savedAt };
  } catch {
    return { ok: false, problem: 'damaged' };
  }
}
