import type { HobbyName, JourneyName } from '@pk/core';
import { Brush, INK } from './brush.ts';

const [W, H] = [70, 46];
const SNOW = 0xf4f8fb;
const STONE = 0xcbb48a;
const GREEN = 0x5f9a50;
const DEEP = 0x3f7a46;

// Parts that many cards share.
function sky(b: Brush, top: number, low: number, until = H): void {
  for (let y = 0; y < until; y++) {
    const share = Math.floor((y / until) * 5) / 4;
    const mix = [16, 8, 0].reduce((all, shift) => {
      const [from, to] = [(top >> shift) & 255, (low >> shift) & 255];
      return all | (Math.round(from + (to - from) * Math.min(1, share)) << shift);
    }, 0);
    b.box(mix, 0, y, W, 1);
  }
}
const day = (b: Brush, until = H): void => {
  sky(b, 0x6bb4e6, 0xc9e6f4, until);
};
const dusk = (b: Brush, until = H): void => {
  sky(b, 0x6a5aa6, 0xf6b27a, until);
};
const night = (b: Brush, until = H): void => {
  sky(b, 0x141c3e, 0x3a4a86, until);
  for (let i = 0; i < 22; i++) b.box(INK.white, (i * 29) % W, (i * 13) % (until * 0.7), 1, 1);
};
const cloud = (b: Brush, x: number, y: number): void => {
  b.oval(INK.white, x, y, 6, 2);
  b.oval(INK.white, x + 1, y - 1.5, 3, 2);
};
const sea = (b: Brush, y: number, color: number = INK.sea, until = H): void => {
  b.box(color, 0, y, W, until - y);
  for (let i = 0; i < 16; i++) {
    b.box(0xa7dbef, (i * 23) % W, y + 1 + ((i * 7) % Math.max(1, until - y - 1)), 4, 1);
  }
};
const palm = (b: Brush, x: number, y: number, tall: number, lean = 2): void => {
  b.line(0x8a5a34, x, y, x + lean, y - tall, 2);
  for (const [dx, dy] of [
    [-8, 2],
    [-6, -3],
    [0, -5],
    [6, -3],
    [8, 2],
  ] as const) {
    b.line(DEEP, x + lean, y - tall, x + lean + dx, y - tall + dy, 2.2);
  }
};
const pine = (b: Brush, x: number, y: number, size: number, color = 0x2f5f46): void => {
  b.box(0x6b4630, x - 0.5, y - 2, 1.5, 2);
  b.shape(color, x - size * 0.5, y - 2, x, y - size * 1.5, x + size * 0.5, y - 2);
};
const peak = (b: Brush, x: number, y: number, size: number, rock: number): void => {
  b.shape(rock, x - size, y, x, y - size, x + size, y);
  const s = size * 0.38;
  b.shape(SNOW, x - s, y - size + s, x, y - size, x + s, y - size + s, x + 1, y - size + s * 0.7);
};
/** A row of houses with windows. */
function houses(
  b: Brush,
  base: number,
  sizes: readonly (readonly [x: number, w: number, h: number, color: number])[],
  window: number = INK.navy,
): void {
  for (const [x, w, h, color] of sizes) {
    b.box(color, x, base - h, w, h);
    for (let y = base - h + 2; y < base - 2; y += 4) {
      for (let k = x + 1; k < x + w - 1; k += 3) b.box(window, k, y, 1, 2);
    }
  }
}

