import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, cos, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import { bounceOff, type Disc } from './discs.ts';
import type { FunGame, Tell } from './types.ts';

/** Units of the screen of the machine. y grows upwards. */
export const HALL = { width: 10, height: 15 } as const;
export const BRICK = { width: 1.25, height: 0.62 } as const;
export const BRICK_COLUMNS = 8;
const ROWS = 4;
const TOP = 13.6;
export const PADDLE_Y = 1.1;
export const PUCK_RADIUS = 0.24;
const LENGTH = 60 * STEPS_PER_SECOND;
const BRICK_LIVES = 3;
/** So few are left out, because nobody likes to hunt for the last one. */
const FEW = 2;
/** Hits without losing a ball until every brick is worth one point more. */
const WARM = 14;
const WIDE_STEPS = 9 * STEPS_PER_SECOND;

export interface Brick {
  readonly x: number;
  readonly y: number;
  /** Hits that it still takes. */
  left: number;
  readonly color: number;
  readonly gift: 'wide' | 'balls' | null;
}

export interface BricksState {
  steps: number;
  phase: 'serve' | 'play' | 'over';
  since: number;
  /** Middle of the paddle. */
  paddle: number;
  wide: number;
  balls: Disc[];
  bricks: Brick[];
  gifts: { x: number; y: number; readonly kind: 'wide' | 'balls' }[];
  wall: number;
  lives: number;
  /** Bricks that were hit since he lost a ball. */
  streak: number;
  points: number;
  result: number | null;
}

/** The oldest game of the arcade: a wall, a ball and a paddle that follows the finger. */
export class Bricks implements FunGame {
  readonly name = 'bricks';
  readonly state: BricksState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('bricks');
    this.state = {
      steps: 0,
      phase: 'serve',
      since: 0,
      paddle: HALL.width / 2,
      wide: 0,
      balls: [],
      bricks: [],
      gifts: [],
      wall: 0,
      lives: BRICK_LIVES,
      streak: 0,
      points: 0,
      result: null,
    };
    this.#build();
    this.#serve();
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  get paddleHalf(): number {
    return this.state.wide > 0 ? 1.75 : 1.15;
  }

  /** Points for the next brick. */
  get worth(): number {
    return 1 + Math.min(3, Math.floor(this.state.streak / WARM));
  }

