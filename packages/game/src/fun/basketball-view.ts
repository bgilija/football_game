import {
  Basketball,
  BASKET_RADIUS,
  BOARD,
  HOOP_HALF,
  HOOP_HEIGHT,
  type Aim,
  type FunEvent,
} from '@pk/core';
import { INK } from '../art/brush.ts';
import { box, line, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import { man } from './man.ts';
import { Pull } from './pull.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

const GROUND = 0.82;
const ORANGE = 0xe07b2e;

/** The hall from the side: pull back anywhere, let go and the ball flies. */
export class BasketballView implements FunView<Aim | null> {
  readonly #game: Basketball;
  readonly #pull = new Pull();
  readonly #words = new Words();
  readonly #stand = sprite(42, 74, (b) => {
    man(b, 'throw', INK.blue);
  });
  readonly #after = sprite(42, 74, (b) => {
    man(b, 'stand', INK.blue);
  });
  readonly #ball: Sprite;
  #points = 0;
  #net = 0;
  #shake = 0;

  constructor(game: Basketball) {
    this.#game = game;
    this.#ball = sprite(17, 17, (b) => {
      b.oval(ORANGE, 8.5, 8.5, 8.4);
      b.line(INK.black, 8.5, 0, 8.5, 17, 1);
      b.line(INK.black, 0, 8.5, 17, 8.5, 1);
      b.ring(INK.black, 0, 8.5, 5.4, 4.4);
      b.ring(INK.black, 17, 8.5, 5.4, 4.4);
    });
  }

  scaled(): void {}

  touch(touch: Touch): void {
    this.#pull.touch(touch, this.#game.state.phase === 'aim');
  }

  input(): Aim | null {
    return this.#pull.take();
  }

  hear(event: FunEvent): void {
    if (event.type === 'ring') this.#shake = 0.25;
    if (event.type !== 'basket') return;
    const { points } = this.#game.state;
    this.#words.say(`+${points - this.#points}`, 0.76, 0.3, event.clean ? INK.gold : INK.white, 6);
    this.#points = points;
    this.#net = 0.5;
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const metre = Math.min(width / 7, (height * 0.66) / 5);
    const ground = Math.round(height * GROUND);
    const hoop = width - 1.05 * metre;
    const at = (x: number, y: number): readonly [number, number] => [
      hoop + x * metre,
      ground - y * metre,
    ];
    this.#hall(screen, ground);
    this.#net = Math.max(0, this.#net - seconds);
    this.#shake = Math.max(0, this.#shake - seconds);
    const shake = this.#shake > 0 ? Math.round(Math.sin(this.#shake * 70) * 1.6) : 0;

    // The stand, the board and the back of the ring.
    const [bx, top] = at(BOARD.x, BOARD.y + BOARD.h);
    const tall = BOARD.h * metre;
    box(
      screen,
      INK.dark,
      bx + metre * 0.35,
      top + tall * 0.5,
      metre * 0.16,
      ground - top - tall * 0.5,
    );
    line(screen, INK.dark, bx + 4, top + tall * 0.6, bx + metre * 0.42, top + tall * 0.95, 6);
    box(screen, INK.black, bx - 1, top - 1 + shake, BOARD.w * metre + 4, tall + 2);
    box(screen, INK.white, bx, top + shake, BOARD.w * metre + 2, tall);
    box(screen, INK.red, bx, top + tall * 0.45 + shake, BOARD.w * metre + 2, tall * 0.3);
    const [rx, ry] = at(0, HOOP_HEIGHT);
    const half = HOOP_HALF * metre;
    line(screen, INK.red, rx + half, ry + shake, bx, ry + shake, 4);
    oval(screen, 0x9c3340, rx, ry + shake, half, 4);

    const [x, y] = at(state.ball.x, state.ball.y);
    const size = BASKET_RADIUS * metre;
    const low = Math.max(0.25, 1 - state.ball.y / 6);
    const waiting = state.phase !== 'fly';
    const [mx] = at(-state.distance - 0.02, 0);
    oval(screen, INK.black, mx, ground + 2, metre * 0.3, 5, 0.3);
    const man = waiting || state.since < 40 ? this.#stand : this.#after;
    show(screen, man, mx, ground + 3, (metre * 1.85) / 76);
    if (!waiting) oval(screen, INK.black, x, ground + 3, size * 1.4 * low, 4 * low, 0.3);
    show(screen, this.#ball, x, y + size + 1, (size * 2 + 2) / 19);

    this.#front(screen, rx, ry + shake, half, metre);
    const aim = this.#pull.aim;
    if (aim && state.phase === 'aim') {
      // Only the first part of the way, the rest is a matter of feeling.
      Basketball.path(state.ball, aim, 0.5, 9).forEach((spot, i) => {
        const [dx, dy] = at(spot.x, spot.y);
        oval(screen, INK.white, dx, dy, 3.4 - i * 0.2, 3.4 - i * 0.2, 1 - i * 0.07);
      });
    }
    for (let i = 1; i < Math.min(6, state.streak + 1); i++) {
      show(screen, this.#ball, 6 + i * 20, height - 12, 0.9);
    }
    this.#words.draw(screen, seconds);
  }

  /** The net and the front of the ring hide a ball that falls through. */
  #front(screen: Screen, x: number, y: number, half: number, metre: number): void {
    const deep = metre * 0.42;
    const swing = Math.sin(this.#net * 18) * this.#net * 7;
    const low = half * 0.62;
    for (let i = 0; i <= 5; i++) {
      const share = i / 5;
      const top = x - half + share * half * 2;
      const other = (k: number): number => x + swing - low + k * low * 2;
      line(screen, INK.white, top, y, other(Math.min(1, share + 0.2)), y + deep, 1, 0.9);
      line(screen, INK.white, top, y, other(Math.max(0, share - 0.2)), y + deep, 1, 0.9);
    }
    for (let i = -half; i <= half; i += 1) {
      const down = Math.sqrt(1 - (i / half) ** 2) * 4;
      box(screen, INK.red, x + i, y + down - 1, 2, 3);
    }
  }

  #hall(screen: Screen, ground: number): void {
    const { width, height } = screen;
    box(screen, 0x3d6b8e, 0, 0, width, ground);
    box(screen, 0x47789d, 0, ground * 0.62, width, ground * 0.38);
    // Windows, a row of seats and the wall bars of a school hall.
    for (let i = 0; i < 4; i++) {
      const x = width * (0.06 + i * 0.24);
      box(screen, INK.black, x - 2, ground * 0.17, width * 0.18 + 4, ground * 0.17);
      box(screen, 0x9fd6ef, x, ground * 0.17 + 2, width * 0.18, ground * 0.17 - 4);
      box(screen, 0xc9ebf7, x + 4, ground * 0.17 + 6, width * 0.06, ground * 0.04);
      box(screen, INK.black, x + width * 0.09 - 1, ground * 0.17, 2, ground * 0.17);
    }
    box(screen, 0x2c516e, 0, ground * 0.6, width, 4);
    for (let i = 0; i < 9; i++) {
      box(screen, 0xb07a48, 8, ground * 0.66 + i * 17, width * 0.2, 4);
    }
    box(screen, 0x8a5a34, 8, ground * 0.64, 4, ground * 0.36);
    box(screen, 0x8a5a34, 4 + width * 0.2, ground * 0.64, 4, ground * 0.36);
    box(screen, 0x2c516e, 0, ground - 8, width, 8);
    box(screen, 0xd29a5c, 0, ground, width, height - ground);
    for (let i = 0; i < 8; i++) {
      const y = ground + ((height - ground) * i) / 8;
      box(screen, 0xc08748, 0, y, width, 2);
      for (let k = 0; k < 6; k++) {
        const x = ((k + (i % 2) / 2) * width) / 5;
        box(screen, 0xc08748, x, y, 2, (height - ground) / 8);
      }
    }
    box(screen, INK.white, 0, ground + 10, width, 4, 0.8);
  }
}
