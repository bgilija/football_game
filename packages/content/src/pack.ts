import * as z from 'zod/mini';
import { SYMBOLS } from './symbols.ts';
import { WORLD_CLUBS, WORLD_COUNTRIES } from './world.ts';
import { COLORS, DIVISIONS, PATTERNS, SHAPES, type Look } from './look.ts';

const LONGEST_NAME = 40;
/** No line breaks, control or invisible characters. */
const name = z
  .string()
  .check(
    z.trim(),
    z.minLength(1),
    z.maxLength(LONGEST_NAME),
    z.regex(/^[^\p{C}\p{Zl}\p{Zp}<>]*$/u),
  );
const below = (limit: number) => z.int().check(z.gte(0), z.lt(limit));

const look = z.strictObject({
  first: below(COLORS.length),
  second: below(COLORS.length),
  pattern: below(PATTERNS),
  shape: below(SHAPES),
  division: below(DIVISIONS),
  symbol: below(SYMBOLS.length),
});

const club = z.strictObject({
  name: z.optional(name),
  short: z.optional(z.string().check(z.trim(), z.regex(/^\p{Lu}[\p{Lu}\p{N}]{1,2}$/u))),
  look: z.optional(look),
});

/** Names and looks that a person changed on his device. Nothing in it touches the simulation. */
const pack = z.strictObject({
  format: z.literal('pixel-career-names'),
  version: z.literal(1),
  /** By club id such as `RS-3`. */
  clubs: z.record(z.string(), club),
  /** By country code and level such as `RS/1`. */
  leagues: z.record(z.string(), name),
  /** By club id, place and generation such as `RS-3/10.144`. */
  players: z.record(z.string(), name),
});

export type NamePack = z.infer<typeof pack>;

export interface ClubEdit {
  readonly name?: string | undefined;
  readonly short?: string | undefined;
  readonly look?: Look | undefined;
}

export const EMPTY_PACK: NamePack = {
  format: 'pixel-career-names',
  version: 1,
  clubs: {},
  leagues: {},
  players: {},
};

/** Large enough for every club, league and squad. */
const LARGEST_PACK = 5_000_000;
const clubIds = new Set(WORLD_CLUBS.map(({ id }) => id));
const countryCodes = new Set(WORLD_COUNTRIES.map(({ code }) => code));

export type PackResult =
  | { readonly ok: true; readonly pack: NamePack }
  | { readonly ok: false; readonly problem: 'tooLarge' | 'notJson' | 'wrongFormat' | 'unknownIds' };

/** Checks a file from the device. It is used completely or not at all. */
export function readPack(text: string): PackResult {
  if (text.length > LARGEST_PACK) return { ok: false, problem: 'tooLarge' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, problem: 'notJson' };
  }
  const result = pack.safeParse(raw);
  if (!result.success) return { ok: false, problem: 'wrongFormat' };
  const { clubs, leagues, players } = result.data;
  const known =
    Object.keys(clubs).every((id) => clubIds.has(id)) &&
    Object.keys(leagues).every(
      (key) => /^[A-Z]+\/[1-4]$/.test(key) && countryCodes.has(key.split('/')[0] ?? ''),
    ) &&
    Object.keys(players).every(
      (key) => /\/\d{1,2}\.\d{1,5}$/.test(key) && clubIds.has(key.split('/')[0] ?? ''),
    );
  return known ? { ok: true, pack: result.data } : { ok: false, problem: 'unknownIds' };
}

export function writePack(edited: NamePack): string {
  return `${JSON.stringify(edited, null, 2)}\n`;
}
