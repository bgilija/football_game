import { css } from './palette.ts';
import { outlined, paintOf } from './people.ts';

export const ROOM_WIDTH = 160;
export const ROOM_HEIGHT = 104;
const FLOOR = 66;

/** A piece of furniture: its kind decides the place and the shape, its rank how fine it is. */
export interface Furniture {
  readonly kind: string;
  readonly color: string;
  /** 0 for the simplest of its kind to 4 for the best. */
  readonly rank: number;
}

export type RoomStyle = 'lodgings' | 'flat' | 'house' | 'villa' | 'cottage' | 'island' | 'castle';

const WALLS: Readonly<Record<RoomStyle, readonly [wall: string, stripe: string, floor: string]>> = {
  lodgings: ['#6f7f86', '#77878e', '#7d6a55'],
  flat: ['#c9b48a', '#d1bd95', '#8a5f3c'],
  house: ['#9fb6a0', '#a8bfa9', '#8a5f3c'],
  villa: ['#e3d3b5', '#eadcc1', '#b9a07c'],
  cottage: ['#9c6b43', '#a5744b', '#6f4a2e'],
  island: ['#bfe0dc', '#c9e8e4', '#d8c08c'],
  castle: ['#8f8a99', '#9994a3', '#5d5866'],
};

const NIGHT = '#14251c';
const GOLD = '#f2c14e';

type Box = (color: string, x: number, y: number, w: number, h: number) => void;

const shade = (color: string, share = 0.75): string => {
  const value = Number.parseInt(color.slice(1), 16);
  const mixed = [16, 8, 0].reduce(
    (all, shift) => all | (Math.round(((value >> shift) & 255) * share) << shift),
    0,
  );
  return css(mixed);
};