export const POSTCARDS: Readonly<Record<JourneyName, (b: Brush) => void>> = {
  paris: (b) => {
    dusk(b);
    houses(b, 42, [
      [0, 12, 9, 0xcbb9a2],
      [13, 10, 11, 0xd9c9b0],
      [48, 11, 10, 0xd9c9b0],
      [60, 10, 8, 0xcbb9a2],
    ]);
    const iron = 0x6b4a3a;
    b.shape(iron, 24, 42, 33, 18, 37, 18, 46, 42, 41, 42, 35, 30, 29, 42);
    b.box(iron, 28, 31, 14, 2);
    b.box(iron, 31, 21, 8, 2);
    b.shape(iron, 33, 20, 35, 3, 37, 20);
    b.box(GREEN, 0, 42, W, 4);
  },
  rome: (b) => {
    day(b);
    cloud(b, 56, 8);
    b.oval(STONE, 34, 26, 27, 12);
    b.box(STONE, 7, 26, 54, 14);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 9; i++) {
        const [x, y] = [9 + i * 6, 20 + row * 7];
        b.box(0x7a6244, x, y + 1, 3, 4);
        b.oval(0x7a6244, x + 1.5, y + 1, 1.5, 1.5);
      }
    }
    b.box(0xa9a07c, 0, 40, W, 6);
    for (const x of [3, 66]) b.oval(0x3f6b3c, x, 32, 2.4, 9);
  },
  london: (b) => {
    sky(b, 0x8a9fb4, 0xd5dde2);
    cloud(b, 14, 8);
    houses(b, 36, [
      [22, 20, 12, 0xb99a62],
      [42, 9, 9, 0xb99a62],
    ]);
    b.box(0xc7a869, 50, 10, 8, 26);
    b.shape(0x4f6a5c, 49, 10, 54, 1, 59, 10);
    b.oval(INK.white, 54, 15, 3, 3);
    b.line(INK.black, 54, 15, 54, 13, 1);
    b.line(INK.black, 54, 15, 56, 15, 1);
    b.box(0x6e7f8c, 0, 36, W, 10);
    b.box(INK.red, 6, 28, 15, 12);
    for (const y of [30, 34]) b.box(0xbfe0ee, 7, y, 13, 2);
    b.oval(INK.black, 9, 40, 2, 2);
    b.oval(INK.black, 18, 40, 2, 2);
  },
  lisbon: (b) => {
    day(b);
    sea(b, 16, 0x5aa9d6, 24);
    houses(b, 46, [
      [0, 14, 26, 0xf0b7a0],
      [14, 10, 20, 0xf3e6cf],
      [48, 11, 21, 0xbfd9c0],
      [59, 11, 28, 0xf2d27a],
    ]);
    for (const [x, w, y] of [
      [0, 14, 18],
      [14, 10, 24],
      [48, 11, 23],
      [59, 11, 16],
    ] as const) {
      b.box(0xc4593a, x, y, w, 2);
    }
    b.shape(0xb9b1a0, 24, 46, 32, 24, 40, 24, 48, 46);
    b.box(INK.gold, 29, 24, 14, 14);
    b.box(INK.white, 29, 24, 14, 4);
    b.box(0xbfe0ee, 31, 29, 4, 4);
    b.box(0xbfe0ee, 37, 29, 4, 4);
    b.box(INK.black, 31, 38, 10, 2);
    b.line(INK.black, 36, 24, 38, 18, 1);
  },
  prague: (b) => {
    dusk(b);
    for (const [x, h] of [
      [12, 16],
      [20, 20],
      [52, 15],
    ] as const) {
      b.box(0x8f7d6c, x, 32 - h, 5, h);
      b.shape(0x3c4354, x - 1, 32 - h, x + 2.5, 22 - h, x + 6, 32 - h);
    }
    houses(b, 33, [
      [0, 12, 10, 0xe8c9b0],
      [25, 13, 9, 0xe9dcbc],
      [38, 14, 11, 0xd9c49a],
      [57, 13, 9, 0xe8c9b0],
    ]);
    b.box(0x9a8f7e, 0, 33, W, 4);
    sea(b, 37, 0x4f6fa0);
    for (let i = 0; i < 5; i++) {
      b.box(0x9a8f7e, i * 16 - 2, 36, 4, 7);
      b.oval(0x2f4370, i * 16 + 8, 40, 5.6, 3.4);
    }
  },
  istanbul: (b) => {
    dusk(b);
    b.oval(INK.gold, 58, 18, 5, 5);
    for (const x of [13, 55]) {
      b.box(0xdccfb6, x, 9, 2, 26);
      b.shape(0x4d5566, x - 1, 9, x + 1, 2, x + 3, 9);
    }
    b.oval(0x6f8796, 34, 25, 13, 11);
    b.box(0xdccfb6, 18, 25, 33, 11);
    b.oval(0x6f8796, 21, 27, 5, 4);
    b.oval(0x6f8796, 48, 27, 5, 4);
    b.box(0xdccfb6, 16, 28, 38, 8);
    for (let i = 0; i < 7; i++) b.box(0x6b5a48, 19 + i * 5, 30, 2, 4);
    b.line(INK.gold, 34, 14, 34, 10, 1);
    sea(b, 36, 0x3f6f9a);
    b.shape(INK.white, 8, 41, 20, 41, 18, 44, 10, 44);
  },
  santorini: (b) => {
    day(b, 30);
    sea(b, 20, 0x2f7fc0);
    b.shape(0xf6f2e6, 0, 46, 0, 20, 12, 18, 30, 26, 44, 34, 52, 46);
    for (const [x, y, w, h] of [
      [3, 16, 9, 10],
      [14, 21, 10, 8],
      [27, 28, 9, 8],
    ] as const) {
      b.box(INK.white, x, y, w, h);
      b.box(0x2f5fb0, x + 2, y + 4, 2, 4);
    }
    b.oval(0x2f5fb0, 19, 21, 5, 4.4);
    b.box(INK.white, 18, 14, 2, 3);
    b.oval(0x2f5fb0, 32, 28, 4, 3.6);
    b.shape(INK.white, 58, 29, 62, 20, 62, 29);
    b.box(INK.red, 56, 29, 9, 2);
  },
  kotor: (b) => {
    day(b, 26);
    b.shape(0x6f8a78, 0, 28, 0, 8, 14, 3, 30, 20, 38, 28);
    b.shape(0x86a08c, 28, 28, 46, 6, 58, 12, 70, 4, 70, 28);
    sea(b, 28, 0x3a7fa4);
    b.oval(0x8a7d6a, 36, 31, 14, 3);
    b.box(0xe9dcbc, 27, 23, 18, 7);
    b.box(0xc4593a, 26, 21, 20, 3);
    b.box(0xe9dcbc, 33, 12, 5, 12);
    b.shape(0xc4593a, 32, 12, 35.5, 7, 39, 12);
    for (const x of [29, 41]) b.box(INK.navy, x, 25, 2, 3);
    for (const x of [24, 47]) b.oval(DEEP, x, 27, 2, 4);
  },
  alps: (b) => {
    day(b);
    peak(b, 18, 36, 26, 0x7f8fa0);
    peak(b, 48, 36, 31, 0x8b9bac);
    b.shape(SNOW, 0, 46, 0, 34, 20, 30, 46, 34, 70, 30, 70, 46);
    for (const [x, y, s] of [
      [6, 38, 8],
      [13, 41, 10],
      [62, 38, 9],
    ] as const) {
      pine(b, x, y, s);
    }
    b.box(0x8a5a34, 34, 32, 14, 8);
    b.shape(SNOW, 31, 33, 41, 25, 51, 33);
    b.box(INK.gold, 37, 35, 3, 3);
    b.box(INK.gold, 43, 35, 3, 3);
    b.line(INK.red, 22, 43, 30, 41, 1);
  },
  lapland: (b) => {
    night(b);
    for (const [x, color] of [
      [6, 0x5fe0a0],
      [22, 0x6fd6c0],
      [40, 0x8f9fe8],
      [56, 0x5fe0a0],
    ] as const) {
      for (let i = 0; i < 9; i++) {
        b.box(color, x + i, 6 + Math.round(Math.sin((x + i) * 0.4) * 3), 1, 14 - i);
      }
    }
    b.shape(SNOW, 0, 46, 0, 35, 30, 32, 70, 36, 70, 46);
    for (const [x, s] of [
      [6, 11],
      [16, 8],
      [60, 12],
      [51, 8],
    ] as const) {
      pine(b, x, 38, s, 0x1f4038);
    }
    b.oval(0xb07a48, 35, 36, 6, 3);
    for (const x of [31, 33, 37, 39]) b.box(0x7a4a2c, x, 38, 1, 5);
    b.line(0xb07a48, 40, 35, 43, 30, 2);
    b.oval(0xb07a48, 44, 30, 2, 1.6);
    b.line(0xe6cf95, 43, 28, 40, 24, 1);
    b.line(0xe6cf95, 44, 28, 47, 24, 1);
    b.box(INK.red, 46, 30, 1, 1);
  },
  iceland: (b) => {
    sky(b, 0x7f9fb8, 0xd3e2ea);
    peak(b, 56, 32, 18, 0x5c6a74);
    b.box(0x4f5a54, 0, 31, W, 15);
    b.box(0x6f8a5a, 0, 31, W, 3);
    b.oval(0x4fb3bf, 28, 39, 15, 4);
    b.oval(0x8fe0e6, 28, 39, 10, 2.4);
    for (const [x, w, y] of [
      [28, 3, 6],
      [26, 4, 14],
      [30, 4, 20],
      [28, 5, 28],
    ] as const) {
      b.oval(SNOW, x, y, w, 6);
    }
    b.box(SNOW, 26, 10, 4, 29);
  },
  giza: (b) => {
    sky(b, 0xf0a860, 0xf9e0a4);
    b.oval(0xfff0c0, 56, 10, 6, 6);
    for (const [x, y, size] of [
      [22, 36, 22],
      [48, 36, 15],
      [64, 36, 9],
    ] as const) {
      b.shape(0xd9a95c, x - size, y, x, y - size, x + size, y);
      b.shape(0xb98842, x, y - size, x + size, y, x + size * 0.1, y);
    }
    b.box(0xe6c481, 0, 36, W, 10);
    b.oval(0x8a5a34, 30, 39, 5, 2.4);
    b.oval(0x8a5a34, 29, 37, 1.8, 2);
    b.line(0x8a5a34, 34, 39, 37, 35, 1.6);
    b.box(0x8a5a34, 37, 34, 3, 1.6);
    for (const x of [26, 28, 32, 34]) b.box(0x8a5a34, x, 40, 1, 4);
  },
  marrakesh: (b) => {
    sky(b, 0x5fa8d8, 0xf6d9a8);
    b.box(0xc9825a, 0, 22, W, 24);
    b.box(0xb9704a, 30, 5, 10, 20);
    b.box(0xb9704a, 32, 1, 6, 5);
    for (let i = 0; i < 3; i++) b.box(0x7a4330, 34, 8 + i * 5, 2, 3);
    for (let i = 0; i < 12; i++) b.box(0xc9825a, i * 6, 20, 3, 2);
    palm(b, 10, 24, 14, -1);
    palm(b, 58, 24, 17, 2);
    for (const [x, color] of [
      [2, INK.red],
      [16, INK.cyan],
      [30, INK.gold],
      [44, INK.purple],
      [58, INK.green],
    ] as const) {
      b.shape(color, x - 1, 34, x + 1, 30, x + 10, 30, x + 12, 34);
      b.box(0x6b3a22, x, 34, 1, 10);
      b.box(0x6b3a22, x + 10, 34, 1, 10);
      b.box(INK.orange, x + 2, 40, 3, 3);
      b.box(INK.leaf, x + 6, 40, 3, 3);
    }
  },
  serengeti: (b) => {
    sky(b, 0xe8743c, 0xf9d27a);
    b.oval(0xfff0b0, 48, 24, 9, 9);
    b.box(0xc9973f, 0, 32, W, 14);
    b.line(0x4a2a1c, 16, 33, 17, 18, 2.4);
    b.line(0x4a2a1c, 17, 24, 24, 17, 1.6);
    b.oval(0x5c6b2c, 17, 16, 14, 3.4);
    b.oval(0x5c6b2c, 20, 13, 8, 2.4);
    const coat = 0xe0a044;
    b.oval(coat, 50, 32, 6, 3);
    for (const x of [45, 47, 53, 55]) b.box(coat, x, 33, 1.4, 9);
    b.line(coat, 54, 31, 59, 16, 2.4);
    b.oval(coat, 61, 15, 3, 1.8);
    for (const [x, y] of [
      [48, 31],
      [52, 33],
      [56, 26],
      [57, 21],
    ] as const) {
      b.box(0x8a5a2c, x, y, 2, 2);
    }
  },
  zanzibar: (b) => {
    day(b, 22);
    sea(b, 20, 0x35b6c0);
    b.shape(0xf3e2b4, 0, 46, 0, 36, 26, 33, 52, 40, 70, 38, 70, 46);
    b.shape(0xf6efd9, 40, 24, 56, 6, 58, 25);
    b.line(0x6b3a22, 57, 4, 57, 26, 1);
    b.shape(0x8a5a34, 38, 26, 66, 26, 61, 31, 44, 31);
    palm(b, 8, 38, 24, 5);
    b.oval(INK.red, 32, 39, 3, 1.5);
  },
  capetown: (b) => {
    day(b);
    b.box(0x8fa488, 0, 29, W, 8);
    b.shape(0x7a8f74, 4, 30, 14, 9, 56, 9, 66, 30);
    b.shape(0x8fa488, 14, 9, 56, 9, 54, 15, 16, 15);
    for (const x of [18, 30, 42]) b.oval(INK.white, x + 3, 8, 8, 2);
    houses(b, 36, [
      [3, 9, 9, INK.white],
      [13, 7, 13, 0xf0b7a0],
      [21, 9, 8, 0xf2d27a],
      [40, 7, 11, 0xbfd9e8],
      [48, 9, 8, INK.white],
      [58, 9, 12, 0xf0b7a0],
    ]);
    sea(b, 36, 0x2f8fbf);
    b.oval(INK.black, 34, 40, 2.6, 4);
    b.oval(INK.white, 34, 41, 1.6, 3);
    b.box(INK.orange, 36, 37, 2, 1);
  },
  petra: (b) => {
    b.box(0xc9704c, 0, 0, W, H);
    for (let i = 0; i < 9; i++) b.box(0xb55f40, 0, i * 5 + 2, W, 1);
    b.box(0xe89a6c, 15, 4, 40, 38);
    b.shape(0xf0ac80, 13, 22, 35, 16, 57, 22);
    b.oval(0xf0ac80, 35, 9, 5, 6);
    b.shape(0xf0ac80, 17, 14, 24, 6, 29, 14);
    b.shape(0xf0ac80, 41, 14, 46, 6, 53, 14);
    for (const x of [17, 24, 43, 50]) {
      b.box(0xf6c09a, x, 23, 3, 18);
      b.box(0xf6c09a, x, 9, 2, 7);
    }
    b.box(0x5a2a1e, 31, 27, 8, 14);
    b.box(0x8a4530, 0, 0, 9, H);
    b.box(0x8a4530, 61, 0, 9, H);
    b.box(0xe6c08a, 0, 41, W, 5);
    b.box(INK.blue, 33, 37, 2, 4);
    b.oval(INK.skin, 34, 36, 1.2, 1.2);
  },
  dubai: (b) => {
    dusk(b);
    houses(
      b,
      40,
      [
        [2, 8, 15, 0x6f8fa8],
        [11, 7, 21, 0x8aa8be],
        [19, 8, 13, 0x6f8fa8],
        [45, 8, 19, 0x8aa8be],
        [54, 7, 14, 0x6f8fa8],
        [62, 7, 23, 0x8aa8be],
      ],
      INK.gold,
    );
    b.box(0xb9cfdd, 31, 26, 10, 14);
    b.box(0xb9cfdd, 33, 15, 6, 12);
    b.box(0xb9cfdd, 34.5, 7, 3, 9);
    b.line(0xb9cfdd, 36, 8, 36, 0, 1);
    b.box(0xe6c481, 0, 40, W, 6);
    palm(b, 12, 43, 8, 1);
    palm(b, 56, 43, 8, -1);
  },
  himalaya: (b) => {
    sky(b, 0x3f78b8, 0xbfe0f2);
    peak(b, 12, 40, 26, 0x6f7f94);
    peak(b, 58, 40, 28, 0x6f7f94);
    peak(b, 35, 42, 39, 0x8492a6);
    b.box(0x8a9678, 0, 39, W, 7);
    for (let i = 0; i < 9; i++) {
      const color = [INK.blue, INK.white, INK.red, INK.green, INK.gold][i % 5] ?? INK.red;
      b.box(color, 4 + i * 7, 27 + Math.round(Math.sin(i * 0.8) * 2), 5, 4);
    }
    b.line(INK.black, 2, 27, 68, 27, 0.6);
    b.shape(INK.orange, 46, 44, 51, 37, 56, 44);
  },
  greatwall: (b) => {
    day(b);
    b.shape(0x8fb08a, 0, 30, 14, 14, 34, 26, 52, 10, 70, 22, 70, 46, 0, 46);
    b.shape(0x5f8f5a, 0, 46, 0, 34, 24, 24, 50, 32, 70, 26, 70, 46);
    for (const [ax, ay, bx, by] of [
      [0, 42, 18, 30],
      [18, 30, 36, 34],
      [36, 34, 54, 16],
      [54, 16, 70, 20],
    ] as const) {
      b.line(0xb9a583, ax, ay, bx, by, 5);
      b.line(0x8f7d60, ax, ay - 2, bx, by - 2, 1);
    }
    for (const [x, y, s] of [
      [18, 30, 9],
      [54, 15, 7],
    ] as const) {
      b.box(0xc9b692, x - s / 2, y - s, s, s + 2);
      b.box(0x8f7d60, x - s / 2 - 1, y - s - 1, s + 2, 2);
      b.box(INK.black, x - 1, y - s + 4, 2, 3);
    }
  },
  tokyo: (b) => {
    sky(b, 0xf0b6c8, 0xfbe6ea);
    peak(b, 50, 34, 22, 0x7f8fb8);
    b.box(0x7fae7a, 0, 34, W, 12);
    b.box(0x6b3a22, 18, 20, 3, 16);
    for (const [y, w] of [
      [14, 13],
      [21, 16],
      [28, 19],
    ] as const) {
      b.box(INK.red, 20 - w / 2 + 2, y + 2, w - 4, 5);
      b.shape(
        0x3c4354,
        20 - w / 2 - 1,
        y + 3,
        20 - w / 4,
        y - 1,
        20 + w / 4,
        y - 1,
        21 + w / 2,
        y + 3,
      );
    }
    b.line(INK.gold, 20, 13, 20, 6, 1);
    b.line(0x6b4630, 70, 12, 48, 5, 2);
    for (let i = 0; i < 16; i++) {
      b.oval(i % 3 ? 0xf29ab8 : INK.white, 46 + ((i * 11) % 24), 3 + ((i * 7) % 10), 2, 1.8);
    }
    for (let i = 0; i < 7; i++) b.box(0xf29ab8, (i * 31) % W, 20 + ((i * 9) % 24), 1, 1);
  },
  bali: (b) => {
    day(b, 26);
    peak(b, 20, 26, 15, 0x6f9a88);
    for (const [y, color] of [
      [24, 0x8fc76a],
      [29, 0x74b356],
      [34, 0x8fc76a],
      [39, 0x5f9a48],
    ] as const) {
      b.oval(color, 35, y + 9, 44, 11);
      b.oval(0xbfe6ee, 30, y + 2, 26, 1.2);
    }
    for (const [y, w] of [
      [29, 15],
      [24, 12],
      [19, 9],
      [14, 6],
    ] as const) {
      b.box(0x8a5a34, 55 - w / 4, y, w / 2, 5);
      b.shape(0x3b2a24, 55 - w / 2, y + 1, 55, y - 3, 55 + w / 2, y + 1);
    }
    palm(b, 8, 42, 20, 3);
  },
  maldives: (b) => {
    day(b, 18);
    sea(b, 16, 0x1f9fc4);
    b.box(0x5fd6d0, 0, 28, W, 18);
    b.oval(0xf6e8bd, 12, 44, 24, 8);
    palm(b, 9, 42, 25, 5);
    for (const x of [33, 46, 59]) {
      b.box(0x6b4630, x + 1, 27, 1, 5);
      b.box(0x6b4630, x + 7, 27, 1, 5);
      b.box(0xd9b27a, x, 21, 9, 6);
      b.shape(0xa9743f, x - 2, 22, x + 4.5, 14, x + 11, 22);
    }
    b.box(0x8a5a34, 24, 27, 46, 1.4);
    b.oval(INK.orange, 44, 39, 3, 1.5);
    b.shape(INK.orange, 41, 39, 39, 37, 39, 41);
  },
  newyork: (b) => {
    dusk(b, 36);
    houses(
      b,
      36,
      [
        [18, 8, 20, 0x5f6f8f],
        [27, 7, 27, 0x7a8aa8],
        [35, 8, 17, 0x5f6f8f],
        [44, 8, 30, 0x7a8aa8],
        [53, 8, 21, 0x5f6f8f],
        [62, 8, 26, 0x7a8aa8],
      ],
      INK.gold,
    );
    b.line(0x7a8aa8, 48, 8, 48, 1, 1);
    sea(b, 36, 0x3f6f9a);
    const copper = 0x79b8a4;
    b.box(0x9a8f7e, 5, 32, 10, 8);
    b.shape(copper, 6, 32, 8, 15, 12, 15, 14, 32);
    b.oval(copper, 10, 13, 2, 2.4);
    b.shape(copper, 7, 11, 8, 8, 10, 10, 12, 8, 13, 11);
    b.line(copper, 12, 17, 15, 7, 2);
    b.oval(INK.gold, 15, 5, 1.5, 2);
  },
  canyon: (b) => {
    sky(b, 0x6bb4e6, 0xf6d9a8, 20);
    const layers = [0xe08a52, 0xc9673c, 0xe8a06a, 0xb5532f, 0xd97f48];
    layers.forEach((color, i) => {
      b.box(color, 0, 14 + i * 6, W, 7);
    });
    b.shape(0x8fc7e8, 24, 14, 30, 26, 32, 38, 38, 38, 42, 24, 50, 14);
    b.shape(0xf0b98a, 24, 14, 30, 26, 32, 40, 29, 40, 26, 27, 18, 14);
    b.shape(0x8a3f26, 50, 14, 42, 24, 38, 40, 42, 40, 46, 26, 56, 14);
    b.line(INK.sea, 35, 38, 30, 46, 4);
    b.box(0x5c6b2c, 4, 10, 5, 4);
    b.box(0x5c6b2c, 60, 11, 4, 3);
    b.line(INK.black, 46, 7, 49, 8, 1);
    b.line(INK.black, 49, 8, 52, 7, 1);
  },
  havana: (b) => {
    day(b);
    houses(b, 36, [
      [0, 14, 25, 0xf0a0a8],
      [14, 13, 21, 0x8fd0c8],
      [27, 15, 27, 0xf6dc8a],
      [42, 13, 22, 0xa9b8e8],
      [55, 15, 26, 0xf3b58a],
    ]);
    for (const [x, w] of [
      [0, 14],
      [14, 13],
      [27, 15],
      [42, 13],
      [55, 15],
    ] as const) {
      b.box(INK.white, x, 24, w, 1);
      b.box(INK.white, x + w / 2 - 1.5, 30, 3, 6);
    }
    b.box(0x7d7468, 0, 36, W, 10);
    b.box(INK.cyan, 16, 36, 32, 5);
    b.shape(INK.cyan, 24, 36, 27, 31, 38, 31, 42, 36);
    b.box(INK.white, 16, 38, 32, 1);
    b.box(0xd5eef6, 28, 32, 4, 4);
    b.box(0xd5eef6, 34, 32, 4, 4);
    b.oval(INK.black, 22, 41, 2.6, 2.6);
    b.oval(INK.black, 42, 41, 2.6, 2.6);
  },
  rio: (b) => {
    dusk(b, 30);
    b.shape(0x4f7f6a, 2, 30, 14, 10, 20, 9, 32, 30);
    b.shape(0x3f6b5c, 42, 30, 47, 12, 53, 9, 58, 14, 62, 30);
    b.line(INK.black, 17, 9, 53, 9, 0.8);
    b.box(INK.red, 31, 10, 7, 4);
    b.box(INK.white, 32, 11, 2, 2);
    b.box(INK.white, 35, 11, 2, 2);
    sea(b, 29, 0x3f8fc4);
    b.shape(0xf3dfae, 0, 46, 0, 40, 40, 36, 70, 41, 70, 46);
    for (const [x, color] of [
      [12, INK.red],
      [28, INK.gold],
      [46, INK.green],
    ] as const) {
      b.oval(color, x, 39, 6, 3, 39);
      b.box(INK.white, x, 38, 1, 6);
    }
    b.oval(INK.white, 58, 41, 2, 2);
  },
  machupicchu: (b) => {
    sky(b, 0x8fb8d0, 0xe3eef2);
    b.shape(0x4f7f5a, 30, 32, 44, 4, 50, 5, 60, 32);
    b.shape(0x6f9a72, 0, 30, 10, 16, 24, 30);
    cloud(b, 20, 15);
    cloud(b, 60, 20);
    for (let i = 0; i < 5; i++) {
      b.box(i % 2 ? 0x7fb85f : 0x6aa54f, 0, 27 + i * 4, W, 4);
      b.box(0xa9a08a, 0, 30 + i * 4, W, 1);
    }
    for (const [x, y, w] of [
      [12, 24, 9],
      [24, 27, 8],
      [36, 25, 10],
      [50, 29, 8],
    ] as const) {
      b.box(0xb9b09a, x, y, w, 6);
      b.shape(0x9a917c, x, y, x + w / 2, y - 4, x + w, y);
      b.box(INK.black, x + w / 2 - 1, y + 2, 2, 4);
    }
    b.oval(INK.white, 10, 40, 4, 2.4);
    b.line(INK.white, 13, 39, 15, 33, 2);
    b.box(INK.white, 15, 32, 3, 2);
    for (const x of [7, 12]) b.box(INK.white, x, 41, 1, 4);
  },
  patagonia: (b) => {
    sky(b, 0xe8a0a8, 0xf9dcb8);
    for (const [x, size, rock] of [
      [26, 24, 0x8f7f94],
      [36, 32, 0x7f6f88],
      [45, 26, 0x8f7f94],
    ] as const) {
      b.shape(rock, x - size * 0.3, 32, x - 1, 32 - size, x + 2, 32 - size + 2, x + size * 0.3, 32);
      b.shape(SNOW, x - 3, 38 - size, x - 1, 32 - size, x + 2, 34 - size, x + 2, 38 - size);
    }
    b.box(0x9a8a5a, 0, 30, W, 4);
    b.box(0xcfeaf4, 0, 33, W, 13);
    b.shape(0xe8f6fb, 0, 37, 8, 31, 16, 36, 26, 32, 34, 38, 34, 42, 0, 42);
    b.shape(0x9fd3e8, 44, 42, 50, 35, 58, 37, 64, 42);
    sea(b, 41, 0x4fa9c9);
  },
  sydney: (b) => {
    day(b, 30);
    cloud(b, 12, 7);
    for (let i = 0; i <= 20; i++) {
      const x = 30 + i * 2;
      const y = 24 - Math.sin((i / 20) * Math.PI) * 15;
      b.box(0x6f7f8c, x, y, 2, 2);
      if (i % 2) b.box(0x6f7f8c, x, y, 1, 24 - y);
    }
    b.box(0x6f7f8c, 28, 24, 42, 2);
    sea(b, 30, 0x2f8fbf);
    b.box(0xb98a6a, 4, 29, 34, 4);
    for (const [x, size] of [
      [7, 9],
      [14, 13],
      [22, 11],
      [29, 7],
    ] as const) {
      b.shape(INK.white, x - 3, 29, x + size * 0.5, 29 - size, x + size * 0.8, 29);
      b.line(INK.steel, x, 29, x + size * 0.5, 29 - size, 1);
    }
    b.shape(INK.white, 52, 40, 64, 40, 61, 43, 54, 43);
    b.shape(INK.gold, 57, 39, 57, 32, 62, 39);
  },
  newzealand: (b) => {
    day(b);
    peak(b, 20, 30, 20, 0x6f8fa8);
    peak(b, 42, 30, 25, 0x7f9fb8);
    peak(b, 62, 30, 16, 0x6f8fa8);
    b.box(0x4fa9b9, 0, 28, W, 6);
    b.shape(0x7fc062, 0, 46, 0, 35, 24, 32, 52, 36, 70, 33, 70, 46);
    for (const [x, y] of [
      [14, 40],
      [30, 38],
      [50, 41],
    ] as const) {
      b.oval(INK.white, x, y, 4, 2.6);
      b.oval(INK.black, x + 4, y - 1, 1.5, 1.5);
      b.box(INK.black, x - 2, y + 2, 1, 2);
      b.box(INK.black, x + 2, y + 2, 1, 2);
    }
    for (const x of [4, 64]) pine(b, x, 41, 9);
  },
};

