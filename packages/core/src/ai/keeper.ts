import { STEP_SECONDS } from '../clock.ts';
import { clamp, exp, length } from '../dmath.ts';
import {
  BALL_RADIUS,
  BAR_Z,
  copyBall,
  GOAL_LINE,
  POST_Y,
  stepBall,
  type Ball,
  type BallWorld,
} from '../physics/index.ts';
import type { Rng } from '../rng.ts';

export type KeeperMode = 'ready' | 'dive' | 'hold' | 'down';

/** Where and when the keeper expects to meet the ball. */
export interface SavePlan {
  readonly y: number;
  readonly z: number;
  /** Distance the hands have to cover. */
  readonly distance: number;
  /** How far they get by then. */
  readonly reach: number;
  readonly saves: boolean;
}

/** Plain data. The keeper defends the goal at +x. */
export interface Keeper {
  x: number;
  y: number;
  vx: number;
  vy: number;
  readonly skill: number;
  mode: KeeperMode;
  /** Steps until the next look at the situation. */
  decideIn: number;
  /** Chosen distance from the goal line. */
  out: number;
  /** Steps since the shot, or since its last deflection. */
  shotAge: number;
  /** Penalties: the side picked in advance, -1 right, 0 middle, 1 left. */
  guess: -1 | 0 | 1 | null;
  /** Seconds the start of the flight is hidden from him, for example by a wall. */
  blindFor: number;
  /** Metres he stands to one side of the ideal place, because a wall covers the other. */
  shade: number;
  plan: SavePlan | null;
  /** The ball has passed or been handled, so this shot is settled. */
  settled: boolean;
  /** Displacement of the body in a dive, for drawing and for second saves. */
  leanY: number;
  leanZ: number;
  /** Steps left on the ground. */
  downFor: number;
}

const BODY_REACH = 0.85;
/** Height the hands start from. */
const HANDS = 1;
const GUESS_DELAY = 0.08;
/** However much time there is, nobody dives further than this without extra steps. */
const LONGEST_DIVE = 3.65;

export function reactionSeconds(skill: number): number {
  return 0.3 - 0.0012 * skill;
}

export function diveSpeed(skill: number): number {
  return 3.2 + 0.016 * skill;
}

export function saveChance(distance: number, reach: number): number {
  return 0.92 / (1 + exp((distance - reach) / 0.18));
}

export function createKeeper(skill: number, out = 0.6): Keeper {
  return {
    x: GOAL_LINE - out,
    y: 0,
    vx: 0,
    vy: 0,
    skill,
    mode: 'ready',
    decideIn: 0,
    out,
    shotAge: 0,
    guess: null,
    blindFor: 0,
    shade: 0,
    plan: null,
    settled: false,
    leanY: 0,
    leanZ: 0,
    downFor: 0,
  };
}

/** Point on the bisector of the angle between the posts, `out` metres off the line. */
export function bisectorPoint(ballX: number, ballY: number, out: number): { x: number; y: number } {
  const ahead = Math.max(0.5, GOAL_LINE - ballX);
  const left = length(ahead, POST_Y - ballY);
  const right = length(ahead, POST_Y + ballY);
  const dx = ahead / left + ahead / right;
  const dy = (POST_Y - ballY) / left + (-POST_Y - ballY) / right;
  const x = GOAL_LINE - Math.min(out, ahead - 0.3);
  return { x, y: clamp(ballY + (dy / dx) * (x - ballX), -POST_Y, POST_Y) };
}

/**
 * Best distance from the line against a shot from here. Coming out hides more of the
 * goal but leaves less time to react and opens the lob.
 */
export function bestDistanceOut(ballX: number, ballY: number, skill: number): number {
  const away = length(GOAL_LINE - ballX, ballY);
  let best = 0.6;
  let bestScore = -Infinity;
  for (let out = 0.6; out <= Math.min(12, away - 2.5); out += 0.6) {
    const near = away - out;
    const half = (POST_Y * near) / away;
    const time = Math.max(0, near / 24 - reactionSeconds(skill));
    const reach = BODY_REACH + diveSpeed(skill) * time;
    // Average chance to stop a shot over the width he has to protect from here.
    let cover = 0;
    for (let i = 1; i <= 8; i++) cover += saveChance((half * i) / 8, reach) / 8;
    const lob = 0.75 * clamp((out - 1.5) / 7, 0, 1) * clamp((near - 4) / 8, 0, 1);
    // The further out, the easier it is to walk the ball around him.
    const score = cover - lob - 0.008 * out * out;
    if (score > bestScore) {
      bestScore = score;
      best = out;
    }
  }
  return best;
}

