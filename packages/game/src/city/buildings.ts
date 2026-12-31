import type { PlaceName } from '@pk/core';
import { Brush, INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import type { HouseShape, Look, TreeShape } from './themes.ts';

export const SITE_WIDTH = 46;
export const SITE_HEIGHT = 40;

function windows(b: Brush, xs: readonly number[], ys: readonly number[], w = 3, h = 4): void {
  for (const y of ys) {
    for (const x of xs) {
      b.box(INK.sky, x, y, w, h);
      b.box(0xd8eef8, x, y, 1, 1);
    }
  }
}

function door(b: Brush, x: number, y: number, h: number, color: number = INK.brown): void {
  b.box(color, x, y, 5, h);
  b.box(INK.gold, x + 3, y + Math.round(h / 2), 1, 1);
}

/** A plain house front that a sign turns into a place. */
function hall(b: Brush, look: Look, wall: number, top = 14): void {
  b.box(wall, 3, top, 40, 40 - top);
  b.box(darker(wall), 37, top, 6, 40 - top);
  b.box(look.roofs[0], 2, top - 3, 42, 4);
  b.box(darker(wall), 3, 37, 40, 3);
}

function awning(b: Brush, color: number, x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const paint = i % 2 === 0 ? color : INK.white;
    b.box(paint, x + i * 3, y, 3, 4);
    b.oval(paint, x + i * 3 + 1.5, y + 4, 1.5, 1.6);
  }
}

export function tree(b: Brush, shape: TreeShape, leaf: number, x: number, foot: number): void {
  const light = 0x9ccf7a;
  switch (shape) {
    case 'round':
      b.box(INK.brown, x - 1, foot - 5, 2, 5);
      b.oval(leaf, x, foot - 9, 5, 5.4);
      b.oval(light, x - 1.5, foot - 11, 1.6);
      return;
    case 'pine':
      b.box(INK.brown, x - 1, foot - 3, 2, 3);
      b.shape(leaf, x, foot - 17, x + 5, foot - 8, x - 5, foot - 8);
      b.shape(darker(leaf), x, foot - 12, x + 6, foot - 2, x - 6, foot - 2);
      return;
    case 'palm':
      b.line(INK.wood, x, foot, x + 1, foot - 11, 2);
      for (const [dx, dy] of [
        [-6, 1],
        [6, 1],
        [-4, -4],
        [5, -4],
        [0, -5],
      ] as const) {
        b.line(leaf, x + 1, foot - 12, x + 1 + dx, foot - 12 + dy, 2.2);
      }
      return;
    case 'acacia':
      b.line(INK.brown, x, foot, x, foot - 9, 1.8);
      b.line(INK.brown, x, foot - 6, x + 4, foot - 10, 1.4);
      b.oval(leaf, x + 1, foot - 12, 8, 3);
      return;
    case 'cypress':
      b.box(INK.brown, x - 1, foot - 3, 2, 3);
      b.oval(leaf, x, foot - 11, 2.8, 9);
      return;
    case 'cherry':
      b.line(INK.brown, x, foot, x, foot - 7, 2);
      b.oval(leaf, x - 2, foot - 10, 4.4, 4);
      b.oval(leaf, x + 3, foot - 11, 4, 4);
      b.oval(0xfbdde5, x - 3, foot - 12, 1.4);
      return;
  }
}

