import { clamp, exp, length } from '../dmath.ts';
import { GOAL_LINE, PITCH_LENGTH, PITCH_WIDTH } from '../physics/index.ts';

/** Rough chance that a shot from here at the goal at +x goes in, without defenders. */
export function shotChance(x: number, y: number): number {
  const ahead = GOAL_LINE - x;
  if (ahead <= 0) return 0;
  const away = length(ahead, y);
  // From the side the goal looks narrower.
  const width = clamp((ahead / away) * 1.15, 0, 1);
  return 0.95 * exp(-Math.max(0, away - 2) / 7.5) * width * width;
}

export const THREAT_COLUMNS = 12;
export const THREAT_ROWS = 8;

/**
 * Expected threat: the chance that an attack with the ball in this cell ends in a goal.
 * Columns run from the own goal to the attacked one, rows across the pitch. The match
 * simulation (M4) uses the same map.
 */
export const THREAT: readonly (readonly number[])[] = Array.from(
  { length: THREAT_COLUMNS },
  (_, column) =>
    Array.from({ length: THREAT_ROWS }, (_, row) => {
      const x = ((column + 0.5) / THREAT_COLUMNS - 0.5) * PITCH_LENGTH;
      const y = ((row + 0.5) / THREAT_ROWS - 0.5) * PITCH_WIDTH;
      const progress = (column + 0.5) / THREAT_COLUMNS;
      const central = 1 - 0.35 * Math.abs(y / (PITCH_WIDTH / 2));
      return Math.min(
        0.6,
        0.004 + 0.075 * progress * progress * progress * central + 0.8 * shotChance(x, y),
      );
    }),
);

/** Threat at any point, blended between the four nearest cells. */
export function threatAt(x: number, y: number): number {
  const u = clamp((x / PITCH_LENGTH + 0.5) * THREAT_COLUMNS - 0.5, 0, THREAT_COLUMNS - 1);
  const v = clamp((y / PITCH_WIDTH + 0.5) * THREAT_ROWS - 0.5, 0, THREAT_ROWS - 1);
  const column = Math.min(THREAT_COLUMNS - 2, Math.floor(u));
  const row = Math.min(THREAT_ROWS - 2, Math.floor(v));
  const cell = (c: number, r: number): number => THREAT[c]?.[r] ?? 0;
  const a = u - column;
  const b = v - row;
  return (
    (cell(column, row) * (1 - b) + cell(column, row + 1) * b) * (1 - a) +
    (cell(column + 1, row) * (1 - b) + cell(column + 1, row + 1) * b) * a
  );
}
