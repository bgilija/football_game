import {
  BALL_RADIUS,
  createBall,
  dmath,
  kick,
  stepBall,
  STEP_SECONDS,
  SURFACES,
  type Ball,
  type BallWorld,
} from '@pk/core';

export const CALM: BallWorld = {
  surface: SURFACES.dry,
  windX: 0,
  windY: 0,
  curlGain: 1,
  bodies: [],
};

export interface Shot {
  readonly speed: number;
  readonly elevationDegrees: number;
  /** Revolutions per second. Positive side spin bends the ball to the left. */
  readonly backspin: number;
  readonly sidespin: number;
  /** Direction in the pitch plane, 0 is +x, positive is to the left. */
  readonly headingDegrees?: number;
}

/** Shots from the table in section 5.1 of the plan. */
export const REFERENCE_SHOTS = {
  pass10: { speed: 10, elevationDegrees: 0, backspin: 0, sidespin: 0 },
  pass15: { speed: 15, elevationDegrees: 0, backspin: 0, sidespin: 0 },
  longPass: { speed: 23, elevationDegrees: 35, backspin: 4, sidespin: 0 },
  freeKick: { speed: 26, elevationDegrees: 18, backspin: 0, sidespin: 8 },
  freeKickNoSpin: { speed: 26, elevationDegrees: 18, backspin: 0, sidespin: 0 },
} as const satisfies Record<string, Shot>;

const TURN = 2 * dmath.PI;

export function shoot(ball: Ball, shot: Shot): void {
  const heading = ((shot.headingDegrees ?? 0) * dmath.PI) / 180;
  const elevation = (shot.elevationDegrees * dmath.PI) / 180;
  const forwardX = dmath.cos(heading);
  const forwardY = dmath.sin(heading);
  const flat = shot.speed * dmath.cos(elevation);
  const back = shot.backspin * TURN;
  kick(
    ball,
    [flat * forwardX, flat * forwardY, shot.speed * dmath.sin(elevation)],
    [back * forwardY, -back * forwardX, shot.sidespin * TURN],
  );
}

interface Sample {
  readonly seconds: number;
  readonly y: number;
  readonly z: number;
}

interface Flight {
  readonly stopMeters: number;
  readonly apex: number;
  readonly firstBounce: { readonly meters: number; readonly seconds: number } | null;
  /** Interpolated state when the ball first covers a distance from the start. */
  at(meters: number): Sample;
}

function fly(shot: Shot): Flight {
  const ball = createBall(0, 0);
  shoot(ball, shot);
  const path: { seconds: number; x: number; y: number; z: number }[] = [
    { seconds: 0, x: 0, y: 0, z: ball.z },
  ];
  let firstBounce: Flight['firstBounce'] = null;
  for (let step = 1; step <= 60 * 120 && (ball.vx !== 0 || !ball.grounded); step++) {
    stepBall(ball, CALM, (event) => {
      if (event.type === 'bounce') {
        firstBounce ??= { meters: ball.x, seconds: step * STEP_SECONDS };
      }
    });
    path.push({ seconds: step * STEP_SECONDS, x: ball.x, y: ball.y, z: ball.z });
  }
  return {
    stopMeters: ball.x,
    apex: Math.max(...path.map(({ z }) => z)),
    firstBounce,
    at(meters) {
      const next = path.findIndex(({ x }) => x >= meters);
      const a = path[next - 1];
      const b = path[next];
      if (!a || !b) return { seconds: NaN, y: NaN, z: NaN };
      const share = (meters - a.x) / (b.x - a.x);
      return {
        seconds: a.seconds + share * (b.seconds - a.seconds),
        y: a.y + share * (b.y - a.y),
        z: a.z + share * (b.z - a.z),
      };
    },
  };
}

/** Height the underside of a ball reaches after its underside falls from `meters`. */
function reboundFrom(meters: number): number {
  const ball = createBall(0, 0, meters + BALL_RADIUS);
  let bounced = false;
  let best = 0;
  for (let step = 0; step < 240; step++) {
    let bounces = 0;
    stepBall(ball, CALM, () => bounces++);
    if (bounces > 0 && bounced) break;
    if (bounces > 0) bounced = true;
    if (bounced) best = Math.max(best, ball.z - BALL_RADIUS);
  }
  return best;
}

/** Every value of the reference table, keyed like gates/thresholds.json. */
export function measureReferenceShots(): Record<string, number> {
  const pass10 = fly(REFERENCE_SHOTS.pass10);
  const pass15 = fly(REFERENCE_SHOTS.pass15);
  const long = fly(REFERENCE_SHOTS.longPass);
  const curled = fly(REFERENCE_SHOTS.freeKick);
  const straight = fly(REFERENCE_SHOTS.freeKickNoSpin);
  return {
    'physics.pass10.stopMeters': pass10.stopMeters,
    'physics.pass10.secondsTo15m': pass10.at(15).seconds,
    'physics.pass15.stopMeters': pass15.stopMeters,
    'physics.pass15.secondsTo15m': pass15.at(15).seconds,
    'physics.longPass.firstBounceMeters': long.firstBounce?.meters ?? NaN,
    'physics.longPass.firstBounceSeconds': long.firstBounce?.seconds ?? NaN,
    'physics.longPass.apexMeters': long.apex,
    'physics.freeKick.heightAt9_15m': curled.at(9.15).z,
    'physics.freeKick.secondsToGoal': curled.at(25).seconds,
    'physics.freeKick.heightAtGoal': curled.at(25).z,
    'physics.freeKick.curveMeters': curled.at(25).y,
    'physics.freeKickNoSpin.heightAtGoal': straight.at(25).z,
    'physics.freeKickNoSpin.curveMeters': straight.at(25).y,
    'physics.drop2m.reboundMeters': reboundFrom(2),
  };
}
