import { FISH } from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { sprite, type Sprite } from './canvas.ts';

type Shape = readonly [body: number, belly: number, long: number, tall: number];

const SHAPES: Readonly<Record<string, Shape>> = {
  bleak: [INK.steel, INK.white, 12, 4],
  perch: [0x7fa04a, 0xe6d9a0, 16, 7],
  trout: [0xb08a5a, 0xf0d9b0, 19, 6.5],
  carp: [0xb5803a, 0xe8c680, 20, 9.5],
  pike: [0x5f8a4a, 0xd9e0a8, 24, 5.6],
  catfish: [0x4f5664, 0xb9bfc6, 25, 8],
};

function fish(b: Brush, name: string): void {
  if (name === 'boot') {
    b.shape(INK.brown, 14, 2, 28, 2, 29, 14, 42, 17, 43, 25, 14, 25);
    b.box(darker(INK.brown), 14, 2, 14, 3);
    b.box(INK.black, 13, 24, 31, 3);
    for (const y of [8, 12]) b.line(INK.sand, 22, y, 28, y + 1, 1.4);
    b.line(0x4f9d62, 36, 6, 33, 16, 2);
    b.line(0x4f9d62, 40, 8, 37, 16, 2);
    return;
  }
  const [body, belly, long, tall] = SHAPES[name] ?? [INK.steel, INK.white, 14, 5];
  const x = 27;
  b.shape(
    darker(body),
    x - long + 3,
    14,
    x - long - 6,
    14 - tall,
    x - long - 3,
    14,
    x - long - 6,
    14 + tall,
  );
  b.shape(darker(body), x - 6, 14 - tall + 1, x + 2, 14 - tall - 4, x + 5, 14 - tall + 2);
  b.oval(body, x, 14, long, tall);
  b.oval(belly, x + 1, 14 + tall * 0.42, long * 0.82, tall * 0.52);
  b.shape(darker(body), x + 3, 15, x - 5, 19, x - 3, 14);
  if (name === 'perch') {
    for (const i of [-8, -3, 2, 7]) b.box(darker(body, 0.6), x + i, 14 - tall + 2, 2, tall);
  }
  if (name === 'trout') {
    for (const [dx, dy] of [
      [-10, -2],
      [-5, -4],
      [0, -2],
      [5, -4],
      [9, -1],
      [-7, 1],
    ] as const) {
      b.box(INK.red, x + dx, 14 + dy, 1, 1);
    }
  }
  if (name === 'carp') {
    for (let i = -10; i < 9; i += 4) b.box(darker(body, 0.85), x + i, 11, 2, 2);
  }
  if (name === 'pike') {
    for (let i = -16; i < 12; i += 5) b.box(belly, x + i, 12, 2, 1);
  }
  const head = x + long * 0.72;
  b.oval(INK.white, head, 12.5, 2);
  b.box(INK.black, Math.round(head), 12, 1, 1);
  if (name === 'catfish') {
    b.line(darker(body), x + long - 2, 17, x + long - 6, 25, 1.2);
    b.line(darker(body), x + long - 4, 17, x + long - 11, 24, 1.2);
  }
  b.line(darker(body, 0.6), x + long - 3, 15.5, x + long - 1, 15, 1);
}

/** Everything that can hang on the hook, looking to the right. */
export const fishPictures = (): readonly Sprite[] =>
  FISH.map(({ name }) =>
    sprite(54, 28, (b) => {
      fish(b, name);
    }),
  );
