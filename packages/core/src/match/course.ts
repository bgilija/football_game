import { atan2, clamp, cos, length, PI, sin } from '../dmath.ts';
import { BAR_Z, GOAL_LINE, POST_Y } from '../physics/index.ts';
import type { Rng } from '../rng.ts';
import { speedWithBall, topSpeed } from './attributes.ts';

/** Exercises without opponents. They use the same ball, legs and thumb as a match. */
export type CourseKind = 'targets' | 'slalom' | 'gates';

/** A gate between two cones, or a target that hangs in the goal. */
export interface Mark {
  readonly x: number;
  readonly y: number;
  /** Height of the middle of a target, 0 for a gate. */
  readonly z: number;
  /** Half the width and height of a target. */
  readonly halfY?: number;
  readonly halfZ?: number;
  /** Direction in which a gate has to be passed. */
  readonly heading: number;
  state: 'waiting' | 'good' | 'bad';
}

export interface Course {
  readonly marks: Mark[];
  /** How well it was done, 0-1. */
  quality: number;
}

/** Half of the opening between two cones, metres. */
export const GATE_HALF = 1.2;
/** Distance from the edge of a target at which a shot is worth nothing. */
const TARGET_REACH = 2.5;
/** What a shot into the target is worth at least. The rest depends on how near the corner it is. */
const TARGET_HIT = 0.75;

/** The part of the goal that has to be hit: a half, or its lower or upper quarter. */
export interface TargetZone {
  /** 1 for the left half as the shooter sees it. */
  readonly side: -1 | 1;
  readonly height: 'all' | 'low' | 'high';
}
const SLALOM_GATES = 5;
const SLALOM_STEP = 5.5;

/** Where the ball lies at the start: distance from the goal line, and to the left. */
export function coursePlace(kind: CourseKind, rng: Rng): { distance: number; side: number } {
  switch (kind) {
    case 'targets':
      return { distance: rng.range(16.5, 20), side: rng.range(-6, 6) };
    case 'slalom':
      return { distance: 39, side: rng.range(-4, 4) };
    case 'gates':
      // Too far from the goal for a kick to count as a shot.
      return { distance: 41, side: rng.range(-6, 6) };
  }
}

export function createCourse(
  kind: CourseKind,
  ball: { readonly x: number; readonly y: number },
  rng: Rng,
  zone?: TargetZone,
): Course {
  const mark = (x: number, y: number, z = 0, heading = 0): Mark => ({
    x,
    y,
    z,
    heading,
    state: 'waiting',
  });
  switch (kind) {
    case 'targets': {
      const { side, height } = zone ?? {
        side: rng.pick([-1, 1] as const),
        height: rng.pick(['low', 'high'] as const),
      };
      const halfZ = height === 'all' ? BAR_Z / 2 : BAR_Z / 4;
      const z = height === 'high' ? BAR_Z - halfZ : halfZ;
      const target = { ...mark(GOAL_LINE, (side * POST_Y) / 2, z), halfY: POST_Y / 2, halfZ };
      return { marks: [target], quality: 0 };
    }
    case 'slalom': {
      const first = rng.pick([-1, 1]);
      const marks = Array.from({ length: SLALOM_GATES }, (_, i) =>
        mark(
          ball.x + 6 + i * SLALOM_STEP,
          ball.y + first * (i % 2 === 0 ? 1 : -1) * rng.range(2.8, 4.2),
        ),
      );
      return { marks, quality: 0 };
    }
    case 'gates': {
      const angle = (rng.range(-38, 38) * PI) / 180;
      const metres = rng.range(12, 19);
      const x = ball.x + cos(angle) * metres;
      const y = ball.y + sin(angle) * metres;
      return { marks: [mark(x, y, 0, atan2(y - ball.y, x - ball.x))], quality: 0 };
    }
  }
}

/** Side distance from the middle of a gate when something has just gone past it, or null. */
export function passedGate(
  mark: Mark,
  before: { readonly x: number; readonly y: number },
  after: { readonly x: number; readonly y: number },
): number | null {
  const [dx, dy] = [cos(mark.heading), sin(mark.heading)];
  const along = (point: { readonly x: number; readonly y: number }): number =>
    (point.x - mark.x) * dx + (point.y - mark.y) * dy;
  if (along(before) >= 0 || along(after) < 0) return null;
  return Math.abs((after.y - mark.y) * dx - (after.x - mark.x) * dy);
}

/** Metres between a ball in the goal and the nearest edge of a target, 0 inside it. */
export function besideTarget(
  { y, z, halfY = 0, halfZ = 0 }: Mark,
  atY: number,
  atZ: number,
): number {
  return length(Math.max(0, Math.abs(atY - y) - halfY), Math.max(0, Math.abs(atZ - z) - halfZ));
}

/** Every hit counts, one near the post more. A shot that just misses is still worth something. */
export function targetQuality(mark: Mark, y: number, z: number): number {
  const away = besideTarget(mark, y, z);
  if (away > 0) return 0.6 * clamp(1 - away / TARGET_REACH, 0, 1);
  return TARGET_HIT + (1 - TARGET_HIT) * clamp(Math.abs(y) / (POST_Y - 0.4), 0, 1);
}

/** A pass has to arrive with a pace that a teammate can control. */
export function passQuality(speed: number): number {
  const wrong = speed < 5 ? (5 - speed) / 5 : speed > 11 ? (speed - 11) / 11 : 0;
  return clamp(1 - wrong, 0.5, 1);
}

/** Attributes of the runner whose time is the measure in a slalom. */
const PACEMAKER = 55;

/** Gates that were hit, and how quickly compared with an average runner. */
export function slalomQuality(course: Course, seconds: number): number {
  const good = course.marks.filter(({ state }) => state === 'good').length;
  const metres = 6 + (SLALOM_GATES - 1) * length(SLALOM_STEP, 5);
  const usual = metres / (topSpeed(PACEMAKER) * speedWithBall(PACEMAKER));
  return (good / course.marks.length) * clamp((usual * 1.15) / Math.max(0.1, seconds), 0.55, 1);
}
