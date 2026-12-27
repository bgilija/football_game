import { clamp, length } from '../dmath.ts';
import { topSpeed } from '../match/attributes.ts';
import { GOAL_LINE } from '../physics/index.ts';
import { distance, type Player } from './player.ts';

interface Runner {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export interface Task {
  readonly x: number;
  readonly y: number;
  readonly effort: number;
}

/** Runs to where the attacker is going, shoulder to shoulder and on the side of the goal. */
export function press(defender: Player, attacker: Runner): Task {
  const away = distance(attacker, defender);
  const lead = clamp(away / topSpeed(defender.skill), 0, 0.7);
  const goalSide = clamp(away * 0.25, 0.3, 1.5);
  const gx = GOAL_LINE - attacker.x;
  const toGoal = Math.max(0.5, length(gx, attacker.y));
  // He runs beside the attacker, not through his back.
  const beside = defender.y >= attacker.y ? 1 : -1;
  const behind = defender.x < attacker.x + 0.5 ? 1.4 : 0.3;
  return {
    x:
      attacker.x +
      attacker.vx * lead +
      (gx / toGoal) * goalSide +
      (attacker.y / toGoal) * beside * behind,
    y:
      attacker.y +
      attacker.vy * lead -
      (attacker.y / toGoal) * goalSide +
      (gx / toGoal) * beside * behind,
    effort: 1,
  };
}

/**
 * The last men do not dive in. They run back between the ball and the goal and slow the
 * attack down until it is near enough that a shot has to be stopped.
 */
export function holdUp(attacker: Runner, gap: number): Task {
  const gx = GOAL_LINE - attacker.x;
  const toGoal = Math.max(0.5, length(gx, attacker.y));
  const ahead = Math.min(gap, toGoal * 0.6);
  return {
    x: attacker.x + attacker.vx * 0.45 + (gx / toGoal) * ahead,
    y: attacker.y + attacker.vy * 0.45 - (attacker.y / toGoal) * ahead,
    effort: 1,
  };
}

/** Between an attacker and the goal, close enough to reach a pass to him. */
export function mark(attacker: Runner, tight: number): Task {
  const gx = GOAL_LINE - attacker.x;
  const toGoal = Math.max(0.5, length(gx, attacker.y));
  return {
    x: Math.min(GOAL_LINE - 1.5, attacker.x + attacker.vx * 0.25 + (gx / toGoal) * tight),
    y: attacker.y + attacker.vy * 0.25 - (attacker.y / toGoal) * tight,
    effort: 0.9,
  };
}

/**
 * Jobs for a whole defence: the nearest man presses the ball, the second covers behind
 * him, the others mark the most dangerous free opponents and keep the line together.
 */
export function assignDefence(
  defenders: readonly Player[],
  attackers: readonly Player[],
  carrier: Runner,
  carrierId: number | null,
): Map<number, Task> {
  const tasks = new Map<number, Task>();
  const free = defenders.filter((d) => !d.inWall && d.offBalance === 0);
  // A man between the ball and the goal is worth more than one who has to chase back.
  const cost = (d: Player): number => distance(d, carrier) + (d.x < carrier.x - 0.5 ? 2.5 : 0);
  const byBall = [...free].sort((a, b) => cost(a) - cost(b));
  const [presser, cover] = byBall;
  const behindBall = free.filter((d) => d.x > carrier.x + 0.5).length;
  const far = length(GOAL_LINE - carrier.x, carrier.y) > 15;
  if (presser) {
    const last = behindBall <= 2 && far && presser.x > carrier.x + 0.5;
    tasks.set(presser.id, last ? holdUp(carrier, 2.4) : press(presser, carrier));
  }
  const rest = byBall.slice(1);

  const others = attackers.filter(({ id }) => id !== carrierId);
  const threats = others
    .map((attacker) => ({ attacker, danger: attacker.x - 0.35 * Math.abs(attacker.y) }))
    .sort((a, b) => b.danger - a.danger);

  // With enough men behind the ball one of them covers; otherwise covering comes first anyway.
  if (cover && (rest.length > threats.length || threats.length === 0 || rest.length === 1)) {
    const gx = GOAL_LINE - carrier.x;
    const toGoal = Math.max(1, length(gx, carrier.y));
    const back = clamp(toGoal * 0.3, 2.5, 6);
    tasks.set(cover.id, {
      x: carrier.x + carrier.vx * 0.4 + (gx / toGoal) * back,
      y: carrier.y + carrier.vy * 0.4 - (carrier.y / toGoal) * back,
      effort: 1,
    });
  }
  for (const { attacker } of threats) {
    let best: Player | null = null;
    for (const d of rest) {
      if (tasks.has(d.id)) continue;
      if (!best || distance(d, attacker) < distance(best, attacker)) best = d;
    }
    if (!best) break;
    const tight = clamp(distance(attacker, carrier) * 0.09, 0.9, 2.6);
    const task = mark(attacker, tight);
    // Nobody follows an attacker up the pitch while the ball is on its way to the goal.
    const deepest = Math.min(GOAL_LINE - 4, carrier.x + 4 + Math.max(0, carrier.vx) * 0.6);
    tasks.set(best.id, { ...task, x: Math.max(task.x, deepest) });
  }
  // Nobody left to mark: hold the line, shifted towards the ball.
  const line = Math.min(GOAL_LINE - 6, carrier.x + 9);
  for (const d of rest) {
    if (tasks.has(d.id)) continue;
    tasks.set(d.id, { x: line, y: clamp(d.homeY * 0.6 + carrier.y * 0.4, -20, 20), effort: 0.7 });
  }
  return tasks;
}
