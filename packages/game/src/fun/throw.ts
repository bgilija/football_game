import { FASTEST, MOST_ANGLE, SLOWEST, type Throw } from '@pk/core';

export interface Sample {
  readonly x: number;
  readonly y: number;
  readonly time: number;
}

/** Milliseconds of the swing that count, and pixels that it has to go up at least. */
const SWING_MS = 220;
const LEAST_SWING = 40;

/**
 * Turns the way of a finger into a throw. Its speed is the speed of the ball, its direction the
 * angle, and a way that bends gives spin to the same side.
 */
export function throwFrom(samples: readonly Sample[], from: number): Throw | null {
  const last = samples.at(-1);
  if (!last) return null;
  const swing = samples.filter(({ time }) => last.time - time <= SWING_MS);
  const [first] = swing;
  if (!first) return null;
  const up = first.y - last.y;
  const time = Math.max(30, last.time - first.time);
  if (up < LEAST_SWING) return null;
  const side = last.x - first.x;
  const middle = swing[Math.floor(swing.length / 2)] ?? last;
  // How far the middle of the way lies beside the straight line between its ends.
  const straight = first.x + (side * (first.y - middle.y)) / up;
  const bend = swing.length < 4 ? 0 : (straight - middle.x) / up;
  return {
    x: from,
    angle: Math.max(-MOST_ANGLE, Math.min(MOST_ANGLE, (side / up) * 0.12)),
    speed: Math.max(SLOWEST, Math.min(FASTEST, 4.2 + (up / time) * 3.4)),
    spin: Math.max(-1, Math.min(1, bend * 7)),
  };
}
