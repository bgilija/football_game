import { Brush, INK } from './brush.ts';
import { trophy } from './icons.ts';
import { darker } from './people.ts';

/** `a` is the colour of the thing and `d` its shade. All other colours are fixed. */
type Draw = (b: Brush, a: number, d: number) => void;

const EYE = INK.black;

function wheel(b: Brush, x: number, y: number, size: number): void {
  b.oval(INK.black, x, y, size);
  b.oval(INK.steel, x, y, size * 0.45);
}

/** The front of an animal's head with eyes and a nose. */
function muzzle(b: Brush, a: number, snout: number, nose: number): void {
  b.oval(a, 12, 13, 8.6, 8.2);
  b.oval(snout, 12, 17.5, 5, 4);
  b.box(EYE, 7, 11, 2, 3);
  b.box(EYE, 15, 11, 2, 3);
  b.box(INK.white, 7, 11, 1, 1);
  b.box(INK.white, 15, 11, 1, 1);
  b.box(nose, 10.5, 15, 3, 2);
}

/** A long head, as horses and their relatives have. */
function longHead(b: Brush, a: number, snout: number): void {
  b.shape(a, 5, 6, 19, 6, 17, 19, 7, 19);
  b.oval(snout, 12, 19, 6.4, 4.6);
  for (const x of [7, 15]) {
    b.box(EYE, x, 10, 2, 3);
    b.box(INK.white, x, 10, 1, 1);
  }
  b.box(EYE, 9, 19, 1, 2);
  b.box(EYE, 14, 19, 1, 2);
}

function rows(b: Brush, color: number, xs: readonly number[], ys: readonly number[]): void {
  for (const y of ys) for (const x of xs) b.box(color, x, y, 3, 3);
}

function awning(b: Brush, a: number, y: number): void {
  for (let i = 0; i < 6; i++) {
    b.box(i % 2 === 0 ? a : INK.white, i * 4, y, 4, 5);
    b.oval(i % 2 === 0 ? a : INK.white, i * 4 + 2, y + 5, 2, 2);
  }
}

