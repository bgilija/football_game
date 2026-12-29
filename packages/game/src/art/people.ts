import { COLOR, css } from './palette.ts';

export { css };

/** Colours of clothes and things by the names that the content uses. */
export const PAINTS = {
  black: 0x2b2b33,
  white: 0xf4f1de,
  grey: 0x8a96a3,
  red: 0xd1495b,
  orange: 0xf08a3c,
  yellow: 0xf6dc6a,
  gold: 0xf2c14e,
  green: 0x2f8f5b,
  cyan: 0x4fb3bf,
  blue: 0x3d6fd6,
  navy: 0x1d2f63,
  purple: 0x7a5cc2,
  pink: 0xe889a5,
  brown: 0x7a4a2c,
  blond: 0xd9b25a,
} as const;
export type PaintName = keyof typeof PAINTS;

export const paintOf = (name: string): number =>
  (PAINTS as Readonly<Record<string, number>>)[name] ?? PAINTS.grey;

/** The colour of letters that can be read on a colour: dark or light. */
export function inkOn(color: number): number {
  const [r, g, b] = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  return r * 0.3 + g * 0.59 + b * 0.11 > 125 ? COLOR.night : COLOR.chalk;
}

const SKINS = [0xf3cfae, 0xe8bd95, 0xe0ac7e, 0xc68a5c, 0xa86e45, 0x8a5a3a, 0x6b4227, 0x4f301d];
const HAIRS = [0x1c1512, 0x3b2417, 0x5a2d18, 0x7a3b1c, 0xb5803a, 0xd9b25a];

const MEN = ['short', 'side', 'curly', 'buzz', 'bald', 'waves'] as const;
const WOMEN = ['long', 'bob', 'ponytail', 'bun', 'curls'] as const;
export type HairShape =
  (typeof MEN)[number] | (typeof WOMEN)[number] | 'curtains' | 'mullet' | 'mohawk' | 'tall';

export interface Face {
  readonly skin: number;
  readonly hair: number;
  readonly shape: HairShape;
  readonly beard: boolean;
  /** Colours of things on the head, if there are any. */
  readonly glasses?: number;
  readonly hat?: number;
  readonly earring?: number;
}

/** Somebody who always looks the same for the same number. */
export function faceOf(seed: number, woman: boolean, grey = false): Face {
  const part = (shift: number, count: number): number => (seed >>> shift) % count;
  const list: readonly HairShape[] = woman ? WOMEN : MEN;
  return {
    skin: SKINS[part(2, SKINS.length)] ?? 0xe8bd95,
    hair: grey ? 0xb9bcc0 : (HAIRS[part(6, HAIRS.length)] ?? 0x1c1512),
    shape: list[part(11, list.length)] ?? 'short',
    beard: !woman && part(15, 3) === 0,
    ...(part(18, 5) === 0 ? { glasses: PAINTS.black } : {}),
  };
}

/** The played person has the same skin on the pitch and at home. */
export const MY_FACE: Face = { skin: 0xe0ac7e, hair: 0x3b2417, shape: 'short', beard: false };

type Paint = (color: number, x: number, y: number, w: number, h: number) => void;

export const darker = (color: number, share = 0.78): number =>
  [16, 8, 0].reduce(
    (all, shift) => all | (Math.round(((color >> shift) & 255) * share) << shift),
    0,
  );

/** Draws on a small canvas and adds a dark edge around everything. */
export function outlined(
  width: number,
  height: number,
  draw: (g: OffscreenCanvasRenderingContext2D) => void,
): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return canvas;
  draw(g);
  const { data } = g.getImageData(0, 0, width, height);
  const solid = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && (data[(y * width + x) * 4 + 3] ?? 0) > 0;
  g.fillStyle = css(COLOR.night);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return canvas;
}

const sprite = (width: number, height: number, draw: (paint: Paint) => void): OffscreenCanvas =>
  outlined(width, height, (g) =>
    draw((color, x, y, w, h) => {
      g.fillStyle = css(color);
      g.fillRect(x, y, w, h);
    }),
  );

