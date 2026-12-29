import { LIFE } from '@pk/content/life';
import { WORLD } from '@pk/content/world';
import {
  Career,
  readSave,
  World,
  writeSave,
  type LoadProblem,
  type PlayablePosition,
  type SaveGame,
} from '@pk/core';

/** The three places for a game, and the names that a person changed, which all games share. */
export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];

const DATABASE = 'pixel-career';
const STORE = 'files';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('no database'));
  });
}

/** Runs one transaction and waits until it is really written. */
async function transact<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | null,
): Promise<T | undefined> {
  const database = await open();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode, { durability: 'strict' });
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = transaction.onabort = () =>
        reject(transaction.error ?? new Error('not written'));
    });
  } finally {
    database.close();
  }
}

export async function readFile(name: string): Promise<string | null> {
  const text = await transact('readonly', (store) => store.get(name) as IDBRequest<unknown>);
  return typeof text === 'string' ? text : null;
}

const fileOf = (slot: Slot): string => `slot-${slot}`;

/**
 * Writes a game next to the old one, reads it back, and only then puts it in its place. The old
 * one stays as a backup.
 */
async function store(slot: Slot, game: SaveGame): Promise<void> {
  const file = fileOf(slot);
  const text = writeSave(game, Date.now());
  await transact('readwrite', (files) => files.put(text, `${file}.new`));
  const written = await readFile(`${file}.new`);
  if (written !== text || !readSave(written).ok) throw new Error('the save could not be read back');
  const old = await readFile(file);
  await transact('readwrite', (files) => {
    // An old file that is damaged must not replace a good backup.
    if (old !== null && readSave(old).ok) files.put(old, `${file}.backup`);
    files.put(text, file);
    return files.delete(`${file}.new`);
  });
}

let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

/** Lets the page, and tests, see that something is still being written. */
function showWriting(): void {
  document.documentElement.toggleAttribute('data-saving', waiting > 0);
}

/** Saves one after the other, also when two are asked for at once. */
export function saveGame(slot: Slot, game: SaveGame): Promise<void> {
  // The game goes on while it is written, so the state of this moment is copied first.
  const copy = structuredClone(game);
  const next = queue.then(() => store(slot, copy));
  waiting++;
  showWriting();
  queue = next
    .catch(() => {})
    .then(() => {
      waiting--;
      showWriting();
    });
  return next;
}

export type SlotContent =
  | { readonly type: 'empty' }
  | {
      readonly type: 'game';
      readonly game: SaveGame;
      readonly savedAt: number;
      readonly restored: boolean;
    }
  | { readonly type: 'problem'; readonly problem: LoadProblem };

/** The game of a slot, or its backup when the file is damaged. */
export async function loadGame(slot: Slot): Promise<SlotContent> {
  const file = fileOf(slot);
  const text = await readFile(file);
  if (text === null) return { type: 'empty' };
  const result = readSave(text);
  if (result.ok)
    return { type: 'game', game: result.game, savedAt: result.savedAt, restored: false };
  const backup = await readFile(`${file}.backup`);
  const second = backup === null ? result : readSave(backup);
  if (second.ok)
    return { type: 'game', game: second.game, savedAt: second.savedAt, restored: true };
  return { type: 'problem', problem: result.problem };
}

/** The text of a saved game, to take it to another device. */
export async function exportGame(slot: Slot): Promise<string | null> {
  await queue;
  const text = await readFile(fileOf(slot));
  return text !== null && readSave(text).ok ? text : null;
}

/** Puts a game from a file into a place. Returns what is wrong with it, or null. */
export async function importGame(slot: Slot, text: string): Promise<LoadProblem | null> {
  const result = readSave(text);
  if (!result.ok) return result.problem;
  try {
    // Whoever cannot be brought to life here would only stop the game later.
    const { world, career } = structuredClone(result.game);
    void new Career(new World(WORLD, world), career, LIFE).engagements();
  } catch {
    return 'damaged';
  }
  await saveGame(slot, result.game);
  return null;
}

export async function deleteGame(slot: Slot): Promise<void> {
  const file = fileOf(slot);
  await queue;
  await transact('readwrite', (files) => {
    files.delete(`${file}.backup`);
    files.delete(`${file}.new`);
    return files.delete(file);
  });
}

/** A finished career in the hall of fame, which all games share. */
export interface Legend {
  readonly id: string;
  readonly name: string;
  readonly nation: number;
  readonly position: PlayablePosition;
  readonly age: number;
  readonly score: number;
  readonly apps: number;
  readonly goals: number;
}

const HALL = 'hall';
const MOST_LEGENDS = 50;

export async function loadHall(): Promise<readonly Legend[]> {
  const text = await readFile(HALL);
  try {
    const list = text === null ? [] : (JSON.parse(text) as unknown);
    return Array.isArray(list) ? (list as Legend[]) : [];
  } catch {
    return [];
  }
}

/** Adds a career once and returns the new list, the best first. */
export async function addLegend(legend: Legend): Promise<readonly Legend[]> {
  const others = (await loadHall()).filter(({ id }) => id !== legend.id);
  const list = [...others, legend].sort((a, b) => b.score - a.score).slice(0, MOST_LEGENDS);
  await transact('readwrite', (files) => files.put(JSON.stringify(list), HALL));
  return list;
}

const NAMES = 'names';

export const loadNames = (): Promise<string | null> => readFile(NAMES);

export async function saveNames(text: string): Promise<void> {
  await transact('readwrite', (files) => files.put(text, NAMES));
}
