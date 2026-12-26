import { STEP_SECONDS } from '../clock.ts';
import { BAR_Z, GOAL_DEPTH, GOAL_LINE, POST_RADIUS, POST_Y, type GoalEnd } from './pitch.ts';
import type { Surface } from './surface.ts';
import { sweepCapsule, type Hit, type Segment } from './sweep.ts';

export const BALL_RADIUS = 0.11;
export const GRAVITY = 9.81;

const BALL_MASS = 0.43;
const AIR_DENSITY = 1.2;
/** Aerodynamic factor 0.5 * density * area / mass, about 0.0530 per metre. */
const K = (0.5 * AIR_DENSITY * 3.141592653589793 * BALL_RADIUS * BALL_RADIUS) / BALL_MASS;
const DRAG = 0.25;
const MAX_LIFT = 0.3;
/** 0.88^(1/120): spin loses 12% per second. */
const SPIN_KEPT = 0.9989352891113661;

const BOUNCE_SPEED_KEPT = 0.8;
const BOUNCE_SPIN_KEPT = 0.6;
const MIN_BOUNCE_SPEED = 0.3;
/** A solid ball that starts by sliding rolls once 5/7 of its speed is left. */
const ROLLING_SHARE = 5 / 7;

const POST_BOUNCE = 0.7;
const BODY_BOUNCE = 0.35;
export const BODY_RADIUS = 0.35;
export const BODY_HEIGHT = 1.8;

/** Net as a damped spring per unit of ball mass. Stops a 35 m/s shot in about 0.35 m. */
const NET_STIFFNESS = 1600;
/** A slack net gives back little of what it takes, so the ball drops instead of flying out. */
const NET_RETURN = 0.1;
const NET_DAMPING = 40;
const NET_GRIP = 4;

export type NetFace = 'back' | 'left' | 'right' | 'roof';

/** Plain data, so it can be hashed, copied and saved. */
export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Spin in rad/s. */
  wx: number;
  wy: number;
  wz: number;
  /** Rolling or sliding on the grass instead of flying. */
  grounded: boolean;
  /** Ground speed at which sliding turns into rolling. */
  slideUntil: number;
  /** The goal whose net surrounds the ball, 0 when it is outside. */
  inGoal: GoalEnd | 0;
  /** Outer side of a net the ball is pressing from outside. */
  outerFace: NetFace | null;
}

/** A player as an obstacle: a vertical capsule that may be moving. */
export interface Body {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Height of the feet above the grass, 0 unless the player jumps. */
  readonly z?: number;
}

export interface BallWorld {
  readonly surface: Surface;
  /** Wind velocity in m/s. */
  readonly windX: number;
  readonly windY: number;
  /** Multiplies the sideways bend, not the lift. Reference tests always use 1. */
  readonly curlGain: number;
  readonly bodies: readonly Body[];
}

export type BallEvent =
  | { readonly type: 'bounce'; readonly speed: number }
  | { readonly type: 'post' | 'bar'; readonly speed: number; readonly end: GoalEnd }
  | { readonly type: 'body'; readonly speed: number; readonly body: number }
  | { readonly type: 'goal'; readonly end: GoalEnd }
  | {
      readonly type: 'net';
      readonly end: GoalEnd;
      readonly face: NetFace;
      /** How far the net is pushed out of its resting place, negative from outside. */
      readonly depth: number;
    };

export function createBall(x = 0, y = 0, z = BALL_RADIUS): Ball {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    grounded: z <= BALL_RADIUS,
    slideUntil: 0,
    inGoal: 0,
    outerFace: null,
  };
}

/** Gives the ball a new velocity (m/s) and spin (rad/s). */
export function kick(
  ball: Ball,
  velocity: readonly [number, number, number],
  spin: readonly [number, number, number] = [0, 0, 0],
): void {
  [ball.vx, ball.vy, ball.vz] = velocity;
  [ball.wx, ball.wy, ball.wz] = spin;
  ball.grounded = ball.z <= BALL_RADIUS && ball.vz < MIN_BOUNCE_SPEED;
  if (ball.grounded) ball.vz = 0;
  ball.slideUntil = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * ROLLING_SHARE;
}