/** A head of 12 x 14 pixels with its top left corner at x, y. */
function head(paint: Paint, face: Face, x: number, y: number, mood: number): void {
  const { skin, hair, shape } = face;
  const shade = darker(skin, 0.86);
  if (['long', 'curls', 'bob', 'mullet'].includes(shape)) {
    const down = shape === 'long' ? 16 : shape === 'mullet' ? 15 : 11;
    paint(darker(hair), x - 2, y + 2, 16, down);
  }
  if (shape === 'ponytail') paint(darker(hair), x + 12, y + 3, 3, 9);
  if (shape === 'bun') paint(hair, x + 3, y - 5, 6, 4);
  paint(skin, x + 1, y, 10, 14);
  paint(skin, x, y + 1, 12, 11);
  paint(shade, x - 1, y + 5, 1, 4);
  paint(shade, x + 12, y + 5, 1, 4);
  // Eyes, brows, nose and mouth.
  paint(PAINTS.white, x + 2, y + 6, 3, 2);
  paint(PAINTS.white, x + 7, y + 6, 3, 2);
  paint(COLOR.night, x + 3, y + 6, 1, 2);
  paint(COLOR.night, x + 8, y + 6, 1, 2);
  const brow = mood < 0 ? 1 : 0;
  paint(darker(hair), x + 2, y + 4 + brow, 3, 1);
  paint(darker(hair), x + 7, y + 4 + brow, 3, 1);
  paint(shade, x + 5, y + 8, 2, 1);
  if (face.beard) {
    paint(darker(hair), x, y + 10, 12, 3);
    paint(darker(hair), x + 1, y + 13, 10, 1);
  }
  const lips = 0x9c3f3a;
  paint(lips, x + 4, y + 11, 4, 1);
  if (mood > 0) {
    paint(lips, x + 3, y + 10, 1, 1);
    paint(lips, x + 8, y + 10, 1, 1);
  } else if (mood < 0) {
    paint(lips, x + 3, y + 12, 1, 1);
    paint(lips, x + 8, y + 12, 1, 1);
  }
  switch (shape) {
    case 'bald':
      break;
    case 'buzz':
      paint(darker(hair), x, y - 1, 12, 3);
      break;
    case 'side':
      paint(hair, x - 1, y - 2, 14, 4);
      paint(hair, x - 1, y + 2, 2, 3);
      paint(hair, x + 1, y + 2, 6, 1);
      break;
    case 'curtains':
      paint(hair, x - 1, y - 2, 14, 3);
      paint(hair, x - 1, y + 1, 4, 4);
      paint(hair, x + 9, y + 1, 4, 4);
      break;
    case 'curly':
    case 'curls':
      for (let i = 0; i < 5; i++) paint(hair, x - 2 + i * 3, y - 3 + (i % 2), 4, 5);
      paint(hair, x - 2, y + 1, 2, 5);
      paint(hair, x + 12, y + 1, 2, 5);
      break;
    case 'mohawk':
      paint(hair, x + 4, y - 6, 4, 8);
      paint(darker(hair), x + 5, y - 5, 2, 6);
      break;
    case 'waves':
      paint(hair, x - 1, y - 3, 14, 5);
      paint(hair, x - 2, y + 1, 3, 4);
      paint(darker(hair), x + 2, y - 2, 4, 1);
      paint(darker(hair), x + 7, y, 4, 1);
      break;
    case 'tall':
      paint(hair, x, y - 7, 12, 9);
      paint(darker(hair), x + 2, y - 5, 2, 5);
      paint(darker(hair), x + 7, y - 6, 2, 6);
      break;
    default:
      paint(hair, x - 1, y - 2, 14, 4);
      paint(hair, x - 1, y + 2, 1, 3);
      paint(hair, x + 12, y + 2, 1, 3);
  }
  if (face.glasses !== undefined) {
    paint(face.glasses, x + 1, y + 5, 4, 4);
    paint(face.glasses, x + 7, y + 5, 4, 4);
    paint(face.glasses, x + 5, y + 6, 2, 1);
    paint(0xbfe3ea, x + 2, y + 6, 2, 2);
    paint(0xbfe3ea, x + 8, y + 6, 2, 2);
  }
  if (face.hat !== undefined) {
    paint(face.hat, x - 1, y - 4, 14, 5);
    paint(darker(face.hat), x - 3, y + 1, 18, 2);
  }
  if (face.earring !== undefined) paint(face.earring, x + 12, y + 9, 2, 2);
}

