import {
  POCKET_RADIUS,
  POCKETS,
  POOL_RADIUS,
  TABLE,
  type Aim,
  type FunEvent,
  type Pool,
  type PoolBall,
} from '@pk/core';
import { INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { box, figures, line, oval, type Screen } from './canvas.ts';
import { Pull } from './pull.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

const BALLS = [INK.white, INK.yellow, INK.blue, INK.red, INK.purple, INK.orange, 0x2f9f6b];
const RIM = 0.09;

/** The table from above. Pull back like with a cue, the line shows where the white one goes. */
export class PoolView implements FunView<Aim | null> {
  readonly #game: Pool;
  readonly #pull = new Pull();
  readonly #words = new Words();
  #falling: { ball: PoolBall; x: number; y: number; age: number }[] = [];
  #place = { x: 0, y: 0, metre: 1 };
  #points = 0;

  constructor(game: Pool) {
    this.#game = game;
  }

  scaled(): void {}

  touch(touch: Touch): void {
    this.#pull.touch(touch, this.#game.state.phase === 'aim');
  }

  input(): Aim | null {
    return this.#pull.take();
  }

  hear(event: FunEvent): void {
    if (event.type !== 'potted' && event.type !== 'foul') return;
    const gained = this.#game.points - this.#points;
    this.#points = this.#game.points;
    if (event.type === 'potted') {
      this.#words.say(`+${Math.max(0, gained)}`, 0.5, 0.48, INK.gold, 7);
    }
    for (const ball of this.#game.state.balls) {
      if (!ball.sunk || this.#falling.some((each) => each.ball === ball)) continue;
      this.#falling.push({ ball, x: ball.x, y: ball.y, age: 0 });
    }
  }

  #at(x: number, y: number): readonly [number, number] {
    const { x: left, y: bottom, metre } = this.#place;
    return [left + x * metre, bottom - y * metre];
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state, white } = this.#game;
    const metre = Math.min(
      (width * 0.94) / (TABLE.width + RIM * 2),
      (height * 0.8) / (TABLE.length + RIM * 2),
    );
    this.#place = {
      x: (width - TABLE.width * metre) / 2,
      y: height * 0.52 + (TABLE.length * metre) / 2,
      metre,
    };
    this.#table(screen);
    const size = POOL_RADIUS * metre;
    for (const fall of this.#falling) {
      fall.age += seconds * 3.5;
      if (fall.age < 1) this.#ball(screen, fall.ball, fall.x, fall.y, size * (1 - fall.age * 0.6));
    }
    this.#falling = this.#falling.filter(({ ball, age }) => age < 1 || ball.sunk);
    for (const ball of state.balls) {
      if (!ball.sunk) this.#ball(screen, ball, ball.x, ball.y, size);
    }
    const aim = this.#pull.aim;
    if (state.phase === 'aim') {
      const [x, y] = this.#at(white.x, white.y);
      if (aim) this.#cue(screen, aim, size);
      else if (Math.floor(performance.now() / 400) % 2 === 0) {
        for (let i = 0; i < 12; i++) {
          const angle = (i * Math.PI) / 6;
          const away = size + 6;
          box(screen, INK.gold, x + Math.cos(angle) * away, y + Math.sin(angle) * away, 2, 2);
        }
      }
    }
    // The shots that are left, as cues on the wall.
    for (let i = 0; i < state.shots; i++) {
      const x = width / 2 + (i - (state.shots - 1) / 2) * 16;
      box(screen, INK.black, x - 3, height - 27, 6, 20);
      box(screen, 0xd9b25a, x - 2, height - 26, 4, 18);
      box(screen, INK.cyan, x - 2, height - 26, 4, 3);
    }
    this.#words.draw(screen, seconds);
  }

  #cue(screen: Screen, { angle, power }: Aim, size: number): void {
    const { white } = this.#game;
    const { metre } = this.#place;
    const [x, y] = this.#at(white.x, white.y);
    const end = this.#game.sight(angle);
    const [ex, ey] = this.#at(end.x, end.y);
    const long = Math.hypot(ex - x, ey - y);
    for (let i = size + 6; i < long - size; i += 9) {
      const share = i / long;
      box(screen, INK.white, x + (ex - x) * share - 1, y + (ey - y) * share - 1, 2, 2, 0.9);
    }
    for (let i = 0; i < 16; i++) {
      const turn = (i * Math.PI) / 8;
      box(screen, INK.white, ex + Math.cos(turn) * size, ey + Math.sin(turn) * size, 1, 1);
    }
    if (end.hit) {
      // A short line for the ball that is hit.
      const [hx, hy] = this.#at(end.hit.x, end.hit.y);
      const way = Math.atan2(hy - ey, hx - ex);
      const far = size + metre * 0.09;
      const [dx, dy] = [Math.cos(way), Math.sin(way)];
      line(screen, INK.gold, hx + dx * size, hy + dy * size, hx + dx * far, hy + dy * far, 2);
    }
    const [dx, dy] = [Math.cos(angle), -Math.sin(angle)];
    const back = size + 4 + power * metre * 0.3;
    const tail = back + metre * 0.75;
    const stick = (color: number, from: number, to: number, wide: number): void => {
      line(screen, color, x - dx * from, y - dy * from, x - dx * to, y - dy * to, wide);
    };
    stick(INK.black, back - 1, tail + 1, 7);
    stick(0xe0b56a, back, tail, 4);
    stick(INK.cyan, back, back + 4, 4);
    stick(0x6b3a22, tail - metre * 0.25, tail, 5);
    // Strength, from green to red.
    const { width, height } = screen;
    const wide = width * 0.5;
    box(screen, INK.black, width / 2 - wide / 2 - 2, height - 44, wide + 4, 10);
    const color = power > 0.75 ? INK.red : power > 0.45 ? INK.gold : INK.leaf;
    box(screen, color, width / 2 - wide / 2, height - 42, wide * power, 6);
  }

  #ball(screen: Screen, { number }: PoolBall, x: number, y: number, size: number): void {
    const [px, py] = this.#at(x, y);
    const color = BALLS[number] ?? INK.white;
    oval(screen, INK.black, px + 2, py + 3, size + 1, size + 1, 0.35);
    oval(screen, INK.black, px, py, size + 1);
    oval(screen, color, px, py, size);
    oval(screen, darker(color), px + size * 0.25, py + size * 0.35, size * 0.65, size * 0.55);
    oval(screen, color, px - size * 0.1, py - size * 0.1, size * 0.8);
    if (number > 0) {
      oval(screen, INK.white, px, py, size * 0.55);
      if (size > 8) figures(screen, String(number), px, py - 2, 1, INK.black, 1, null);
    }
    oval(screen, INK.white, px - size * 0.4, py - size * 0.5, size * 0.2);
  }

  #table(screen: Screen): void {
    const { width, height } = screen;
    const { metre } = this.#place;
    box(screen, 0x3a2530, 0, 0, width, height);
    for (let y = 0; y < height; y += 26) {
      for (let x = ((y / 26) % 2) * 26; x < width; x += 52) {
        box(screen, 0x452d3a, x, y, 26, 26);
      }
    }
    const [left, top] = this.#at(0, TABLE.length);
    const [wide, tall] = [TABLE.width * metre, TABLE.length * metre];
    const rim = RIM * metre;
    box(screen, INK.black, left - rim - 2, top - rim - 2, wide + rim * 2 + 4, tall + rim * 2 + 8);
    box(screen, 0x8a4f2a, left - rim, top - rim, wide + rim * 2, tall + rim * 2);
    box(screen, 0xa9683a, left - rim, top - rim, wide + rim * 2, 3);
    box(screen, 0x17603f, left - rim * 0.35, top - rim * 0.35, wide + rim * 0.7, tall + rim * 0.7);
    box(screen, 0x1f8a5a, left, top, wide, tall);
    for (let i = 0; i < 70; i++) {
      box(screen, 0x249463, left + ((i * 53) % wide), top + ((i * 97) % tall), 3, 1);
    }
    for (let i = 1; i < 8; i++) {
      if (i === 4) continue;
      for (const x of [left - rim * 0.7, left + wide + rim * 0.55]) {
        box(screen, INK.white, x, top + (tall * i) / 8 - 1, 3, 3);
      }
    }
    const [, head] = this.#at(0, 0.42);
    box(screen, 0x49b184, left, head, wide, 1);
    for (const [x, y] of POCKETS) {
      const [px, py] = this.#at(x, y);
      oval(screen, 0x6b3a22, px, py, POCKET_RADIUS * metre + 3);
      oval(screen, 0x120d12, px, py, POCKET_RADIUS * metre);
    }
  }
}