const FRAME: readonly { type: 'post' | 'bar'; end: GoalEnd; segment: Segment }[] = (
  [-1, 1] as const
).flatMap((end) => {
  const x = end * GOAL_LINE;
  const post = (y: number): Segment => ({ ax: x, ay: y, az: 0, bx: x, by: y, bz: BAR_Z });
  return [
    { type: 'post', end, segment: post(POST_Y) },
    { type: 'post', end, segment: post(-POST_Y) },
    { type: 'bar', end, segment: { ax: x, ay: -POST_Y, az: BAR_Z, bx: x, by: POST_Y, bz: BAR_Z } },
  ] as const;
});

const ignore = (): void => {};

/** Advances the ball by one fixed step. */
export function stepBall(
  ball: Ball,
  world: BallWorld,
  onEvent: (event: BallEvent) => void = ignore,
): void {
  accelerate(ball, world);
  if (ball.inGoal !== 0 || Math.abs(ball.x) > GOAL_LINE - BALL_RADIUS) pressNet(ball, onEvent);
  move(ball, world, onEvent);
}

function accelerate(ball: Ball, world: BallWorld): void {
  const dt = STEP_SECONDS;
  if (ball.grounded && ball.vx === 0 && ball.vy === 0) {
    ball.wx = ball.wy = ball.wz = 0;
    return;
  }
  const ux = ball.vx - world.windX;
  const uy = ball.vy - world.windY;
  const uz = ball.vz;
  const airSpeed = Math.sqrt(ux * ux + uy * uy + uz * uz);
  const drag = K * DRAG * airSpeed;
  let ax = -drag * ux;
  let ay = -drag * uy;
  let az = -drag * uz;

  const cx = ball.wy * uz - ball.wz * uy;
  const cy = ball.wz * ux - ball.wx * uz;
  const cz = ball.wx * uy - ball.wy * ux;
  const cross = Math.sqrt(cx * cx + cy * cy + cz * cz);
  if (cross > 1e-9) {
    const spin = Math.sqrt(ball.wx * ball.wx + ball.wy * ball.wy + ball.wz * ball.wz);
    const lift = Math.min(MAX_LIFT, (BALL_RADIUS * spin) / airSpeed);
    const force = (K * lift * airSpeed * airSpeed) / cross;
    ax += force * cx * world.curlGain;
    ay += force * cy * world.curlGain;
    az += force * cz;
  }
  ball.wx *= SPIN_KEPT;
  ball.wy *= SPIN_KEPT;
  ball.wz *= SPIN_KEPT;

  if (!ball.grounded) {
    ball.vx += ax * dt;
    ball.vy += ay * dt;
    ball.vz += (az - GRAVITY) * dt;
    return;
  }
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  const friction =
    speed > ball.slideUntil ? world.surface.sliding * GRAVITY : world.surface.rolling;
  ball.vx += ax * dt;
  ball.vy += ay * dt;
  const moving = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  const kept = moving > friction * dt ? 1 - (friction * dt) / moving : 0;
  ball.vx *= kept;
  ball.vy *= kept;
}

/** Signed distance outwards from each net panel, in the frame of one goal. */
function faceDistance(face: NetFace, depth: number, y: number, z: number): number {
  switch (face) {
    case 'back':
      return depth - GOAL_DEPTH;
    case 'left':
      return y - POST_Y;
    case 'right':
      return -y - POST_Y;
    case 'roof':
      return z - BAR_Z;
  }
}

const FACES: readonly NetFace[] = ['back', 'left', 'right', 'roof'];

/** The panel the point is outside of by the most, or nearest to from inside. */
function nearestFace(depth: number, y: number, z: number): { face: NetFace; distance: number } {
  let face: NetFace = 'back';
  let distance = -Infinity;
  for (const candidate of FACES) {
    const d = faceDistance(candidate, depth, y, z);
    if (d > distance) {
      distance = d;
      face = candidate;
    }
  }
  return { face, distance };
}