  get #speed(): number {
    return 9.6 + this.state.wall * 1.4 + (this.state.steps / LENGTH) * 5;
  }

  #build(): void {
    const s = this.state;
    s.wall++;
    s.bricks = [];
    const hole = this.#rng.int(0, 3);
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < BRICK_COLUMNS; column++) {
        // Every wall has another pattern of gaps.
        if (hole === 1 && (row + column) % 4 === 3) continue;
        if (hole === 2 && (column === 0 || column === 7) && row % 2 === 0) continue;
        if (hole === 3 && row > 0 && row < 4 && (column === 3 || column === 4)) continue;
        const gift = this.#rng.chance(0.16) ? this.#rng.pick(['wide', 'balls'] as const) : null;
        s.bricks.push({
          x: column * BRICK.width,
          y: TOP - (row + 1) * BRICK.height,
          left: row === 0 ? 2 : 1,
          color: row,
          gift,
        });
      }
    }
  }

  #serve(): void {
    const s = this.state;
    s.phase = 'serve';
    s.since = 0;
    s.balls = [{ x: s.paddle, y: PADDLE_Y + 0.5, vx: 0, vy: 0 }];
  }

  /** `finger` is the place of the thumb from 0 to the width of the screen, or null. */
  step(finger: number | null, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    s.since++;
    if (s.wide > 0) s.wide--;
    if (finger !== null) {
      const half = this.paddleHalf;
      const goal = clamp(finger, half, HALL.width - half);
      s.paddle += clamp(goal - s.paddle, -26 * STEP_SECONDS, 26 * STEP_SECONDS);
    }
    if (s.phase === 'serve') {
      const [ball] = s.balls;
      if (ball) ball.x = s.paddle;
      if (s.since > 0.8 * STEPS_PER_SECOND && ball) {
        const angle = this.#rng.range(1.2, 1.9);
        ball.vx = cos(angle) * this.#speed;
        ball.vy = sin(angle) * this.#speed;
        s.phase = 'play';
        tell({ type: 'click' });
      }
    } else for (const ball of [...s.balls]) this.#fly(ball, tell);
    this.#fall(tell);
    s.balls = s.balls.filter(({ y }) => y > -0.6);
    if (s.balls.length === 0) {
      s.lives--;
      s.streak = 0;
      tell({ type: 'drop' });
      if (s.lives > 0) this.#serve();
    }
    if (s.bricks.length <= FEW) {
      s.points += 20;
      tell({ type: 'star' });
      this.#build();
      this.#serve();
    }
    if (s.lives <= 0 || s.steps >= LENGTH) {
      s.phase = 'over';
      s.result = s.points;
      tell({ type: 'over' });
    }
  }

  #fly(ball: Disc, tell: Tell): void {
    const s = this.state;
    ball.x += ball.vx * STEP_SECONDS;
    ball.y += ball.vy * STEP_SECONDS;
    if (ball.x < PUCK_RADIUS) [ball.x, ball.vx] = [PUCK_RADIUS, Math.abs(ball.vx)];
    if (ball.x > HALL.width - PUCK_RADIUS) {
      [ball.x, ball.vx] = [HALL.width - PUCK_RADIUS, -Math.abs(ball.vx)];
    }
    if (ball.y > HALL.height - PUCK_RADIUS) {
      [ball.y, ball.vy] = [HALL.height - PUCK_RADIUS, -Math.abs(ball.vy)];
    }
    for (const brick of s.bricks) {
      const shape = { x: brick.x, y: brick.y, w: BRICK.width, h: BRICK.height };
      if (bounceOff(ball, PUCK_RADIUS, shape, 1) === 0) continue;
      brick.left--;
      s.streak++;
      s.points += this.worth;
      tell({ type: 'brick' });
      if (brick.left <= 0) {
        s.bricks = s.bricks.filter((each) => each !== brick);
        if (brick.gift) {
          s.gifts.push({ x: brick.x + BRICK.width / 2, y: brick.y, kind: brick.gift });
        }
      }
      break;
    }
    const half = this.paddleHalf;
    const beside = ball.x - s.paddle;
    if (ball.vy < 0 && Math.abs(ball.y - PADDLE_Y - 0.2) < 0.3 && Math.abs(beside) < half + 0.2) {
      // The nearer the end of the paddle, the flatter it leaves.
      const angle = 1.5708 - clamp(beside / half, -1, 1) * 1.02;
      ball.vx = cos(angle) * this.#speed;
      ball.vy = sin(angle) * this.#speed;
      ball.y = PADDLE_Y + 0.5;
      tell({ type: 'click' });
    }
    // Never flat for ever.
    const speed = length(ball.vx, ball.vy);
    if (speed > 0 && Math.abs(ball.vy) < speed * 0.16)
      ball.vy = speed * 0.2 * (ball.vy < 0 ? -1 : 1);
  }

  #fall(tell: Tell): void {
    const s = this.state;
    for (const gift of s.gifts) gift.y -= 3.4 * STEP_SECONDS;
    s.gifts = s.gifts.filter((gift) => {
      if (gift.y < 0) return false;
      const caught =
        Math.abs(gift.y - PADDLE_Y) < 0.4 && Math.abs(gift.x - s.paddle) < this.paddleHalf + 0.3;
      if (!caught) return true;
      s.points += 3;
      tell({ type: 'boost' });
      const [ball] = s.balls;
      if (gift.kind === 'wide') s.wide = WIDE_STEPS;
      else if (ball && s.phase === 'play') {
        for (const turn of [-0.4, 0.4]) {
          s.balls.push({
            ...ball,
            vx: ball.vx * cos(turn) - ball.vy * sin(turn),
            vy: Math.abs(ball.vx * sin(turn) + ball.vy * cos(turn)),
          });
        }
      }
      return false;
    });
  }
}
