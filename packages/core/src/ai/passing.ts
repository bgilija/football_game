import { clamp, cos, exp, length, sin } from '../dmath.ts';
import { topSpeed } from '../match/attributes.ts';
import {
  BALL_RADIUS,
  createBall,
  kick,
  stepBall,
  SURFACES,
  type BallWorld,
} from '../physics/index.ts';
import type { Player } from './player.ts';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Speed for a ground pass that arrives firmly but can be controlled, m/s. */
export function groundPassSpeed(metres: number): number {
  return clamp(7.5 + 0.5 * metres, 8, 23);
}

/** Average speed of such a pass on its way. */
const PASS_PACE = 0.76;

/**
 * Chance that a ground pass reaches a point: every opponent races the ball to the
 * nearest place on its path.
 */
export function passChance(from: Point, to: Point, opponents: readonly Player[]): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const metres = length(dx, dy);
  if (metres < 1) return 0;
  const pace = groundPassSpeed(metres) * PASS_PACE;
  let chance = 1;
  for (const opponent of opponents) {
    if (opponent.offBalance > 60) continue;
    // Looks a moment ahead, because he is already moving.
    const ox = opponent.x + opponent.vx * 0.25 - from.x;
    const oy = opponent.y + opponent.vy * 0.25 - from.y;
    const along = clamp((ox * dx + oy * dy) / (metres * metres), 0.04, 1);
    const gap = length(ox - along * dx, oy - along * dy);
    const ball = (along * metres) / pace;
    const man = Math.max(0, gap - 0.9) / (topSpeed(opponent.skill) * 0.85) + 0.22;
    chance *= 1 / (1 + exp((ball - man) / 0.13));
  }
  return chance;
}

const STILL_AIR: BallWorld = {
  surface: SURFACES.dry,
  windX: 0,
  windY: 0,
  curlGain: 1,
  bodies: [],
};

/** Metres that a kick flies before it comes down to a height. */
function carry(speed: number, elevation: number, height: number): number {
  const ball = createBall();
  kick(ball, [speed * cos(elevation), 0, speed * sin(elevation)]);
  for (let step = 0; step < 600; step++) {
    stepBall(ball, STILL_AIR);
    if (ball.vz <= 0 && ball.z <= height + 0.05) break;
    if (ball.grounded) break;
  }
  return ball.x;
}

/** Velocity of a high ball from the ground that comes down to `height` at a point. */
export function loftedKick(
  from: Point,
  to: Point,
  height: number,
  elevation: number,
): [number, number, number] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const metres = Math.max(3, length(dx, dy));
  const c = cos(elevation);
  const s = sin(elevation);
  const drop = Math.max(0.5, metres * (s / c) - (height - BALL_RADIUS));
  // A first guess without air, then corrected by trying it, as a player does in training.
  let speed = Math.sqrt((9.81 * metres * metres) / (2 * c * c * drop));
  for (let round = 0; round < 4; round++) {
    const reached = carry(speed, elevation, height);
    speed *= Math.sqrt(metres / Math.max(1, reached));
  }
  return [(speed * c * dx) / metres, (speed * c * dy) / metres, speed * s];
}

/** Players of one side who may not receive a pass played now. */
export function offsidePlayers(
  passer: Point,
  attackers: readonly Player[],
  defenders: readonly Player[],
  keeperX: number,
): number[] {
  const line = Math.max(offsideLine(defenders, keeperX), passer.x, 0);
  return attackers.filter((player) => player.x > line + 0.1).map(({ id }) => id);
}

/** Position of the second last opponent, counting the keeper. */
export function offsideLine(defenders: readonly Player[], keeperX: number): number {
  let last = keeperX;
  let second = -Infinity;
  for (const { x } of defenders) {
    if (x > last) {
      second = last;
      last = x;
    } else if (x > second) second = x;
  }
  return second;
}