function pressNet(ball: Ball, onEvent: (event: BallEvent) => void): void {
  const end: GoalEnd = ball.inGoal !== 0 ? ball.inGoal : ball.x > 0 ? 1 : -1;
  const depth = (ball.x - end * GOAL_LINE) * end;

  if (ball.inGoal !== 0) {
    ball.outerFace = null;
    for (const face of FACES) {
      const pushed = faceDistance(face, depth, ball.y, ball.z) + BALL_RADIUS;
      if (pushed > 0) pushBack(ball, end, face, -1, pushed, onEvent);
    }
    return;
  }

  if (depth < 0 || nearestFace(depth, ball.y, ball.z).distance >= BALL_RADIUS) {
    ball.outerFace = null;
    return;
  }
  // The side of first contact is kept, so a deep dent cannot let the ball through.
  ball.outerFace ??= nearestFace(depth, ball.y, ball.z).face;
  const pushed = BALL_RADIUS - faceDistance(ball.outerFace, depth, ball.y, ball.z);
  if (pushed > 0) pushBack(ball, end, ball.outerFace, 1, pushed, onEvent);
}

/** direction is the way the net pushes along the outward normal: 1 out, -1 in. */
function pushBack(
  ball: Ball,
  end: GoalEnd,
  face: NetFace,
  direction: 1 | -1,
  pushed: number,
  onEvent: (event: BallEvent) => void,
): void {
  const nx = face === 'back' ? end * direction : 0;
  const ny = face === 'left' ? direction : face === 'right' ? -direction : 0;
  const nz = face === 'roof' ? direction : 0;
  const normalSpeed = ball.vx * nx + ball.vy * ny + ball.vz * nz;
  // The net can push but never pull. While stopping the ball it may use up all of its
  // speed in a step but not reverse it; only the weak return does that.
  const stopping = normalSpeed < 0;
  const stiffness = stopping ? NET_STIFFNESS : NET_STIFFNESS * NET_RETURN;
  const force = Math.max(0, stiffness * pushed - NET_DAMPING * normalSpeed);
  const push = stopping ? Math.min(force * STEP_SECONDS, -normalSpeed) : force * STEP_SECONDS;
  const grip = NET_GRIP * STEP_SECONDS;
  ball.vx -= (ball.vx - normalSpeed * nx) * grip;
  ball.vy -= (ball.vy - normalSpeed * ny) * grip;
  ball.vz -= (ball.vz - normalSpeed * nz) * grip;
  ball.vx += nx * push;
  ball.vy += ny * push;
  if (!ball.grounded) ball.vz += nz * push;
  else ball.vz = 0;
  onEvent({ type: 'net', end, face, depth: direction === -1 ? pushed : -pushed });
}

/** More contacts than this in 1/120 s means the ball is wedged; it stops there. */
const MAX_CONTACTS = 6;

function move(ball: Ball, world: BallWorld, onEvent: (event: BallEvent) => void): void {
  let left = STEP_SECONDS;
  const hit: Hit = { time: 1, nx: 0, ny: 0, nz: 0 };
  for (let contact = 0; contact < MAX_CONTACTS; contact++) {
    const dx = ball.vx * left;
    const dy = ball.vy * left;
    const dz = ball.vz * left;
    hit.time = Infinity;
    let obstacle: (typeof FRAME)[number] | number | 'ground' | null = null;

    if (!ball.grounded && dz < 0 && ball.z + dz < BALL_RADIUS) {
      hit.time = Math.max(0, (BALL_RADIUS - ball.z) / dz);
      obstacle = 'ground';
    }
    if (Math.abs(ball.x) + Math.abs(dx) > GOAL_LINE - 0.5) {
      for (const part of FRAME) {
        const radius = POST_RADIUS + BALL_RADIUS;
        if (sweepCapsule(ball.x, ball.y, ball.z, dx, dy, dz, part.segment, radius, hit)) {
          obstacle = part;
        }
      }
    }
    for (const [index, body] of world.bodies.entries()) {
      // Work in the frame of the moving body.
      const spent = STEP_SECONDS - left;
      const x = body.x + body.vx * spent;
      const y = body.y + body.vy * spent;
      const feet = body.z ?? 0;
      // On the ground the capsule reaches down to the grass, in a jump it is round below.
      const low = feet > 0 ? feet + BODY_RADIUS : 0;
      const high = feet + BODY_HEIGHT - BODY_RADIUS;
      const axis = { ax: x, ay: y, az: low, bx: x, by: y, bz: high };
      const rx = dx - body.vx * left;
      const ry = dy - body.vy * left;
      const radius = BODY_RADIUS + BALL_RADIUS;
      if (sweepCapsule(ball.x, ball.y, ball.z, rx, ry, dz, axis, radius, hit)) obstacle = index;
    }

    const share = obstacle === null ? 1 : hit.time;
    travel(ball, dx * share, dy * share, dz * share, onEvent);
    if (obstacle === null) return;
    left *= 1 - share;

    if (obstacle === 'ground') land(ball, world.surface, onEvent);
    else if (typeof obstacle === 'number') {
      const body = world.bodies[obstacle] as Body;
      const speed = bounceOff(ball, hit, BODY_BOUNCE, body.vx, body.vy);
      onEvent({ type: 'body', speed, body: obstacle });
    } else {
      const speed = bounceOff(ball, hit, POST_BOUNCE, 0, 0);
      onEvent({ type: obstacle.type, speed, end: obstacle.end });
    }
  }
}