/** Head and shoulders, 32 x 32. `mood` is -1, 0 or 1. */
export function drawPortrait(
  canvas: HTMLCanvasElement,
  face: Face,
  shirt: number,
  back: number,
  mood: number,
): void {
  const size = 32;
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = css(back);
  g.fillRect(0, 0, size, size);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 4; i++) g.fillRect(i * 9, 0, 4, size);
  g.drawImage(
    sprite(size, size, (paint) => {
      paint(darker(face.skin, 0.86), 13, 22, 6, 4);
      paint(shirt, 4, 26, 24, 6);
      paint(shirt, 7, 25, 18, 1);
      paint(darker(shirt), 13, 25, 6, 2);
      head(paint, face, 10, 9, mood);
    }),
    0,
    0,
  );
}

/** Colours of everything that he wears. */
export interface Outfit {
  readonly jacket?: number | undefined;
  readonly shirt: number;
  readonly trousers: number;
  readonly shoes: number;
  readonly tie?: number | undefined;
  readonly chain?: number | undefined;
  readonly watch?: number | undefined;
  readonly bag?: number | undefined;
  readonly tattoo?: number | undefined;
}

/** The whole person in the clothes he has bought, 48 x 80. */
export function drawPerson(canvas: HTMLCanvasElement, face: Face, outfit: Outfit): void {
  const [width, height] = [48, 80];
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = '#31503c';
  g.fillRect(0, 0, width, height);
  g.fillStyle = '#3b5e47';
  for (let x = 0; x < width; x += 12) g.fillRect(x, 0, 6, 68);
  g.fillStyle = '#7a5a3a';
  g.fillRect(0, 68, width, 12);
  g.fillStyle = 'rgba(20,37,28,0.35)';
  g.fillRect(12, 73, 25, 4);
  const { jacket, shirt, trousers, shoes, tie, chain, watch, bag, tattoo } = outfit;
  const sleeve = jacket ?? shirt;
  g.drawImage(
    sprite(width, height, (paint) => {
      if (bag !== undefined) {
        paint(bag, 34, 46, 9, 12);
        paint(darker(bag), 36, 43, 5, 3);
        paint(darker(bag), 34, 50, 9, 2);
      }
      paint(darker(face.skin, 0.86), 21, 25, 6, 4);
      // Legs and shoes.
      paint(trousers, 16, 48, 16, 6);
      paint(trousers, 16, 54, 7, 17);
      paint(trousers, 25, 54, 7, 17);
      paint(darker(trousers), 21, 54, 2, 17);
      paint(darker(trousers), 30, 54, 2, 17);
      paint(shoes, 14, 71, 9, 4);
      paint(shoes, 25, 71, 9, 4);
      paint(PAINTS.white, 14, 74, 9, 1);
      paint(PAINTS.white, 25, 74, 9, 1);
      // Arms with hands, then the body.
      paint(darker(sleeve), 10, 30, 5, 13);
      paint(darker(sleeve), 33, 30, 5, 13);
      paint(face.skin, 10, 43, 5, 6);
      paint(face.skin, 33, 43, 5, 6);
      if (jacket === undefined) {
        // Short sleeves show the arms, and what is drawn on them.
        paint(face.skin, 10, 36, 5, 8);
        paint(face.skin, 33, 36, 5, 8);
        if (tattoo !== undefined) {
          paint(tattoo, 11, 37, 3, 2);
          paint(tattoo, 12, 39, 1, 3);
          paint(tattoo, 11, 41, 2, 1);
        }
      }
      if (watch !== undefined) paint(watch, 33, 43, 5, 2);
      paint(shirt, 15, 28, 18, 21);
      paint(darker(shirt), 21, 28, 6, 2);
      if (tie !== undefined) {
        paint(tie, 23, 29, 2, 13);
        paint(tie, 22, 38, 4, 5);
      }
      if (chain !== undefined) {
        paint(chain, 20, 29, 1, 3);
        paint(chain, 27, 29, 1, 3);
        paint(chain, 21, 32, 6, 1);
        paint(chain, 23, 33, 2, 2);
      }
      if (jacket !== undefined) {
        paint(jacket, 14, 28, 6, 22);
        paint(jacket, 28, 28, 6, 22);
        paint(darker(jacket), 19, 28, 1, 22);
        paint(darker(jacket), 28, 28, 1, 22);
      }
      head(paint, face, 18, 12, 1);
    }),
    0,
    0,
  );
}
