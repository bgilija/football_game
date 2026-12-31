import {
  BOWL_RADIUS,
  HEAD_PIN,
  LANE_END,
  LANE_HALF,
  MOST_ASIDE,
  type Bowling,
  type FunEvent,
  type Throw,
} from '@pk/core';
import { INK } from '../art/brush.ts';
import { css } from '../art/palette.ts';
import { darker } from '../art/people.ts';
import { box, figures, line, oval, type Screen } from './canvas.ts';
import { throwFrom, type Sample } from './throw.ts';
import type { FunView, Touch } from './view.ts';

/** Metres from the camera to the foul line, and how much a metre there is of the width. */
const NEAR = 5;

export class BowlingView implements FunView<Throw | null> {
  readonly #game: Bowling;
  #samples: Sample[] = [];
  #finger: number | null = null;
  /** Where the finger took the ball, and where the ball was. */
  #grip = { x: 0, ball: 0 };
  #aside = 0;
  #wanted: Throw | null = null;
  #camera = 0;
  #fallen = new Map<number, number>();
  #count = 0;
  #word: { text: string; color: number; left: number } | null = null;
  #zoom = 1;
  #roll = 0;

  constructor(game: Bowling) {
    this.#game = game;
  }

  scaled(zoom: number): void {
    this.#zoom = zoom;
  }

  /** CSS pixels for a metre at the foul line. */
  static metre(width: number): number {
    return Math.min(width, 430) * 0.62;
  }

