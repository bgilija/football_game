import { hashState } from '../hash.ts';
import type { MatchState, PlayablePosition } from '../matchday/index.ts';
import type { Appointment, WorldState } from '../world/index.ts';

/** Raised whenever the content of a save changes. Every older version needs a migration. */
export const SAVE_VERSION = 1;

/** A match that was interrupted. It goes on after the last finished moment. */
export interface MatchInProgress {
  readonly appointment: Appointment;
  readonly state: MatchState;
}

export interface SaveGame {
  readonly world: WorldState;
  readonly position: PlayablePosition;
  readonly match: MatchInProgress | null;
  /** Results of the followed club this season, for the overview. */
  readonly ratings: readonly number[];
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
const MIGRATIONS: Readonly<Record<number, Migration>> = {};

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
