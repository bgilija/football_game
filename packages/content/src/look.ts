import { SYMBOLS } from './symbols.ts';

/** Crest and kit in numbers, so that an editor can change every part. */
export interface Look {
  /** Places in `COLORS`. */
  readonly first: number;
  readonly second: number;
  readonly pattern: number;
  readonly shape: number;
  readonly division: number;
  readonly symbol: number;
}

export const COLORS: readonly string[] = [
  '#d1495b',
  '#9c2f45',
  '#f08a3c',
  '#f2c14e',
  '#8fd694',
  '#2f8f5b',
  '#1f5c3a',
  '#4fb3bf',
  '#3d6fd6',
  '#1d2f63',
  '#7a5cc2',
  '#f4f1de',
  '#8a96a3',
  '#14251c',
];
/** Kit patterns: plain, stripes, hoops, halves and a sash. */
export const PATTERNS = 5;
export const SHAPES = 6;
export const DIVISIONS = 8;

/** A look for clubs that have none in the world, always the same for the same number. */
export function lookFrom(seed: number): Look {
  const part = (shift: number, count: number): number => (seed >>> shift) % count;
  const first = part(0, COLORS.length);
  return {
    first,
    second: (first + 1 + part(4, COLORS.length - 1)) % COLORS.length,
    pattern: part(8, PATTERNS),
    shape: part(11, SHAPES),
    division: part(14, DIVISIONS),
    symbol: part(17, SYMBOLS.length),
  };
}
