import {
  HEAD_HEIGHT,
  JUGGLE_RADIUS,
  PARK_HEIGHT,
  STEPS_PER_SECOND,
  type FunEvent,
  type Juggling,
} from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { drawHouse, tree } from '../city/buildings.ts';
import type { Look } from '../city/themes.ts';
import { box, figures, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import type { FunView, Touch } from './view.ts';

const GROUND = 0.84;

type Pose = 'stand' | 'run' | 'foot' | 'knee' | 'head';

function man(b: Brush, pose: Pose, shirt: number): void {
  const x = 20;
  const up = pose === 'head' ? -3 : 0;
  const leg = (hipX: number, kneeX: number, kneeY: number, footX: number, footY: number): void => {
    b.line(INK.skin, hipX, 46, kneeX, kneeY, 6);
    b.line(INK.white, kneeX, kneeY, footX, footY, 5.4);
    b.line(
      shirt,
      kneeX,
      kneeY + 2,
      kneeX + (footX - kneeX) * 0.2,
      kneeY + (footY - kneeY) * 0.2,
      5.6,
    );
    b.box(INK.black, Math.min(footX, footX + 4) - 3, footY, 9, 4);
  };
  if (pose === 'foot') {
    leg(16, 15, 58, 14, 69);
    leg(24, 29, 55, 35, 61);
  } else if (pose === 'knee') {
    leg(16, 15, 58, 14, 69);
    leg(24, 32, 46, 31, 58);
  } else if (pose === 'run') {
    leg(16, 11, 56, 7, 67);
    leg(24, 29, 57, 29, 69);
  } else {
    leg(16, 14, 58, 13, 69);
    leg(24, 25, 58, 24, 69);
  }
  b.shape(INK.white, 11, 40, 29, 40, 31, 51, 21, 51, 20, 47, 19, 51, 9, 51);
  const wide = pose === 'stand' ? 0 : 5;
  b.line(shirt, 11, 24, 6 - wide * 0.6, 31 - wide, 6);
  b.line(shirt, 29, 24, 34 + wide * 0.6, 31 - wide, 6);
  b.line(INK.skin, 6 - wide * 0.6, 32 - wide, 4 - wide * 0.5, 40 - wide * 2, 4.4);
  b.line(INK.skin, 34 + wide * 0.6, 32 - wide, 36 + wide * 0.4, 40 - wide * 2, 4.4);
  b.shape(shirt, 11, 20, 29, 20, 30, 42, 10, 42);
  b.box(darker(shirt), 27, 24, 3, 18);
  b.box(INK.white, 11, 29, 18, 3);
  b.box(darker(INK.skin), 17, 16, 6, 6);
  b.oval(INK.skin, x, 11 + up, 7, 8);
  b.oval(INK.hair, x, 6 + up, 7.6, 5);
  b.box(INK.hair, 12, 5 + up, 2, 6);
  b.box(INK.hair, 26, 5 + up, 2, 6);
  // He looks up at the ball.
  b.box(INK.black, 16, 9 + up, 2, 2);
  b.box(INK.black, 22, 9 + up, 2, 2);
  b.box(0xa2453f, 18, 15 + up, 4, 1);
}

/** The park from the side: he keeps the ball up while somebody taps on it. */
export class JugglingView implements FunView<{ x: number; y: number } | null> {
  readonly #game: Juggling;
  readonly #look: Look;
  readonly #poses: Readonly<Record<Pose, Sprite>>;
  readonly #tree: Sprite;
  readonly #house: Sprite;
  readonly #ball: Sprite;
  readonly #star: Sprite;
  #taps: { x: number; y: number }[] = [];
  #words: { text: string; x: number; y: number; age: number; color: number }[] = [];
  #touches: { x: number; y: number; age: number }[] = [];
  #seen = { points: 0 };
  #before = { me: 0 };

  constructor(game: Juggling, look: Look) {
    this.#game = game;
    this.#look = look;
    const pose = (name: Pose): Sprite =>
      sprite(42, 74, (b) => {
        man(b, name, INK.red);
      });
    this.#poses = {
      stand: pose('stand'),
      run: pose('run'),
      foot: pose('foot'),
      knee: pose('knee'),
      head: pose('head'),
    };
    this.#tree = sprite(18, 22, (b) => {
      tree(b, look.tree, look.leaf, 8, 22);
    });
    this.#house = sprite(18, 24, () => {});
    const g = this.#house.getContext('2d');
    if (g) {
      drawHouse(look.house, look.walls[1], look.roofs[0]).stamp(
        g as unknown as CanvasRenderingContext2D,
        0,
        0,
      );
    }
    this.#ball = sprite(15, 15, (b) => {
      b.oval(INK.white, 7.5, 7.5, 7.4);
      b.oval(INK.black, 7.5, 7.5, 2.6);
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        b.oval(INK.black, 7.5 + Math.cos(angle) * 6.6, 7.5 + Math.sin(angle) * 6.6, 1.7);
      }
    });
    this.#star = sprite(17, 17, (b) => {
      const points = Array.from({ length: 10 }, (_, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const far = i % 2 ? 4 : 8.6;
        return [8.5 + Math.cos(angle) * far, 9 + Math.sin(angle) * far];
      });
      b.shape(INK.gold, ...points.flat());
    });
  }

  scaled(): void {}

  /** Pixels for a metre in a picture or a page of this size. */
  static metre(width: number, height: number): number {
    return Math.min(width / 3.5, (height * (GROUND - 0.1)) / PARK_HEIGHT);
  }

  touch({ kind, x, y, width, height }: Touch): void {
    if (kind !== 'down') return;
    const metre = JugglingView.metre(width, height);
    this.#taps.push({ x: (x - width / 2) / metre, y: (height * GROUND - y) / metre });
  }

  input(): { x: number; y: number } | null {
    return this.#taps.shift() ?? null;
  }

  hear(event: FunEvent): void {
    const { state } = this.#game;
    const { ball, points } = state;
    const gained = points - this.#seen.points;
    if (event.type === 'kick' || event.type === 'star') {
      const color = event.type === 'star' ? INK.gold : gained > 1 ? INK.leaf : INK.white;
      this.#words.push({ text: `+${gained}`, x: ball.x, y: ball.y + 0.35, age: 0, color });
      this.#seen.points = points;
      if (event.type === 'kick') this.#touches.push({ x: ball.x, y: ball.y, age: 0 });
    }
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const metre = JugglingView.metre(width, height);
    const ground = Math.round(height * GROUND);
    const at = (x: number, y: number): { x: number; y: number } => ({
      x: width / 2 + x * metre,
      y: ground - y * metre,
    });
    this.#park(screen, ground);
    // Above this line the ball cannot be reached.
    const reach = at(0, HEAD_HEIGHT).y;
    for (let x = 4; x < width; x += 14) box(screen, INK.white, x, reach, 7, 1, 0.5);

    const { ball } = state;
    const speed = Math.abs(state.me - this.#before.me) / Math.max(0.001, seconds);
    this.#before.me = state.me;
    const busy = state.hitAgo < 0.22 * STEPS_PER_SECOND && state.part !== null;
    const step = Math.floor(state.steps / 14) % 2 === 0;
    const pose = busy ? (state.part ?? 'stand') : speed > 0.6 && step ? 'run' : 'stand';
    const me = at(state.me, 0);
    oval(screen, INK.black, me.x, ground + 1, 34, 6, 0.3);
    const zoom = (metre * 1.85) / 74;
    show(screen, this.#poses[pose], me.x, ground + 3, zoom, ball.x < state.me);

    if (state.star) {
      const spot = at(state.star.x, state.star.y);
      const late = state.star.left < STEPS_PER_SECOND && Math.floor(state.star.left / 10) % 2 === 0;
      const beat = Math.floor(state.steps / 20) % 2;
      if (!late) show(screen, this.#star, spot.x, spot.y + 17, 2 + beat * 0.2);
    }
    const spot = at(ball.x, ball.y);
    const size = JUGGLE_RADIUS * metre;
    const low = Math.max(0.2, 1 - ball.y / 5);
    oval(screen, INK.black, spot.x, ground + 2, size * 1.3 * low, 4 * low, 0.35);
    // A ring shows that the ball can be hit now.
    if (state.phase === 'play' && ball.y < HEAD_HEIGHT && ball.vy < 0) {
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8;
        const away = size + 7;
        box(
          screen,
          INK.gold,
          spot.x + Math.cos(angle) * away - 1,
          spot.y + Math.sin(angle) * away - 1,
          3,
          3,
        );
      }
    }
    show(screen, this.#ball, spot.x, spot.y + size + 1, (size * 2 + 2) / 17);
    for (const touch of this.#touches) {
      touch.age += seconds;
      const place = at(touch.x, touch.y);
      const wide = 14 + touch.age * 90;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        box(
          screen,
          INK.white,
          place.x + Math.cos(angle) * wide,
          place.y + Math.sin(angle) * wide,
          3,
          3,
          1 - touch.age * 3,
        );
      }
    }
    this.#touches = this.#touches.filter(({ age }) => age < 0.3);
    for (const word of this.#words) {
      word.age += seconds;
      const place = at(word.x, word.y);
      figures(
        screen,
        word.text,
        place.x + 26,
        place.y - word.age * 50,
        4,
        word.color,
        Math.min(1, 2 - word.age * 2),
      );
    }
    this.#words = this.#words.filter(({ age }) => age < 1);
    this.#lives(screen);
  }

  #park(screen: Screen, ground: number): void {
    const { width, height } = screen;
    [0x6bb4e6, 0x84c2ec, 0xa3d2f1, 0xc3e3f6].forEach((color, i) => {
      box(screen, color, 0, (ground * i) / 4, width, ground / 4 + 1);
    });
    for (const [x, y] of [
      [0.2, 0.14],
      [0.75, 0.24],
    ] as const) {
      oval(screen, INK.white, width * x, ground * y, 26, 8);
      oval(screen, INK.white, width * x + 9, ground * y - 6, 14, 8);
    }
    const far = ground - 34;
    for (let i = 0; i < 6; i++) {
      show(screen, this.#house, (i + 0.5) * (width / 5.6), far + 2, 2.2, i % 2 === 0);
    }
    box(screen, darker(this.#look.ground), 0, far, width, height - far);
    for (let i = 0; i < 5; i++) show(screen, this.#tree, i * (width / 4), far + 12, 3.1);
    box(screen, this.#look.ground, 0, far + 10, width, height - far);
    for (let i = 0; i < 60; i++) {
      box(
        screen,
        this.#look.ground2,
        (i * 37) % width,
        far + 14 + ((i * 23) % (height - far)),
        5,
        2,
      );
    }
  }

  #lives(screen: Screen): void {
    const { lives } = this.#game.state;
    for (let i = 0; i < 3; i++) {
      const x = 22 + i * 24;
      const y = screen.height - 24;
      if (i < lives) show(screen, this.#ball, x, y + 10, 1.2);
      else oval(screen, INK.black, x, y, 9, 9, 0.35);
    }
  }
}
