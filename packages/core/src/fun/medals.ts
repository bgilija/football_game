import type { FunName } from './types.ts';

export const MEDALS = ['bronze', 'silver', 'gold'] as const;
export type Medal = (typeof MEDALS)[number];

export interface FunInfo {
  /** Seconds count less, points and grams more. */
  readonly best: 'low' | 'high';
  readonly unit: 'seconds' | 'points' | 'grams' | 'strokes';
  /** What has to be reached for bronze, silver and gold. */
  readonly medals: readonly [bronze: number, silver: number, gold: number];
}

/** Measured with the bots in `packages/bots/src/fun.ts`, see docs/BALANCE.md. */
export const FUN_INFO: Readonly<Record<FunName, FunInfo>> = {
  karting: { best: 'low', unit: 'seconds', medals: [46, 40, 38] },
  bowling: { best: 'high', unit: 'points', medals: [45, 75, 105] },
  fishing: { best: 'high', unit: 'grams', medals: [5000, 13000, 25000] },
  basketball: { best: 'high', unit: 'points', medals: [12, 24, 50] },
  pool: { best: 'high', unit: 'points', medals: [20, 40, 60] },
  golf: { best: 'low', unit: 'strokes', medals: [14, 10, 6] },
  bricks: { best: 'high', unit: 'points', medals: [15, 75, 150] },
  cooking: { best: 'high', unit: 'points', medals: [50, 125, 210] },
  drums: { best: 'high', unit: 'points', medals: [50, 78, 90] },
  chess: { best: 'high', unit: 'points', medals: [20, 42, 90] },
  futsal: { best: 'high', unit: 'points', medals: [5, 46, 62] },
  rowing: { best: 'low', unit: 'seconds', medals: [50, 43, 37] },
  photos: { best: 'high', unit: 'points', medals: [55, 75, 97] },
  drone: { best: 'high', unit: 'points', medals: [22, 78, 125] },
  quiz: { best: 'high', unit: 'points', medals: [30, 55, 82] },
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
