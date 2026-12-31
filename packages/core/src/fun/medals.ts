import type { FunName } from './types.ts';

export const MEDALS = ['bronze', 'silver', 'gold'] as const;
export type Medal = (typeof MEDALS)[number];

export interface FunInfo {
  /** Seconds count less, points and grams more. */
  readonly best: 'low' | 'high';
  readonly unit: 'seconds' | 'points' | 'grams';
  /** What has to be reached for bronze, silver and gold. */
  readonly medals: readonly [bronze: number, silver: number, gold: number];
}

/** Measured with the bots in `packages/bots/src/fun.ts`, see docs/BALANCE.md. */
export const FUN_INFO: Readonly<Record<FunName, FunInfo>> = {
  karting: { best: 'low', unit: 'seconds', medals: [46, 40, 38] },
  bowling: { best: 'high', unit: 'points', medals: [45, 75, 105] },
  fishing: { best: 'high', unit: 'grams', medals: [5000, 13000, 25000] },
  juggling: { best: 'high', unit: 'points', medals: [30, 75, 115] },
};

export function isBetter(game: FunName, result: number, old: number | undefined): boolean {
  if (old === undefined) return true;
  return FUN_INFO[game].best === 'low' ? result < old : result > old;
}

/** 0 for none, 1 for bronze to 3 for gold. */
export function medalOf(game: FunName, result: number): 0 | 1 | 2 | 3 {
  const { best, medals } = FUN_INFO[game];
  const reached = medals.filter((goal) => (best === 'low' ? result <= goal : result >= goal));
  return reached.length as 0 | 1 | 2 | 3;
}