/** Paints the picture side of a postcard. */
export function drawPostcard(canvas: HTMLCanvasElement, place: JourneyName): void {
  const b = new Brush(W, H);
  POSTCARDS[place](b);
  b.paint(canvas);
}

/** One picture of 24 x 24 pixels for every hobby. */
const HOBBY_PICTURES: Readonly<Record<HobbyName, (b: Brush) => void>> = {
  guitar: (b) => {
    b.line(0x6b3a22, 12, 12, 20, 3, 2.6);
    b.box(INK.black, 18, 1, 5, 4);
    b.oval(0xc8782e, 8, 17, 6.4, 6);
    b.oval(0xc8782e, 12, 12, 4.4, 4);
    b.oval(0x3b2417, 10, 15, 2.2, 2.2);
    b.line(INK.white, 7, 19, 19, 4, 0.8);
  },
  cooking: (b) => {
    b.box(INK.black, 1, 13, 7, 3);
    b.oval(INK.dark, 15, 15, 8, 6);
    b.oval(0x5c6570, 15, 14, 6.6, 4.4);
    b.oval(INK.white, 14, 13.6, 4, 2.8);
    b.oval(INK.gold, 14.6, 13.4, 1.8, 1.5);
    for (const x of [10, 15, 20]) b.line(INK.steel, x, 7, x + 1, 3, 1.4);
  },
  painting: (b) => {
    b.oval(0xd9a566, 11, 14, 10, 8);
    b.oval(null, 15, 18, 2, 1.8);
    for (const [x, y, color] of [
      [6, 11, INK.red],
      [11, 9, INK.gold],
      [16, 11, INK.blue],
      [5, 16, INK.green],
      [10, 18, INK.purple],
    ] as const) {
      b.oval(color, x, y, 2, 1.8);
    }
    b.line(0x8a5a34, 14, 12, 22, 2, 1.8);
    b.line(INK.cyan, 13, 13, 15, 10.6, 2.6);
  },
  languages: (b) => {
    b.box(INK.blue, 1, 2, 14, 10);
    b.shape(INK.blue, 4, 11, 9, 11, 4, 16);
    b.dots(INK.white, 5, 4, ' ## ', '#  #', '####', '#  #', '#  #');
    b.box(INK.orange, 10, 9, 13, 10);
    b.shape(INK.orange, 20, 18, 15, 18, 20, 23);
    b.dots(INK.white, 14, 11, '# #', ' # ', '###', ' # ', '# #');
  },
  yoga: (b) => {
    b.oval(0x6fc0b0, 12, 20, 11, 3);
    b.oval(INK.skin, 12, 5, 3, 3.2);
    b.oval(INK.hair, 12, 3, 3, 1.8);
    b.shape(INK.purple, 9, 9, 15, 9, 16, 16, 8, 16);
    b.line(INK.skin, 9, 10, 4, 15, 2);
    b.line(INK.skin, 15, 10, 20, 15, 2);
    b.line(INK.navy, 11, 17, 3, 19, 3);
    b.line(INK.navy, 13, 17, 21, 19, 3);
  },
  coding: (b) => {
    b.box(INK.steel, 2, 3, 20, 14);
    b.box(INK.navy, 4, 5, 16, 10);
    b.box(INK.leaf, 6, 7, 5, 1);
    b.box(INK.gold, 8, 9, 7, 1);
    b.box(INK.cyan, 8, 11, 4, 1);
    b.box(INK.leaf, 6, 13, 3, 1);
    b.shape(INK.grey, 3, 17, 21, 17, 23, 21, 1, 21);
  },
  garden: (b) => {
    b.shape(0xc4693c, 5, 14, 19, 14, 17, 23, 7, 23);
    b.box(0xd98055, 4, 13, 16, 3);
    b.line(INK.green, 12, 13, 12, 6, 1.8);
    b.oval(INK.leaf, 8, 9, 3.4, 2);
    b.oval(INK.leaf, 16, 10, 3.4, 2);
    for (const [x, y] of [
      [12, 1.6],
      [9, 4],
      [15, 4],
      [12, 6.4],
    ] as const) {
      b.oval(INK.pink, x, y, 2, 2);
    }
    b.oval(INK.gold, 12, 4, 1.6, 1.6);
  },
  stars: (b) => {
    b.line(INK.dark, 12, 16, 6, 23, 1.6);
    b.line(INK.dark, 12, 16, 18, 23, 1.6);
    b.line(INK.dark, 12, 16, 12, 23, 1.6);
    b.line(INK.blue, 7, 17, 18, 8, 5);
    b.line(INK.steel, 17, 9, 20, 6.4, 6);
    b.line(INK.navy, 5, 19, 8, 16.4, 3.4);
    for (const [x, y] of [
      [4, 4],
      [11, 3],
      [7, 9],
    ] as const) {
      b.box(INK.gold, x - 1, y, 3, 1);
      b.box(INK.gold, x, y - 1, 1, 3);
    }
  },
  woodwork: (b) => {
    b.box(0xd9a566, 2, 16, 20, 5);
    b.box(0xc08a4a, 2, 18, 20, 1);
    b.line(0x8a5a34, 6, 15, 15, 6, 2.6);
    b.shape(INK.steel, 11, 4, 15, 1, 21, 7, 17, 10);
    b.box(INK.grey, 4, 13, 1, 4);
    b.box(INK.grey, 3, 12, 3, 1);
  },
  writing: (b) => {
    b.box(INK.white, 3, 2, 15, 20);
    for (let i = 0; i < 6; i++) b.box(0x9db0c0, 5, 5 + i * 3, i % 3 === 2 ? 7 : 11, 1);
    b.line(INK.gold, 12, 18, 21, 6, 3);
    b.line(INK.pink, 20, 7, 22, 4.6, 3);
    b.line(INK.black, 11, 19, 12, 18, 1.4);
  },
  dancing: (b) => {
    b.oval(INK.skin, 8, 4, 2.4, 2.6);
    b.oval(INK.skin, 16, 5, 2.4, 2.6);
    b.box(INK.hair, 6, 1, 4, 2);
    b.oval(INK.orange, 17, 3.6, 2.6, 2);
    b.shape(INK.navy, 6, 7, 10, 7, 10, 15, 6, 15);
    b.line(INK.black, 7, 15, 4, 22, 2);
    b.line(INK.black, 9, 15, 10, 22, 2);
    b.shape(INK.red, 15, 8, 18, 8, 22, 18, 12, 18);
    b.line(INK.skin, 10, 8, 15, 9, 1.6);
    b.line(INK.skin, 15, 18, 15, 22, 1.4);
    b.line(INK.skin, 19, 18, 20, 22, 1.4);
  },
  magic: (b) => {
    b.box(INK.black, 5, 9, 14, 12);
    b.oval(INK.black, 12, 9, 10, 2.6);
    b.oval(0x4a4a58, 12, 9, 6, 1.4);
    b.box(INK.red, 5, 16, 14, 2);
    b.oval(INK.white, 10, 5, 1.6, 4);
    b.oval(INK.white, 14, 5, 1.6, 4);
    b.oval(INK.pink, 10, 5, 0.7, 2.6);
    b.oval(INK.pink, 14, 5, 0.7, 2.6);
    b.line(INK.dark, 17, 7, 22, 2, 1.6);
    b.box(INK.gold, 21, 1, 2, 2);
  },
};

export function drawHobby(canvas: HTMLCanvasElement, hobby: HobbyName): void {
  const b = new Brush();
  HOBBY_PICTURES[hobby](b);
  b.paint(canvas);
}
