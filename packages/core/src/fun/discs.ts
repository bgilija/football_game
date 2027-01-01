import { STEP_SECONDS } from '../clock.ts';
import { length } from '../dmath.ts';

/** A round thing on a flat ground. */
export interface Disc {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export const discSpeed = (disc: Disc): number => length(disc.vx, disc.vy);

/** Moves a disc by one step and slows it down by `drag` metres per second, each second. */
export function roll(disc: Disc, drag: number): void {
  const speed = discSpeed(disc);
  const left = Math.max(0, speed - drag * STEP_SECONDS);
  const share = speed === 0 ? 0 : left / speed;
  disc.vx *= share;
  disc.vy *= share;
  disc.x += disc.vx * STEP_SECONDS;
  disc.y += disc.vy * STEP_SECONDS;
}

/** Two discs that touch: speed goes over along the line between them, by their weights. */
export function knock(
  a: Disc,
  b: Disc,
  reach: number,
  bounce: number,
  massA = 1,
  massB = 1,
): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const away = length(dx, dy);
  if (away >= reach || away === 0) return 0;
  const [nx, ny] = [dx / away, dy / away];
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const push = ((1 + bounce) * closing) / (1 / massA + 1 / massB);
  a.vx -= (push / massA) * nx;
  a.vy -= (push / massA) * ny;
  b.vx += (push / massB) * nx;
  b.vy += (push / massB) * ny;
  return closing;
}

/** Discs that overlap are moved apart, so that nothing sticks together. */
export function separate(a: Disc, b: Disc, reach: number): void {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const away = length(dx, dy);
  if (away >= reach || away === 0) return;
  const half = (reach - away) / 2 / away;
  a.x -= dx * half;
  a.y -= dy * half;
  b.x += dx * half;
  b.y += dy * half;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A disc that hits a box bounces off its nearest side or corner. Returns how hard. */
export function bounceOff(disc: Disc, radius: number, box: Box, bounce: number): number {
  const px = Math.min(box.x + box.w, Math.max(box.x, disc.x));
  const py = Math.min(box.y + box.h, Math.max(box.y, disc.y));
  let [dx, dy] = [disc.x - px, disc.y - py];
  let away = length(dx, dy);
  if (away >= radius) return 0;
  if (away === 0) {
    // Inside the box: out by the way it came.
    [dx, dy] = [-disc.vx, -disc.vy];
    away = length(dx, dy);
    if (away === 0) return 0;
  }
  const [nx, ny] = [dx / away, dy / away];
  disc.x = px + nx * radius;
  disc.y = py + ny * radius;
  const into = -(disc.vx * nx + disc.vy * ny);
  if (into <= 0) return 0;
  disc.vx += (1 + bounce) * into * nx;
  disc.vy += (1 + bounce) * into * ny;
  return into;
}

/** A direction and a strength, as a finger draws them. */
export interface Aim {
  /** Radians. */
  readonly angle: number;
  /** 0-1 */
  readonly power: number;
}
