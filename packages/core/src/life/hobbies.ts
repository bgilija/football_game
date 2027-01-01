import { parseEffects } from './effects.ts';
import type { Effects, Relation } from './types.ts';

/** What he can learn in his free time, plan section 10.8. */
export const HOBBIES = [
  'guitar',
  'cooking',
  'painting',
  'languages',
  'yoga',
  'coding',
  'garden',
  'stars',
  'woodwork',
  'writing',
  'dancing',
  'magic',
] as const;
export type HobbyName = (typeof HOBBIES)[number];

/** What a hobby gives all the time: energy and relations every week, or calm and safety. */
export type PerkKind = 'energy' | 'calm' | 'safety' | Relation;

export interface HobbyData {
  /** What an afternoon with it does at once. */
  readonly effects: Effects;
  /** Share of the weekly income for it, and the least in euros. The first time is free. */
  readonly share: number;
  readonly least: number;
  readonly perk: { readonly of: PerkKind; readonly most: number };
}

const row = (
  effects: string,
  share: number,
  least: number,
  of: PerkKind,
  most: number,
): HobbyData => ({ effects: parseEffects(effects), share, least, perk: { of, most } });

export const HOBBY_DATA: Readonly<Record<HobbyName, HobbyData>> = {
  guitar: row('calm+2', 0.005, 3, 'mates', 0.5),
  cooking: row('energy+4', 0.01, 6, 'energy', 1.6),
  painting: row('calm+3', 0.01, 6, 'calm', 1.2),
  languages: row('media+2', 0.005, 3, 'media', 0.5),
  yoga: row('energy+3 calm+1', 0.005, 3, 'safety', 8),
  coding: row('calm+1 sponsors+1', 0, 0, 'sponsors', 0.5),
  garden: row('family+2 calm+1', 0.01, 5, 'family', 0.45),
  stars: row('calm+3', 0.005, 3, 'calm', 1),
  woodwork: row('family+2', 0.01, 8, 'family', 0.45),
  writing: row('media+2', 0, 0, 'media', 0.5),
  dancing: row('partner+3 energy-2 calm+1', 0.01, 6, 'partner', 0.5),
  magic: row('fans+1 mates+1', 0.005, 4, 'fans', 0.35),
};

export const BEST_LEVEL = 50;
/** Points for one afternoon. */
export const SESSION = 10;
/** Levels at which he gets a new name for what he is, and something happens. */
export const HOBBY_MARKS = [5, 12, 22, 35, 50] as const;

/** Points that are needed for a level. The first ones come quickly, and the last ones slowly. */
export const pointsFor = (level: number): number => 0.8 * (level - 1) * (level - 1);

/** 0 for something that he has never tried. */
export const levelOf = (points: number | undefined): number =>
  points === undefined ? 0 : Math.min(BEST_LEVEL, 1 + Math.floor(Math.sqrt(points / 0.8) + 1e-9));

/** How far he is on the way to the next level, 0-1. */
export function progressOf(points: number): number {
  const level = levelOf(points);
  if (level >= BEST_LEVEL) return 1;
  const from = pointsFor(level);
  return (points - from) / (pointsFor(level + 1) - from);
}

/** 0 for a beginner to 5 for a legend. */
export const rankOf = (level: number): number => HOBBY_MARKS.filter((mark) => level >= mark).length;
