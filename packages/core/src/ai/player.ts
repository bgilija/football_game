import { STEP_SECONDS } from '../clock.ts';
import { clamp, length, PI } from '../dmath.ts';

export type Side = 'attack' | 'defence';
export type Role = 'centreBack' | 'fullBack' | 'midfielder' | 'winger' | 'striker';

/** Plain data. Everybody except the goalkeeper; the played person has id 0. */
export interface Player {
  readonly id: number;
  readonly side: Side;
  readonly role: Role;
  /** 1-100. The played person uses the attributes of the setup instead. */
  readonly skill: number;
  x: number;
  y: number;
  /** Feet above the grass during a jump. */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: number;
  /** Place in the formation, relative to where the ball started. */
  readonly homeX: number;
  readonly homeY: number;
  /** A member of a free kick wall, who stays put and may jump. */
  readonly inWall: boolean;
  /** Steps until the next decision. */
  decideIn: number;
  /** Steps during which he cannot act, after a feint or a missed tackle. */
  offBalance: number;
  /** Steps until he may try another tackle. */
  tackleIn: number;
  /** Steps until he may touch a loose ball again. */
  touchIn: number;
  /** Steps left of a slide. */
  sliding: number;
  /** Steps until he jumps, or -1. */
  jumpIn: number;
  /** Where he is running to, and how hard, 0-1. */
  targetX: number;
  targetY: number;
  effort: number;
}

export function createPlayer(
  id: number,
  side: Side,
  role: Role,
  skill: number,
  x: number,
  y: number,
  home: { readonly x: number; readonly y: number } = { x: 0, y: 0 },
  inWall = false,
): Player {
  return {
    id,
    side,
    role,
    skill,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: side === 'attack' ? 0 : PI,
    homeX: home.x,
    homeY: home.y,
    inWall,
    decideIn: 0,
    offBalance: 0,
    tackleIn: 0,
    touchIn: 0,
    sliding: 0,
    jumpIn: -1,
    targetX: x,
    targetY: y,
    effort: 0,
  };
}

export function distance(
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
): number {
  return length(a.x - b.x, a.y - b.y);
}

/** Changes a velocity towards the wanted one with limited acceleration, then moves. */
export function steer(
  mover: { x: number; y: number; vx: number; vy: number },
  wantX: number,
  wantY: number,
  limit: number,
): void {
  const dx = wantX - mover.vx;
  const dy = wantY - mover.vy;
  const change = length(dx, dy);
  const most = limit * STEP_SECONDS;
  const share = change > most ? most / change : 1;
  mover.vx += dx * share;
  mover.vy += dy * share;
  mover.x += mover.vx * STEP_SECONDS;
  mover.y += mover.vy * STEP_SECONDS;
}

/** Turns by the shorter way, at most `most` radians. */
export function turnTowards(from: number, to: number, most: number): number {
  let difference = to - from;
  if (difference > PI) difference -= 2 * PI;
  if (difference < -PI) difference += 2 * PI;
  const next = from + clamp(difference, -most, most);
  return next > PI ? next - 2 * PI : next <= -PI ? next + 2 * PI : next;
}

/** Steps between two decisions: better players look up more often. */
export function thinkingSteps(skill: number): number {
  return Math.round((0.35 - 0.002 * skill) / STEP_SECONDS);
}

/** One step of a wall member: waits for the kick, then jumps. */
export function jump(player: Player): void {
  if (player.jumpIn > 0) player.jumpIn--;
  else if (player.jumpIn === 0) {
    player.jumpIn = -1;
    player.vz = 2.2;
  }
  if (player.vz !== 0 || player.z > 0) {
    player.vz -= 9.81 * STEP_SECONDS;
    player.z += player.vz * STEP_SECONDS;
    if (player.z <= 0) player.z = player.vz = 0;
  }
}
