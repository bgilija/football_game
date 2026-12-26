import {
  BALL_RADIUS,
  BAR_Z,
  BODY_HEIGHT,
  BODY_RADIUS,
  createBall,
  dmath,
  GOAL_DEPTH,
  GOAL_LINE,
  hashState,
  kick,
  POST_RADIUS,
  POST_Y,
  Rng,
  stepBall,
  STEP_SECONDS,
  SURFACES,
  type Ball,
  type BallEvent,
  type BallWorld,
  type Body,
  type SurfaceName,
} from '@pk/core';

export interface ShotReport {
  readonly shots: number;
  /** One line per broken rule, empty when the physics holds. */
  readonly failures: string[];
  /** How many shots had each kind of contact, to prove that they were tried. */
  readonly contacts: Record<BallEvent['type'], number>;
  /** Fingerprint of every final state. */
  readonly hash: string;
}

const NET_STRETCH = 1;
const EPSILON = 1e-6;

/** Distance from a point to the frame of the goal at either end. */
function distanceToFrame(x: number, y: number, z: number): number {
  const dx = Math.abs(x) - GOAL_LINE;
  const side = Math.abs(y);
  const post = dmath.length(dx, side - POST_Y, z - dmath.clamp(z, 0, BAR_Z));
  const bar = dmath.length(dx, side - Math.min(side, POST_Y), z - BAR_Z);
  return Math.min(post, bar);
}

/** Smallest distance to the frame along one straight step. */
function closestToFrame(a: Ball, b: Ball): number {
  let least = Infinity;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = a.x + (b.x - a.x) * t;
    least = Math.min(least, distanceToFrame(x, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t));
  }
  return least;
}

function randomWorld(rng: Rng, ball: Ball): BallWorld {
  const wind = rng.range(0, 8);
  const angle = rng.range(-dmath.PI, dmath.PI);
  const bodies: Body[] = [];
  for (let i = rng.int(0, 2); i > 0; i--) {
    // Usually in the way of the shot, and never on top of the ball at the start.
    const inTheWay = rng.chance(0.6);
    const share = rng.range(0.15, 0.9);
    const x = inTheWay ? ball.x + (GOAL_LINE - ball.x) * share : rng.range(30, 51);
    const y = inTheWay ? ball.y * (1 - share) + rng.normal(0, 1) : rng.range(-8, 8);
    if (dmath.length(x - ball.x, y - ball.y) < 1) continue;
    bodies.push({ x, y, vx: rng.range(-9, 9), vy: rng.range(-9, 9) });
  }
  return {
    surface: SURFACES[rng.pick(Object.keys(SURFACES) as SurfaceName[])],
    windX: dmath.cos(angle) * wind,
    windY: dmath.sin(angle) * wind,
    curlGain: rng.range(0.9, 1.3),
    bodies,
  };
}

/** A player who would run into the net stops, since nobody can run through it. */
function stopAtNet(body: { x: number; y: number; vx: number; vy: number }): void {
  const depth = Math.abs(body.x + body.vx * STEP_SECONDS) - GOAL_LINE;
  const side = Math.abs(body.y + body.vy * STEP_SECONDS);
  const reach = BODY_RADIUS + 2 * BALL_RADIUS;
  if (depth > -reach && (depth > GOAL_DEPTH - reach || side > POST_Y - reach)) {
    body.vx = body.vy = 0;
  }
}

/** A ball aimed near the goal frame, from in front of, beside or behind the goal. */
function randomShot(rng: Rng): Ball {
  const behind = rng.chance(0.15);
  const ball = createBall(
    behind ? rng.range(GOAL_LINE + GOAL_DEPTH + 0.5, 60) : rng.range(20, GOAL_LINE - 0.5),
    rng.range(-15, 15),
    rng.chance(0.7) ? BALL_RADIUS : rng.range(BALL_RADIUS, 3),
  );
  // Many aim points lie on the frame itself, where the hard cases are.
  const aimY = rng.chance(0.5) ? rng.pick([-1, 1]) * POST_Y : rng.range(-5, 5);
  const aimZ = rng.chance(0.3) ? BAR_Z : rng.range(0, 3.2);
  const dx = GOAL_LINE - ball.x;
  const dy = aimY + rng.normal(0, 0.15) - ball.y;
  const dz = aimZ + rng.normal(0, 0.15) - ball.z;
  const distance = dmath.length(dx, dy, dz);
  const speed = rng.range(1, 45);
  const drop = (0.5 * 9.81 * distance) / (speed * speed);
  const lift = Math.min(0.8, dz / distance + (rng.chance(0.8) ? drop : 0));
  kick(
    ball,
    [(dx / distance) * speed, (dy / distance) * speed, lift * speed],
    [rng.normal(0, 25), rng.normal(0, 25), rng.normal(0, 25)],
  );
  return ball;
}

