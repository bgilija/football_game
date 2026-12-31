import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, length } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres. The player stands on the ground at y = 0. */
export const PARK_HALF = 1.75;
export const PARK_HEIGHT = 5.2;
export const JUGGLE_RADIUS = 0.17;
/** The ball can be hit up to the height of his head. */
export const HEAD_HEIGHT = 2.05;
/** How near to the ball a touch has to be. */
export const TAP_REACH = 0.62;
const LENGTH = 45 * STEPS_PER_SECOND;
export const LIVES = 3;
const STAR_REACH = 0.42;

/** Parts of the body from the ground upwards, and the speed that they give to the ball. */
export const PARTS = [
  { name: 'foot', below: 0.75, lift: 5.9 },
  { name: 'knee', below: 1.35, lift: 4.7 },
  { name: 'head', below: HEAD_HEIGHT, lift: 4 },
] as const;
export type Part = (typeof PARTS)[number]['name'];

export interface JugglingState {
  steps: number;
  phase: 'serve' | 'play' | 'over';
  since: number;
  ball: { x: number; y: number; vx: number; vy: number };
  /** Where he stands. He runs under the ball by himself. */
  me: number;
  /** The last part that he used, and steps since then. */
  part: Part | null;
  hitAgo: number;
  /** Different parts one after the other. */
  combo: number;
  lives: number;
  points: number;
  touches: number;
  star: { x: number; y: number; left: number } | null;
  result: number | null;
}

/** Keeps the ball in the air. A touch on its left side sends it to the right. */
export class Juggling implements FunGame {
  readonly name = 'juggling';
  readonly state: JugglingState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('juggling');
    this.state = {
      steps: 0,
      phase: 'serve',
      since: 0,
      ball: { x: 0, y: 3, vx: 0, vy: 0 },
      me: 0,
      part: null,
      hitAgo: 999,
      combo: 0,
      lives: LIVES,
      points: 0,
      touches: 0,
      star: null,
      result: null,
    };
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  /** It falls faster and faster. */
  get gravity(): number {
    return 6.2 + 3 * Math.min(1, this.state.steps / LENGTH);
  }

  step(tap: { readonly x: number; readonly y: number } | null, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.since++;
    s.hitAgo++;
    const { ball } = s;
    s.me += clamp(ball.x - s.me, -3.4 * STEP_SECONDS, 3.4 * STEP_SECONDS);
    if (s.phase === 'serve') {
      // The ball hangs in the air for a moment, so that everybody is ready.
      if (s.since < 0.9 * STEPS_PER_SECOND) return;
      s.phase = 'play';
    }
    s.steps++;
    if (tap) this.#hit(tap, tell);
    ball.vy -= this.gravity * STEP_SECONDS;
    ball.x += ball.vx * STEP_SECONDS;
    ball.y += ball.vy * STEP_SECONDS;
    ball.vx *= 1 - 0.25 * STEP_SECONDS;
    if (Math.abs(ball.x) > PARK_HALF - JUGGLE_RADIUS) {
      ball.x = (ball.x > 0 ? 1 : -1) * (PARK_HALF - JUGGLE_RADIUS);
      ball.vx *= -0.7;
    }
    this.#lookForStar(tell);
    if (ball.y <= JUGGLE_RADIUS) this.#drop(tell);
    else if (s.steps >= LENGTH) this.#finish(tell);
  }

  #hit(tap: { readonly x: number; readonly y: number }, tell: Tell): void {
    const s = this.state;
    const { ball } = s;
    const near = length(tap.x - ball.x, tap.y - ball.y) <= TAP_REACH;
    const part = PARTS.find(({ below }) => ball.y < below);
    if (!near || !part || s.hitAgo < 14) {
      tell({ type: 'swing' });
      return;
    }
    ball.vy = part.lift + this.gravity * 0.06;
    ball.vx = clamp(ball.vx * 0.35 + (ball.x - tap.x) * 3.4, -1.9, 1.9);
    s.combo = s.part !== null && s.part !== part.name ? Math.min(4, s.combo + 1) : 0;
    s.part = part.name;
    s.hitAgo = 0;
    s.touches++;
    s.points += 1 + s.combo;
    tell({ type: 'kick' });
    if (s.combo > 0) tell({ type: 'combo' });
  }

  #lookForStar(tell: Tell): void {
    const s = this.state;
    if (!s.star) {
      if (s.touches >= 3 && this.#rng.chance(0.45 * STEP_SECONDS)) {
        const x = this.#rng.range(-1.2, 1.2);
        s.star = { x, y: this.#rng.range(2.5, 3.7), left: 5 * STEPS_PER_SECOND };
      }
      return;
    }
    if (length(s.star.x - s.ball.x, s.star.y - s.ball.y) < STAR_REACH) {
      s.points += 5;
      s.star = null;
      tell({ type: 'star' });
    } else if (--s.star.left <= 0) s.star = null;
  }

  #drop(tell: Tell): void {
    const s = this.state;
    s.lives--;
    tell({ type: 'drop' });
    if (s.lives <= 0) {
      this.#finish(tell);
      return;
    }
    s.phase = 'serve';
    s.since = 0;
    s.ball = { x: this.#rng.range(-0.6, 0.6), y: 3, vx: 0, vy: 0 };
    s.part = null;
    s.combo = 0;
    s.star = null;
  }

  #finish(tell: Tell): void {
    this.state.phase = 'over';
    this.state.result = this.state.points;
    tell({ type: 'over' });
  }
}
