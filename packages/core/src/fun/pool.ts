import { STEPS_PER_SECOND } from '../clock.ts';
import { clamp, cos, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import { discSpeed, knock, roll, separate, type Aim, type Disc } from './discs.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres. The table stands upright on the screen. */
export const TABLE = { width: 1, length: 1.9 } as const;
export const POOL_RADIUS = 0.036;
export const POCKET_RADIUS = 0.068;
export const POCKETS: readonly (readonly [x: number, y: number])[] = [
  [0, 0],
  [TABLE.width, 0],
  [-0.015, TABLE.length / 2],
  [TABLE.width + 0.015, TABLE.length / 2],
  [0, TABLE.length],
  [TABLE.width, TABLE.length],
];
export const SHOTS = 8;
const FASTEST = 4.4;
const DRAG = 0.62;
const LONGEST = 9 * STEPS_PER_SECOND;
export const POOL_BALLS = 6;

export interface PoolBall extends Disc {
  /** 0 for the white one. */
  readonly number: number;
  sunk: boolean;
}

export interface PoolState {
  phase: 'aim' | 'roll' | 'over';
  since: number;
  balls: PoolBall[];
  shots: number;
  sunk: number;
  fouls: number;
  result: number | null;
}

/** Six balls and eight shots. What is left of the shots counts as well. */
export class Pool implements FunGame {
  readonly name = 'pool';
  readonly state: PoolState;

  constructor(seed: number) {
    const rng = Rng.fromSeed(seed).fork('pool');
    const balls: PoolBall[] = [
      { number: 0, x: TABLE.width / 2, y: 0.42, vx: 0, vy: 0, sunk: false },
    ];
    // A loose triangle, a little different every time.
    let number = 0;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i <= row; i++) {
        balls.push({
          number: ++number,
          x: TABLE.width / 2 + (i - row / 2) * 0.095 + rng.range(-0.012, 0.012),
          y: 1.18 + row * 0.085 + rng.range(-0.01, 0.01),
          vx: 0,
          vy: 0,
          sunk: false,
        });
      }
    }
    this.state = { phase: 'aim', since: 0, balls, shots: SHOTS, sunk: 0, fouls: 0, result: null };
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number | null {
    return null;
  }

  get points(): number {
    const { sunk, fouls, shots } = this.state;
    return Math.max(0, sunk * 10 - fouls * 5) + (sunk === POOL_BALLS ? shots * 10 : 0);
  }

  get white(): PoolBall {
    const [white] = this.state.balls;
    if (!white) throw new Error('no white ball');
    return white;
  }

  shoot({ angle, power }: Aim, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase !== 'aim') return;
    const speed = clamp(power, 0.05, 1) * FASTEST;
    this.white.vx = cos(angle) * speed;
    this.white.vy = sin(angle) * speed;
    s.phase = 'roll';
    s.since = 0;
    s.shots--;
    tell({ type: 'cue' });
  }

  /** The first ball or cushion in a direction, to draw the line of aim. */
  sight(angle: number): { x: number; y: number; hit: PoolBall | null } {
    const { white } = this;
    const [dx, dy] = [cos(angle), sin(angle)];
    let nearest = 9;
    let hit: PoolBall | null = null;
    for (const ball of this.state.balls) {
      if (ball === white || ball.sunk) continue;
      const [ox, oy] = [ball.x - white.x, ball.y - white.y];
      const along = ox * dx + oy * dy;
      const aside = Math.abs(ox * dy - oy * dx);
      if (along <= 0 || aside >= POOL_RADIUS * 2) continue;
      const away = along - Math.sqrt(4 * POOL_RADIUS * POOL_RADIUS - aside * aside);
      if (away < nearest) [nearest, hit] = [away, ball];
    }
    const walls = [
      dx > 0
        ? (TABLE.width - POOL_RADIUS - white.x) / dx
        : dx < 0
          ? (POOL_RADIUS - white.x) / dx
          : 9,
      dy > 0
        ? (TABLE.length - POOL_RADIUS - white.y) / dy
        : dy < 0
          ? (POOL_RADIUS - white.y) / dy
          : 9,
    ];
    const wall = Math.max(0, Math.min(...walls));
    if (wall < nearest) [nearest, hit] = [wall, null];
    return { x: white.x + dx * nearest, y: white.y + dy * nearest, hit };
  }

  step(tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase !== 'roll') return;
    s.since++;
    const live = s.balls.filter(({ sunk }) => !sunk);
    for (const ball of live) {
      roll(ball, DRAG);
      this.#pocket(ball, tell);
      if (!ball.sunk) cushion(ball, tell);
    }
    live.forEach((one, i) => {
      for (const other of live.slice(i + 1)) {
        if (one.sunk || other.sunk) continue;
        if (knock(one, other, POOL_RADIUS * 2, 0.94) > 0.15) tell({ type: 'click' });
        separate(one, other, POOL_RADIUS * 2);
      }
    });
    const still = live.every((ball) => ball.sunk || discSpeed(ball) < 0.012);
    if (still || s.since > LONGEST) this.#rest(tell);
  }

  #pocket(ball: PoolBall, tell: Tell): void {
    const s = this.state;
    if (!POCKETS.some(([x, y]) => length(ball.x - x, ball.y - y) < POCKET_RADIUS)) return;
    ball.sunk = true;
    ball.vx = ball.vy = 0;
    if (ball.number === 0) {
      s.fouls++;
      tell({ type: 'foul' });
    } else {
      s.sunk++;
      tell({ type: 'potted' });
    }
  }

  #rest(tell: Tell): void {
    const s = this.state;
    for (const ball of s.balls) ball.vx = ball.vy = 0;
    const { white } = this;
    if (white.sunk) {
      white.sunk = false;
      Object.assign(white, { x: TABLE.width / 2, y: 0.42 });
      // Somebody may lie there already.
      for (const ball of s.balls) if (ball !== white && !ball.sunk) separate(ball, white, 0.08);
    }
    if (s.sunk === POOL_BALLS || s.shots === 0) {
      s.phase = 'over';
      s.result = this.points;
      tell({ type: 'over' });
    } else s.phase = 'aim';
  }
}

/** The cushions, with openings at the pockets. */
function cushion(ball: PoolBall, tell: Tell): void {
  const near = POCKETS.some(([x, y]) => length(ball.x - x, ball.y - y) < POCKET_RADIUS * 1.45);
  if (near) return;
  const hit = (into: number): void => {
    if (into > 0.3) tell({ type: 'cushion' });
  };
  if (ball.x < POOL_RADIUS || ball.x > TABLE.width - POOL_RADIUS) {
    hit(Math.abs(ball.vx));
    ball.x = clamp(ball.x, POOL_RADIUS, TABLE.width - POOL_RADIUS);
    ball.vx *= -0.78;
  }
  if (ball.y < POOL_RADIUS || ball.y > TABLE.length - POOL_RADIUS) {
    hit(Math.abs(ball.vy));
    ball.y = clamp(ball.y, POOL_RADIUS, TABLE.length - POOL_RADIUS);
    ball.vy *= -0.78;
  }
}
