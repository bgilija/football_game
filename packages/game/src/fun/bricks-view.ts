import {
  BRICK,
  BRICK_COLUMNS,
  HALL,
  PADDLE_Y,
  PUCK_RADIUS,
  type Bricks,
  type FunEvent,
} from '@pk/core';
import { INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { box, figures, oval, type Screen } from './canvas.ts';
import type { FunView, Touch } from './view.ts';

const COLORS = [INK.red, INK.orange, INK.gold, INK.leaf, INK.cyan];
const LIGHT = [0xf0919d, 0xf9bd83, 0xf9e3a0, 0xb8e6b4, 0x9bdbe3];

/** The screen of an old machine. The paddle follows the finger, wherever it lies. */
export class BricksView implements FunView<number | null> {
  readonly #game: Bricks;
  #finger: number | null = null;
  #x: number | null = null;
  #sparks: { x: number; y: number; vx: number; vy: number; age: number; color: number }[] = [];
  #trail: { x: number; y: number }[] = [];
  #left = new Map<object, { x: number; y: number; color: number }>();

  constructor(game: Bricks) {
    this.#game = game;
  }

  scaled(): void {}

  static scale(width: number, height: number): number {
    return Math.min((width * 0.94) / HALL.width, (height * 0.82) / HALL.height);
  }

  touch({ kind, id, x, width, height }: Touch): void {
    if (kind === 'down') this.#finger ??= id;
    if (id !== this.#finger) return;
    this.#x = (x - width / 2) / BricksView.scale(width, height) + HALL.width / 2;
    if (kind === 'up') this.#finger = null;
  }

  input(): number | null {
    return this.#x;
  }

  hear(event: FunEvent): void {
    if (event.type !== 'brick') return;
    const now = new Set<object>(this.#game.state.bricks);
    for (const [brick, { x, y, color }] of this.#left) {
      if (now.has(brick)) continue;
      this.#left.delete(brick);
      for (let i = 0; i < 9; i++) {
        this.#sparks.push({
          x: x + BRICK.width * Math.random(),
          y: y + BRICK.height * Math.random(),
          vx: (Math.random() - 0.5) * 7,
          vy: Math.random() * 5,
          age: 0,
          color,
        });
      }
    }
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state, paddleHalf } = this.#game;
    const unit = BricksView.scale(width, height);
    const left = width / 2 - (HALL.width / 2) * unit;
    const bottom = height * 0.54 + (HALL.height / 2) * unit;
    const at = (x: number, y: number): readonly [number, number] => [
      left + x * unit,
      bottom - y * unit,
    ];
    box(screen, 0x3b2b63, 0, 0, width, height);
    for (let i = 0; i < 40; i++) {
      const color = [INK.pink, INK.cyan, INK.gold][i % 3] ?? INK.pink;
      box(screen, color, (i * 71) % width, (i * 137) % height, 3, 3, 0.25);
    }
    const [, top] = at(0, HALL.height);
    const [wide, tall] = [HALL.width * unit, HALL.height * unit];
    box(screen, INK.black, left - 7, top - 7, wide + 14, tall + 14);
    box(screen, INK.pink, left - 5, top - 5, wide + 10, tall + 10);
    box(screen, INK.black, left - 2, top - 2, wide + 4, tall + 4);
    box(screen, 0x14152b, left, top, wide, tall);
    for (let i = 0; i < 45; i++) {
      const fall = (i * 83 + state.steps * (0.05 + (i % 3) * 0.05)) % tall;
      box(screen, INK.white, left + ((i * 47) % wide), top + fall, 1, 1, 0.45);
    }
    for (const brick of state.bricks) {
      const [x, y] = at(brick.x, brick.y + BRICK.height);
      const [w, h] = [wide / BRICK_COLUMNS, BRICK.height * unit];
      const strong = brick.left > 1;
      const color = strong ? INK.steel : (COLORS[brick.color] ?? INK.red);
      const light = strong ? INK.white : (LIGHT[brick.color] ?? INK.white);
      box(screen, darker(color), x + 1, y + 1, w - 2, h - 2);
      box(screen, light, x + 1, y + 1, w - 3, h - 4);
      box(screen, color, x + 3, y + 3, w - 5, h - 6);
      if (brick.gift) oval(screen, INK.white, x + w / 2, y + h / 2 - 1, 3);
      if (!this.#left.has(brick)) this.#left.set(brick, { x: brick.x, y: brick.y, color });
    }
    for (const gift of state.gifts) {
      const [x, y] = at(gift.x, gift.y);
      const color = gift.kind === 'wide' ? INK.leaf : INK.gold;
      box(screen, INK.black, x - 14, y - 8, 28, 16);
      box(screen, color, x - 12, y - 6, 24, 12);
      if (gift.kind === 'wide') {
        box(screen, INK.black, x - 7, y - 1, 14, 2);
        for (const side of [-1, 1]) box(screen, INK.black, x + side * 7 - 1, y - 3, 2, 6);
      } else for (const side of [-1, 0, 1]) oval(screen, INK.black, x + side * 6, y, 2);
    }
    const size = PUCK_RADIUS * unit;
    const [first] = state.balls;
    if (first) this.#trail.push({ x: first.x, y: first.y });
    if (this.#trail.length > 7) this.#trail.shift();
    this.#trail.forEach((spot, i) => {
      const [x, y] = at(spot.x, spot.y);
      oval(screen, INK.cyan, x, y, size * (0.3 + i * 0.08), size * (0.3 + i * 0.08), i * 0.06);
    });
    for (const ball of state.balls) {
      const [x, y] = at(ball.x, ball.y);
      oval(screen, INK.white, x, y, size);
      oval(screen, INK.steel, x + size * 0.3, y + size * 0.3, size * 0.45);
    }
    const [px, py] = at(state.paddle, PADDLE_Y);
    const half = paddleHalf * unit;
    const ending = state.wide > 0 && state.wide < 240 && Math.floor(state.wide / 15) % 2 === 0;
    const color = state.wide > 0 && !ending ? INK.leaf : INK.blue;
    box(screen, darker(color), px - half, py - 5, half * 2, 12);
    box(screen, color, px - half, py - 5, half * 2, 8);
    box(screen, INK.white, px - half + 3, py - 4, half * 2 - 6, 2, 0.8);
    for (const side of [-1, 1]) {
      box(screen, INK.red, side < 0 ? px - half : px + half - 7, py - 5, 7, 12);
    }
    for (const spark of this.#sparks) {
      spark.age += seconds;
      spark.vy -= 16 * seconds;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
      const [x, y] = at(spark.x, spark.y);
      if (y < bottom)
        box(screen, spark.color, x - 2, y - 2, 4, 4, Math.max(0, 1 - spark.age * 1.6));
    }
    this.#sparks = this.#sparks.filter(({ age }) => age < 0.6);
    const { worth } = this.#game;
    if (worth > 1) {
      const y = Math.min(height - 22, bottom + 16);
      figures(screen, `x${worth}`, left + wide - 22, y, 4, INK.gold);
    }
    for (let i = 0; i < state.lives; i++) {
      const y = Math.min(height - 10, bottom + 20);
      box(screen, INK.black, left + i * 34, y - 2, 28, 10);
      box(screen, INK.blue, left + i * 34 + 2, y, 24, 6);
    }
  }
}