  touch({ kind, id, x, y, width, time }: Touch): void {
    const { state } = this.#game;
    if (kind === 'down') {
      if (this.#finger !== null || state.phase !== 'aim') return;
      this.#finger = id;
      this.#samples = [{ x, y, time }];
      this.#grip = { x, ball: this.#aside };
      return;
    }
    if (id !== this.#finger) return;
    if (kind === 'move') {
      this.#samples.push({ x, y, time });
      const first = this.#samples[0];
      // Until the finger goes up, it carries the ball to a side.
      if (first && first.y - y < 24) {
        const moved = this.#grip.ball + (x - this.#grip.x) / BowlingView.metre(width);
        this.#aside = Math.max(-MOST_ASIDE, Math.min(MOST_ASIDE, moved));
      }
      return;
    }
    this.#samples.push({ x, y, time });
    this.#finger = null;
    this.#wanted = throwFrom(this.#samples, this.#aside);
    this.#samples = [];
  }

  input(): Throw | null {
    if (this.#game.state.phase === 'aim') this.#game.place(this.#aside);
    const wanted = this.#wanted;
    this.#wanted = null;
    return wanted;
  }

  hear(event: FunEvent): void {
    if (event.type === 'strike') this.#say('x', INK.gold);
    else if (event.type === 'spare') this.#say('+', INK.leaf);
    if (event.type === 'roll') this.#count = 0;
    if (event.type === 'pin') this.#count++;
  }

  #say(text: string, color: number): void {
    this.#word = { text, color, left: 1.3 };
  }

  #project(screen: Screen, x: number, y: number, up = 0): { x: number; y: number; m: number } {
    const { width, height } = screen;
    const away = Math.max(0.8, y - this.#camera + NEAR);
    const m = ((BowlingView.metre(width * this.#zoom) / this.#zoom) * NEAR) / away;
    return {
      x: width / 2 + x * m,
      y: height * 0.17 + (height * 0.64 * NEAR) / away - up * m,
      m,
    };
  }

  draw(screen: Screen, seconds: number): void {
    const { state } = this.#game;
    const { ball, pins, phase } = state;
    const rolling = phase === 'roll' || phase === 'settle';
    const goal = rolling ? Math.max(0, Math.min(11.5, ball.y - 3.5)) : 0;
    const speed = rolling ? 7 : 3.2;
    this.#camera += (goal - this.#camera) * Math.min(1, seconds * speed);
    this.#roll += ball.vy * seconds;
    this.#hall(screen);
    this.#lane(screen);
    const standing = pins
      .map((pin, index) => ({ pin, index }))
      .filter(({ pin }) => !pin.gone)
      .sort((a, b) => b.pin.y - a.pin.y);
    const ballLast = ball.y < HEAD_PIN - 0.2;
    if (!ballLast) this.#ball(screen);
    for (const { pin, index } of standing) {
      if (pin.standing) this.#fallen.delete(index);
      else this.#fallen.set(index, Math.min(1, (this.#fallen.get(index) ?? 0) + seconds * 4.5));
      if (!ballLast || pin.y <= LANE_END + 0.3) {
        this.#pin(screen, pin.x, pin.y, this.#fallen.get(index) ?? 0, pin.vx);
      }
    }
    if (ballLast) this.#ball(screen);
    if (phase === 'aim') this.#guide(screen);
    if (this.#word) {
      this.#word.left -= seconds;
      const size = Math.round(screen.width / 16);
      const { text, color, left } = this.#word;
      figures(
        screen,
        text,
        screen.width / 2,
        screen.height * 0.36,
        size,
        color,
        Math.min(1, left * 2),
      );
      if (left <= 0) this.#word = null;
    } else if (phase === 'settle' && this.#count > 0) {
      const size = Math.round(screen.width / 26);
      figures(screen, String(this.#count), screen.width / 2, screen.height * 0.4, size, INK.white);
    }
  }

  #hall(screen: Screen): void {
    const { width, height } = screen;
    box(screen, 0x2a2148, 0, 0, width, height);
    // Neon and stars on the wall.
    for (let i = 0; i < 26; i++) {
      const color = [INK.pink, INK.cyan, INK.gold][i % 3] ?? INK.pink;
      box(screen, color, (i * 47) % width, (i * 29) % (height * 0.16), 2, 2, 0.6);
    }
    const far = this.#project(screen, 0, LANE_END + 0.6);
    const wide = LANE_HALF * far.m * 2.2;
    const tall = far.m * 0.95;
    // The machine behind the pins.
    box(screen, INK.black, 0, far.y - tall, width, tall);
    box(screen, 0x4a3a86, 0, far.y - tall * 2.1, width, tall * 1.15);
    box(screen, INK.pink, 0, far.y - tall * 1.02, width, 2);
    box(screen, INK.cyan, 0, far.y - tall * 2.1, width, 2);
    for (let i = -3; i <= 3; i++) {
      const x = width / 2 + i * wide * 1.1;
      oval(screen, INK.white, x, far.y - tall * 1.55, tall * 0.13, tall * 0.34);
      oval(screen, INK.red, x, far.y - tall * 1.66, tall * 0.08, tall * 0.04);
    }
  }

  #lane(screen: Screen): void {
    const { g, width, height } = screen;
    const end = this.#project(screen, 0, LANE_END + 0.6).y;
    const metre = (y: number): number => {
      const away = (height * 0.64 * NEAR) / Math.max(1, y - height * 0.17);
      return away + this.#camera - NEAR;
    };
    for (let y = Math.ceil(end); y < height; y++) {
      const far = metre(y);
      const { m } = this.#project(screen, 0, far);
      const half = LANE_HALF * m;
      const gutter = 0.23 * m;
      const middle = width / 2;
      const row = (color: number, x: number, w: number): void => {
        g.fillStyle = css(color);
        g.fillRect(Math.round(x), y, Math.ceil(w), 1);
      };
      // The lanes beside, behind a low wall.
      for (const side of [-1, 1]) {
        const strip = (color: number, from: number, wide: number): void => {
          row(color, side > 0 ? middle + from : middle - from - wide, wide);
        };
        const wall = half + gutter;
        strip(0x5a4a9a, wall, m * 0.2);
        strip(0x7a68c0, wall, m * 0.04);
        strip(0x2b2b33, wall + m * 0.2, gutter);
        strip(0xb98348, wall + m * 0.2 + gutter, half * 2);
        strip(0x2b2b33, wall + m * 0.2 + gutter + half * 2, gutter);
      }
      row(0x2b2b33, middle - half - gutter, half * 2 + gutter * 2);
      row(0x4a505c, middle - half - gutter * 0.7, gutter * 0.4);
      row(0x4a505c, middle + half + gutter * 0.3, gutter * 0.4);
      if (far < -0.05) {
        row(0x8a5a34, middle - half - gutter, half * 2 + gutter * 2);
        if (far > -0.14) row(INK.black, middle - half - gutter, half * 2 + gutter * 2);
        continue;
      }
      // Boards of two woods.
      const boards = 13;
      for (let i = 0; i < boards; i++) {
        const light = i % 2 === 0;
        row(
          light ? 0xe0ae68 : 0xd6a25c,
          middle - half + (i * half * 2) / boards,
          (half * 2) / boards + 1,
        );
      }
    }
    // Arrows show the way.
    for (let i = -3; i <= 3; i++) {
      const spot = this.#project(screen, i * 0.145, 4.6 - Math.abs(i) * 0.32);
      const tall = Math.max(4, Math.round(spot.m * 0.13));
      for (let k = 0; k < tall; k++) {
        const wide = Math.max(1, (spot.m * 0.075 * (tall - k)) / tall);
        box(screen, 0x8a4630, spot.x - wide / 2, spot.y - k, wide, 1);
      }
    }
  }

  #pin(screen: Screen, x: number, y: number, fallen: number, way: number): void {
    const foot = this.#project(screen, x, y);
    const { m } = foot;
    const tall = m * 0.44;
    const side = way >= 0 ? 1 : -1;
    // A falling pin turns to the side in which it was pushed.
    const angle = fallen * 1.45 * side;
    const [sx, sy] = [Math.sin(angle), Math.cos(angle)];
    oval(screen, INK.black, foot.x, foot.y, m * 0.09, m * 0.03, 0.35);
    const parts = [
      [0.02, 0.045],
      [0.15, 0.062],
      [0.32, 0.07],
      [0.48, 0.055],
      [0.64, 0.034],
      [0.76, 0.034],
      [0.9, 0.044],
      [0.98, 0.03],
    ] as const;
    for (const edge of [1, 0]) {
      for (let k = 0; k < parts.length - 1; k++) {
        const [from, to] = [parts[k], parts[k + 1]];
        if (!from || !to) continue;
        for (let i = 0; i < 4; i++) {
          const share = i / 4;
          const up = (from[0] + (to[0] - from[0]) * share) * tall;
          const wide = (from[1] + (to[1] - from[1]) * share) * m;
          const color = edge ? INK.black : k === 4 ? INK.red : INK.white;
          const [px, py] = [foot.x + sx * up, foot.y - sy * up - wide * Math.abs(sx)];
          oval(screen, color, px, py, wide + edge, Math.max(1.5, tall * 0.07) + edge);
        }
      }
    }
  }

  #ball(screen: Screen): void {
    const { ball } = this.#game.state;
    if (ball.y > LANE_END + 0.5) return;
    const spot = this.#project(screen, ball.x, ball.y);
    const size = BOWL_RADIUS * spot.m * 1.15;
    const deep = ball.gutter ? size * 0.5 : 0;
    const y = spot.y - size * 0.8 + deep;
    oval(screen, INK.black, spot.x, spot.y + deep, size * 1.05, size * 0.35, 0.35);
    oval(screen, INK.black, spot.x, y, size + 1.5);
    oval(screen, INK.blue, spot.x, y, size);
    oval(screen, darker(INK.blue), spot.x + size * 0.2, y + size * 0.35, size * 0.7, size * 0.55);
    oval(screen, 0x9db8f2, spot.x - size * 0.4, y - size * 0.45, size * 0.26);
    // The holes go round with the ball.
    const turn = this.#roll / BOWL_RADIUS;
    for (const [dx, dy] of [
      [-0.2, 0],
      [0.16, -0.1],
      [0, 0.24],
    ] as const) {
      const angle = turn + dy * 2;
      if (Math.cos(angle) < 0.1) continue;
      oval(screen, INK.black, spot.x + dx * size, y - Math.sin(angle) * size * 0.8, size * 0.1);
    }
  }

  /** While the finger goes up, dots show where the ball would run. */
  #guide(screen: Screen): void {
    const aim = this.#finger === null ? null : throwFrom(this.#samples, this.#aside);
    const { ball } = this.#game.state;
    if (aim) {
      for (let i = 1; i <= 7; i++) {
        const y = i * 1.1;
        const spot = this.#project(screen, aim.x + Math.tan(aim.angle) * y, y);
        oval(screen, INK.white, spot.x, spot.y, spot.m * 0.022, spot.m * 0.012);
      }
      return;
    }
    const spot = this.#project(screen, ball.x, 0);
    const beat = Math.floor(performance.now() / 400) % 2;
    const size = spot.m * 0.05;
    for (const side of [-1, 1]) {
      const x = spot.x + side * spot.m * (0.2 + beat * 0.02);
      const y = spot.y - spot.m * 0.1;
      line(screen, INK.gold, x, y - size, x + side * size, y, 3);
      line(screen, INK.gold, x, y + size, x + side * size, y, 3);
    }
    const top = spot.y - spot.m * (0.36 + beat * 0.03);
    line(screen, INK.gold, spot.x - size * 1.4, top + size * 1.4, spot.x, top, 3);
    line(screen, INK.gold, spot.x + size * 1.4, top + size * 1.4, spot.x, top, 3);
  }
}
