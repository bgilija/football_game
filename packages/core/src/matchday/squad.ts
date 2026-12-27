import { clamp } from '../dmath.ts';
import type { Rng } from '../rng.ts';
import type { Position, Squad } from './types.ts';

const LINE_UP: readonly (readonly [number, Position])[] = [
  [1, 'keeper'],
  [2, 'fullBack'],
  [4, 'centreBack'],
  [5, 'centreBack'],
  [3, 'fullBack'],
  [6, 'midfielder'],
  [8, 'midfielder'],
  [10, 'midfielder'],
  [7, 'winger'],
  [11, 'winger'],
  [9, 'striker'],
  [12, 'keeper'],
  [13, 'fullBack'],
  [15, 'centreBack'],
  [16, 'midfielder'],
  [18, 'midfielder'],
  [17, 'winger'],
  [19, 'striker'],
];

/** Eleven men in a 4-3-3 and seven on the bench, whose average strength is as given. */
export function createSquad(strength: number, rng: Rng): Squad {
  const offsets = LINE_UP.map((_, index) => rng.normal(0, 3.5) - (index < 11 ? 0 : 4));
  const average = offsets.slice(0, 11).reduce((sum, value) => sum + value, 0) / 11;
  return LINE_UP.map(([number, position], index) => ({
    number,
    position,
    skill: clamp(strength + (offsets[index] ?? 0) - average, 1, 99),
  }));
}
