import {
  FILM,
  FRAME,
  looksGood,
  SCENE,
  type AnimalName,
  type FunEvent,
  type Photos,
} from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { tree } from '../city/buildings.ts';
import type { Look } from '../city/themes.ts';
import { box, figures, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

/** How far above the finger the camera looks, so that the thumb hides nothing. */
const ABOVE = 2;

/** Animals that walk or fly to the right, in their best moment and between two of them. */
const DRAW: Readonly<Record<AnimalName, (b: Brush, good: boolean) => void>> = {
  duck: (b, good) => {
    b.oval(0x8a6a4a, 12, 11, 8, 4);
    b.oval(INK.green, 20, 7, 3.4, 3.4);
    b.box(INK.white, 17, 9, 3, 1.4);
    b.box(INK.gold, 23, 7, 4, 2);
    b.box(INK.black, 21, 6, 1, 1);
    b.shape(0x6f5238, 2, 8, 6, 9, 5, 13);
    if (good) b.shape(0xb99b78, 8, 10, 15, 10, 9, 0, 5, 1);
    else b.shape(0xb99b78, 7, 12, 15, 12, 10, 18, 7, 17);
  },
  heron: (b, good) => {
    b.oval(INK.steel, 14, 12, 8, 4);
    b.line(INK.steel, 20, 11, 26, 5, 2.6);
    b.oval(INK.white, 27, 5, 2.6, 2.2);
    b.box(INK.gold, 29, 4, 5, 2);
    b.box(INK.black, 27, 4, 1, 1);
    b.line(0x6b5040, 7, 13, 0, 15, 1.6);
    if (good) b.shape(0x93a4b0, 9, 11, 19, 11, 12, 0, 7, 0);
    else b.shape(0x93a4b0, 8, 13, 19, 13, 13, 20, 8, 19);
  },
  butterfly: (b, good) => {
    const wide = good ? 7 : 3;
    b.oval(INK.orange, 9 - wide * 0.7, 6, wide * 0.8, 5);
    b.oval(INK.orange, 9 + wide * 0.7, 6, wide * 0.8, 5);
    b.oval(INK.gold, 9 - wide * 0.6, 12, wide * 0.6, 3.4);
    b.oval(INK.gold, 9 + wide * 0.6, 12, wide * 0.6, 3.4);
    if (good) {
      b.oval(INK.white, 3.6, 5.6, 1.6, 1.6);
      b.oval(INK.white, 14.4, 5.6, 1.6, 1.6);
    }
    b.box(INK.black, 8, 3, 2, 12);
  },
  deer: (b, good) => {
    const coat = 0xb5713d;
    for (const [x, y] of [
      [8, 30],
      [11, 31],
      [22, 31],
      [25, 30],
    ] as const) {
      b.line(darker(coat), x, 20, x, y, 2.4);
    }
    b.oval(coat, 16, 18, 11, 5.6);
    b.oval(INK.white, 5, 16, 2, 2.6);
    if (good) {
      b.line(coat, 24, 17, 29, 8, 5);
      b.oval(coat, 31, 7, 4, 2.8);
      b.box(INK.black, 34, 6, 2, 2);
      b.box(INK.black, 31, 5, 1, 1);
      b.line(0xe6cf95, 29, 5, 26, -1, 1.5);
      b.line(0xe6cf95, 31, 5, 33, -1, 1.5);
      b.line(0xe6cf95, 27, 2, 24, 1, 1.5);
      b.line(0xe6cf95, 32, 2, 35, 1, 1.5);
    } else {
      b.line(coat, 25, 19, 31, 25, 5);
      b.oval(coat, 33, 27, 4, 2.6);
      b.line(0xe6cf95, 31, 24, 28, 19, 1.5);
      b.line(0xe6cf95, 33, 24, 35, 19, 1.5);
    }
  },
  squirrel: (b, good) => {
    const coat = 0xc2602e;
    b.oval(coat, 5, 7, 4.4, 6);
    b.oval(0xe08a52, 5, 6, 2.4, 3.6);
    if (good) {
      b.oval(coat, 12, 12, 4, 5);
      b.oval(0xf0d9b8, 13.6, 12.6, 2, 3.4);
      b.oval(coat, 14, 5, 3.4, 3);
      b.box(coat, 12, 1, 2, 3);
      b.box(INK.black, 15, 4, 1, 1);
      b.oval(0x7a4a2c, 17, 10, 1.8, 1.8);
    } else {
      b.oval(coat, 12, 13, 6, 3.4);
      b.oval(coat, 18, 11, 3, 2.6);
      b.box(coat, 17, 7, 2, 3);
      b.box(INK.black, 19, 10, 1, 1);
    }
    b.box(darker(coat), 8, 16, 4, 2);
    b.box(darker(coat), 14, 16, 4, 2);
  },
  fox: (b, good) => {
    const coat = 0xd9662a;
    b.line(coat, 8, 12, 1, good ? 4 : 15, 5);
    b.oval(INK.white, 1.5, good ? 4 : 15, 2.4, 2.2);
    b.oval(coat, 15, 12, 9, 4.4);
    for (const x of [9, 12, 19, 22]) b.line(0x4a2a1c, x, 14, x, 20, 2);
    const up = good ? -3 : 2;
    b.oval(coat, 25, 9 + up, 4, 3.4);
    b.shape(INK.white, 25, 10 + up, 31, 11 + up, 25, 12.6 + up);
    b.box(INK.black, 30, 10 + up, 2, 1.6);
    b.box(INK.black, 26, 8 + up, 1, 1);
    b.shape(coat, 22, 8 + up, 23, 2 + up, 26, 6 + up);
    b.shape(coat, 25, 7 + up, 27, 2 + up, 28.6, 7 + up);
  },
};
const SIZE: Readonly<Record<AnimalName, readonly [width: number, height: number, zoom: number]>> = {
  duck: [28, 20, 1.8],
  heron: [35, 21, 2],
  butterfly: [18, 17, 1.6],
  deer: [37, 33, 2.4],
  squirrel: [22, 19, 1.7],
  fox: [33, 21, 2],
};

export interface PhotosInput {
  readonly at: { x: number; y: number } | null;
  readonly press: boolean;
}

/** A meadow through a camera: the finger moves the frame, and letting go takes the picture. */
export class PhotosView implements FunView<PhotosInput> {
  readonly #game: Photos;
  readonly #look: Look;
  readonly #words = new Words();
  readonly #animals = new Map<string, Sprite>();
  readonly #tree: Sprite;
  #finger: number | null = null;
  #at: { x: number; y: number } | null = null;
  #press = false;
  #flash = 0;
  #time = 0;

  constructor(game: Photos, look: Look) {
    this.#game = game;
    this.#look = look;
    for (const [kind, draw] of Object.entries(DRAW) as [AnimalName, (typeof DRAW)[AnimalName]][]) {
      const [width, height] = SIZE[kind];
      for (const good of [true, false]) {
        const picture = sprite(width, height, (b) => {
          draw(b, good);
        });
        this.#animals.set(`${kind}${good}`, picture);
      }
    }
    this.#tree = sprite(18, 22, (b) => {
      tree(b, look.tree, look.leaf, 8, 22);
    });
  }

  scaled(): void {}

  touch({ kind, id, x, y, width, height }: Touch): void {
    if (kind === 'down') {
      if (this.#finger !== null) return;
      this.#finger = id;
    }
    if (id !== this.#finger) return;
    this.#at = {
      x: (x / width) * SCENE.width,
      y: (1 - y / height) * SCENE.height + ABOVE,
    };
    if (kind !== 'up') return;
    this.#finger = null;
    this.#press = true;
  }

  input(): PhotosInput {
    const press = this.#press;
    this.#press = false;
    return { at: this.#at, press };
  }

  hear(event: FunEvent): void {
    if (event.type !== 'photo') return;
    const { x, y } = this.#game.state;
    this.#flash = 0.18;
    const { points } = event;
    const color = points >= 9 ? INK.gold : points > 0 ? INK.white : INK.red;
    const text = points > 0 ? `+${points}` : 'x';
    this.#words.say(text, x / SCENE.width, 1 - (y + 1.9) / SCENE.height, color, 6);
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    this.#time += seconds;
    const [ux, uy] = [width / SCENE.width, height / SCENE.height];
    const at = (x: number, y: number): readonly [number, number] => [x * ux, height - y * uy];
    this.#meadow(screen, at);
    // Those that are higher on the picture are farther away.
    for (const animal of [...state.animals].sort((a, b) => b.y - a.y)) {
      const picture = this.#animals.get(`${animal.kind}${looksGood(animal)}`);
      if (!picture) continue;
      const [x, y] = at(animal.x, animal.y);
      const zoom = SIZE[animal.kind][2];
      const tall = picture.height * zoom;
      const step = Math.abs(Math.sin(animal.age * 0.12)) * (animal.y < 7 ? 3 : 0);
      const ground = ['deer', 'fox', 'squirrel'].includes(animal.kind);
      if (ground) oval(screen, INK.black, x, y + tall / 2, picture.width * zoom * 0.35, 5, 0.3);
      const feet = y + tall / 2 - (looksGood(animal) ? 0 : step);
      show(screen, picture, x, feet, zoom, animal.way < 0);
    }
    this.#camera(screen, at);
    this.#flash = Math.max(0, this.#flash - seconds);
    if (this.#flash > 0) box(screen, INK.white, 0, 0, width, height, this.#flash * 4);
    this.#words.draw(screen, seconds);
  }

  #camera(screen: Screen, at: (x: number, y: number) => readonly [number, number]): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const [left, top] = at(state.x - FRAME.width / 2, state.y + FRAME.height / 2);
    const [right, low] = at(state.x + FRAME.width / 2, state.y - FRAME.height / 2);
    const [wide, tall] = [right - left, low - top];
    for (const [x, y, w, h] of [
      [0, 0, width, top],
      [0, low, width, height - low],
      [0, top, left, tall],
      [right, top, width - right, tall],
    ] as const) {
      if (w > 0 && h > 0) box(screen, INK.black, x, y, w, h, 0.28);
    }
    const good = this.#game.look().points >= 9 && state.reload === 0;
    const color = state.reload > 0 ? INK.grey : good ? INK.gold : INK.white;
    for (const [x, dx] of [
      [left, 1],
      [right, -1],
    ] as const) {
      for (const [y, dy] of [
        [top, 1],
        [low, -1],
      ] as const) {
        const [fx, fy] = [dx > 0 ? x : x - 22, dy > 0 ? y : y - 4];
        box(screen, INK.black, fx - 1, fy - 1, 24, 6);
        box(screen, INK.black, dx > 0 ? x - 1 : x - 5, dy > 0 ? y - 1 : y - 23, 6, 24);
        box(screen, color, fx, fy, 22, 4);
        box(screen, color, dx > 0 ? x : x - 4, dy > 0 ? y : y - 22, 4, 22);
      }
    }
    const [x, y] = [left + wide / 2, top + tall / 2];
    box(screen, color, x - 7, y - 1, 5, 2, 0.9);
    box(screen, color, x + 3, y - 1, 5, 2, 0.9);
    box(screen, color, x - 1, y - 7, 2, 5, 0.9);
    box(screen, color, x - 1, y + 3, 2, 5, 0.9);
    // The film at the bottom with what every picture was worth.
    const step = Math.min(34, (width - 16) / FILM);
    const from = width / 2 - (step * FILM) / 2;
    box(screen, INK.black, 0, height - 46, width, 40, 0.85);
    for (let i = 0; i < FILM; i++) {
      const photo = state.photos[i];
      const px = from + i * step;
      box(screen, INK.grey, px + 6, height - 44, 4, 3);
      box(screen, INK.grey, px + step - 10, height - 44, 4, 3);
      box(screen, INK.grey, px + 6, height - 11, 4, 3);
      box(screen, INK.grey, px + step - 10, height - 11, 4, 3);
      const paint = !photo
        ? 0x46505c
        : photo.points >= 9
          ? INK.gold
          : photo.points
            ? INK.leaf
            : INK.red;
      box(screen, paint, px + 2, height - 38, step - 4, 24);
      if (photo?.points) {
        figures(screen, String(photo.points), px + step / 2, height - 31, 2, INK.black, 1, null);
      }
    }
  }

  #meadow(screen: Screen, at: (x: number, y: number) => readonly [number, number]): void {
    const { width, height } = screen;
    const level = (y: number): number => at(0, y)[1];
    [0x7cc0e8, 0x97d0ee, 0xb6dff3, 0xd6eef7].forEach((color, i) => {
      box(screen, color, 0, (level(8.6) * i) / 4, width, level(8.6) / 4 + 1);
    });
    for (const [x, y, size] of [
      [1.8, 13.4, 1],
      [7.4, 12.2, 1.3],
      [4.6, 10.6, 0.8],
    ] as const) {
      const [cx, cy] = at(x + Math.sin(this.#time * 0.1 + x) * 0.3, y);
      oval(screen, INK.white, cx, cy, 30 * size, 8 * size);
      oval(screen, INK.white, cx + 8, cy - 7 * size, 17 * size, 9 * size);
    }
    for (let i = 0; i < 5; i++) {
      oval(screen, 0x7fae9a, width * (0.02 + i * 0.26), level(8.5), width * 0.2, height * 0.07);
    }
    for (let i = 0; i < 4; i++) {
      oval(screen, 0x5d9678, width * (0.16 + i * 0.27), level(8.4), width * 0.17, height * 0.045);
    }
    box(screen, INK.sea, 0, level(8.5), width, level(6.9) - level(8.5));
    for (let i = 0; i < 14; i++) {
      const x = (i * 67 + this.#time * 7) % width;
      box(screen, 0x8fd0ec, x, level(8.3) + ((i * 11) % (level(7) - level(8.3))), 18, 2, 0.8);
    }
    const ground = this.#look.ground;
    box(screen, darker(ground), 0, level(6.9), width, height);
    box(screen, ground, 0, level(6.7), width, height);
    for (const x of [0.6, 9.3]) show(screen, this.#tree, x * (width / 10), level(6.3), 5);
    for (let i = 0; i < 130; i++) {
      const [x, y] = [(i * 61) % width, level(6.5) + ((i * 97) % (height - level(6.5)))];
      box(screen, this.#look.ground2, x, y, 6, 2);
      if (i % 6 === 0) {
        const color = [INK.white, INK.yellow, INK.pink][(i / 6) % 3] ?? INK.white;
        box(screen, INK.leaf, x + 2, y + 1, 2, 6);
        oval(screen, color, x + 3, y, 3.4);
        box(screen, INK.gold, x + 2, y - 1, 2, 2);
      }
    }
  }
}