/** Moves in a straight line and notices entering or leaving a goal. */
function travel(
  ball: Ball,
  dx: number,
  dy: number,
  dz: number,
  onEvent: (event: BallEvent) => void,
): void {
  const from = ball.x;
  const end: GoalEnd = ball.inGoal !== 0 ? ball.inGoal : ball.x + dx > 0 ? 1 : -1;
  const before = (from - end * GOAL_LINE) * end;
  const after = before + dx * end;
  if (ball.inGoal === 0 && before < 0 && after >= 0) {
    const at = before / (before - after);
    const y = ball.y + dy * at;
    const z = ball.z + dz * at;
    if (Math.abs(y) < POST_Y && z < BAR_Z) ball.inGoal = end;
  }
  // A goal counts once the whole ball is over the line.
  if (ball.inGoal !== 0 && before <= BALL_RADIUS && after > BALL_RADIUS) {
    onEvent({ type: 'goal', end });
  }
  if (ball.inGoal !== 0 && after < 0) ball.inGoal = 0;
  if (ball.inGoal === 0 && ball.outerFace === null && after > 0) {
    // A fast ball can be deep in the net after one step, so remember where it came from.
    const start = nearestFace(before, ball.y, ball.z);
    const stop = nearestFace(after, ball.y + dy, ball.z + dz);
    if (stop.distance < BALL_RADIUS) ball.outerFace = start.face;
  }
  ball.x += dx;
  ball.y += dy;
  ball.z += dz;
}

function land(ball: Ball, surface: Surface, onEvent: (event: BallEvent) => void): void {
  const speed = -ball.vz;
  ball.z = BALL_RADIUS;
  ball.vz = speed * surface.bounce;
  ball.vx *= BOUNCE_SPEED_KEPT;
  ball.vy *= BOUNCE_SPEED_KEPT;
  ball.wx *= BOUNCE_SPIN_KEPT;
  ball.wy *= BOUNCE_SPIN_KEPT;
  ball.wz *= BOUNCE_SPIN_KEPT;
  onEvent({ type: 'bounce', speed });
  if (ball.vz < MIN_BOUNCE_SPEED) {
    ball.vz = 0;
    ball.grounded = true;
    // Bounces have already turned sliding into rolling.
    ball.slideUntil = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  }
}

/** Reflects the ball off a surface moving at (vx, vy). Returns the impact speed. */
function bounceOff(ball: Ball, hit: Hit, restitution: number, vx: number, vy: number): number {
  const approach = (ball.vx - vx) * hit.nx + (ball.vy - vy) * hit.ny + ball.vz * hit.nz;
  if (approach >= 0) return 0;
  const change = -(1 + restitution) * approach;
  ball.vx += change * hit.nx;
  ball.vy += change * hit.ny;
  ball.vz = ball.grounded ? 0 : ball.vz + change * hit.nz;
  return -approach;
}

/** Copy that can be simulated ahead without touching the real ball. */
export function copyBall(ball: Ball): Ball {
  return { ...ball };
}