/** Every kind has its own corner, so that nothing ever stands in front of something else. */
const DRAW: Readonly<Record<string, (box: Box, color: string, rank: number) => void>> = {
  window(box, color, rank) {
    box(NIGHT, 60, 8, 36, 28);
    box('#8fc7e8', 62, 10, 32, 24);
    box('#d8eef8', 66, 14, 10, 4);
    box(NIGHT, 77, 10, 2, 24);
    if (rank === 4) {
      box('#2f7fa8', 62, 10, 32, 24);
      box('#f08a3c', 68, 16, 5, 3);
      box('#f2c14e', 84, 24, 5, 3);
      return;
    }
    if (rank === 2)
      for (let i = 0; i < 8; i++) box(i % 2 ? '#d1495b' : color, 62 + i * 4, 30, 3, 4);
    else {
      box(color, 57, 6, 8, 32);
      box(color, 91, 6, 8, 32);
      box(shade(color), 60, 6, 2, 32);
      box(shade(color), 94, 6, 2, 32);
    }
  },
  wallart(box, color, rank) {
    const [w, h] = [14 + rank * 2, 12 + rank * 2];
    box(rank > 1 ? GOLD : NIGHT, 30, 10, w, h);
    box('#f4f1de', 31, 11, w - 2, h - 2);
    box(color, 33, 13, w - 7, h - 6);
    box(shade(color), 36, 15, 4, 4);
  },
  clock(box, color, rank) {
    box(NIGHT, 104, 8, 13, 13);
    box(color, 105, 9, 11, 11);
    box('#f4f1de', 107, 11, 7, 7);
    box(NIGHT, 110, 12, 1, 3);
    box(NIGHT, 110, 14, 3, 1);
    if (rank === 1) box(color, 109, 21, 3, 6);
  },
  shelf(box, color, rank) {
    const rows = Math.min(3, rank + 1);
    box(shade(color), 2, 22, 24, rows * 13 + 2);
    for (let row = 0; row < rows; row++) {
      box(NIGHT, 4, 24 + row * 13, 20, 11);
      for (let i = 0; i < 5; i++) {
        const cup = rank === 2 || rank === 4;
        if (cup && i % 2 === 0) {
          box(GOLD, 5 + i * 4, 26 + row * 13, 4, 5);
          box(GOLD, 6 + i * 4, 31 + row * 13, 2, 4);
        } else {
          const books = ['#d1495b', '#3d6fd6', '#2f8f5b', '#f08a3c', '#7a5cc2'];
          box(
            books[(i + row) % 5] ?? '#d1495b',
            5 + i * 4,
            26 + row * 13 + (i % 2),
            3,
            9 - (i % 2),
          );
        }
      }
    }
  },
  rug(box, color) {
    box(shade(color), 48, 84, 62, 14);
    box(color, 50, 85, 58, 12);
    box('#f4f1de', 56, 87, 46, 1);
    box('#f4f1de', 56, 94, 46, 1);
    box(shade(color), 74, 89, 10, 4);
  },
  sofa(box, color, rank) {
    const w = 38 + rank * 3;
    box(NIGHT, 55, 55, w + 2, 25);
    box(color, 56, 56, w, 13);
    box(shade(color), 56, 68, w, 9);
    box(color, 53, 62, 6, 15);
    box(color, 54 + w, 62, 6, 15);
    for (let i = 1; i < 3; i++) box(shade(color), 56 + Math.round((w * i) / 3), 57, 1, 11);
  },
  table(box, color, rank) {
    const w = 24 + rank * 3;
    box(NIGHT, 64, 85, w + 2, 4);
    box(color, 65, 84, w, 4);
    box(shade(color), 67, 88, 3, 7);
    box(shade(color), 61 + w, 88, 3, 7);
    if (rank > 1) box('#f08a3c', 74, 81, 6, 3);
  },
  lamp(box, color, rank) {
    if (rank === 4 || rank === 0) {
      box(NIGHT, 47, 0, 1, rank === 4 ? 6 : 10);
      if (rank === 4) for (let i = 0; i < 5; i++) box(color, 39 + i * 4, 6 + (i % 2) * 2, 3, 5);
      else box('#f6dc6a', 46, 10, 3, 4);
      return;
    }
    box(NIGHT, 49, 46, 1, 32);
    box(NIGHT, 46, 77, 7, 2);
    box(color, 44, 38, 11, 9);
    box('#f6dc6a', 46, 46, 7, 2);
  },
  plant(box, color, rank) {
    const h = 8 + rank * 5;
    box('#a8552f', 33, 72, 11, 9);
    box('#c0673a', 32, 70, 13, 3);
    box(shade('#2f8f5b'), 37, 70 - h, 3, h);
    for (let i = 0; i < rank + 2; i++) box('#2f8f5b', 33 + (i % 2) * 5, 68 - h + i * 5, 7, 4);
    if (color === 'yellow') box('#f6dc6a', 35, 66 - h + 6, 3, 3);
  },
  screen(box, color, rank) {
    const [w, h] = [14 + rank * 5, 10 + rank * 3];
    const x = 140 - w;
    box(NIGHT, x, 48 - h, w, h);
    box('#2f6b3c', x + 2, 50 - h, w - 4, h - 4);
    box('#f4f1de', x + Math.floor(w / 2), 50 - h, 1, h - 4);
    box(color === '#2b2b33' ? '#4d5a5e' : color, x + w / 2 - 6, 48, 12, 3);
  },
  sound(box, color, rank) {
    if (rank >= 3) {
      box(NIGHT, 108, 56, 26, 24);
      box(color, 109, 57, 24, 8);
      box('#f4f1de', 109, 65, 24, 3);
      for (let i = 0; i < 6; i++) box(NIGHT, 111 + i * 4, 65, 1, 2);
      box(shade(color), 111, 68, 3, 11);
      box(shade(color), 128, 68, 3, 11);
      return;
    }
    box(NIGHT, 113, 62, 16, 17);
    box(color, 114, 63, 14, 15);
    box(NIGHT, 117, 65, 8, 5);
    box('#8a96a3', 119, 71, 5, 5);
  },
  bed(box, color, rank) {
    const w = 30 + rank * 2;
    box(shade('#7a4a2c'), 158 - w, 68, w, 24);
    box('#f4f1de', 160 - w, 66, w - 3, 8);
    box(color, 160 - w, 73, w - 3, 16);
    box(shade(color), 160 - w, 80, w - 3, 2);
  },
  kitchen(box, color, rank) {
    box(NIGHT, 134, 50, 24, 16);
    box(color, 135, 51, 22, 14);
    box('#8a96a3', 135, 50, 22, 2);
    for (let i = 0; i < Math.min(3, rank + 1); i++) box('#f08a3c', 138 + i * 6, 54, 3, 2);
  },
  bath(box, color, rank) {
    box(NIGHT, 1, 84, 30, 14);
    box(color, 2, 85, 28, 12);
    box(rank > 2 ? '#f08a3c' : '#8fc7e8', 5, 86, 22, 4);
    if (rank > 1) for (let i = 0; i < 3; i++) box('#f4f1de', 8 + i * 7, 78 - (i % 2) * 3, 2, 3);
  },
  game(box, color, rank) {
    if (rank === 0) {
      box('#f4f1de', 38, 92, 5, 6);
      box(color, 40, 94, 2, 2);
      return;
    }
    const tall = rank === 2 || rank === 4;
    box(NIGHT, 34, tall ? 72 : 82, 13, tall ? 27 : 16);
    box(color, 35, tall ? 73 : 83, 11, tall ? 24 : 6);
    box('#8fc7e8', 36, tall ? 75 : 85, 9, tall ? 8 : 2);
  },
  gym(box, color, rank) {
    const h = 4 + rank * 2;
    box('#8a96a3', 102, 95, 14, 2);
    box(color, 100, 97 - Math.ceil(h / 2) - 1, 4, h);
    box(color, 114, 97 - Math.ceil(h / 2) - 1, 4, h);
  },
  robot(box, color, rank) {
    box(NIGHT, 140, 95, 13, rank > 0 ? 8 : 5);
    box(color, 141, rank > 0 ? 90 : 95, 11, rank > 0 ? 11 : 4);
    box('#d1495b', 143, rank > 0 ? 92 : 96, 2, 1);
    box('#d1495b', 148, rank > 0 ? 92 : 96, 2, 1);
  },
};
/** What is drawn first stands behind the rest. */
const ORDER = Object.keys(DRAW);

