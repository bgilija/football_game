import { BURNT, GOLDEN, PANS, type Cooking, type FunEvent } from '@pk/core';
import { INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { box, oval, type Screen } from './canvas.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

const BROWN = [
  [0, 0xf7ecc4],
  [0.4, 0xf3d68c],
  [GOLDEN[0], 0xe8a948],
  [GOLDEN[1], 0xcb7a2c],
  [BURNT, 0x3a2418],
] as const;

/** The colour of batter that has been on the fire for a while. */
function colorOf(brown: number): number {
  const at = BROWN.findIndex(([from]) => from > brown);
  if (at < 0) return BROWN[BROWN.length - 1]?.[1] ?? 0;
  const [from, to] = [BROWN[Math.max(0, at - 1)], BROWN[at]];
  if (!from || !to || from === to) return to?.[1] ?? 0;
  const share = (brown - from[0]) / (to[0] - from[0]);
  return [16, 8, 0].reduce((all, shift) => {
    const [a, b] = [(from[1] >> shift) & 255, (to[1] >> shift) & 255];
    return all | (Math.round(a + (b - a) * share) << shift);
  }, 0);
}

/** Middle of a pan as shares of the width and the height. */
const placeOf = (pan: number): readonly [number, number] => [
  pan % 2 === 0 ? 0.28 : 0.72,
  pan < 2 ? 0.33 : 0.59,
];

/** A stove with four pans from above. Every touch belongs to the nearest one. */
export class CookingView implements FunView<number | null> {
  readonly #game: Cooking;
  readonly #words = new Words();
  #taps: number[] = [];
  #smoke: { x: number; y: number; age: number }[] = [];
  #flips: number[] = Array.from({ length: PANS }, () => 1);
  #sides: (number | null)[] = Array.from({ length: PANS }, () => null);
  #time = 0;

  constructor(game: Cooking) {
    this.#game = game;
  }

  scaled(): void {}

  touch({ kind, x, y, width, height }: Touch): void {
    if (kind !== 'down') return;
    // Below the stove stands the plate. Touches there belong to the lower pans.
    this.#taps.push((y / height < 0.46 ? 0 : 2) + (x / width < 0.5 ? 0 : 1));
  }

  input(): number | null {
    return this.#taps.shift() ?? null;
  }

  hear(event: FunEvent): void {
    const { last } = this.#game.state;
    if (!last || !['served', 'plate', 'burnt'].includes(event.type)) return;
    const [x, y] = placeOf(last.pan);
    const color = last.points >= 5 ? INK.gold : last.points > 0 ? INK.white : INK.red;
    this.#words.say(event.type === 'burnt' ? 'x' : `+${last.points}`, x, y - 0.03, color, 6);
    if (event.type !== 'burnt') return;
    for (let i = 0; i < 12; i++) {
      const aside = (Math.random() - 0.5) * 0.16;
      this.#smoke.push({ x: x + aside, y: y - Math.random() * 0.05, age: -Math.random() * 0.3 });
    }
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    this.#time += seconds;
    this.#kitchen(screen);
    const size = Math.min(width * 0.185, height * 0.1);
    state.pans.forEach((cake, pan) => {
      const [sx, sy] = placeOf(pan);
      const [x, y] = [sx * width, sy * height];
      this.#pan(screen, x, y, size, pan, cake !== null);
      if (!cake) {
        this.#sides[pan] = null;
        // A drop of batter shows that the pan is free.
        const beat = Math.floor(this.#time * 2.5) % 2;
        oval(screen, 0xf7ecc4, x, y + 3 + beat, size * 0.16, size * 0.16, 0.9);
        oval(screen, 0xf7ecc4, x, y - size * 0.14 + beat, size * 0.07, size * 0.14, 0.9);
        return;
      }
      const side = cake.first === null ? 0 : 1;
      if (this.#sides[pan] !== side) this.#flips[pan] = 0;
      this.#sides[pan] = side;
      const turn = Math.min(1, (this.#flips[pan] ?? 1) + seconds * (side ? 5 : 3));
      this.#flips[pan] = turn;
      // It grows when it is poured, and turns in the air.
      const grown = side ? 1 : 0.3 + turn * 0.7;
      const flat = side ? Math.abs(Math.cos(turn * Math.PI)) : 1;
      const high = side ? Math.sin(turn * Math.PI) * 26 : 0;
      const wide = size * 0.72 * grown;
      const tall = Math.max(3, wide * flat);
      // From above one sees the side that is done already, and the edge of the one in the pan.
      const top = cake.first === null ? Math.max(0, cake.brown - 0.35) : cake.first;
      oval(screen, INK.black, x, y - high, wide + 2, tall + 2);
      oval(screen, colorOf(cake.brown), x, y - high, wide, tall);
      oval(screen, colorOf(top), x, y - high - 2, wide * 0.86, tall * 0.84);
      for (let i = 0; i < 6 && flat > 0.8; i++) {
        const angle = i * 2.4 + pan;
        const away = wide * (0.25 + (i % 3) * 0.17);
        const spot = darker(colorOf(top));
        oval(screen, spot, x + Math.cos(angle) * away, y - high + Math.sin(angle) * away, 3, 2);
      }
      if (side && turn >= 1) {
        box(screen, INK.black, x - 7, y - 8, 14, 11);
        box(screen, INK.yellow, x - 6, y - 7, 12, 9);
        box(screen, INK.white, x - 5, y - 6, 5, 2);
      }
      this.#gauge(screen, x, y + size * 1.28, size * 1.7, cake.brown);
      if (cake.brown > GOLDEN[1] && Math.random() < seconds * 9) {
        this.#smoke.push({ x: sx + (Math.random() - 0.5) * 0.1, y: sy - 0.03, age: 0 });
      }
    });
    for (const puff of this.#smoke) {
      puff.age += seconds;
      if (puff.age < 0) continue;
      const fade = Math.max(0, 0.6 - puff.age * 0.6);
      const big = 5 + puff.age * 14;
      oval(screen, INK.grey, puff.x * width, puff.y * height - puff.age * 55, big, big, fade);
    }
    this.#smoke = this.#smoke.filter(({ age }) => age < 1);
    this.#plate(screen);
    this.#words.draw(screen, seconds);
  }

  /** How far the side in the pan is, with the golden part in the middle. */
  #gauge(screen: Screen, x: number, y: number, wide: number, brown: number): void {
    const at = (value: number): number => (Math.min(BURNT, value) / BURNT) * wide;
    const left = x - wide / 2;
    box(screen, INK.black, left - 2, y - 2, wide + 4, 11);
    box(screen, 0xf3e3b0, left, y, at(GOLDEN[0]), 7);
    box(screen, INK.gold, left + at(GOLDEN[0]), y, at(GOLDEN[1]) - at(GOLDEN[0]), 7);
    box(screen, INK.red, left + at(GOLDEN[1]), y, wide - at(GOLDEN[1]), 7);
    const mark = left + at(brown);
    box(screen, INK.black, mark - 3, y - 5, 6, 17);
    box(screen, INK.white, mark - 1, y - 4, 3, 15);
  }

  #pan(screen: Screen, x: number, y: number, size: number, pan: number, hot: boolean): void {
    const side = pan % 2 === 0 ? -1 : 1;
    for (let i = 0; i < 14; i++) {
      // Blue flames around the pan.
      const angle = (i * Math.PI) / 7;
      const beat = Math.sin(this.#time * 14 + i * 2) * 2;
      const away = size * 1.1 + (hot ? beat : 0);
      oval(screen, INK.cyan, x + Math.cos(angle) * away, y + Math.sin(angle) * away, 4, 4, 0.9);
    }
    const end = x + side * size * 1.9;
    box(screen, INK.black, Math.min(x, end), y - 8, Math.abs(end - x), 16);
    box(screen, 0x6b3a22, Math.min(x, end), y - 6, Math.abs(end - x), 11);
    oval(screen, INK.black, x, y, size + 2);
    oval(screen, 0x6a7280, x, y, size);
    oval(screen, 0x2f333d, x, y + 1, size * 0.88);
    oval(screen, 0x3d424e, x - size * 0.12, y - size * 0.12, size * 0.7);
  }

  #kitchen(screen: Screen): void {
    const { width, height } = screen;
    box(screen, 0xe6ddc8, 0, 0, width, height);
    // Tiles on the wall, then the stove, then the wooden table.
    const tile = width / 9;
    for (let row = 0; row * tile < height * 0.2; row++) {
      for (let i = 0; i < 9; i++) {
        const blue = (i + row) % 2 === 0;
        box(screen, blue ? 0x8fc1cf : 0xf4f1de, i * tile + 1, row * tile + 1, tile - 2, tile - 2);
      }
    }
    box(screen, INK.black, 0, height * 0.2, width, height * 0.54);
    box(screen, 0xaab4bd, 0, height * 0.2 + 2, width, height * 0.54 - 4);
    box(screen, 0xc9d1d7, 0, height * 0.2 + 2, width, 5);
    box(screen, 0x8e99a3, width / 2 - 1, height * 0.23, 3, height * 0.47);
    box(screen, 0x8e99a3, 10, height * 0.46, width - 20, 3);
    box(screen, 0xa9683a, 0, height * 0.74, width, height * 0.26);
    for (let i = 0; i < 5; i++) {
      box(screen, 0x945730, 0, height * (0.76 + i * 0.05), width, 2);
    }
    box(screen, 0xc98a52, 0, height * 0.74, width, 3);
  }

  #plate(screen: Screen): void {
    const { width, height } = screen;
    const { served, steps, last } = this.#game.state;
    const [x, y] = [width / 2, height * 0.9];
    oval(screen, INK.black, x, y + 3, width * 0.25, 16, 0.3);
    oval(screen, INK.black, x, y, width * 0.24 + 2, 15);
    oval(screen, INK.white, x, y, width * 0.24, 13);
    oval(screen, INK.steel, x, y, width * 0.18, 9);
    const fresh = last && last.points > 0 ? Math.max(0, 1 - (steps - last.at) / 24) : 0;
    const shown = Math.min(11, served);
    for (let i = 0; i < shown; i++) {
      const up = i === shown - 1 ? fresh * 34 : 0;
      const at = y - 2 - i * 5 - up;
      oval(screen, INK.black, x + (i % 2), at, width * 0.13 + 1, 7);
      oval(screen, 0xe8a948, x + (i % 2), at, width * 0.13, 6);
      oval(screen, 0xf3cd7c, x + (i % 2), at - 1, width * 0.11, 4);
    }
  }
}
