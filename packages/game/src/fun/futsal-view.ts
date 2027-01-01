import {
  CAGE,
  FUTSAL_BALL,
  SMALL_GOAL,
  type FunEvent,
  type Futsal,
  type FutsalInput,
  type FutsalMan,
} from '@pk/core';
import { INK } from '../art/brush.ts';
import { CELL_HEIGHT, CELL_WIDTH, drawFigure, type KitName } from '../art/figure.ts';
import { box, figures, line, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import { Stick } from './stick.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

/** The cage from above: the finger runs, and letting go shoots. */
export class FutsalView implements FunView<FutsalInput> {
  readonly #game: Futsal;
  readonly #stick = new Stick();
  readonly #words = new Words();
  readonly #figures = new Map<string, Sprite>();
  /** Metres that each has run, so that feet do not slide. */
  #covered = { me: 0, him: 0 };
  readonly #ball: Sprite;
  #zoom = 1;
  #kicked = { me: 0, him: 0 };
  #way = { x: 0, y: 0 };
  #turn = 0;

  constructor(game: Futsal) {
    this.#game = game;
    this.#ball = sprite(11, 11, (b) => {
      b.oval(INK.white, 5.5, 5.5, 5.4);
      b.oval(INK.black, 5.5, 5.5, 1.8);
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        b.oval(INK.black, 5.5 + Math.cos(angle) * 4.8, 5.5 + Math.sin(angle) * 4.8, 1.3);
      }
    });
  }

  scaled(zoom: number): void {
    this.#zoom = zoom;
  }

  touch(touch: Touch): void {
    this.#stick.touch(touch);
  }

  input(): FutsalInput {
    const kick = this.#stick.takeLift();
    const { x, y } = this.#stick.way;
    // He keeps his direction for the step in which the finger leaves.
    if (Math.hypot(x, y) > 0.1) this.#way = { x, y };
    return kick ? { ...this.#way, kick } : { x, y, kick };
  }

  hear(event: FunEvent): void {
    const { state } = this.#game;
    if (event.type === 'kick') {
      const mine = Math.hypot(state.me.x - state.ball.x, state.me.y - state.ball.y) < 0.8;
      this.#kicked[mine ? 'me' : 'him'] = 0.25;
    }
    if (event.type === 'star') this.#words.say('+10', 0.5, 0.3, INK.gold, 8);
    if (event.type === 'foul') this.#words.say('x', 0.5, 0.62, INK.red, 8);
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const metre = Math.min((width * 0.94) / CAGE.width, (height * 0.79) / (CAGE.length + 1.2));
    const left = (width - CAGE.width * metre) / 2;
    const bottom = height * 0.54 + (CAGE.length * metre) / 2;
    const at = (x: number, y: number): readonly [number, number] => [
      left + x * metre,
      bottom - y * metre,
    ];
    this.#court(screen, at, metre);
    const { ball, me, him } = state;
    const [bx, by] = at(ball.x, ball.y);
    const size = FUTSAL_BALL * metre * 1.25;
    this.#turn += Math.hypot(ball.vx, ball.vy) * seconds;
    oval(screen, INK.black, bx + 2, by + 3, size, size * 0.7, 0.35);
    const drawBall = (): void => {
      show(screen, this.#ball, bx, by + size, (size * 2) / 12, Math.floor(this.#turn * 3) % 2 > 0);
    };
    this.#kicked.me = Math.max(0, this.#kicked.me - seconds);
    this.#kicked.him = Math.max(0, this.#kicked.him - seconds);
    this.#covered.me += Math.hypot(me.vx, me.vy) * seconds;
    this.#covered.him += Math.hypot(him.vx, him.vy) * seconds;
    const people = [
      { who: me, name: 'me' as const },
      { who: him, name: 'him' as const },
    ].sort((a, b) => b.who.y - a.who.y);
    for (const { who, name } of people) {
      const [x, y] = at(who.x, who.y);
      const mine = name === 'me';
      if (mine) {
        for (let i = 0; i < 20; i++) {
          const angle = (i * Math.PI) / 10;
          box(screen, INK.gold, x + Math.cos(angle) * 19 - 1, y + Math.sin(angle) * 9 - 1, 2, 2);
        }
      }
      this.#man(screen, who, x, y, (metre * 1.05) / 26, name);
    }
    // Never hidden, because everything is about it.
    drawBall();
    // Score on the wall behind the goal.
    const board = at(CAGE.width / 2, CAGE.length + 1.15)[1];
    figures(screen, String(state.goals), width * 0.18, board, 4, INK.gold);
    figures(screen, String(state.conceded), width * 0.82, board, 4, INK.white);
    this.#drawStick(screen);
    this.#words.draw(screen, seconds);
  }

  #man(
    screen: Screen,
    who: FutsalMan,
    x: number,
    y: number,
    zoom: number,
    name: 'me' | 'him',
  ): void {
    const up = Math.sin(who.facing);
    const view = Math.abs(up) < 0.6 ? 'side' : up > 0 ? 'back' : 'front';
    const fast = Math.hypot(who.vx, who.vy) > 0.5;
    const stride = Math.floor((this.#covered[name] / 2.6) * 6) % 6;
    const pose = this.#kicked[name] > 0 ? 'kick' : `${view}${fast ? stride : '-stand'}`;
    const fell = who.stunned > 24 && Math.floor(who.stunned / 8) % 2 === 0;
    // His feet are a little behind his middle, so that the ball in front of him can be seen.
    const feet = y + 11 * zoom;
    oval(screen, INK.black, x, feet - 2, 13, 5, 0.3);
    const picture = this.#figure(name === 'me' ? 'me' : 'opponent0', pose);
    show(screen, picture, x, feet + 2 * zoom, zoom, Math.cos(who.facing) < 0, fell ? 0.5 : 1);
  }

  #figure(kit: KitName, pose: string): Sprite {
    const key = `${kit} ${pose}`;
    const known = this.#figures.get(key);
    if (known) return known;
    const picture = new OffscreenCanvas(CELL_WIDTH, CELL_HEIGHT);
    const g = picture.getContext('2d');
    if (g) drawFigure(g as unknown as CanvasRenderingContext2D, kit, pose, 0);
    this.#figures.set(key, picture);
    return picture;
  }

  #drawStick(screen: Screen): void {
    const place = this.#stick.place;
    if (!place) return;
    const [x, y] = [place.x / this.#zoom, place.y / this.#zoom];
    const reach = 46 / this.#zoom;
    for (let i = 0; i < 28; i++) {
      const angle = (i * Math.PI) / 14;
      const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      box(screen, INK.white, x + dx - 1, y + dy - 1, 3, 3, 0.5);
    }
    oval(screen, INK.white, place.toX / this.#zoom, place.toY / this.#zoom, 15, 15, 0.45);
  }

  #court(
    screen: Screen,
    at: (x: number, y: number) => readonly [number, number],
    metre: number,
  ): void {
    const { width, height } = screen;
    box(screen, 0x394654, 0, 0, width, height);
    for (let y = 0; y < height; y += 18) {
      for (let x = (y / 18) % 2 ? 9 : 0; x < width; x += 18) box(screen, 0x414f5e, x, y, 8, 8);
    }
    const [left, top] = at(0, CAGE.length);
    const [wide, tall] = [CAGE.width * metre, CAGE.length * metre];
    const goal = SMALL_GOAL * metre;
    for (const end of [0, CAGE.length]) {
      const [x, y] = at(CAGE.width / 2, end);
      const up = end > 0;
      const deep = metre * 0.75;
      const from = up ? y - deep : y;
      box(screen, INK.black, x - goal / 2 - 4, from - 3, goal + 8, deep + 6);
      box(screen, 0x52606e, x - goal / 2, from, goal, deep);
      for (let i = 0; i <= goal; i += 7)
        box(screen, INK.white, x - goal / 2 + i, from, 1, deep, 0.6);
      for (let i = 0; i <= deep; i += 7)
        box(screen, INK.white, x - goal / 2, from + i, goal, 1, 0.6);
    }
    // Boards around, open at the goals.
    for (const end of [top - 6, top + tall]) {
      for (const side of [-1, 1]) {
        const long = (wide - goal) / 2 + 6;
        const x = side < 0 ? left - 6 : left + wide + 6 - long;
        box(screen, INK.black, x - 1, end - 1, long + 2, 8);
        box(screen, 0xc9a24a, x, end, long, 6);
        box(screen, 0xe7c671, x, end, long, 2);
      }
    }
    for (const x of [left - 6, left + wide]) {
      box(screen, INK.black, x - 1, top - 6, 8, tall + 12);
      box(screen, 0xc9a24a, x, top - 6, 6, tall + 12);
    }
    box(screen, 0xbf6b4a, left, top, wide, tall);
    for (let i = 0; i < 7; i++) {
      if (i % 2) box(screen, 0xb86343, left, top + (i * tall) / 7, wide, tall / 7);
    }
    const white = (x: number, y: number, w: number, h: number): void => {
      box(screen, INK.white, x, y, w, h, 0.85);
    };
    white(left, top + tall / 2 - 1, wide, 3);
    white(left, top, wide, 3);
    white(left, top + tall - 3, wide, 3);
    white(left, top, 3, tall);
    white(left + wide - 3, top, 3, tall);
    const rings = [
      [CAGE.width / 2, CAGE.length / 2, 1.5, 0, 64],
      [CAGE.width / 2, 0, 2.6, 32, 64],
      [CAGE.width / 2, CAGE.length, 2.6, 0, 32],
    ] as const;
    for (const [x, y, radius, from, to] of rings) {
      const [cx, cy] = at(x, y);
      for (let i = from; i < to; i++) {
        const [a, b] = [(i * Math.PI) / 32, ((i + 1) * Math.PI) / 32];
        const reach = radius * metre;
        line(
          screen,
          INK.white,
          cx + Math.cos(a) * reach,
          cy + Math.sin(a) * reach,
          cx + Math.cos(b) * reach,
          cy + Math.sin(b) * reach,
          3,
          0.85,
        );
      }
    }
    // The goals stand on the lines.
    for (const end of [0, CAGE.length]) {
      const [x, y] = at(CAGE.width / 2, end);
      for (const side of [-1, 1]) {
        box(screen, INK.black, x + (side * goal) / 2 - 3, y - 4, 7, 9);
        box(screen, end > 0 ? INK.blue : INK.red, x + (side * goal) / 2 - 2, y - 3, 5, 7);
      }
    }
  }
}
