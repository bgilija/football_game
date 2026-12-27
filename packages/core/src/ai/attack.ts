import { clamp, length } from '../dmath.ts';
import { GOAL_LINE, PITCH_WIDTH } from '../physics/index.ts';
import type { Rng } from '../rng.ts';
import { offsideLine, passChance } from './passing.ts';
import { distance, type Player } from './player.ts';
import { shotChance, threatAt } from './threat.ts';

export interface Situation {
  readonly attackers: readonly Player[];
  readonly defenders: readonly Player[];
  readonly keeper: { readonly x: number; readonly y: number };
  readonly ball: { readonly x: number; readonly y: number };
}

export type BallAction =
  | { readonly type: 'shoot'; readonly score: number }
  | {
      readonly type: 'pass';
      readonly to: number;
      readonly x: number;
      readonly y: number;
      readonly score: number;
    }
  | { readonly type: 'dribble'; readonly x: number; readonly y: number; readonly score: number };

/** What the other side gains from winning the ball, plus the lost attack. */
const LOSS = 0.02;

/** Share of the shots from here that nobody blocks. */
function openLane(from: Player, defenders: readonly Player[]): number {
  let open = 1;
  for (const d of defenders) {
    const ahead = d.x - from.x;
    if (ahead < 0.3) continue;
    // Width of the lane to the goal at his distance.
    const share = ahead / Math.max(0.5, GOAL_LINE - from.x);
    if (share > 1) continue;
    const middle = from.y * (1 - share);
    const off = Math.abs(d.y - middle);
    open *= 1 - 0.55 * clamp(1.3 - off / (0.8 + 2.2 * share), 0, 1);
  }
  return open;
}

/** Pressure from the nearest opponent, 0-1. */
export function pressureOn(player: Player, opponents: readonly Player[]): number {
  let nearest = Infinity;
  for (const o of opponents)
    if (o.offBalance < 40) nearest = Math.min(nearest, distance(o, player));
  return clamp(1 - (nearest - 1) / 2.5, 0, 1);
}

/** All sensible things to do with the ball, best first. */
export function rateActions(owner: Player, view: Situation): BallAction[] {
  const { defenders, attackers, keeper } = view;
  const pressure = pressureOn(owner, defenders);
  const actions: BallAction[] = [];

  const chance = shotChance(owner.x, owner.y) * openLane(owner, defenders) * (1 - 0.35 * pressure);
  // A blocked shot still often brings a rebound or a corner, so it costs little.
  actions.push({ type: 'shoot', score: chance - (1 - chance) * LOSS * 0.5 });

  const line = Math.max(offsideLine(defenders, keeper.x), owner.x);
  for (const mate of attackers) {
    if (mate.id === owner.id || mate.offBalance > 0) continue;
    if (mate.x > line + 0.1) continue;
    // Into his run rather than at his feet.
    const seconds = distance(owner, mate) / 13;
    const x = Math.min(GOAL_LINE - 1.5, mate.x + mate.vx * seconds * 0.8);
    const y = clamp(mate.y + mate.vy * seconds * 0.8, -PITCH_WIDTH / 2 + 1, PITCH_WIDTH / 2 - 1);
    const reached = passChance(owner, { x, y }, defenders);
    const free = 1 - 0.5 * pressureOn(mate, defenders);
    const value = threatAt(x, y) * free + 0.35 * shotChance(x, y) * free;
    actions.push({
      type: 'pass',
      to: mate.id,
      x,
      y,
      score: reached * value - (1 - reached) * LOSS,
    });
  }

  for (const [ahead, side] of DRIBBLES) {
    const away = Math.max(1, length(GOAL_LINE - owner.x, owner.y));
    const gx = (GOAL_LINE - owner.x) / away;
    const gy = -owner.y / away;
    const x = owner.x + (gx * ahead - gy * side) * 5;
    const y = owner.y + (gy * ahead + gx * side) * 5;
    if (Math.abs(y) > PITCH_WIDTH / 2 - 1 || x > GOAL_LINE - 1) continue;
    let kept = 1 - 0.3 * pressure;
    for (const d of defenders) {
      if (d.offBalance > 30) continue;
      const gap = length(d.x + d.vx * 0.3 - x, d.y + d.vy * 0.3 - y);
      kept *= 1 - 0.75 * clamp(1 - gap / 4, 0, 1);
    }
    const near = length(keeper.x - x, keeper.y - y);
    kept *= 1 - 0.6 * clamp(1 - near / 3, 0, 1);
    const value = threatAt(x, y) + 0.12 * shotChance(x, y);
    actions.push({ type: 'dribble', x, y, score: kept * value - (1 - kept) * LOSS });
  }
  return actions.sort((a, b) => b.score - a.score);
}

const DRIBBLES = [
  [1, 0],
  [0.7, 0.7],
  [0.7, -0.7],
  [0.1, 1],
  [0.1, -1],
] as const;

/** The best action, or sometimes the second best for a weaker player. */
export function chooseAction(owner: Player, view: Situation, luck: Rng): BallAction {
  const [first, second] = rateActions(owner, view);
  if (!first) throw new Error('no action to choose from');
  const slip = second && luck.chance((100 - owner.skill) / 700);
  return slip ? second : first;
}

const AROUND = [
  [0, 0],
  [5, 0],
  [-4, 0],
  [2, 5],
  [2, -5],
  [-3, 5],
  [-3, -5],
  [8, 3],
  [8, -3],
] as const;

/**
 * Where a teammate without the ball should go: near his place in the formation, open for
 * a pass, dangerous, onside, and not where somebody else already is.
 */
export function supportPosition(
  player: Player,
  owner: Player,
  view: Situation,
): { x: number; y: number; effort: number } {
  const { attackers, defenders, keeper, ball } = view;
  const line = Math.max(offsideLine(defenders, keeper.x), ball.x);
  // Keeps up with a running attack instead of following it.
  const homeX = ball.x + player.homeX + clamp(owner.vx, 0, 8) * 0.9;
  const homeY = clamp(ball.y * 0.35 + player.homeY, -PITCH_WIDTH / 2 + 2, PITCH_WIDTH / 2 - 2);
  let best = { x: homeX, y: homeY };
  let bestScore = -Infinity;
  for (const [dx, dy] of AROUND) {
    const x = clamp(homeX + dx, -GOAL_LINE + 2, Math.min(line - 0.6, GOAL_LINE - 3));
    const y = clamp(homeY + dy, -PITCH_WIDTH / 2 + 1.5, PITCH_WIDTH / 2 - 1.5);
    let score =
      passChance(owner, { x, y }, defenders) * (0.03 + threatAt(x, y) + 0.2 * shotChance(x, y));
    for (const mate of attackers) {
      if (mate.id === player.id) continue;
      const at = mate.id === owner.id ? mate : { x: mate.targetX, y: mate.targetY };
      score -= 0.05 * clamp(1 - length(at.x - x, at.y - y) / 7, 0, 1);
    }
    // Far runs cost time, and changing his mind all the time helps nobody.
    score -= 0.0012 * length(player.x - x, player.y - y);
    score -= 0.0008 * length(player.targetX - x, player.targetY - y);
    if (score > bestScore) {
      bestScore = score;
      best = { x, y };
    }
  }
  const far = length(best.x - player.x, best.y - player.y);
  const least = clamp(owner.vx / 9, 0.45, 1);
  return { ...best, effort: clamp(0.45 + far / 12, least, 1) };
}
