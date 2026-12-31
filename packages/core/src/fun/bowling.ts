import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, cos, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres. y runs from the foul line to the pins, x from left to right. */
export const LANE_HALF = 0.53;
export const HEAD_PIN = 18.3;
export const LANE_END = 19.5;
export const BOWL_RADIUS = 0.11;
export const PIN_RADIUS = 0.06;
/** A pin that falls sweeps a wider place than one that stands. */
const FALLING_RADIUS = 0.1;
/** How far to the side the ball can be put before the throw. */
export const MOST_ASIDE = 0.42;
export const MOST_ANGLE = 0.07;
export const SLOWEST = 5;
export const FASTEST = 9.5;
const BALL_MASS = 6.4;
const PIN_MASS = 1.5;
const KICKBACK = 0.74;
export const FRAMES = 5;
const SETTLE_STEPS = Math.round(0.8 * STEPS_PER_SECOND);
const LONGEST_ROLL = 6 * STEPS_PER_SECOND;

export interface Pin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  standing: boolean;
  /** Taken away by the machine after an earlier ball. */
  gone: boolean;
}

export interface Throw {
  readonly x: number;
  /** Radians, positive to the right. */
  readonly angle: number;
  /** Metres per second. */
  readonly speed: number;
  /** -1 for a strong hook to the left to 1 for the right. */
  readonly spin: number;
}

export interface BowlingState {
  phase: 'aim' | 'roll' | 'settle' | 'over';
  steps: number;
  ball: { x: number; y: number; vx: number; vy: number; spin: number; gutter: boolean };
  pins: Pin[];
  /** Pins that fell with every ball, by frame. */
  frames: number[][];
  /** Pins that stood before the present ball. */
  before: number;
  /** How slippery the lane is today: a little different for every frame. */
  oil: number;
  result: number | null;
}

/** The usual rules, with five frames instead of ten. */
export function bowlingScore(frames: readonly (readonly number[])[]): number {
  let score = 0;
  frames.slice(0, FRAMES).forEach((frame, index) => {
    const later = frames.slice(index + 1).flat();
    const sum = frame.reduce((total, pins) => total + pins, 0);
    score += sum;
    if (index === FRAMES - 1) return;
    if (frame[0] === 10) score += (later[0] ?? 0) + (later[1] ?? 0);
    else if (sum === 10) score += later[0] ?? 0;
  });
  return score;
}

/** Whether another ball belongs to this frame. */
export function frameGoesOn(frame: readonly number[], last: boolean): boolean {
  const [first = 0, second = 0] = frame;
  if (frame.length === 0) return true;
  if (!last) return frame.length < 2 && first < 10;
  return frame.length < 2 || (frame.length < 3 && (first === 10 || first + second === 10));
}

/** Ball and pins seen from above. Whatever is pushed falls and may take others with it. */
export class Bowling implements FunGame {
  readonly name = 'bowling';
  readonly state: BowlingState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('bowling');
    this.state = {
      phase: 'aim',
      steps: 0,
      ball: { x: 0, y: 0, vx: 0, vy: 0, spin: 0, gutter: false },
      pins: [],
      frames: [[]],
      before: 10,
      oil: 1,
      result: null,
    };
    this.#rack();
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number | null {
    return null;
  }

  get score(): number {
    return bowlingScore(this.state.frames);
  }

  /** 0 for the first frame. */
  get frame(): number {
    return this.state.frames.length - 1;
  }

