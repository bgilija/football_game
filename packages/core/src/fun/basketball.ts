import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, cos, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import { bounceOff, type Aim, type Disc } from './discs.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres. The hoop hangs at x = 0 and he throws from the left. */
export const HOOP_HEIGHT = 3.05;
export const HOOP_HALF = 0.25;
export const BASKET_RADIUS = 0.125;
export const BOARD = { x: 0.42, y: 2.85, w: 0.06, h: 1.15 } as const;
export const HANDS = 1.95;
export const BASKET_SPEED = 10.5;
export const BASKET_GRAVITY = 8.4;
const LENGTH = 45 * STEPS_PER_SECOND;
const LONGEST = Math.round(3 * STEPS_PER_SECOND);

export interface BasketballState {
  steps: number;
  phase: 'aim' | 'fly' | 'over';
  since: number;
  ball: Disc;
  /** Metres from the hoop. */
  distance: number;
  /** It touched the ring or the board on its way. */
  touched: boolean;
  scored: boolean;
  misses: number;
  streak: number;
  points: number;
  result: number | null;
}

/** Throws at a hoop from changing places. A clean one counts three, and hits in a row more. */
export class Basketball implements FunGame {
  readonly name = 'basketball';
  readonly state: BasketballState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('basketball');
    this.state = {
      steps: 0,
      phase: 'aim',
      since: 0,
      ball: { x: 0, y: HANDS, vx: 0, vy: 0 },
      distance: 0,
      touched: false,
      scored: false,
      misses: 0,
      streak: 0,
      points: 0,
      result: null,
    };
    this.#move();
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  /** Another place, near at first and farther with every hit. */
  #move(): void {
    const s = this.state;
    const far = Math.min(1, s.points / 40);
    s.distance = this.#rng.range(2.3 + far * 1.1, 3.6 + far * 2.2);
    this.#hold();
  }

  #hold(): void {
    const s = this.state;
    s.ball = { x: -s.distance, y: HANDS, vx: 0, vy: 0 };
    s.phase = 'aim';
    s.since = 0;
    s.touched = false;
    s.scored = false;
  }

  /** The way of a throw without board and ring, to be shown while he aims. */
  static path(from: Disc, aim: Aim, seconds: number, count: number): { x: number; y: number }[] {
    const speed = clamp(aim.power, 0, 1) * BASKET_SPEED;
    return Array.from({ length: count }, (_, i) => {
      const t = ((i + 1) * seconds) / count;
      return {
        x: from.x + cos(aim.angle) * speed * t,
        y: from.y + sin(aim.angle) * speed * t - (BASKET_GRAVITY * t * t) / 2,
      };
    });
  }

  throw(aim: Aim, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase !== 'aim') return;
    const speed = clamp(aim.power, 0.15, 1) * BASKET_SPEED;
    s.ball.vx = cos(aim.angle) * speed;
    s.ball.vy = sin(aim.angle) * speed;
    s.phase = 'fly';
    s.since = 0;
    tell({ type: 'throw' });
  }

  step(tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    if (s.phase === 'aim') {
      if (s.steps >= LENGTH) this.#finish(tell);
      return;
    }
    s.since++;
    const { ball } = s;
    const before = ball.y;
    ball.vy -= BASKET_GRAVITY * STEP_SECONDS;
    ball.x += ball.vx * STEP_SECONDS;
    ball.y += ball.vy * STEP_SECONDS;
    if (bounceOff(ball, BASKET_RADIUS, BOARD, 0.55) > 0.4) this.#clank(tell);
    for (const side of [-1, 1]) {
      const ring = { x: side * HOOP_HALF, y: HOOP_HEIGHT, w: 0.001, h: 0.001 };
      if (bounceOff(ball, BASKET_RADIUS + 0.015, ring, 0.5) > 0.3) this.#clank(tell);
    }
    const through = before >= HOOP_HEIGHT && ball.y < HOOP_HEIGHT && ball.vy < 0;
    if (!s.scored && through && Math.abs(ball.x) < HOOP_HALF) {
      s.scored = true;
      s.streak++;
      s.points += (s.touched ? 2 : 3) + Math.min(3, s.streak - 1);
      // The net takes its speed away.
      ball.vx *= 0.2;
      ball.vy *= 0.45;
      tell({ type: 'basket', clean: !s.touched });
    }
    const down = ball.y < BASKET_RADIUS && ball.vy < 0;
    if (down) {
      ball.y = BASKET_RADIUS;
      ball.vy *= -0.6;
      if (length(ball.vx, ball.vy) > 1) tell({ type: 'bounce' });
    }
    if ((down && s.since > 20) || s.since > LONGEST || Math.abs(ball.x) > 9) this.#next(tell);
  }

  #clank(tell: Tell): void {
    this.state.touched = true;
    tell({ type: 'ring' });
  }

  #next(tell: Tell): void {
    const s = this.state;
    if (s.scored) s.misses = 0;
    else {
      s.streak = 0;
      s.misses++;
    }
    if (s.steps >= LENGTH) {
      this.#finish(tell);
      return;
    }
    // After two misses he may try from somewhere else.
    if (s.scored || s.misses >= 2) {
      s.misses = 0;
      this.#move();
    } else this.#hold();
  }

  #finish(tell: Tell): void {
    this.state.phase = 'over';
    this.state.result = this.state.points;
    tell({ type: 'over' });
  }
}
