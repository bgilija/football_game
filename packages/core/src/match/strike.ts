import { clamp, cos, length, PI, pow, sin } from '../dmath.ts';
import { GOAL_LINE, GOAL_WIDTH } from '../physics/index.ts';
import { clumsiness, type Attributes } from './attributes.ts';

/** What the player asked for. Angles are radians, 0 is towards +x, positive to the left. */
export interface StrikeInput {
  readonly heading: number;
  /** 0-1 */
  readonly power: number;
  /** Point of contact on the ball, -1 to 1. cx > 0 is its right side, cy < 0 its bottom. */
  readonly cx: number;
  readonly cy: number;
}

/** How the ball is met: rolling or lying, in the air with the foot, or with the head. */
export type StrikeStyle = 'ground' | 'volley' | 'header';

export interface StrikeConditions {
  /** 0-1, from the nearest opponent. */
  readonly pressure: number;
  /** 0-1 */
  readonly energy: number;
  readonly weakFoot: boolean;
  readonly style?: StrikeStyle;
}

export interface Strike {
  readonly kind: 'shot' | 'pass';
  readonly velocity: readonly [number, number, number];
  readonly spin: readonly [number, number, number];
}

const TURN = 2 * PI;
const DEGREE = PI / 180;
const SHOT_RANGE = 35;
const SHOT_MARGIN = 4;
const BAD_CONTACT = 0.85;
/** Vertical error relative to the sideways one. Feet miss sideways more than upwards. */
const VERTICAL_ERROR = 0.3;
const LIFT_CURVE = 1.6;

/** A shot if it points at the goal, give or take 4 m, from at most 35 m. */
export function strikeKind(x: number, y: number, heading: number): Strike['kind'] {
  const ahead = GOAL_LINE - x;
  const forward = cos(heading);
  if (ahead <= 0 || forward <= 0 || length(ahead, y) > SHOT_RANGE) return 'pass';
  const crossing = y + (sin(heading) / forward) * ahead;
  return Math.abs(crossing) <= GOAL_WIDTH / 2 + SHOT_MARGIN ? 'shot' : 'pass';
}

/** Standard deviation of the direction in degrees. */
export function directionError(skill: number, conditions: StrikeConditions): number {
  const { pressure, energy, weakFoot } = conditions;
  return (
    (6 * pow(1 - skill / 100, 1.2) + 0.6) *
    (1 + 0.5 * pressure) *
    (1 + 0.6 * (1 - energy)) *
    (weakFoot ? 1.25 : 1) *
    (conditions.style === 'volley' ? 1.2 : conditions.style === 'header' ? 1.3 : 1)
  );
}

export function isBadContact(cx: number, cy: number): boolean {
  return length(cx, cy) > BAD_CONTACT;
}

/** Ball speed before errors, m/s. */
export function strikeSpeed(kind: Strike['kind'], power: number, shooting: number): number {
  const fastest = kind === 'shot' ? 20 + 0.14 * shooting : 24;
  return 6 + pow(clamp(power, 0, 1), 1.15) * (fastest - 6);
}

/** The power that gives a pass this speed, the other way round. */
export function strikePower(speed: number): number {
  return pow(clamp((speed - 6) / 18, 0, 1), 1 / 1.15);
}

/**
 * Turns the input into a moving ball. `luck` holds three standard normal values for
 * direction, speed and height; zeros give the intended strike. A pass to a teammate in front
 * of the goal is told apart from a shot with `kind`.
 */
export function strike(
  from: { readonly x: number; readonly y: number },
  input: StrikeInput,
  attributes: Attributes,
  conditions: StrikeConditions,
  luck: readonly [number, number, number],
  kind = strikeKind(from.x, from.y, input.heading),
): Strike {
  const skill = kind === 'shot' ? attributes.shooting : attributes.passing;
  const inAir = conditions.style === 'volley' || conditions.style === 'header';
  const error = directionError(skill, conditions) * (inAir ? clumsiness(attributes.technique) : 1);
  const cx = clamp(input.cx, -1, 1);
  const cy = clamp(input.cy, -1, 1);

  const header = conditions.style === 'header';
  const intended = strikeSpeed(kind, input.power, attributes.shooting);
  const speed =
    intended *
    (header ? 0.68 : 1) *
    (isBadContact(cx, cy) ? 0.75 : 1) *
    Math.max(0.3, 1 + (luck[1] * 1.5 * error) / 100);
  const heading = input.heading + luck[0] * error * DEGREE;
  // Gentle near the middle, so that a slightly low contact does not become a balloon.
  // A ball in the air can also be hit down into the ground, one on the ground cannot.
  const airborne = header || conditions.style === 'volley';
  const top = airborne ? 6 - 18 * cy : 6 * (1 - cy);
  const lift = cy >= 0 ? top : 6 + 32 * pow(-cy, LIFT_CURVE);
  // A header can go down as well as up: from 14 degrees below level to 24 above.
  const aimed = header ? 2 - (cy >= 0 ? 16 : 22) * cy : lift;
  const wobble = luck[2] * error * VERTICAL_ERROR;
  const elevation = (airborne ? aimed + wobble : Math.max(0, aimed + wobble)) * DEGREE;

  const forwardX = cos(heading);
  const forwardY = sin(heading);
  const flat = speed * cos(elevation);
  const grip = header ? 0 : 1;
  const side = grip * 10 * cx * (0.5 + attributes.technique / 200) * TURN;
  const back = grip * (cy < 0 ? -5 * cy : -4 * cy) * TURN;
  return {
    kind,
    velocity: [flat * forwardX, flat * forwardY, speed * sin(elevation)],
    spin: [back * forwardY, -back * forwardX, side],
  };
}