  /** All ten pins at their places, never exactly the same. */
  #rack(): void {
    const s = this.state;
    s.pins = [];
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        s.pins.push({
          x: (i - row / 2) * 0.305 + this.#rng.range(-0.004, 0.004),
          y: HEAD_PIN + row * 0.264 + this.#rng.range(-0.004, 0.004),
          vx: 0,
          vy: 0,
          standing: true,
          gone: false,
        });
      }
    }
    s.before = 10;
    s.oil = this.#rng.range(0.85, 1.15);
  }

  /** Puts the ball beside the middle before the throw. */
  place(x: number): void {
    if (this.state.phase === 'aim') this.state.ball.x = clamp(x, -MOST_ASIDE, MOST_ASIDE);
  }

  throw({ x, angle, speed, spin }: Throw, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase !== 'aim') return;
    const turned = clamp(angle, -MOST_ANGLE, MOST_ANGLE);
    const fast = clamp(speed, SLOWEST, FASTEST);
    s.ball = {
      x: clamp(x, -MOST_ASIDE, MOST_ASIDE),
      y: 0,
      vx: sin(turned) * fast,
      vy: cos(turned) * fast,
      spin: clamp(spin, -1, 1),
      gutter: false,
    };
    s.phase = 'roll';
    s.steps = 0;
    tell({ type: 'roll' });
  }

  step(tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'aim' || s.phase === 'over') return;
    s.steps++;
    if (s.phase === 'settle') {
      this.#movePins(tell);
      if (s.steps >= SETTLE_STEPS) this.#next(tell);
      return;
    }
    this.#moveBall(tell);
    this.#movePins(tell);
    const still = s.pins.every((pin) => pin.gone || length(pin.vx, pin.vy) < 0.15);
    const passed = s.ball.y > LANE_END + 0.6;
    if ((passed && still) || s.steps >= LONGEST_ROLL) {
      s.phase = 'settle';
      s.steps = 0;
      this.#count(tell);
    }
  }

  #moveBall(tell: Tell): void {
    const { ball, pins, oil } = this.state;
    if (!ball.gutter) {
      // The first metres are oiled. After them a spinning ball bites and turns in.
      const bite = clamp((ball.y - 6) / 6, 0, 1);
      ball.vx += ball.spin * 0.62 * bite * oil * STEP_SECONDS;
      if (Math.abs(ball.x) > LANE_HALF && ball.y < HEAD_PIN + 0.4) {
        ball.gutter = true;
        ball.x = (ball.x > 0 ? 1 : -1) * (LANE_HALF + BOWL_RADIUS);
        ball.vx = 0;
        tell({ type: 'gutter' });
      }
    }
    ball.x += ball.vx * STEP_SECONDS;
    ball.y += ball.vy * STEP_SECONDS;
    if (ball.gutter) return;
    for (const pin of pins) {
      if (pin.gone) continue;
      const reach = BOWL_RADIUS + (pin.standing ? PIN_RADIUS : FALLING_RADIUS * 0.7);
      if (collide(ball, BALL_MASS, pin, PIN_MASS, reach, 0.6) && pin.standing) {
        pin.standing = false;
        tell({ type: 'pin' });
      }
    }
  }

  #movePins(tell: Tell): void {
    const { pins } = this.state;
    for (const pin of pins) {
      if (pin.gone || pin.standing) continue;
      const speed = length(pin.vx, pin.vy);
      const left = Math.max(0, speed - 2.6 * STEP_SECONDS);
      if (speed > 0) {
        pin.vx *= left / speed;
        pin.vy *= left / speed;
      }
      pin.x += pin.vx * STEP_SECONDS;
      pin.y += pin.vy * STEP_SECONDS;
      // The walls beside the pins send some of them back.
      if (Math.abs(pin.x) > KICKBACK) {
        pin.x = (pin.x > 0 ? 1 : -1) * KICKBACK;
        pin.vx *= -0.5;
      }
      if (pin.y > LANE_END + 0.5) pin.gone = true;
    }
    pins.forEach((one, i) => {
      for (const other of pins.slice(i + 1)) {
        if (one.gone || other.gone || (one.standing && other.standing)) continue;
        const reach =
          (one.standing ? PIN_RADIUS : FALLING_RADIUS) +
          (other.standing ? PIN_RADIUS : FALLING_RADIUS);
        if (!collide(one, PIN_MASS, other, PIN_MASS, reach, 0.55)) continue;
        for (const pin of [one, other]) {
          if (!pin.standing || length(pin.vx, pin.vy) < 0.2) {
            if (pin.standing) pin.vx = pin.vy = 0;
            continue;
          }
          pin.standing = false;
          tell({ type: 'pin' });
        }
      }
    });
  }

  #count(tell: Tell): void {
    const s = this.state;
    const standing = s.pins.filter((pin) => pin.standing && !pin.gone).length;
    const frame = s.frames.at(-1);
    if (!frame) return;
    const fell = s.before - standing;
    frame.push(fell);
    if (fell === 10) tell({ type: 'strike' });
    else if (standing === 0) tell({ type: 'spare' });
    s.before = standing;
  }

  #next(tell: Tell): void {
    const s = this.state;
    const last = s.frames.length === FRAMES;
    const goesOn = frameGoesOn(s.frames.at(-1) ?? [], last);
    s.ball = {
      x: s.ball.gutter ? 0 : clamp(s.ball.x, -0.2, 0.2),
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      gutter: false,
    };
    s.steps = 0;
    if (!goesOn && last) {
      s.phase = 'over';
      s.result = this.score;
      tell({ type: 'over' });
      return;
    }
    if (!goesOn) s.frames.push([]);
    if (!goesOn || s.before === 0) this.#rack();
    else for (const pin of s.pins) if (!pin.standing) pin.gone = true;
    s.phase = 'aim';
  }
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Two round things that touch exchange speed along the line between them. */
function collide(
  a: Body,
  massA: number,
  b: Body,
  massB: number,
  reach: number,
  bounce: number,
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const away = length(dx, dy);
  if (away >= reach || away === 0) return false;
  const [nx, ny] = [dx / away, dy / away];
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return false;
  const push = ((1 + bounce) * closing) / (1 / massA + 1 / massB);
  a.vx -= (push / massA) * nx;
  a.vy -= (push / massA) * ny;
  b.vx += (push / massB) * nx;
  b.vy += (push / massB) * ny;
  return true;
}
