import { CUP_RADIUS, GOLF_RADIUS, GREEN, type Aim, type FunEvent, type Golf } from '@pk/core';
import { INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { tree } from '../city/buildings.ts';
import type { Look } from '../city/themes.ts';
import { box, figures, line, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import { Pull } from './pull.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

const GRASS = [0x58b35c, 0x50a955] as const;

/** One hole of mini golf from above. */
export class GolfView implements FunView<Aim | null> {
  readonly #game: Golf;
  readonly #look: Look;
  readonly #pull = new Pull();
  readonly #words = new Words();
  readonly #tree: Sprite;
  #place = { x: 0, y: 0, metre: 1 };
  #ripple = 0;
  #splash: { x: number; y: number; age: number } | null = null;

  constructor(game: Golf, look: Look) {
    this.#game = game;
    this.#look = look;
    this.#tree = sprite(18, 22, (b) => {
      tree(b, look.tree, look.leaf, 8, 22);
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
    const { state } = this.#game;
    if (event.type === 'holed') {
      const strokes = state.strokes[state.hole] ?? 0;
      this.#words.say(String(strokes), 0.5, 0.45, strokes <= 2 ? INK.gold : INK.white, 10);
    }
    if (event.type === 'splash') {
      const [pool] = this.#game.course.water;
      if (pool) this.#splash = { x: pool.x + pool.w / 2, y: pool.y + pool.h / 2, age: 0 };
    }
  }

  #at(x: number, y: number): readonly [number, number] {
    const { x: left, y: bottom, metre } = this.#place;
    return [left + x * metre, bottom - y * metre];
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    this.#ripple += seconds;
    const metre = Math.min((width * 0.92) / GREEN.width, (height * 0.78) / GREEN.length);
    this.#place = {
      x: (width - GREEN.width * metre) / 2,
      y: height * 0.53 + (GREEN.length * metre) / 2,
      metre,
    };
    this.#garden(screen);
    this.#course(screen);
    const { ball } = state;
    const size = GOLF_RADIUS * metre;
    const [x, y] = this.#at(ball.x, ball.y);
    if (state.phase !== 'holed') {
      oval(screen, INK.black, x + 2, y + 3, size, size, 0.35);
      oval(screen, INK.black, x, y, size + 1);
      oval(screen, INK.white, x, y, size);
      oval(screen, INK.steel, x + size * 0.3, y + size * 0.35, size * 0.5);
    }
    this.#flag(screen);
    if (this.#splash) {
      this.#splash.age += seconds;
      const [sx, sy] = this.#at(this.#splash.x, this.#splash.y);
      for (let i = 0; i < 9; i++) {
        const angle = (i * Math.PI * 2) / 9;
        const away = this.#splash.age * 60;
        const fade = Math.max(0, 1 - this.#splash.age * 1.6);
        oval(
          screen,
          INK.white,
          sx + Math.cos(angle) * away,
          sy + Math.sin(angle) * away,
          3,
          3,
          fade,
        );
      }
      if (this.#splash.age > 0.6) this.#splash = null;
    }
    const aim = this.#pull.aim;
    if (state.phase === 'aim') {
      if (aim) this.#arrow(screen, aim, x, y, size);
      else if (Math.floor(performance.now() / 400) % 2 === 0) {
        for (let i = 0; i < 12; i++) {
          const angle = (i * Math.PI) / 6;
          const away = size + 6;
          box(screen, INK.gold, x + Math.cos(angle) * away, y + Math.sin(angle) * away, 2, 2);
        }
      }
    }
    this.#words.draw(screen, seconds);
  }

  #arrow(screen: Screen, { angle, power }: Aim, x: number, y: number, size: number): void {
    const [dx, dy] = [Math.cos(angle), -Math.sin(angle)];
    const color = power > 0.75 ? INK.red : power > 0.45 ? INK.gold : INK.white;
    const long = size + 12 + power * this.#place.metre * 2.2;
    for (let i = size + 7; i < long; i += 7) {
      box(screen, INK.black, x + dx * i - 2, y + dy * i - 2, 5, 5);
      box(screen, color, x + dx * i - 1, y + dy * i - 1, 3, 3);
    }
    const [ex, ey] = [x + dx * long, y + dy * long];
    for (const turn of [2.5, -2.5]) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const [wx, wy] = [dx * cos - dy * sin, dx * sin + dy * cos];
      line(screen, INK.black, ex, ey, ex + wx * 12, ey + wy * 12, 5);
      line(screen, color, ex, ey, ex + wx * 11, ey + wy * 11, 3);
    }
    const [, bottom] = this.#at(0, -0.3);
    box(screen, INK.black, x - 31, Math.min(y + 24, bottom), 62, 9);
    box(screen, color, x - 29, Math.min(y + 24, bottom) + 2, 58 * power, 5);
  }

  #garden(screen: Screen): void {
    const { width, height } = screen;
    box(screen, darker(this.#look.ground), 0, 0, width, height);
    for (let i = 0; i < 90; i++) {
      box(screen, this.#look.ground2, (i * 61) % width, (i * 97) % height, 4, 2);
    }
    for (let i = 0; i < 5; i++) {
      show(screen, this.#tree, (i + 0.5) * (width / 5), height * 0.128, 2.4);
    }
    const [left, top] = this.#at(0, GREEN.length);
    const { metre } = this.#place;
    const [wide, tall] = [GREEN.width * metre, GREEN.length * metre];
    const rim = 7;
    box(screen, INK.black, left - rim - 2, top - rim - 2, wide + rim * 2 + 4, tall + rim * 2 + 7);
    box(screen, 0xb5713d, left - rim, top - rim, wide + rim * 2, tall + rim * 2);
    box(screen, 0xd18c52, left - rim, top - rim, wide + rim * 2, 2);
    for (let i = 0; i < 12; i++) {
      const row = top + Math.round((i * tall) / 12);
      box(screen, GRASS[i % 2] ?? GRASS[0], left, row, wide, Math.ceil(tall / 12));
    }
    box(screen, INK.black, left, top, wide, 3, 0.25);
    box(screen, INK.black, left, top, 3, tall, 0.25);
  }

  #course(screen: Screen): void {
    const { metre } = this.#place;
    const { sand, water, walls, cup, tee } = this.#game.course;
    const area = (each: { x: number; y: number; w: number; h: number }): number[] => {
      const [x, y] = this.#at(each.x, each.y + each.h);
      return [x, y, each.w * metre, each.h * metre];
    };
    for (const each of sand) {
      const [x = 0, y = 0, w = 0, h = 0] = area(each);
      box(screen, 0xc9a55e, x + 3, y - 1, w - 6, h + 2);
      box(screen, 0xc9a55e, x - 1, y + 3, w + 2, h - 6);
      box(screen, 0xe9d092, x + 3, y + 2, w - 6, h - 3);
      box(screen, 0xe9d092, x + 1, y + 4, w - 2, h - 7);
      for (let i = 0; i < 16; i++) {
        box(screen, 0xd3b673, x + 4 + ((i * 29) % (w - 10)), y + 5 + ((i * 17) % (h - 10)), 2, 2);
      }
    }
    for (const each of water) {
      const [x = 0, y = 0, w = 0, h = 0] = area(each);
      box(screen, 0x2a6c94, x - 2, y - 2, w + 4, h + 4);
      box(screen, INK.sea, x, y, w, h);
      for (let i = 0; i < 9; i++) {
        const drift = (this.#ripple * 9 + i * 41) % Math.max(1, w - 18);
        box(screen, 0x8fd0ec, x + 2 + drift, y + 6 + ((i * 13) % (h - 10)), 14, 2, 0.8);
      }
    }
    for (const each of walls) {
      const [x = 0, y = 0, w = 0, h = 0] = area(each);
      box(screen, INK.black, x + 3, y + 5, w, h, 0.3);
      box(screen, INK.black, x - 1, y - 1, w + 2, h + 4);
      box(screen, 0x9a4a34, x, y, w, h + 2);
      box(screen, 0xcf7350, x, y, w, h - 2);
      const across = w > h;
      for (let i = 10; i < (across ? w : h); i += 14) {
        if (across) box(screen, 0x9a4a34, x + i, y, 2, h - 2);
        else box(screen, 0x9a4a34, x, y + i, w, 2);
      }
    }
    const [tx, ty] = this.#at(...tee);
    box(screen, 0x3f8f49, tx - 16, ty - 8, 32, 16);
    const [cx, cy] = this.#at(...cup);
    oval(screen, INK.white, cx, cy, CUP_RADIUS * metre + 2, CUP_RADIUS * metre + 2, 0.7);
    oval(screen, 0x1c2a20, cx, cy, CUP_RADIUS * metre);
  }

  #flag(screen: Screen): void {
    const { state, course } = this.#game;
    const [x, y] = this.#at(...course.cup);
    // It is taken out when the ball comes near.
    const away = Math.hypot(state.ball.x - course.cup[0], state.ball.y - course.cup[1]);
    const up = state.phase !== 'aim' && away < 1.2 ? 14 : 0;
    box(screen, INK.black, x - 2, y - 48 - up, 5, 48);
    box(screen, INK.white, x - 1, y - 47 - up, 3, 46);
    const wave = Math.round(Math.sin(this.#ripple * 5) * 2);
    for (let i = 0; i < 22; i++) {
      const tall = 15 - i * 0.55;
      const bend = Math.round((Math.sin(this.#ripple * 5 + i * 0.3) * i) / 9);
      box(screen, INK.red, x + 2 + i, y - 47 - up + i * 0.28 + bend, 1, tall);
    }
    figures(screen, String(state.hole + 1), x + 9, y - 43 - up + wave * 0.3, 1, INK.white, 1, null);
  }
}