/** Fires random shots and checks after every step that no physical rule was broken. */
export function runRandomShots(seed: number, shots: number, seconds = 3): ShotReport {
  const root = Rng.fromSeed(seed);
  const failures: string[] = [];
  const contacts = { bounce: 0, post: 0, bar: 0, body: 0, goal: 0, net: 0 };
  const finals: Ball[] = [];

  for (let shot = 0; shot < shots; shot++) {
    const rng = root.fork(`shot ${shot}`);
    const ball = randomShot(rng);
    const world = randomWorld(rng, ball);
    const bodies = world.bodies.map((body) => ({ ...body }));
    const seen = new Set<BallEvent['type']>();
    const fail = (step: number, rule: string): void => {
      failures.push(`shot ${shot}, step ${step}: ${rule}`);
    };

    for (let step = 0; step < seconds * 120; step++) {
      bodies.forEach(stopAtNet);
      const before = { ...ball };
      let contactsNow = 0;
      stepBall(ball, { ...world, bodies }, ({ type }) => {
        seen.add(type);
        if (type !== 'net' && type !== 'goal') contactsNow++;
      });
      for (const body of bodies) {
        body.x += body.vx * STEP_SECONDS;
        body.y += body.vy * STEP_SECONDS;
      }

      if (!Object.values(ball).every((v) => typeof v !== 'number' || Number.isFinite(v))) {
        fail(step, 'not a number');
        break;
      }
      if (ball.z < BALL_RADIUS - EPSILON) fail(step, `below ground at ${ball.z}`);
      if (dmath.length(ball.vx, ball.vy, ball.vz) > 80) fail(step, 'impossible speed');
      const clear = POST_RADIUS + BALL_RADIUS;
      // With several contacts in one step the path is bent, so check its end only.
      const gap =
        contactsNow > 1 ? distanceToFrame(ball.x, ball.y, ball.z) : closestToFrame(before, ball);
      if (gap < clear - 1e-3) fail(step, `inside the frame, ${gap.toFixed(4)} m from its axis`);

      const depth = Math.abs(ball.x) - GOAL_LINE;
      const inBox = depth > 0 && depth < GOAL_DEPTH && Math.abs(ball.y) < POST_Y && ball.z < BAR_Z;
      if (ball.inGoal !== 0) {
        const escaped =
          depth > GOAL_DEPTH + NET_STRETCH ||
          Math.abs(ball.y) > POST_Y + NET_STRETCH ||
          ball.z > BAR_Z + NET_STRETCH;
        if (escaped) fail(step, 'burst out through the net');
      } else if (inBox) {
        const dent = Math.min(GOAL_DEPTH - depth, POST_Y - Math.abs(ball.y), BAR_Z - ball.z);
        if (ball.outerFace === null) fail(step, 'entered through the net');
        if (dent > NET_STRETCH) fail(step, 'too deep in the net from outside');
      }
      for (const body of bodies) {
        const gapToBody = dmath.length(
          ball.x - body.x,
          ball.y - body.y,
          ball.z - dmath.clamp(ball.z, 0, BODY_HEIGHT - BODY_RADIUS),
        );
        // Two players may squeeze the ball between them; one alone must push it away.
        if (
          bodies.length === 1 &&
          contactsNow < 2 &&
          gapToBody < BODY_RADIUS + BALL_RADIUS - 0.01
        ) {
          fail(step, `inside a player, ${gapToBody.toFixed(3)} m from the axis`);
        }
      }
    }
    for (const type of seen) contacts[type]++;
    finals.push(ball);
  }
  return { shots, failures, contacts, hash: hashState(finals) };
}
