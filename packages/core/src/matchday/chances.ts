import { shotChance, THREAT, THREAT_COLUMNS, THREAT_ROWS } from '../ai/threat.ts';
import { exp } from '../dmath.ts';
import { GOAL_LINE, PITCH_LENGTH, PITCH_WIDTH } from '../physics/index.ts';
import type { Rng } from '../rng.ts';

/** Goals expected from the home and the away team, plan section 7.1. */
export function expectedGoals(difference: number): [number, number] {
  return [1.32 * 1.13 * exp(0.03 * difference), 1.32 * 0.9 * exp(-0.03 * difference)];
}

/**
 * Fields from which shots are taken. A dangerous field is reached more seldom than its threat
 * says, because everybody defends it.
 */
const FIELDS = THREAT.flatMap((rows, column) =>
  rows.map((threat, row) => {
    const x = ((column + 0.5) / THREAT_COLUMNS - 0.5) * PITCH_LENGTH;
    const y = ((row + 0.5) / THREAT_ROWS - 0.5) * PITCH_WIDTH;
    const away = GOAL_LINE - x;
    return { weight: away < 32 ? Math.sqrt(threat) : 0, xg: 0.03 + 0.62 * shotChance(x, y) };
  }),
).filter(({ weight }) => weight > 0);

const WEIGHTS = FIELDS.map(({ weight }) => weight);
const TOTAL = WEIGHTS.reduce((sum, weight) => sum + weight, 0);

/** Average chance of a goal from one shot. Rates are divided by it, so totals are exact. */
export const MEAN_XG = FIELDS.reduce((sum, { weight, xg }) => sum + weight * xg, 0) / TOTAL;

/** Quality of the next chance, 0-1. */
export function drawChance(rng: Rng): number {
  return FIELDS[rng.weighted(WEIGHTS)]?.xg ?? MEAN_XG;
}