/** Houses in the style of the country, which fill the city between the places. */
export function drawHouse(shape: HouseShape, wall: number, roof: number): Brush {
  const b = new Brush(18, 24);
  switch (shape) {
    case 'gable':
      b.box(wall, 2, 12, 14, 12);
      b.shape(roof, 9, 4, 18, 13, 0, 13);
      b.box(darker(roof), 13, 4, 2, 5);
      windows(b, [4, 11], [15], 3, 3);
      b.box(INK.brown, 8, 18, 3, 6);
      break;
    case 'steep':
      b.box(wall, 3, 13, 12, 11);
      b.shape(roof, 9, 0, 16, 14, 2, 14);
      b.box(INK.white, 8, 8, 2, 3);
      windows(b, [4, 11], [16], 3, 3);
      b.box(darker(wall, 0.5), 8, 18, 2, 6);
      break;
    case 'flat':
      b.box(wall, 1, 8, 16, 16);
      b.box(roof, 0, 6, 18, 3);
      windows(b, [3, 11], [11, 17], 3, 3);
      b.box(INK.brown, 8, 18, 2, 6);
      break;
    case 'dome':
      b.box(wall, 1, 13, 16, 11);
      b.oval(roof, 9, 13, 6, 8, 13);
      b.box(INK.gold, 8.5, 3, 1, 3);
      windows(b, [3, 12], [16], 3, 4);
      b.oval(darker(wall, 0.55), 9, 19, 2, 2.5);
      b.box(darker(wall, 0.55), 7, 19, 4, 5);
      break;
    case 'tower':
      b.box(wall, 3, 2, 12, 22);
      b.box(roof, 3, 0, 12, 3);
      windows(b, [5, 10], [5, 9, 13, 17], 3, 2);
      break;
    case 'curved':
      b.box(wall, 3, 13, 12, 11);
      b.shape(roof, 0, 13, 3, 11, 6, 6, 12, 6, 15, 11, 18, 13, 16, 14, 2, 14);
      b.box(darker(roof), 6, 5, 6, 2);
      windows(b, [4, 11], [16], 3, 4);
      b.box(INK.red, 8, 17, 2, 7);
      break;
    case 'hut':
      b.box(wall, 3, 14, 12, 10);
      b.shape(roof, 9, 4, 18, 15, 0, 15);
      b.line(darker(roof), 9, 5, 5, 14, 1);
      b.line(darker(roof), 9, 5, 13, 14, 1);
      b.box(darker(wall, 0.5), 7, 17, 4, 7);
      break;
  }
  return b;
}

type Site = (b: Brush, look: Look) => void;

