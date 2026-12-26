import { STEP_SECONDS } from '../clock.ts';
import { clamp, length } from '../dmath.ts';
import { acceleration, topSpeed } from '../match/attributes.ts';
import { GOAL_LINE } from '../physics/index.ts';

/** Plain data. An opponent outside the goal. */
export interface Defender {
  x: number;
  y: number;
  /** Feet above the grass during a jump. */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  readonly skill: number;
  /** A member of a free kick wall, who stays put and may jump. */
  readonly inWall: boolean;
  /** Steps until the next decision. */
  decideIn: number;
  /** Steps during which he cannot act, after a feint or a missed tackle. */
  offBalance: number;
  /** Steps until he may try another tackle. */
  tackleIn: number;
  /** Steps until he jumps, or -1. */
  jumpIn: number;
  targetX: number;
  targetY: number;
}

export function createDefender(x: number, y: number, skill: number, inWall = false): Defender {
  return {
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    skill,
    inWall,
    decideIn: 0,
    offBalance: 0,
    tackleIn: 0,
    jumpIn: -1,
    targetX: x,
    targetY: y,
  };
}

interface Runner {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

/** Runs to where the attacker is going, staying on the side of the goal if he can. */
export function chase(defender: Defender, attacker: Runner): void {
  if (defender.decideIn-- <= 0) {
    defender.decideIn = Math.round((0.35 - 0.002 * defender.skill) / STEP_SECONDS);
    const away = length(attacker.x - defender.x, attacker.y - defender.y);
    const lead = clamp(away / topSpeed(defender.skill), 0, 0.7);
    // Aim slightly goal side of him, more so while there is still some distance.
    const goalSide = clamp(away * 0.25, 0.3, 1.5);
    const gx = GOAL_LINE - attacker.x;
    const toGoal = length(gx, attacker.y);
    defender.targetX = attacker.x + attacker.vx * lead + (gx / toGoal) * goalSide;
    defender.targetY = attacker.y + attacker.vy * lead - (attacker.y / toGoal) * goalSide;
    // He runs shoulder to shoulder, not through the attacker's back.
    const beside = defender.y >= attacker.y ? 1 : -1;
    defender.targetX += (attacker.y / toGoal) * beside * 0.95;
    defender.targetY += (gx / toGoal) * beside * 0.95;
  }
  const dx = defender.targetX - defender.x;
  const dy = defender.targetY - defender.y;
  const distance = length(dx, dy);
  const speed =
    defender.offBalance > 0 ? 0 : Math.min(topSpeed(defender.skill), Math.max(1, distance * 5));
  steer(
    defender,
    distance > 0.01 ? (dx / distance) * speed : 0,
    distance > 0.01 ? (dy / distance) * speed : 0,
    acceleration(defender.skill) * (defender.offBalance > 0 ? 0.8 : 1),
  );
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

/** One step of a wall member: waits for the kick, then jumps. */
export function jump(defender: Defender): void {
  if (defender.jumpIn > 0) defender.jumpIn--;
  else if (defender.jumpIn === 0) {
    defender.jumpIn = -1;
    defender.vz = 2.7;
  }
  if (defender.vz !== 0 || defender.z > 0) {
    defender.vz -= 9.81 * STEP_SECONDS;
    defender.z += defender.vz * STEP_SECONDS;
    if (defender.z <= 0) defender.z = defender.vz = 0;
  }
}