/** One step before the shot: hold the angle, or rush out when that is better. */
export function positionKeeper(keeper: Keeper, ball: Ball, setForShot: boolean): void {
  if (keeper.downFor > 0) {
    keeper.downFor--;
    keeper.vx = keeper.vy = 0;
    if (keeper.downFor === 0) {
      keeper.mode = 'ready';
      keeper.y += keeper.leanY;
      keeper.leanY = 0;
    }
    return;
  }
  if (keeper.decideIn-- <= 0) {
    keeper.decideIn = Math.round((0.35 - 0.002 * keeper.skill) / STEP_SECONDS);
    keeper.out = bestDistanceOut(ball.x, ball.y, keeper.skill);
  }
  const target = bisectorPoint(ball.x, ball.y, keeper.out);
  const dx = target.x - keeper.x;
  const dy = target.y + keeper.shade - keeper.y;
  const distance = length(dx, dy);
  // A keeper who sees the shot coming stops, because nobody dives well while running.
  const speed = Math.min(setForShot ? 1.5 : 5.5, distance * 6);
  const wantX = distance > 0.02 ? (dx / distance) * speed : 0;
  const wantY = distance > 0.02 ? (dy / distance) * speed : 0;
  const change = 14 * STEP_SECONDS;
  keeper.vx += clamp(wantX - keeper.vx, -change, change);
  keeper.vy += clamp(wantY - keeper.vy, -change, change);
  keeper.x += keeper.vx * STEP_SECONDS;
  keeper.y += keeper.vy * STEP_SECONDS;
}

/** Called at the moment of the shot. */
export function faceShot(keeper: Keeper, guess: Keeper['guess'] = null, blindFor = 0): void {
  keeper.shotAge = 0;
  keeper.settled = false;
  keeper.plan = null;
  keeper.guess = guess;
  keeper.blindFor = blindFor;
}

interface Sighting {
  readonly y: number;
  readonly z: number;
  readonly seconds: number;
  readonly onTarget: boolean;
}

/** Follows the ball to the keeper's plane. Null when it never arrives or is far off. */
function readShot(keeper: Keeper, ball: Ball, world: BallWorld): Sighting | null {
  const ghost = copyBall(ball);
  let met: Omit<Sighting, 'onTarget'> | null = null;
  for (let step = 1; step <= 360; step++) {
    const from = ghost.x;
    stepBall(ghost, world);
    if (!met && from < keeper.x && ghost.x >= keeper.x) {
      met = { y: ghost.y, z: ghost.z, seconds: step * STEP_SECONDS };
    }
    if (ghost.x >= GOAL_LINE) {
      if (!met) return null;
      const onTarget = Math.abs(ghost.y) < POST_Y + 0.3 && ghost.z < BAR_Z + 0.3;
      const close = Math.abs(ghost.y) < POST_Y + 2.5 && ghost.z < BAR_Z + 1.5;
      return onTarget || close ? { ...met, onTarget } : null;
    }
    if (ghost.vx <= 0.2) return null;
  }
  return null;
}

/** What happened when the ball reached the keeper in this step. */
export type KeeperAction = 'catch' | 'parry' | 'beaten' | null;

/** One step after the shot. Changes the ball when the keeper reaches it. */
export function defendShot(
  keeper: Keeper,
  ball: Ball,
  world: BallWorld,
  random: () => Rng,
): KeeperAction {
  if (keeper.mode === 'hold' || keeper.downFor > 0) return null;
  keeper.shotAge++;
  const age = keeper.shotAge * STEP_SECONDS;
  keeper.vx *= 0.94;
  keeper.vy *= 0.94;
  keeper.x += keeper.vx * STEP_SECONDS;
  keeper.y += keeper.vy * STEP_SECONDS;

  const start =
    keeper.guess === null ? reactionSeconds(keeper.skill) + keeper.blindFor : GUESS_DELAY;
  if (!keeper.plan && !keeper.settled && age >= start) {
    const seen = readShot(keeper, ball, world);
    // A shot that will miss narrowly still sends him across, but he never touches it.
    if (seen && !seen.onTarget) {
      keeper.plan = { y: seen.y, z: seen.z, distance: 9, reach: 0, saves: false };
    } else if (seen) keeper.plan = planSave(keeper, seen, age, start, random());
    else keeper.settled = true; // nothing to save unless the ball changes direction
  }
  if (keeper.plan) {
    keeper.mode = 'dive';
    lean(keeper, age - start);
  } else if (keeper.guess !== null && age >= start) {
    keeper.mode = 'dive';
    keeper.leanY = keeper.guess * Math.min(2.4, diveSpeed(keeper.skill) * (age - start));
  }

  if (keeper.settled || ball.x < keeper.x) return null;
  keeper.settled = true;
  if (!keeper.plan) {
    if (keeper.guess !== null || ball.inGoal !== 0) return null;
    // Too quick to dive for: only what the body and arms already cover.
    keeper.plan = planSave(keeper, { y: ball.y, z: ball.z, seconds: 0 }, age, age, random());
    keeper.mode = 'dive';
    keeper.leanY = clamp(ball.y - keeper.y, -0.4, 0.4);
  }
  const rng = random().fork('hands');
  if (keeper.plan.saves) return handle(keeper, ball, rng);
  if (keeper.plan.distance < 0.6) {
    // Straight at him but not held: it squirms through and loses speed.
    ball.vx *= 0.55;
    ball.vy = ball.vy * 0.5 + rng.range(-1.5, 1.5);
  }
  return 'beaten';
}