const DRAW: Readonly<Record<string, Draw>> = {
  boots(b, a, d) {
    b.shape(d, 9, 5, 13, 4, 15, 11, 9, 11);
    b.shape(a, 1, 6, 4, 8, 9, 8, 12, 11, 18, 11, 22, 13, 24, 17, 1, 17);
    b.oval(INK.black, 6.5, 8, 3, 1.4);
    b.box(d, 1, 9, 2, 8);
    b.shape(INK.white, 6, 17, 9, 11, 11, 11, 8, 17);
    b.shape(INK.white, 10, 17, 12, 13, 14, 13, 12, 17);
    b.line(INK.white, 13.5, 11.5, 15.5, 9.8, 1.2);
    b.line(INK.white, 16, 12, 18, 10.4, 1.2);
    b.box(INK.white, 1, 17, 23, 2);
    for (const x of [2, 6, 15, 20]) b.box(INK.steel, x, 19, 2, 3);
  },
  shins(b, a, d) {
    b.box(INK.white, 1, 7, 22, 2);
    b.box(INK.white, 1, 14, 22, 2);
    for (const x of [1, 13]) {
      b.shape(a, x, 2, x + 5, 0, x + 10, 2, x + 9, 15, x + 8, 19, x + 2, 19, x + 1, 15);
      b.shape(d, x + 1, 19, x + 9, 19, x + 10, 24, x, 24);
      for (const y of [4, 8, 12]) b.box(d, x + 2, y, 6, 1);
      b.box(INK.white, x + 4, 14, 2, 3);
    }
  },
  gloves(b, a, d) {
    for (const [x, y] of [
      [5, 3],
      [9, 1],
      [13, 1],
      [17, 3],
    ] as const) {
      b.box(a, x, y, 3, 10);
    }
    b.line(a, 2.5, 11, 6, 15, 3.6);
    b.box(a, 5, 9, 15, 9);
    b.oval(INK.white, 12.5, 12.5, 4, 3);
    b.box(d, 6, 18, 13, 1);
    b.box(INK.white, 6, 19, 13, 4);
    b.box(a, 6, 20, 13, 1);
  },
  headband(b, a, d) {
    b.oval(INK.skin, 12, 14, 8, 9.5);
    b.oval(INK.hair, 12, 6.5, 8.8, 6.2);
    b.box(a, 3, 8, 18, 4);
    b.box(d, 3, 11, 18, 1);
    b.box(INK.white, 10, 9, 4, 1);
    b.shape(a, 20, 9, 24, 13, 22, 16, 19, 12);
    b.box(EYE, 8, 14, 2, 2);
    b.box(EYE, 14, 14, 2, 2);
    b.box(INK.brown, 10, 19, 4, 1);
  },
  socks(b, a, d) {
    b.box(d, 13, 1, 7, 13);
    b.shape(d, 13, 12, 20, 12, 20, 19, 14, 21, 9, 21);
    b.box(a, 6, 2, 8, 13);
    b.shape(a, 6, 14, 14, 14, 14, 20, 11, 23, 2, 23, 1, 20, 6, 17);
    b.box(INK.white, 6, 4, 8, 2);
    b.box(INK.white, 6, 8, 8, 2);
    b.oval(INK.white, 2.8, 21.4, 2.4, 2);
  },
  tape(b, a, d) {
    b.box(a, 12, 18, 11, 4);
    b.oval(a, 11, 11.5, 10.5);
    b.ring(d, 11, 11.5, 7.4, 6.2);
    b.oval(INK.sand, 11, 11.5, 4.8);
    b.oval(null, 11, 11.5, 3.2);
    b.box(d, 21, 18, 1, 4);
  },
  sleeve(b, a, d) {
    b.line(INK.skin, 12, 13, 18, 20, 6);
    b.line(INK.skin, 18, 20, 19, 21, 7);
    b.line(a, 6, 5, 14.5, 15.5, 9);
    b.line(d, 11.2, 18.2, 17.8, 12.8, 2);
    b.line(INK.white, 3.2, 10.2, 10.6, 3.8, 2);
  },
  insoles(b, a, d) {
    for (const x of [6, 18]) {
      b.oval(a, x, 7, 5, 6.4);
      b.oval(a, x, 18.5, 3.8, 5);
      b.box(a, x - 3, 8, 6, 10);
      b.oval(d, x, 18.5, 2, 2.6);
      b.box(INK.white, x - 2, 5, 4, 1);
      b.box(INK.white, x - 2, 7, 4, 1);
    }
  },
  wristband(b, a, d) {
    b.oval(d, 12, 6, 9.5, 4.4);
    b.box(a, 2.5, 6, 19, 11);
    b.oval(a, 12, 17, 9.5, 5);
    b.oval(INK.black, 12, 6, 7, 2.6);
    b.dots(INK.white, 9, 12, '  ##  ', '######', ' #### ', ' #  # ');
  },
  hair(b, a, d) {
    b.oval(d, 12, 11, 11, 10);
    b.oval(INK.skin, 12, 14, 7.4, 9);
    b.oval(a, 12, 6, 10, 6);
    b.shape(a, 3, 6, 21, 6, 20, 13, 17, 9, 13, 11, 9, 9, 5, 13);
    b.box(EYE, 8, 13, 2, 2);
    b.box(EYE, 14, 13, 2, 2);
    b.box(INK.red, 10, 18, 4, 1);
  },
  glasses(b, a, d) {
    b.line(d, 1, 8, 4, 5, 1.6);
    b.line(d, 23, 8, 20, 5, 1.6);
    b.box(a, 10, 9, 4, 2);
    for (const x of [6, 18]) {
      b.oval(a, x, 12.5, 5.9);
      b.oval(INK.sky, x, 12.5, 4);
      b.line(INK.white, x - 2, 13, x + 0.6, 10.4, 1.4);
    }
  },
  tattoo(b, a) {
    b.shape(INK.skin, 7, 8, 17, 8, 19, 24, 5, 24);
    b.box(INK.skin, 5, 1, 14, 8);
    for (const x of [8, 11, 14]) b.box(0xb98250, x, 1, 1, 4);
    b.box(0xb98250, 5, 6, 9, 1);
    b.oval(a, 9.8, 14, 2.7);
    b.oval(a, 14.2, 14, 2.7);
    b.shape(a, 7.2, 15, 16.8, 15, 12, 21);
  },
  watch(b, a, d) {
    b.box(INK.dark, 7, 0, 10, 24);
    b.box(INK.black, 11, 1, 2, 2);
    b.box(d, 19, 11, 3, 2);
    b.oval(a, 12, 12, 8.4);
    b.oval(INK.white, 12, 12, 6.2);
    b.box(EYE, 11.5, 8, 1, 5);
    b.box(EYE, 12, 12, 4, 1);
    for (const [x, y] of [
      [12, 6],
      [12, 17],
      [6, 12],
      [17, 12],
    ] as const) {
      b.box(INK.red, x, y, 1, 1);
    }
  },
  jacket(b, a, d) {
    b.shape(d, 1, 7, 6, 3, 7, 21, 1, 21);
    b.shape(d, 23, 7, 18, 3, 17, 21, 23, 21);
    b.box(INK.skin, 2, 20, 4, 2);
    b.box(INK.skin, 18, 20, 4, 2);
    b.shape(a, 6, 2, 18, 2, 19, 23, 5, 23);
    b.shape(INK.white, 9, 1, 15, 1, 12, 12);
    b.shape(d, 6, 2, 9, 1, 12, 12, 8, 9);
    b.shape(d, 18, 2, 15, 1, 12, 12, 16, 9);
    b.box(INK.red, 11.5, 4, 1, 6);
    b.box(d, 11.5, 12, 1, 11);
    b.box(INK.gold, 13, 14, 1, 1);
    b.box(INK.gold, 13, 18, 1, 1);
  },
  shirt(b, a, d) {
    b.shape(a, 7, 2, 17, 2, 24, 7, 21, 13, 18, 11, 18, 23, 6, 23, 6, 11, 3, 13, 0, 7);
    b.oval(INK.white, 12, 2, 4, 3.4);
    b.oval(d, 12, 1.4, 2.6, 2.2);
    b.box(INK.white, 14, 8, 2, 2);
    b.line(INK.white, 2, 10.5, 4.6, 12, 1.4);
    b.line(INK.white, 22, 10.5, 19.4, 12, 1.4);
  },
  trousers(b, a, d) {
    b.shape(a, 5, 2, 19, 2, 21, 23, 14, 23, 12, 10, 10, 23, 3, 23);
    b.box(INK.brown, 5, 1, 14, 3);
    b.box(INK.gold, 11, 1, 3, 3);
    b.box(d, 11.5, 4, 1, 6);
    b.line(d, 6, 8, 8, 6, 1.2);
    b.line(d, 18, 8, 16, 6, 1.2);
  },
  shoes(b, a, d) {
    b.shape(a, 1, 8, 8, 6, 11, 10, 17, 12, 22, 14, 23, 18, 1, 18);
    b.shape(d, 1, 8, 5, 7, 5, 18, 1, 18);
    b.oval(INK.white, 20.5, 16.5, 3, 2.4);
    b.line(INK.white, 9, 8.5, 6.8, 11, 1.4);
    b.line(INK.white, 11.6, 10.4, 9.4, 13, 1.4);
    b.line(INK.white, 14.6, 11.4, 12.4, 14, 1.4);
    b.box(INK.white, 0, 18, 24, 3);
    b.box(INK.steel, 0, 20, 24, 1);
  },
  hat(b, a, d) {
    b.oval(a, 10.5, 15, 9.5, 11, 16);
    b.shape(d, 12, 13, 21, 13, 24, 17, 23, 18, 12, 17);
    b.box(d, 1, 15, 12, 2);
    b.line(d, 10.5, 4, 10.5, 15, 1.2);
    b.box(INK.white, 9, 3, 3, 2);
    b.oval(INK.white, 14.6, 10, 2);
  },
  chain(b, a, d) {
    b.ring(a, 12, 7, 10.4, 8);
    for (let i = 0; i < 7; i++) {
      const angle = 0.2 + (i * (Math.PI - 0.4)) / 6;
      b.oval(d, 12 + Math.cos(angle) * 9.2, 7 + Math.sin(angle) * 9.2, 0.8);
    }
    b.box(null, 0, 0, 24, 3);
    b.oval(a, 12, 19, 4.6);
    b.oval(INK.white, 12, 19, 2.4);
  },
  bag(b, a, d) {
    b.ring(d, 12, 8, 6.4, 4.4);
    b.shape(a, 3, 9, 21, 9, 24, 22, 0, 22);
    b.shape(d, 3, 9, 21, 9, 18, 15, 6, 15);
    b.box(INK.gold, 10, 13, 4, 4);
    b.box(INK.brown, 11, 14, 2, 2);
  },
  earring(b, a, d) {
    b.ring(INK.gold, 12, 5, 4, 2.6);
    b.box(null, 7, 4, 4, 3);
    b.shape(a, 12, 8, 19, 15, 12, 23, 5, 15);
    b.shape(INK.white, 12, 9.5, 12, 15, 7, 15);
    b.shape(d, 12, 15, 18, 15, 12, 22);
  },
  tie(b, a, d) {
    b.shape(INK.white, 3, 1, 21, 1, 18, 9, 12, 4, 6, 9);
    b.shape(a, 9, 3, 15, 3, 14, 7, 10, 7);
    b.shape(d, 10, 7, 14, 7, 17, 19, 12, 24, 7, 19);
    b.shape(a, 10, 7, 14, 7, 16, 18, 12, 23, 8, 18);
    for (const y of [10, 14, 18]) b.line(INK.white, 9, y + 2, 15, y - 1, 1.3);
  },
  bicycle(b, a) {
    for (const x of [5.2, 18.8]) {
      b.ring(0x69737f, x, 16.5, 5.2, 3.7);
      b.oval(INK.steel, x, 16.5, 1);
    }
    b.line(a, 5.2, 16.5, 8.5, 9, 1.8);
    b.line(a, 8.5, 9, 16, 9, 1.8);
    b.line(a, 8.5, 9, 11.6, 16.5, 1.8);
    b.line(a, 11.6, 16.5, 16.4, 9, 1.8);
    b.line(a, 5.2, 16.5, 11.6, 16.5, 1.8);
    b.line(a, 18.8, 16.5, 15.8, 6, 1.8);
    b.line(INK.steel, 15.6, 5, 19.4, 4, 1.8);
    b.box(INK.black, 5.5, 6, 6, 2);
    b.box(INK.steel, 8, 8, 1, 1);
  },
  motorbike(b, a, d) {
    b.line(INK.steel, 19, 17, 15, 7, 2);
    wheel(b, 5, 17.5, 5);
    wheel(b, 19, 17.5, 5);
    b.box(INK.steel, 8, 14, 7, 5);
    b.box(INK.grey, 9, 15, 5, 1);
    b.box(INK.grey, 9, 17, 5, 1);
    b.shape(a, 8, 8, 16, 7, 17, 11, 13, 14, 6, 13);
    b.shape(INK.black, 0, 8, 8, 9, 9, 12, 3, 12);
    b.shape(d, 15, 6, 19, 6, 20, 10, 16, 10);
    b.box(INK.yellow, 19, 7, 2, 2);
    b.line(INK.black, 12.5, 4.5, 16, 5, 1.8);
    b.line(INK.steel, 0.8, 19.6, 9, 18.6, 1.6);
  },
  car(b, a, d) {
    b.shape(a, 5, 5, 15, 5, 20, 11, 23, 12, 24, 18, 0, 18, 0, 11, 3, 11);
    b.shape(INK.sky, 6, 7, 10, 7, 10, 11, 4.5, 11);
    b.shape(INK.sky, 12, 7, 14.5, 7, 17.5, 11, 12, 11);
    b.box(INK.white, 6, 7, 2, 1);
    b.box(d, 0, 15, 24, 3);
    b.box(d, 10, 11, 1, 6);
    b.box(INK.steel, 12, 13, 2, 1);
    b.box(INK.yellow, 22, 13, 2, 2);
    b.box(INK.red, 0, 13, 2, 2);
    wheel(b, 6, 18.5, 3.7);
    wheel(b, 18, 18.5, 3.7);
  },
  camper(b, a, d) {
    b.box(INK.steel, 4, 1, 6, 2);
    b.shape(a, 0, 3, 17, 3, 17, 7, 20, 7, 24, 13, 24, 19, 0, 19);
    b.box(INK.red, 0, 13, 24, 2);
    b.box(INK.sky, 2, 6, 6, 5);
    b.box(INK.white, 2, 6, 2, 2);
    b.shape(INK.sky, 17, 8, 19.6, 8, 22, 12, 17, 12);
    b.box(d, 10, 5, 5, 13);
    b.box(INK.sky, 11, 6, 3, 4);
    b.box(INK.yellow, 22, 15, 2, 2);
    wheel(b, 5, 19.5, 3.6);
    wheel(b, 19, 19.5, 3.6);
  },
  boat(b, a, d) {
    b.box(INK.brown, 11, 0, 2, 17);
    b.shape(INK.white, 14, 1, 23, 14, 14, 14);
    b.shape(INK.steel, 10, 4, 10, 14, 3, 14);
    b.shape(a, 0, 16, 24, 16, 20, 21, 4, 21);
    b.box(d, 2, 18, 20, 1);
    b.box(INK.sea, 0, 21, 24, 3);
    b.dots(INK.sky, 0, 21, '##   ###   ###   ###   #');
  },
  aircraft(b, a, d) {
    b.shape(d, 10, 11, 14, 11, 20, 2, 17, 2);
    b.shape(a, 0, 3, 3, 3, 7, 9, 3, 11);
    b.oval(INK.white, 12, 11.5, 12, 4.2);
    b.shape(INK.sky, 19, 8.5, 22, 10, 22.5, 11, 19, 11);
    b.box(a, 1, 12, 21, 1);
    for (const x of [6, 9, 12, 15]) b.box(INK.sea, x, 10, 2, 1);
    b.shape(a, 9, 13, 15, 13, 8, 23, 4, 23);
  },
  flat(b, a, d) {
    b.box(INK.grey, 8, 0, 1, 3);
    b.box(a, 4, 2, 16, 22);
    b.box(d, 16, 2, 4, 22);
    rows(b, INK.sky, [6, 11, 16], [4, 8, 12]);
    b.box(INK.yellow, 11, 8, 3, 3);
    b.box(INK.yellow, 6, 12, 3, 3);
    b.box(INK.brown, 10, 18, 5, 6);
    b.box(INK.red, 8, 16, 9, 2);
    b.box(INK.leaf, 0, 21, 4, 3);
    b.box(INK.leaf, 20, 21, 4, 3);
  },
  house(b, a, d) {
    b.box(INK.grey, 16, 2, 3, 6);
    b.box(a, 4, 11, 16, 12);
    b.box(d, 4, 21, 16, 2);
    b.shape(INK.red, 12, 1, 24, 12, 0, 12);
    b.shape(a, 12, 6, 18, 12, 6, 12);
    b.box(INK.sky, 11, 8, 2, 2);
    b.box(INK.brown, 10, 15, 5, 8);
    b.box(INK.gold, 13, 19, 1, 1);
    b.box(INK.sky, 5, 15, 4, 4);
    b.box(INK.sky, 16, 15, 3, 4);
    b.box(INK.leaf, 0, 21, 4, 3);
    b.box(INK.leaf, 20, 21, 4, 3);
  },
  villa(b, a, d) {
    b.box(a, 1, 8, 22, 10);
    b.box(d, 1, 8, 22, 1);
    b.box(a, 7, 3, 16, 6);
    b.box(INK.red, 6, 1, 18, 2);
    b.box(INK.red, 0, 7, 8, 2);
    b.box(INK.sky, 9, 4, 5, 4);
    b.box(INK.sky, 16, 4, 5, 4);
    b.box(INK.sky, 3, 11, 7, 6);
    b.box(INK.white, 6, 11, 1, 6);
    b.box(INK.brown, 13, 11, 4, 7);
    b.box(INK.sky, 19, 11, 3, 4);
    b.box(INK.white, 0, 18, 24, 1);
    b.box(INK.sea, 1, 19, 22, 4);
    b.box(INK.sky, 4, 20, 5, 1);
    b.box(INK.sky, 13, 21, 6, 1);
  },
  cottage(b, a, d) {
    b.shape(INK.green, 4, 0, 8, 10, 0, 10);
    b.shape(INK.green, 4, 5, 8, 18, 0, 18);
    b.box(INK.brown, 3, 18, 2, 5);
    b.box(INK.grey, 17, 2, 3, 6);
    b.box(a, 7, 12, 15, 11);
    for (const y of [14, 17, 20]) b.box(d, 7, y, 15, 1);
    b.shape(INK.brown, 14.5, 2, 24, 12, 5, 12);
    b.box(INK.black, 12, 16, 5, 7);
    b.box(INK.yellow, 18, 15, 3, 3);
    b.box(INK.yellow, 8, 15, 3, 3);
    b.box(INK.green, 0, 22, 24, 2);
  },
  island(b) {
    b.box(INK.sea, 0, 18, 24, 6);
    b.oval(INK.sand, 12, 19, 10, 4);
    b.line(INK.wood, 11, 18, 13.5, 8, 2.4);
    b.line(INK.green, 13, 7, 5, 4, 3);
    b.line(INK.green, 13, 7, 22, 5, 3);
    b.line(INK.green, 13, 7, 6, 11, 2.6);
    b.line(INK.green, 13, 7, 20, 11, 2.6);
    b.line(INK.leaf, 13, 6, 12, 1.5, 2.6);
    b.oval(INK.brown, 12, 9, 1.4);
    b.oval(INK.brown, 15, 9, 1.4);
    b.dots(INK.sky, 0, 22, ' ###   ####   ###   ### ');
  },
  castle(b, a, d) {
    b.box(INK.red, 5, 0, 5, 3);
    b.box(INK.grey, 4, 0, 1, 5);
    b.box(a, 6, 10, 12, 13);
    for (const x of [6, 10, 14]) b.box(a, x + 1, 8, 2, 2);
    for (const x of [0, 16]) {
      b.box(a, x, 6, 8, 17);
      for (const i of [0, 3, 6]) b.box(a, x + i, 4, 2, 2);
      b.box(d, x + 6, 6, 2, 17);
      b.box(INK.black, x + 3, 9, 2, 4);
    }
    b.oval(INK.brown, 12, 18, 3, 4);
    b.box(INK.brown, 9, 18, 6, 5);
    b.box(INK.green, 0, 22, 24, 2);
  },
  bed(b, a, d) {
    b.box(INK.brown, 0, 5, 3, 18);
    b.box(INK.brown, 21, 12, 3, 11);
    b.box(INK.wood, 2, 18, 20, 2);
    b.box(INK.white, 3, 13, 18, 5);
    b.oval(INK.white, 6.5, 12, 3.6, 2.4);
    b.shape(a, 9, 11, 21, 11, 21, 18, 9, 18);
    b.box(d, 9, 11, 3, 7);
  },
  sofa(b, a, d) {
    b.box(a, 3, 5, 18, 10);
    b.box(d, 11.5, 6, 1, 8);
    b.box(INK.gold, 5, 9, 4, 4);
    b.box(a, 0, 10, 5, 9);
    b.box(a, 19, 10, 5, 9);
    b.box(d, 5, 14, 14, 2);
    b.box(a, 5, 15, 14, 4);
    b.box(INK.brown, 2, 19, 2, 3);
    b.box(INK.brown, 20, 19, 2, 3);
  },
  table(b, a, d) {
    b.oval(INK.leaf, 12, 3, 3.4, 2.6);
    b.box(INK.sky, 10, 4, 4, 4);
    b.box(a, 0, 8, 24, 4);
    b.box(d, 2, 12, 20, 2);
    b.box(d, 2, 14, 3, 9);
    b.box(d, 19, 14, 3, 9);
  },
  lamp(b, a, d) {
    b.shape(a, 7, 1, 17, 1, 22, 12, 2, 12);
    b.shape(INK.yellow, 9, 3, 12, 3, 11, 11, 6, 11);
    b.box(d, 2, 11, 20, 1);
    b.box(INK.grey, 11, 12, 2, 8);
    b.oval(INK.dark, 12, 22, 6.5, 2.6);
  },
  rug(b, a, d) {
    for (let x = 1; x < 23; x += 2) b.box(INK.sand, x, 2, 1, 20);
    b.box(a, 0, 4, 24, 16);
    b.box(INK.sand, 2, 6, 20, 12);
    b.box(d, 4, 8, 16, 8);
    b.shape(INK.gold, 12, 8, 18, 12, 12, 16, 6, 12);
    b.shape(a, 12, 10, 15, 12, 12, 14, 9, 12);
  },
  plant(b, a, d) {
    b.line(INK.green, 12, 15, 5, 6, 4);
    b.line(INK.green, 12, 15, 19, 6, 4);
    b.line(INK.leaf, 12, 15, 12, 3, 4);
    b.line(INK.leaf, 12, 15, 3.5, 12, 3);
    b.line(INK.leaf, 12, 15, 20.5, 12, 3);
    b.box(d, 5, 14, 14, 3);
    b.shape(a, 6, 17, 18, 17, 16, 24, 8, 24);
  },
  screen(b, a) {
    b.box(INK.dark, 0, 3, 24, 16);
    b.box(INK.green, 2, 5, 20, 12);
    b.box(INK.leaf, 7, 5, 5, 12);
    b.box(INK.leaf, 17, 5, 5, 12);
    b.box(INK.white, 11.5, 5, 1, 12);
    b.ring(INK.white, 12, 11, 3.6, 2.6);
    b.box(INK.dark, 10, 19, 4, 2);
    b.box(a, 6, 21, 12, 2);
  },
  sound(b, a, d) {
    b.box(a, 4, 0, 16, 24);
    b.box(d, 17, 0, 3, 24);
    b.oval(INK.black, 11.5, 6, 3.6);
    b.oval(INK.steel, 11.5, 6, 1.6);
    b.oval(INK.black, 11.5, 16, 6);
    b.oval(INK.grey, 11.5, 16, 4.2);
    b.oval(INK.black, 11.5, 16, 2);
  },
  shelf(b, a, d) {
    b.box(a, 1, 0, 22, 24);
    for (const y of [2, 9, 16]) b.box(INK.black, 3, y, 18, 6);
    const spines = [INK.red, INK.gold, INK.blue, INK.white, INK.green, INK.orange, INK.purple];
    [2, 9, 16].forEach((y, row) => {
      for (let i = 0; i < 8; i++) {
        if ((i + row * 3) % 7 === 5) continue;
        const low = (i * 5 + row) % 3 === 0 ? 1 : 0;
        b.box(spines[(i * 3 + row * 2) % 7] ?? INK.red, 3 + i * 2, y + low, 2, 6 - low);
      }
    });
    b.box(d, 1, 23, 22, 1);
  },
  kitchen(b, a, d) {
    b.box(INK.red, 3, 2, 8, 5);
    b.box(INK.black, 1, 3, 12, 1);
    b.box(INK.steel, 14, 4, 7, 3);
    b.box(INK.dark, 0, 7, 24, 2);
    b.box(a, 0, 9, 24, 15);
    b.box(d, 0, 13, 24, 1);
    for (const x of [2, 7, 12]) b.oval(INK.red, x + 1.5, 11, 1.3);
    b.box(INK.leaf, 17, 10, 5, 2);
    b.box(INK.black, 4, 15, 16, 7);
    b.box(INK.orange, 6, 17, 12, 4);
    b.box(INK.steel, 4, 14.5, 16, 1);
  },
  bath(b, a, d) {
    b.line(INK.steel, 3, 11, 3, 3, 2);
    b.line(INK.steel, 3, 3, 8, 3, 2);
    b.box(INK.steel, 7, 3, 3, 3);
    b.box(INK.sky, 8, 7, 1, 3);
    for (const [x, y, size] of [
      [11, 9, 3],
      [15, 8, 3.4],
      [19, 9.5, 2.8],
    ] as const) {
      b.oval(INK.white, x, y, size);
    }
    b.box(INK.white, 0, 11, 24, 2);
    b.shape(a, 1, 13, 23, 13, 20, 21, 4, 21);
    b.box(d, 4, 19, 16, 2);
    b.box(INK.gold, 4, 21, 3, 2);
    b.box(INK.gold, 17, 21, 3, 2);
  },
  game(b, a, d) {
    b.shape(a, 5, 0, 19, 0, 20, 13, 23, 16, 21, 24, 3, 24, 1, 16, 4, 13);
    b.box(INK.yellow, 7, 1, 10, 3);
    b.box(INK.black, 6, 5, 12, 8);
    b.dots(INK.leaf, 8, 6, ' #    # ', '  #### ', ' ## ## ', ' ##### ');
    b.box(INK.red, 11, 11, 2, 1);
    b.box(d, 3, 15, 18, 1);
    b.line(INK.steel, 7, 18.5, 7, 15.5, 1.4);
    b.oval(INK.red, 7, 15, 1.7);
    b.oval(INK.yellow, 14, 17.5, 1.4);
    b.oval(INK.sky, 18, 17.5, 1.4);
  },
  wallart(b, a, d) {
    b.box(a, 0, 1, 24, 22);
    b.box(d, 2, 3, 20, 18);
    b.box(INK.sky, 3, 4, 18, 16);
    b.oval(INK.yellow, 16, 8.5, 2.8);
    b.shape(INK.grey, 8, 7, 16, 20, 3, 20, 3, 13);
    b.shape(INK.white, 8, 7, 10, 10.5, 6, 10.5);
    b.shape(INK.green, 3, 17, 12, 14, 21, 16, 21, 20, 3, 20);
  },
  window(b, a, d) {
    b.box(INK.white, 3, 2, 18, 20);
    b.box(INK.sky, 5, 4, 14, 16);
    b.oval(INK.white, 10, 9, 3, 2);
    b.box(INK.white, 11, 4, 2, 16);
    b.box(INK.white, 5, 12, 14, 1);
    b.shape(a, 0, 1, 8, 1, 5, 12, 5, 24, 0, 24);
    b.shape(a, 24, 1, 16, 1, 19, 12, 19, 24, 24, 24);
    b.box(d, 2, 3, 1, 20);
    b.box(d, 21, 3, 1, 20);
    b.box(INK.brown, 0, 0, 24, 2);
  },
  gym(b, a, d) {
    b.box(INK.steel, 5, 10, 14, 4);
    b.box(INK.grey, 9, 10, 6, 4);
    for (const x of [2, 18]) {
      b.box(a, x, 4, 4, 16);
      b.box(d, x + 3, 4, 1, 16);
    }
    b.box(d, 0, 7, 2, 10);
    b.box(d, 22, 7, 2, 10);
  },
  clock(b, a, d) {
    b.line(d, 6, 20, 4, 23, 2.4);
    b.line(d, 18, 20, 20, 23, 2.4);
    b.oval(INK.gold, 5.5, 4.5, 3.6);
    b.oval(INK.gold, 18.5, 4.5, 3.6);
    b.box(INK.dark, 11, 0, 2, 4);
    b.oval(a, 12, 13, 9.6);
    b.oval(INK.white, 12, 13, 7.2);
    b.box(EYE, 11.5, 8, 1, 6);
    b.box(EYE, 12, 13, 4, 1);
  },
  robot(b, a, d) {
    b.box(INK.grey, 11.5, 1, 1, 4);
    b.oval(INK.red, 12, 1.6, 1.7);
    b.box(a, 5, 4, 14, 9);
    b.box(INK.black, 7, 6, 10, 5);
    b.box(INK.cyan, 8, 7, 2, 3);
    b.box(INK.cyan, 14, 7, 2, 3);
    b.box(d, 10, 13, 4, 1);
    b.box(a, 6, 14, 12, 7);
    b.oval(INK.gold, 12, 17.5, 2);
    b.box(d, 2, 14, 3, 6);
    b.box(d, 19, 14, 3, 6);
    b.box(INK.dark, 7, 21, 4, 3);
    b.box(INK.dark, 13, 21, 4, 3);
  },
  cards(b, a, d) {
    b.shape(d, 1, 5, 11, 1, 17, 17, 7, 21);
    b.box(INK.white, 9, 3, 13, 20);
    b.box(a, 10, 4, 11, 13);
    b.oval(INK.skin, 15.5, 9, 3, 3.4);
    b.oval(INK.hair, 15.5, 6.8, 3.2, 1.8);
    b.box(INK.white, 11, 13, 9, 4);
    b.box(INK.red, 11, 19, 9, 2);
  },
  balls(b, a) {
    b.oval(INK.white, 12, 12, 11.4);
    b.oval(a, 12, 12, 4);
    for (let i = 0; i < 5; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      b.line(INK.grey, 12 + dx * 4, 12 + dy * 4, 12 + dx * 8, 12 + dy * 8, 1);
      b.oval(a, 12 + dx * 10, 12 + dy * 10, 2.7);
    }
  },
  coins(b, a, d) {
    for (const [x, tall] of [
      [6, 4],
      [18, 2],
    ] as const) {
      for (let i = 0; i < tall; i++) {
        b.oval(d, x, 21 - i * 3, 5.6, 2.8);
        b.oval(a, x, 20 - i * 3, 5.6, 2.8);
      }
    }
    b.oval(a, 14, 7.5, 7);
    b.ring(d, 14, 7.5, 5.8, 4.8);
    b.dots(d, 12, 4, ' ## ', '### ', ' ## ', ' ## ', ' ## ', '####');
  },
  stamps(b, a) {
    b.box(INK.white, 1, 1, 22, 22);
    for (let i = 0; i < 6; i++) {
      for (const edge of [0, 22]) {
        b.box(null, 2 + i * 4, edge, 2, 2);
        b.box(null, edge, 2 + i * 4, 2, 2);
      }
    }
    b.box(a, 4, 4, 16, 16);
    b.oval(INK.white, 12, 10, 3.4, 3.8);
    b.shape(INK.white, 6, 20, 8, 14, 16, 14, 18, 20);
    b.box(INK.white, 16, 5, 3, 3);
  },
  horse(b, a) {
    b.shape(a, 4, 8, 5, 0, 10, 5);
    b.shape(a, 20, 8, 19, 0, 14, 5);
    longHead(b, a, darker(a, 0.65));
    b.box(INK.white, 11, 9, 2, 7);
    b.shape(INK.hair, 9, 0, 15, 0, 15, 6, 12, 10, 9, 6);
  },
  music(b, a, d) {
    b.line(INK.brown, 12, 12, 20, 4, 2.6);
    b.line(INK.black, 19.5, 4.5, 22, 2, 4);
    b.oval(a, 7, 17, 6.4);
    b.oval(a, 12, 12, 4.8);
    b.oval(INK.black, 9.6, 14.4, 2.3);
    b.line(INK.white, 6, 18, 20, 4, 0.9);
    b.line(d, 4, 17, 7, 20, 2);
  },
  books(b, a, d) {
    b.box(a, 1, 16, 20, 7);
    b.box(INK.white, 4, 18, 17, 3);
    b.box(d, 1, 16, 3, 7);
    b.box(INK.blue, 3, 9, 20, 7);
    b.box(INK.white, 3, 11, 17, 3);
    b.box(INK.navy, 20, 9, 3, 7);
    b.box(INK.gold, 2, 2, 18, 7);
    b.box(INK.white, 5, 4, 15, 3);
    b.box(INK.amber, 2, 2, 3, 7);
  },
  toys(b, a, d) {
    b.oval(INK.white, 5, 2.4, 2);
    b.oval(INK.white, 8.4, 1.6, 1.6);
    b.box(INK.black, 3, 5, 4, 6);
    b.box(a, 1, 10, 14, 8);
    b.box(d, 13, 3, 10, 15);
    b.box(a, 12, 2, 12, 3);
    b.box(INK.sky, 16, 7, 5, 5);
    b.box(INK.gold, 1, 12, 2, 3);
    b.box(INK.gold, 0, 17, 24, 2);
    for (const x of [4.5, 11, 19]) wheel(b, x, 20, 3.4);
  },
  fossils(b, a, d) {
    b.oval(a, 12, 12, 11);
    b.ring(d, 12, 12, 8.6, 7.4);
    b.ring(d, 13, 13, 5.4, 4.2);
    b.oval(d, 13.6, 13.6, 1.7);
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      b.line(d, 12 + dx * 8, 12 + dy * 8, 12 + dx * 10.4, 12 + dy * 10.4, 1.1);
    }
    b.shape(a, 1, 12, 8, 14, 6, 24, 0, 20);
  },
  fish(b, a, d) {
    b.shape(d, 8, 6, 14, 1, 17, 7);
    b.shape(d, 16, 12, 24, 5, 22, 12, 24, 19);
    b.oval(a, 10, 12, 9.6, 6.8);
    b.shape(INK.white, 8, 5, 11, 5, 11, 19, 8, 19);
    b.shape(INK.white, 14, 6.6, 16, 7.6, 16, 16.4, 14, 17.4);
    b.oval(INK.white, 4.6, 10.4, 1.9);
    b.box(EYE, 4, 10, 1, 1);
    b.line(d, 1.4, 14, 3.6, 14.4, 1.1);
  },
  hamster(b, a, d) {
    b.oval(a, 5, 6, 3.6);
    b.oval(a, 19, 6, 3.6);
    b.oval(INK.pink, 5, 6, 1.8);
    b.oval(INK.pink, 19, 6, 1.8);
    b.oval(a, 12, 14, 11, 9);
    b.oval(INK.white, 7, 17.5, 4.6, 4);
    b.oval(INK.white, 17, 17.5, 4.6, 4);
    b.oval(INK.white, 12, 19, 4, 4);
    b.box(d, 11, 5, 2, 6);
    b.box(EYE, 7, 11, 2, 3);
    b.box(EYE, 15, 11, 2, 3);
    b.box(INK.pink, 11, 15, 2, 2);
    b.box(INK.white, 11, 18, 2, 2);
  },
  turtle(b, a, d) {
    b.oval(INK.leaf, 20, 12.5, 3.8, 3.4);
    b.box(EYE, 21, 11, 1, 2);
    for (const x of [4, 13]) b.box(INK.leaf, x, 17, 4, 5);
    b.shape(INK.leaf, 0, 18, 3, 15, 4, 19);
    b.oval(a, 9.5, 16, 9.5, 11, 18);
    for (const [x, y] of [
      [9.5, 8.5],
      [4.5, 13],
      [14.5, 13],
      [9.5, 14.5],
    ] as const) {
      b.oval(d, x, y, 2);
    }
    b.box(INK.sand, 0, 17, 19, 2);
  },
  rabbit(b, a) {
    for (const x of [8, 16]) {
      b.oval(a, x, 5.5, 2.8, 6);
      b.oval(INK.pink, x, 6, 1.3, 4);
    }
    b.oval(a, 12, 16, 8.4, 7.6);
    b.oval(INK.white, 9.8, 19, 2.8, 2.6);
    b.oval(INK.white, 14.2, 19, 2.8, 2.6);
    b.box(EYE, 7, 13, 2, 3);
    b.box(EYE, 15, 13, 2, 3);
    b.box(INK.red, 11, 16, 2, 2);
    b.box(INK.white, 11, 20, 2, 3);
  },
  cat(b, a, d) {
    b.shape(a, 3, 1, 10, 6, 3, 13);
    b.shape(a, 21, 1, 14, 6, 21, 13);
    b.shape(INK.pink, 5, 4.5, 8, 7, 5, 9);
    b.shape(INK.pink, 19, 4.5, 16, 7, 19, 9);
    b.oval(a, 12, 14, 10, 8.6);
    for (const x of [9, 11.5, 14]) b.box(d, x, 6, 1, 3);
    b.box(INK.leaf, 6, 12, 4, 3);
    b.box(INK.leaf, 14, 12, 4, 3);
    b.box(EYE, 7.5, 12, 1, 3);
    b.box(EYE, 15.5, 12, 1, 3);
    b.oval(INK.white, 12, 19, 4, 2.8);
    b.box(INK.red, 11, 16, 2, 2);
    b.box(INK.white, 1, 16, 4, 1);
    b.box(INK.white, 19, 16, 4, 1);
  },
  dog(b, a, d) {
    muzzle(b, a, INK.white, INK.black);
    b.oval(d, 3.8, 11.5, 3.6, 7);
    b.oval(d, 20.2, 11.5, 3.6, 7);
    b.box(INK.white, 11, 5, 2, 8);
    b.box(INK.red, 11, 19, 3, 4);
  },
  parrot(b, a, d) {
    b.shape(INK.red, 13, 16, 18, 15, 21, 24, 17, 24);
    b.oval(a, 13, 13, 6, 8);
    b.oval(a, 10, 7, 6, 6);
    b.shape(d, 13, 9, 19, 12, 18, 20, 14, 18);
    b.shape(INK.blue, 16, 14, 19, 12, 18, 21);
    b.oval(INK.white, 9, 6, 2.6);
    b.box(EYE, 8, 5, 2, 2);
    b.shape(INK.gold, 5, 5, 6, 11, 1, 12, 2, 7);
    b.box(INK.brown, 2, 20, 14, 2);
    b.box(INK.gold, 10, 19, 2, 3);
    b.box(INK.gold, 13, 19, 2, 3);
  },
  goat(b, a, d) {
    b.line(INK.sand, 8, 6, 4, 1.5, 2.8);
    b.line(INK.sand, 16, 6, 20, 1.5, 2.8);
    b.line(d, 6, 9, 1.5, 11, 3);
    b.line(d, 18, 9, 22.5, 11, 3);
    longHead(b, a, INK.pink);
    b.shape(INK.steel, 9.5, 21, 14.5, 21, 12, 24.5);
  },
  donkey(b, a) {
    for (const x of [6.5, 17.5]) {
      b.oval(a, x, 5, 2.9, 5.6);
      b.oval(INK.pink, x, 5.5, 1.3, 3.8);
    }
    longHead(b, a, INK.white);
    b.box(INK.black, 10, 3, 4, 6);
  },
  alpaca(b, a, d) {
    b.oval(a, 7, 4, 2, 4);
    b.oval(a, 17, 4, 2, 4);
    b.box(a, 6, 14, 12, 10);
    b.oval(a, 12, 12, 7, 7);
    b.oval(INK.white, 12, 14, 4.6, 4.4);
    for (const [x, y] of [
      [8.5, 6.5],
      [12, 5],
      [15.5, 6.5],
    ] as const) {
      b.oval(d, x, y, 2.6);
    }
    b.box(EYE, 7, 11, 2, 2);
    b.box(EYE, 15, 11, 2, 2);
    b.box(EYE, 11, 13, 2, 2);
    b.box(INK.brown, 10, 16, 4, 1);
  },
  stand(b, a) {
    b.box(INK.wood, 2, 7, 2, 12);
    b.box(INK.wood, 20, 7, 2, 12);
    awning(b, a, 1);
    b.box(INK.gold, 6, 11, 7, 2);
    b.box(INK.red, 5, 12, 9, 1);
    b.box(INK.gold, 6, 13, 7, 1);
    b.box(INK.white, 16, 10, 3, 4);
    b.box(INK.red, 17, 8, 1, 2);
    b.box(INK.wood, 0, 14, 24, 7);
    b.box(INK.white, 7, 16, 10, 3);
    wheel(b, 5, 21, 2.8);
    wheel(b, 19, 21, 2.8);
  },
  shop(b, a) {
    b.box(INK.sand, 1, 5, 22, 18);
    b.box(INK.sky, 3, 11, 10, 8);
    b.line(INK.white, 5, 17, 10, 12, 1.4);
    b.box(INK.brown, 15, 11, 6, 12);
    b.box(INK.sky, 16, 12, 4, 4);
    b.box(INK.gold, 16, 18, 1, 1);
    awning(b, a, 2);
    b.box(INK.grey, 0, 22, 24, 2);
  },
  service(b, a, d) {
    b.line(INK.steel, 18, 5, 12, 12, 2);
    b.line(d, 11, 13, 4.5, 20, 4.6);
    b.line(a, 10.5, 13, 4, 19.6, 3);
    b.line(INK.steel, 7, 7, 18, 18, 3.6);
    b.oval(INK.steel, 5.6, 5.6, 4.8);
    b.line(null, 5, 5, 0, 0, 3.6);
    b.oval(INK.steel, 18.6, 18.6, 3.8);
    b.oval(null, 18.8, 18.8, 1.3);
  },
  food(b, a, d) {
    b.oval(INK.white, 12, 13, 8);
    b.oval(INK.steel, 12, 13, 5.6);
    b.oval(a, 12, 13, 4);
    b.oval(d, 13, 14, 2);
    b.oval(INK.leaf, 9.6, 11, 1.7);
    b.box(INK.grey, 1, 10, 2, 13);
    for (const x of [0, 1.5, 3]) b.box(INK.grey, x, 3, 1, 6);
    b.box(INK.grey, 0, 8, 4, 2);
    b.box(INK.grey, 21, 3, 2, 20);
    b.box(INK.grey, 20, 3, 2, 9);
  },
  sport(b, a) {
    trophy(b, a);
  },
  brand(b, a) {
    b.ring(INK.steel, 12, 3.4, 3, 1.6);
    b.box(null, 8, 3, 3, 4);
    b.line(INK.wood, 12, 7, 2, 14, 2.4);
    b.line(INK.wood, 12, 7, 22, 14, 2.4);
    b.box(INK.wood, 1, 14, 22, 2);
    b.shape(a, 14, 15, 20, 15, 20, 21, 17, 24, 14, 21);
    b.box(INK.white, 16, 18, 2, 2);
  },
  tech(b, a) {
    b.box(a, 5, 0, 14, 24);
    b.box(INK.black, 6, 2, 12, 19);
    const apps = [INK.red, INK.gold, INK.leaf, INK.sky, INK.orange, INK.purple];
    apps.forEach((color, i) => b.box(color, 7 + (i % 3) * 4, 4 + Math.floor(i / 3) * 4, 3, 3));
    b.box(INK.blue, 7, 13, 11, 6);
    b.shape(INK.white, 10, 14, 15, 16, 10, 18);
    b.box(INK.white, 11, 22, 2, 1);
  },
  travel(b, a, d) {
    b.box(INK.grey, 8, 0, 8, 6);
    b.box(null, 10, 2, 4, 4);
    b.box(a, 2, 5, 20, 16);
    b.box(d, 6, 5, 2, 16);
    b.box(d, 16, 5, 2, 16);
    b.oval(INK.sky, 12, 11, 3);
    b.box(INK.leaf, 11, 10, 2, 2);
    b.box(INK.gold, 9, 16, 5, 3);
    b.box(INK.black, 4, 21, 3, 3);
    b.box(INK.black, 17, 21, 3, 3);
  },
  film(b, a) {
    b.box(INK.black, 1, 9, 22, 14);
    b.shape(INK.white, 0, 5, 22, 0, 23, 4, 1, 9);
    for (const x of [3, 10, 17])
      b.shape(
        INK.black,
        x,
        9 - x * 0.22,
        x + 3,
        8.3 - x * 0.22,
        x + 5,
        3 - x * 0.2,
        x + 2,
        3.7 - x * 0.2,
      );
    b.shape(a, 9, 12, 16, 16, 9, 20);
  },
};
/** Kinds that look like another one. */
const SAME: Readonly<Record<string, string>> = { shirts: 'shirt', art: 'wallart' };

export const hasPicture = (kind: string): boolean => (SAME[kind] ?? kind) in DRAW;

/** Draws a thing that can be bought, in its own colour. */
export function drawThing(canvas: HTMLCanvasElement, kind: string, color: number): void {
  const brush = new Brush();
  DRAW[SAME[kind] ?? kind]?.(brush, color, darker(color));
  brush.paint(canvas);
}