const SITES: Readonly<Record<PlaceName, Site>> = {
  park(b, { tree: kind, leaf }) {
    b.oval(0x7fc77a, 23, 30, 22, 9);
    b.shape(INK.sand, 20, 40, 27, 40, 24, 31, 34, 27, 32, 25, 20, 30);
    b.oval(INK.sea, 12, 31, 7, 3.6);
    b.oval(INK.sky, 10, 30, 3, 1.2);
    tree(b, kind, leaf, 8, 25);
    tree(b, kind, leaf, 38, 26);
    tree(b, kind, leaf, 24, 22);
    b.box(INK.wood, 33, 32, 9, 2);
    b.box(INK.wood, 33, 29, 9, 2);
    b.box(INK.dark, 34, 34, 1, 3);
    b.box(INK.dark, 40, 34, 1, 3);
    b.oval(INK.white, 28, 36, 2.4);
    b.box(INK.black, 27.5, 35.5, 1, 1);
  },
  gym(b, look) {
    hall(b, look, look.walls[0], 17);
    windows(b, [6, 12, 27, 33], [22], 4, 8);
    door(b, 20, 27, 13, INK.dark);
    b.box(INK.steel, 12, 7, 22, 3);
    for (const [x, tall] of [
      [9, 9],
      [13, 13],
      [31, 13],
      [35, 9],
    ] as const) {
      b.box(INK.red, x, 8.5 - tall / 2, 3, tall);
    }
  },
  spa(b, look) {
    hall(b, look, 0xe6f0ea, 20);
    b.box(0x5fb3a8, 2, 17, 42, 4);
    b.oval(INK.sea, 12, 34, 8, 3.4);
    b.oval(INK.sky, 11, 33, 4, 1.4);
    windows(b, [25, 36], [25], 4, 6);
    door(b, 30, 28, 12, 0x5fb3a8);
    for (const x of [8, 12, 16]) {
      b.line(INK.white, x, 27, x + 1.4, 24, 1.2);
      b.line(INK.white, x + 1.4, 24, x, 21, 1.2);
    }
    // A flower as the sign.
    for (const [dx, dy] of [
      [-5, 1],
      [5, 1],
      [-3, -3],
      [3, -3],
      [0, -4],
    ] as const) {
      b.oval(INK.pink, 32 + dx, 10 + dy, 2.6, 3);
    }
    b.oval(INK.gold, 32, 11, 2);
  },
  restaurant(b, look) {
    hall(b, look, look.walls[1], 12);
    awning(b, INK.red, 4, 21, 13);
    windows(b, [7, 31], [27], 8, 7);
    door(b, 20, 28, 12);
    b.oval(INK.white, 23, 9, 8, 7.4);
    b.oval(INK.steel, 23, 9, 5, 4.6);
    b.box(INK.dark, 12, 3, 1, 13);
    b.dots(INK.dark, 11, 2, '# #', '# #', '###');
    b.box(INK.dark, 33, 3, 2, 13);
    b.box(INK.steel, 34, 3, 1, 7);
  },
  cinema(b, look) {
    hall(b, look, 0x7a3a5c, 13);
    b.box(INK.black, 6, 6, 34, 11);
    b.box(INK.gold, 5, 5, 36, 2);
    b.box(INK.gold, 5, 16, 36, 2);
    for (let x = 6; x < 41; x += 3) {
      b.box(INK.white, x, 5, 1, 1);
      b.box(INK.white, x, 17, 1, 1);
    }
    for (const x of [14, 23, 32]) b.oval(INK.gold, x, 11.5, 3);
    for (const x of [14, 23, 32]) b.shape(INK.red, x - 1, 9.5, x + 2, 11.5, x - 1, 13.5);
    b.box(INK.sky, 7, 22, 7, 11);
    b.box(INK.red, 9, 24, 3, 6);
    b.box(INK.sky, 32, 22, 7, 11);
    b.box(INK.green, 34, 24, 3, 6);
    b.box(INK.brown, 17, 24, 12, 16);
    b.box(INK.gold, 22.5, 24, 1, 16);
  },
  arcade(b, look) {
    hall(b, look, 0x3b3f7a, 14);
    b.box(INK.black, 8, 2, 30, 13);
    b.box(INK.pink, 8, 2, 30, 1);
    b.box(INK.pink, 8, 14, 30, 1);
    b.dots(
      INK.leaf,
      17,
      4,
      '  #      #  ',
      '   #    #   ',
      '  ########  ',
      ' ## #### ## ',
      '############',
      '# ######## #',
      '# #      # #',
      '   ##  ##   ',
    );
    for (const [x, color] of [
      [6, INK.red],
      [13, INK.gold],
      [28, INK.cyan],
      [35, INK.orange],
    ] as const) {
      b.box(color, x, 22, 5, 14);
      b.box(INK.black, x + 1, 24, 3, 4);
      b.box(INK.white, x + 1, 30, 1, 1);
      b.box(INK.gold, x + 3, 30, 1, 1);
    }
    b.box(INK.sky, 20, 22, 6, 18);
    b.box(INK.white, 22.5, 22, 1, 18);
  },
  mall(b, look) {
    b.box(look.walls[2], 1, 12, 44, 28);
    b.box(INK.sky, 4, 15, 38, 12);
    for (let x = 4; x < 42; x += 6) b.box(INK.white, x, 15, 1, 12);
    b.box(INK.white, 4, 20.5, 38, 1);
    b.shape(INK.sky, 13, 12, 23, 3, 33, 12);
    b.line(INK.white, 13, 12, 23, 3, 1.2);
    b.line(INK.white, 33, 12, 23, 3, 1.2);
    b.box(INK.white, 22.5, 4, 1, 8);
    for (const [x, color] of [
      [4, INK.red],
      [13, INK.gold],
      [28, INK.purple],
      [37, INK.green],
    ] as const) {
      b.box(color, x, 29, 6, 3);
      b.box(INK.black, x, 32, 6, 8);
      b.box(INK.sky, x + 1, 33, 4, 5);
    }
    b.box(INK.dark, 20, 30, 7, 10);
    b.box(INK.sky, 21, 31, 5, 9);
  },
  beach(b) {
    b.box(INK.sea, 0, 4, 46, 18);
    b.oval(INK.sand, 20, 33, 30, 13);
    b.dots(INK.sky, 2, 7, '###    ###     ###    ####      ###   ###');
    b.dots(INK.white, 1, 19, '####   #####    ####    ######    #####   ##');
    b.box(INK.wood, 31, 9, 5, 20);
    for (const y of [11, 15, 19, 23]) b.box(darker(INK.wood), 31, y, 5, 1);
    // A fish that jumps.
    b.oval(INK.orange, 14, 9, 4, 2.4);
    b.shape(INK.orange, 9, 5.5, 12, 9, 9, 12);
    b.box(INK.black, 15.5, 8, 1, 1);
    b.line(INK.steel, 12, 32, 12, 22, 1.4);
    b.oval(INK.red, 12, 24, 9, 6, 24);
    b.shape(INK.white, 9, 24, 12, 18, 15, 24);
    b.box(INK.blue, 17, 31, 10, 3);
    b.box(INK.white, 20, 31, 2, 3);
    tree(b, 'palm', 0x3f9a4a, 41, 36);
  },
  karting(b) {
    b.oval(0x7fc77a, 23, 26, 23, 14);
    b.oval(INK.white, 23, 26, 21, 12);
    b.oval(INK.dark, 23, 26, 20, 11);
    b.oval(INK.white, 23, 26, 11, 5);
    b.oval(0x5da35a, 23, 26, 10, 4);
    for (let i = 0; i < 4; i++) {
      b.box(i % 2 ? INK.black : INK.white, 22, 31 + i * 1.5, 2, 1.5);
      b.box(i % 2 ? INK.white : INK.black, 24, 31 + i * 1.5, 2, 1.5);
    }
    kart(b, 8, 31, INK.red);
    kart(b, 33, 19, INK.blue);
    b.box(INK.steel, 38, 0, 1, 16);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++)
        b.box((x + y) % 2 ? INK.black : INK.white, 26 + x * 3, y * 2, 3, 2);
    }
  },
  golf(b, { tree: kind, leaf }) {
    b.oval(0x8fd06f, 23, 29, 22, 10);
    b.oval(0xa9e085, 28, 28, 12, 5);
    b.oval(INK.sand, 10, 34, 6, 3);
    b.oval(INK.black, 29, 29, 2, 1);
    b.box(INK.white, 28.5, 7, 1, 22);
    b.shape(INK.red, 30, 7, 41, 11, 30, 15);
    b.oval(INK.white, 21, 30, 1.6);
    tree(b, kind, leaf, 7, 24);
    tree(b, kind, leaf, 14, 21);
  },
  bowling(b, look) {
    hall(b, look, look.walls[1], 18);
    windows(b, [6, 34], [25], 6, 7);
    b.box(INK.dark, 17, 25, 12, 15);
    b.box(INK.sky, 18, 26, 4.5, 14);
    b.box(INK.sky, 23.5, 26, 4.5, 14);
    // A pin and a ball on the roof.
    b.oval(INK.white, 17, 14, 4.4, 5.4);
    b.box(INK.white, 15, 4, 4, 8);
    b.oval(INK.white, 17, 4, 2.9, 3);
    b.box(INK.red, 15, 7, 4, 1);
    b.box(INK.red, 15, 9, 4, 1);
    b.oval(INK.blue, 30, 12, 6.6);
    b.oval(0x9db8f2, 28, 9.5, 2);
    for (const [x, y] of [
      [31, 9],
      [33, 11],
      [30, 12],
    ] as const) {
      b.box(INK.black, x, y, 1, 1);
    }
  },
  billiards(b, look) {
    hall(b, look, look.walls[0], 18);
    b.oval(INK.black, 23, 9.5, 9);
    b.oval(INK.white, 23, 9.5, 4.6);
    b.dots(INK.black, 21, 6, ' ## ', '#  #', ' ## ', '#  #', '#  #', ' ## ');
    b.line(INK.wood, 3, 16, 14, 3, 1.8);
    b.line(INK.wood, 43, 16, 32, 3, 1.8);
    b.box(INK.green, 6, 25, 12, 8);
    b.box(INK.brown, 5, 24, 14, 1);
    b.box(INK.brown, 5, 33, 14, 1);
    for (const [x, color] of [
      [9, INK.red],
      [12, INK.gold],
      [15, INK.white],
    ] as const) {
      b.box(color, x, 28, 1.5, 1.5);
    }
    door(b, 24, 26, 14);
    windows(b, [32], [25], 6, 7);
  },
  museum(b) {
    const stone = 0xe9e2cf;
    b.box(darker(stone), 2, 36, 42, 4);
    b.box(stone, 4, 33, 38, 3);
    b.box(0x8f8a7c, 7, 16, 32, 17);
    for (const x of [6, 13, 20, 27, 34]) {
      b.box(stone, x, 16, 5, 17);
      b.box(darker(stone), x + 4, 16, 1, 17);
    }
    b.box(stone, 3, 12, 40, 4);
    b.shape(stone, 23, 1, 44, 12, 2, 12);
    b.shape(darker(stone), 23, 4, 37, 11, 9, 11);
    b.oval(INK.gold, 23, 8.6, 2);
    b.box(INK.red, 13, 19, 1, 9);
    b.box(INK.red, 32, 19, 1, 9);
  },
  concert(b, look) {
    b.shape(INK.white, 2, 30, 2, 17, 15, 3, 20, 30);
    b.shape(INK.steel, 14, 30, 16, 14, 28, 2, 33, 30);
    b.shape(INK.white, 27, 30, 29, 16, 39, 7, 44, 30);
    b.box(look.walls[1], 1, 28, 44, 12);
    windows(b, [4, 10, 32, 38], [31], 4, 6);
    b.box(INK.dark, 18, 30, 10, 10);
    b.box(INK.gold, 22.5, 30, 1, 10);
    b.box(INK.purple, 20.5, 11, 1.6, 9);
    b.box(INK.purple, 27, 9, 1.6, 9);
    b.shape(INK.purple, 20.5, 11, 28.6, 9, 28.6, 12, 20.5, 14);
    b.oval(INK.purple, 19.6, 20.5, 2.4, 1.9);
    b.oval(INK.purple, 26, 18.5, 2.4, 1.9);
  },
  arena(b) {
    b.oval(INK.steel, 23, 24, 22, 14);
    b.oval(INK.grey, 23, 21, 21, 11);
    b.oval(INK.red, 23, 20, 18, 8.6);
    b.oval(INK.wood, 23, 20, 13, 5.6);
    b.box(INK.white, 22.5, 14.5, 1, 11);
    for (const x of [6, 13, 30, 37]) b.box(INK.dark, x, 28, 4, 6);
    b.box(INK.dark, 20, 31, 7, 7);
    b.oval(INK.orange, 23, 8, 7);
    b.line(INK.brown, 23, 1, 23, 15, 1);
    b.line(INK.brown, 16, 8, 30, 8, 1);
    b.ring(INK.brown, 14.5, 8, 5.4, 4.4);
    b.ring(INK.brown, 31.5, 8, 5.4, 4.4);
    b.ring(INK.grey, 23, 8, 8, 7);
  },
  auction(b, look) {
    hall(b, look, look.walls[2], 17);
    windows(b, [6, 34], [23], 6, 9);
    b.box(INK.gold, 16, 22, 14, 18);
    b.box(INK.brown, 18, 24, 10, 16);
    b.box(INK.gold, 22.5, 24, 1, 16);
    b.box(INK.wood, 11, 14, 14, 3);
    b.line(INK.wood, 18, 9, 33, 14, 2.6);
    b.line(INK.brown, 14, 4, 20, 13, 6.5);
    b.line(INK.gold, 12.6, 7, 16, 4.6, 1.4);
    b.line(INK.gold, 18, 14, 22, 11.6, 1.4);
  },
  charity(b, look) {
    hall(b, look, INK.white, 19);
    b.box(INK.green, 3, 19, 40, 3);
    windows(b, [6, 13, 29, 36], [25], 4, 7);
    door(b, 20, 28, 12, INK.green);
    b.oval(INK.red, 18.6, 7.4, 5.4);
    b.oval(INK.red, 27.4, 7.4, 5.4);
    b.shape(INK.red, 13.6, 9.4, 32.4, 9.4, 23, 18.6);
    b.box(0xf6b3bd, 16, 4, 3, 3);
    b.box(INK.white, 21.5, 7, 3, 7);
    b.box(INK.white, 19.5, 9, 7, 3);
  },
  airport(b, look) {
    b.box(INK.grey, 0, 33, 46, 7);
    for (let x = 2; x < 46; x += 8) b.box(INK.white, x, 36, 4, 1);
    b.box(look.walls[1], 2, 24, 27, 9);
    b.box(INK.sky, 4, 26, 23, 4);
    b.box(INK.steel, 34, 12, 5, 21);
    b.shape(INK.sky, 30, 5, 43, 5, 41, 12, 32, 12);
    b.box(INK.red, 31, 3, 11, 2);
    b.box(INK.steel, 36, 0, 1, 3);
    // An aeroplane that takes off.
    b.line(INK.white, 4, 17, 24, 8, 5);
    b.shape(INK.red, 2, 11, 6, 12, 9, 18, 5, 19);
    b.shape(INK.blue, 12, 14, 18, 12, 14, 22, 11, 23);
    for (const x of [12, 15, 18]) b.box(INK.sea, x, 17 - (x - 4) * 0.45, 1, 1);
  },
};

function kart(b: Brush, x: number, y: number, color: number): void {
  b.box(INK.black, x, y + 1, 2, 4);
  b.box(INK.black, x + 6, y + 1, 2, 4);
  b.box(color, x + 1, y + 1, 6, 3);
  b.oval(INK.gold, x + 4, y + 0.5, 1.8);
}

export function drawSite(place: PlaceName, look: Look): Brush {
  const brush = new Brush(SITE_WIDTH, SITE_HEIGHT);
  SITES[place](brush, look);
  return brush;
}
