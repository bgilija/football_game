import { groundPassSpeed } from '../ai/passing.ts';
import type { Player } from '../ai/player.ts';
import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { atan2, clamp, length, PI } from '../dmath.ts';
import { copyBall, kick, stepBall, type Ball, type BallWorld } from '../physics/index.ts';
import type { Attributes } from './attributes.ts';
import { strike, strikePower, strikeSpeed, type StrikeInput, type StrikeStyle } from './strike.ts';

/** A pass of the played person, corrected towards the teammate he meant. */
export interface GuidedPass {
  /** Id of the teammate. */
  readonly to: number;
  readonly input: StrikeInput;
}

/** Metres beside a teammate within which a pass is still fully meant for him. */
const ROOM = 2.4;
const LEAST_ANGLE = (7 * PI) / 180;
const MOST_ANGLE = (18 * PI) / 180;
/** Share of his present run that a teammate still makes while the ball is on its way. */
const RUNS_ON = 0.8;
/**
 * The same for steps back under a high ball. He only makes them to stay onside, and has the
 * time to turn round and meet the ball.
 */
const STEPS_BACK = 0.15;
/** How much deeper than that a ball may be played into his run before it is corrected. */
const DEEPER = 1.7;
/** A ball that rises above this is a high one, and comes down to this height for a teammate. */
const HIGH = 1.5;
/** Most of the power that is corrected, down and up. */
const WEAKER = 0.8;
const STRONGER = 1.3;
const SAMPLE = 4;

interface Point {
  readonly metres: number;
  readonly angle: number;
  readonly seconds: number;
}

interface Flight {
  readonly points: readonly Point[];
  /** Where a high ball comes down to a teammate. */
  readonly drop: Point | null;
}

function fly(from: Ball, world: BallWorld): Flight {
  const ball = copyBall(from);
  const points: Point[] = [];
  let high = false;
  for (let step = 1; step <= 3 * STEPS_PER_SECOND; step++) {
    stepBall(ball, world);
    high ||= ball.z > HIGH;
    const falls = high && ball.vz < 0 && ball.z <= HIGH;
    if (step % SAMPLE !== 0 && !falls) continue;
    const dx = ball.x - from.x;
    const dy = ball.y - from.y;
    const point = {
      metres: length(dx, dy),
      angle: atan2(dy, dx),
      seconds: step * STEP_SECONDS,
    };
    points.push(point);
    if (falls) return { points, drop: point };
    if (ball.inGoal !== 0 || (ball.grounded && length(ball.vx, ball.vy) < 2)) break;
  }
  return { points, drop: null };
}

/** The difference between two directions, by the shorter way. */
function turn(from: number, to: number): number {
  const difference = to - from;
  return difference > PI
    ? difference - 2 * PI
    : difference < -PI
      ? difference + 2 * PI
      : difference;
}

/**
 * Nobody can point a thumb exactly at a man who is running. A pass that goes roughly to a
 * teammate, or to where he stands now, is turned to where he will be, with a power that gets
 * there. A ball played deeper into his run stays as it is. The error of the kick comes on top.
 */
export function guidePass(
  ball: Ball,
  input: StrikeInput,
  style: StrikeStyle,
  attributes: Attributes,
  mates: readonly Player[],
  world: BallWorld,
): GuidedPass | null {
  if (mates.length === 0) return null;
  const calm = { pressure: 0, energy: 1, weakFoot: false, style };
  const { velocity, spin } = strike(ball, input, attributes, calm, [0, 0, 0], 'pass');
  const struck = copyBall(ball);
  kick(struck, velocity, spin);
  const { points, drop } = fly(struck, world);
  if (points.length === 0) return null;

  let best: GuidedPass | null = null;
  let bestMiss = 1;
  for (const mate of mates) {
    const place = (share: number): { x: number; y: number } => ({
      x: mate.x + mate.vx * (drop && mate.vx < 0 ? STEPS_BACK : 1) * share - ball.x,
      y: mate.y + mate.vy * share - ball.y,
    });
    /** Seconds after which the ball is there, as it was struck or as it should be. */
    const arrival = (metres: number): number =>
      drop?.seconds ??
      points.find((point) => point.metres >= metres)?.seconds ??
      metres / (groundPassSpeed(metres) * 0.76);
    const now = place(0);
    let meets = now;
    let seconds = 0;
    for (let round = 0; round < 3; round++) {
      seconds = arrival(length(meets.x, meets.y)) * RUNS_ON;
      meets = place(seconds);
    }
    const metres = length(meets.x, meets.y);
    if (metres < 2) continue;
    const far = drop ? metres / drop.metres : 1;
    // A high ball over his head is meant for somebody else.
    if (far < 0.62 || far > 1.6) continue;

    const at = points.find((point) => point.metres >= metres) ?? points.at(-1);
    if (!at) continue;
    const deep = place(seconds * DEEPER);
    const toNow = turn(at.angle, atan2(now.y, now.x));
    const toMeeting = turn(at.angle, atan2(meets.y, meets.x));
    const toDeep = turn(at.angle, atan2(deep.y, deep.x));
    const inside = (a: number, b: number): boolean => a * b <= 0;
    let turned = toMeeting;
    let miss = 0;
    if (inside(toMeeting, toDeep)) turned = 0;
    else if (!inside(toNow, toMeeting)) {
      const nearest = Math.min(Math.abs(toNow), Math.abs(toMeeting));
      miss = Math.min(nearest, Math.abs(toDeep));
      if (Math.abs(toDeep) < nearest) turned = toDeep;
    }
    const room = clamp(atan2(ROOM, metres), LEAST_ANGLE, MOST_ANGLE);
    const share = clamp(2 - miss / room, 0, 1);
    const score = miss / (2 * room) + Math.abs(far - 1) * 0.5;
    if (share === 0 || score >= bestMiss) continue;

    const speed = strikeSpeed('pass', input.power, attributes.shooting);
    const ideal = groundPassSpeed(metres);
    const wanted = drop ? speed * Math.sqrt(far) : clamp(speed, ideal, ideal * 1.25);
    const power = strikePower(clamp(wanted, speed * WEAKER, speed * STRONGER));
    bestMiss = score;
    best = {
      to: mate.id,
      input: { ...input, heading: input.heading + turned * share, power },
    };
  }
  return best;
}