function planSave(
  keeper: Keeper,
  seen: Pick<Sighting, 'y' | 'z' | 'seconds'>,
  age: number,
  start: number,
  rng: Rng,
): SavePlan {
  const dy = seen.y - (keeper.y + keeper.leanY);
  const distance = length(dy, 0.8 * (seen.z - HANDS));
  const arrival = age + seen.seconds;
  const dive = BODY_REACH + diveSpeed(keeper.skill) * Math.max(0, arrival - start);
  let reach = Math.min(LONGEST_DIVE, dive);
  if (keeper.guess !== null) {
    const side = Math.abs(dy) < 0.9 ? 0 : dy > 0 ? 1 : -1;
    // A wrong guess leaves only the legs behind.
    if (keeper.guess !== side) reach = side === 0 ? 0.45 : 0.2;
  }
  return {
    y: seen.y,
    z: seen.z,
    distance,
    reach,
    saves: rng.chance(saveChance(distance, reach)),
  };
}

/** Moves the body towards the plan. A beaten keeper visibly stops short. */
function lean(keeper: Keeper, seconds: number): void {
  const { plan } = keeper;
  if (!plan) return;
  if (keeper.guess !== null) {
    const wanted = plan.y - keeper.y;
    const right = keeper.guess !== 0 && wanted * keeper.guess > 0.9;
    if (!right && !plan.saves) {
      keeper.leanY = keeper.guess * Math.min(2.4, diveSpeed(keeper.skill) * seconds);
      return;
    }
  }
  const arm = 0.7;
  const dy = plan.y - keeper.y;
  const short = plan.saves ? 0 : 0.35;
  const needed = Math.max(0, Math.abs(dy) - arm - short);
  const covered = Math.min(needed, (diveSpeed(keeper.skill) + 1) * seconds);
  keeper.leanY = dy > 0 ? covered : -covered;
  keeper.leanZ = clamp(plan.z - 1.2, 0, 0.7) * Math.min(1, seconds * 4);
}

function handle(keeper: Keeper, ball: Ball, rng: Rng): KeeperAction {
  const speed = length(ball.vx, ball.vy, ball.vz);
  const spare = keeper.plan ? keeper.plan.reach - keeper.plan.distance : 0;
  if (speed < 17 && spare > 0.15 && rng.chance(0.5 + 0.004 * keeper.skill)) {
    keeper.mode = 'hold';
    ball.vx = ball.vy = ball.vz = 0;
    ball.wx = ball.wy = ball.wz = 0;
    return 'catch';
  }
  // Pushed back into play and to the side, away from the middle of the goal.
  const side = ball.y - keeper.y >= 0 ? 1 : -1;
  ball.x = Math.min(ball.x, GOAL_LINE - BALL_RADIUS * 2);
  ball.vx = -speed * rng.range(0.12, 0.3);
  ball.vy = side * speed * rng.range(0.2, 0.42);
  ball.vz = rng.range(0.5, 3);
  ball.grounded = false;
  ball.wx = ball.wy = ball.wz = 0;
  return 'parry';
}

/** Goes down at the feet of an attacker, for this many seconds. */
export function goDown(keeper: Keeper, side: number, seconds: number): void {
  keeper.mode = 'down';
  keeper.downFor = Math.round(seconds / STEP_SECONDS);
  keeper.leanY = side * 0.9;
}