/** His home with everything that stands in it, and his pets. */
export function drawRoom(
  canvas: HTMLCanvasElement,
  style: RoomStyle,
  furniture: readonly Furniture[],
  pets: readonly { readonly kind: string; readonly color: string }[],
): void {
  canvas.width = ROOM_WIDTH;
  canvas.height = ROOM_HEIGHT;
  const g = canvas.getContext('2d');
  if (!g) return;
  const boxOn =
    (target: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): Box =>
    (color, x, y, w, h) => {
      target.fillStyle = color;
      target.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
  const box = boxOn(g);
  /** Everything that stands in the room has the same dark edge as the people. */
  const place = (draw: (box: Box) => void, shadow: boolean): void => {
    const picture = outlined(ROOM_WIDTH, ROOM_HEIGHT, (own) => draw(boxOn(own)));
    if (shadow) {
      g.globalAlpha = 0.22;
      g.drawImage(picture, 2, 1);
      g.globalAlpha = 1;
    }
    g.drawImage(picture, 0, 0);
  };
  const [wall, stripe, floor] = WALLS[style];
  box(wall, 0, 0, ROOM_WIDTH, FLOOR);
  for (let x = 0; x < ROOM_WIDTH; x += 16) box(stripe, x, 0, 8, FLOOR);
  box(floor, 0, FLOOR, ROOM_WIDTH, ROOM_HEIGHT - FLOOR);
  for (let y = FLOOR + 8; y < ROOM_HEIGHT; y += 9) box(shade(floor, 0.88), 0, y, ROOM_WIDTH, 1);
  box(shade(wall), 0, FLOOR - 3, ROOM_WIDTH, 3);
  const sorted = [...furniture].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  if (!furniture.some(({ kind }) => kind === 'window')) {
    box(NIGHT, 64, 10, 28, 22);
    box('#8fc7e8', 66, 12, 24, 18);
    box(NIGHT, 77, 12, 2, 18);
  }
  for (const { kind, color, rank } of sorted) {
    place((own) => DRAW[kind]?.(own, css(paintOf(color)), rank), kind !== 'window');
  }
  pets.slice(0, 3).forEach((pet, index) => {
    place((own) => drawPet(own, pet.kind, css(paintOf(pet.color)), PET_PLACES[index] ?? 50), true);
  });
}

const PET_PLACES = [52, 76, 8];
const BIG_PETS = ['dog', 'goat', 'donkey', 'alpaca'];

function drawPet(box: Box, kind: string, paint: string, x: number): void {
  if (kind === 'fish') {
    box('#bfe3ea', 104, 52, 10, 8);
    box(paint, 107, 55, 4, 2);
    return;
  }
  const big = BIG_PETS.includes(kind);
  const [w, h] = big ? [14, 7] : [8, 5];
  const y = 99 - h;
  box(paint, x, y, w, h);
  box(paint, x + w - 2, y - (big ? 5 : 3), big ? 7 : 5, big ? 6 : 5);
  box(shade(paint), x + w - 2, y - (big ? 7 : 5), 2, 2);
  box(shade(paint), x + w + 1, y - (big ? 7 : 5), 2, 2);
  box(NIGHT, x + w + (big ? 2 : 1), y - (big ? 3 : 1), 1, 1);
  box(shade(paint), x - 2, y, 2, 2);
  box(paint, x + 1, y + h, 2, 3);
  box(paint, x + w - 3, y + h, 2, 3);
}
