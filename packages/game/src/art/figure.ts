import type Phaser from 'phaser';
import { COLOR, css } from './palette.ts';

export interface Kit {
  readonly shirt: number;
  readonly shade: number;
  readonly shorts: number;
  readonly socks: number;
  readonly skin: number;
  readonly hair: number;
  readonly gloves?: number;
  /** Back number, one digit. */
  readonly number: number;
}

const OPPONENT = {
  shirt: COLOR.blue,
  shade: COLOR.blueDark,
  shorts: 0x1d2f63,
  socks: COLOR.chalk,
} as const;

const MATE = {
  shirt: COLOR.red,
  shade: COLOR.redDark,
  shorts: COLOR.chalk,
  socks: COLOR.red,
} as const;

export const KITS = {
  me: {
    shirt: COLOR.red,
    shade: COLOR.redDark,
    shorts: COLOR.chalk,
    socks: COLOR.red,
    skin: 0xe0ac7e,
    hair: 0x3b2417,
    number: 9,
  },
  mate0: { ...MATE, skin: 0xc68a5c, hair: 0x1c1512, number: 7 },
  mate1: { ...MATE, skin: 0xe8bd95, hair: 0xb5803a, number: 8 },
  mate2: { ...MATE, skin: 0x8a5a3a, hair: 0x120d0b, number: 3 },
  mate3: { ...MATE, skin: 0xe0ac7e, hair: 0x7a3b1c, number: 5 },
  opponent0: { ...OPPONENT, skin: 0xc68a5c, hair: 0x1c1512, number: 4 },
  opponent1: { ...OPPONENT, skin: 0xe8bd95, hair: 0xb5803a, number: 5 },
  opponent2: { ...OPPONENT, skin: 0x8a5a3a, hair: 0x120d0b, number: 2 },
  opponent3: { ...OPPONENT, skin: 0xe0ac7e, hair: 0x5a2d18, number: 6 },
  keeper: {
    shirt: COLOR.gold,
    shade: 0xc08a2c,
    shorts: 0x2b2b33,
    socks: COLOR.gold,
    skin: 0xe8bd95,
    hair: 0x6b3f1d,
    gloves: COLOR.white,
    number: 1,
  },
} as const satisfies Record<string, Kit>;

export type KitName = keyof typeof KITS;

/** Every frame is a cell of this size with the feet at the bottom centre. */
export const CELL_WIDTH = 34;
export const CELL_HEIGHT = 30;
const FEET = CELL_HEIGHT - 2;
const MIDDLE = 17;

const STANDING = ['back', 'front', 'side'] as const;
export const POSES = [
  ...STANDING.flatMap((view) => [
    `${view}0`,
    `${view}1`,
    `${view}2`,
    `${view}3`,
    `${view}4`,
    `${view}5`,
    `${view}-stand`,
  ]),
  'kick',
  'cheer0',
  'cheer1',
  'sad',
  'fall',
  'slide-up',
  'slide-up-side',
  'slide-side',
  'slide-down-side',
  'slide-down',
  'kneel-back',
  'kneel-side',
  'kneel-front',
  'ready',
  'dive',
  'dive-low',
  'hold',
] as const;

type Paint = (color: number, x: number, y: number, w: number, h: number) => void;

function head(paint: Paint, kit: Kit, x: number, y: number, view: string): void {
  paint(kit.skin, x - 3, y, 6, 6);
  if (view === 'back') {
    paint(kit.hair, x - 3, y - 1, 6, 6);
  } else if (view === 'front') {
    paint(kit.hair, x - 3, y - 1, 6, 2);
    paint(kit.hair, x - 3, y + 1, 1, 2);
    paint(kit.hair, x + 2, y + 1, 1, 2);
    paint(COLOR.night, x - 2, y + 3, 1, 1);
    paint(COLOR.night, x + 1, y + 3, 1, 1);
  } else {
    paint(kit.hair, x - 3, y - 1, 6, 2);
    paint(kit.hair, x - 3, y + 1, 3, 3);
    paint(COLOR.night, x + 1, y + 2, 1, 1);
  }
}

const DIGITS: Readonly<Record<number, readonly string[]>> = {
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '##.', '..#', '##.'],
  7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'],
  6: ['.##', '#..', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'],
};

function digit(paint: Paint, value: number, x: number, y: number): void {
  DIGITS[value]?.forEach((row, dy) => {
    [...row].forEach((cell, dx) => {
      if (cell === '#') paint(COLOR.white, x + dx, y + dy, 1, 1);
    });
  });
}

/** Leg lengths and offsets of the six running frames, seen from the front or back. */
const LIFT = [0, 2, 4, 3, 1, 0] as const;
const STRIDE = [4, 3, 0, -3, -4, 0] as const;

function upright(paint: Paint, kit: Kit, view: string, frame: number | null): void {
  const bob = frame !== null && frame % 3 === 1 ? 1 : 0;
  const top = FEET - 24 - bob;
  const x = MIDDLE;
  if (view === 'side') {
    const swing = frame === null ? 0 : (STRIDE[frame] ?? 0);
    for (const [way, dark] of [
      [-swing, true],
      [swing, false],
    ] as const) {
      const lifted = way < 0 ? Math.min(3, -way) : 0;
      paint(dark ? kit.shade : kit.shorts, x - 2 + Math.round(way / 3), top + 14, 4, 3);
      paint(kit.skin, x - 1 + Math.round(way / 2), top + 17, 3, 2);
      paint(kit.socks, x - 1 + way, top + 19 - lifted, 3, 3);
      paint(COLOR.night, x - 1 + way, top + 22 - lifted + bob, 4, 2);
    }
    paint(kit.shorts, x - 3, top + 13, 6, 3);
    paint(kit.shirt, x - 3, top + 6, 6, 8);
    paint(kit.shade, x - 3, top + 6, 1, 8);
    const arm = frame === null ? 0 : -Math.round(swing / 2);
    paint(kit.shade, x - 1 + arm, top + 7, 2, 3);
    paint(kit.skin, x - 1 + arm * 2, top + 10, 2, 3);
    head(paint, kit, x + 1, top, 'side');
    return;
  }
  const left = frame === null ? 0 : (LIFT[frame] ?? 0);
  const right = frame === null ? 0 : (LIFT[(frame + 3) % 6] ?? 0);
  for (const [side, lift] of [
    [-3, left],
    [1, right],
  ] as const) {
    paint(kit.skin, x + side, top + 16, 2, 3);
    paint(kit.socks, x + side, top + 18 - Math.min(lift, 2), 2, 4);
    paint(COLOR.night, x + side, top + 22 - lift + bob, 2, 2);
  }
  paint(kit.shorts, x - 4, top + 13, 8, 4);
  paint(kit.shirt, x - 4, top + 6, 8, 8);
  paint(kit.shade, x + 3, top + 6, 1, 8);
  // The number, or a stripe on the chest.
  if (view === 'back') digit(paint, kit.number, x - 2, top + 7);
  else paint(kit.shade, x - 4, top + 9, 8, 1);
  for (const [side, lift] of [
    [-6, right],
    [4, left],
  ] as const) {
    const up = frame === null ? 0 : Math.round(lift / 2);
    paint(kit.shade, x + side, top + 7 - up, 2, 3);
    paint(kit.gloves ?? kit.skin, x + side, top + 10 - up, 2, 3);
  }
  head(paint, kit, x, top, view);
}

/** Seen from behind him while he leans back: the neck is above and only hair is visible. */
function lyingHead(paint: Paint, kit: Kit, x: number, y: number): void {
  paint(kit.skin, x - 2, y, 4, 1);
  paint(kit.skin, x - 4, y + 2, 8, 2);
  paint(kit.hair, x - 3, y + 1, 6, 5);
}

/**
 * A slide with the feet first. Sideways ones go to the right and are mirrored for the left.
 * The leg in front is stretched, the other one is folded under it.
 */
function slide(paint: Paint, kit: Kit, way: string): void {
  const x = MIDDLE;
  const y = FEET;
  switch (way) {
    case 'side':
      // Folded leg.
      paint(kit.shade, x + 1, y - 3, 7, 3);
      paint(COLOR.night, x - 1, y - 2, 3, 2);
      // Arm on the ground behind him.
      paint(kit.shade, x - 9, y - 8, 2, 5);
      paint(kit.skin, x - 11, y - 3, 3, 3);
      // Stretched leg, the sole in front.
      paint(kit.skin, x + 3, y - 6, 4, 3);
      paint(kit.socks, x + 7, y - 6, 5, 3);
      paint(COLOR.night, x + 12, y - 8, 3, 5);
      paint(kit.shorts, x - 2, y - 7, 6, 5);
      paint(kit.shirt, x - 5, y - 9, 5, 6);
      paint(kit.shirt, x - 7, y - 12, 6, 6);
      paint(kit.shade, x - 7, y - 10, 1, 4);
      // The other arm keeps the balance.
      paint(kit.shirt, x - 3, y - 13, 4, 2);
      paint(kit.skin, x + 1, y - 14, 3, 2);
      head(paint, kit, x - 6, y - 18, 'side');
      return;
    case 'up-side':
      paint(kit.shade, x + 3, y - 10, 5, 3);
      paint(COLOR.night, x + 7, y - 10, 3, 3);
      paint(kit.skin, x + 3, y - 15, 4, 3);
      paint(kit.socks, x + 6, y - 17, 3, 3);
      paint(kit.socks, x + 8, y - 19, 3, 3);
      paint(COLOR.night, x + 10, y - 22, 4, 4);
      paint(kit.shorts, x - 1, y - 14, 6, 5);
      paint(kit.shirt, x - 5, y - 13, 7, 7);
      paint(kit.shirt, x - 7, y - 10, 7, 6);
      paint(kit.shade, x - 1, y - 6, 2, 2);
      // Arms spread on the grass.
      paint(kit.shirt, x - 10, y - 13, 5, 2);
      paint(kit.skin, x - 12, y - 14, 3, 2);
      paint(kit.shade, x, y - 5, 3, 2);
      paint(kit.skin, x + 3, y - 4, 3, 2);
      lyingHead(paint, kit, x - 8, y - 6);
      return;
    case 'up':
      paint(kit.skin, x - 6, y - 17, 4, 3);
      paint(kit.socks, x - 7, y - 19, 3, 4);
      paint(COLOR.night, x - 6, y - 21, 4, 2);
      paint(kit.skin, x + 1, y - 18, 3, 3);
      paint(kit.socks, x + 1, y - 22, 3, 4);
      paint(COLOR.night, x + 1, y - 25, 3, 3);
      paint(kit.shorts, x - 4, y - 16, 8, 4);
      paint(kit.shirt, x - 4, y - 13, 8, 8);
      paint(kit.shade, x + 3, y - 13, 1, 8);
      digit(paint, kit.number, x - 2, y - 12);
      paint(kit.shirt, x - 8, y - 9, 4, 2);
      paint(kit.skin, x - 11, y - 8, 3, 2);
      paint(kit.shirt, x + 4, y - 9, 4, 2);
      paint(kit.skin, x + 8, y - 10, 3, 2);
      lyingHead(paint, kit, x, y - 6);
      return;
    case 'down-side':
      paint(kit.shade, x - 1, y - 4, 5, 3);
      paint(COLOR.night, x + 3, y - 3, 3, 3);
      paint(kit.shade, x - 11, y - 9, 2, 4);
      paint(kit.skin, x - 12, y - 5, 3, 3);
      paint(kit.skin, x + 3, y - 8, 4, 3);
      paint(kit.socks, x + 6, y - 6, 3, 3);
      paint(kit.socks, x + 8, y - 5, 3, 3);
      paint(COLOR.night, x + 10, y - 5, 4, 5);
      paint(kit.shorts, x - 2, y - 10, 6, 5);
      paint(kit.shirt, x - 5, y - 12, 6, 6);
      paint(kit.shirt, x - 8, y - 14, 7, 6);
      paint(kit.shade, x - 6, y - 10, 5, 1);
      paint(kit.shirt, x - 2, y - 15, 4, 2);
      paint(kit.skin, x + 2, y - 16, 3, 2);
      head(paint, kit, x - 6, y - 20, 'side');
      return;
    default:
      // Towards the viewer: the sole comes first, larger because it is nearer.
      paint(kit.skin, x - 7, y - 10, 5, 3);
      paint(kit.shade, x - 9, y - 9, 3, 4);
      paint(COLOR.night, x - 8, y - 6, 5, 3);
      paint(kit.skin, x + 1, y - 10, 4, 3);
      paint(kit.socks, x + 1, y - 8, 4, 4);
      paint(COLOR.night, x, y - 5, 6, 5);
      for (const [dx, dy] of [
        [1, -4],
        [4, -4],
        [1, -2],
        [4, -2],
      ] as const) {
        paint(COLOR.chalk, x + dx, y + dy, 1, 1);
      }
      paint(kit.shorts, x - 4, y - 10, 8, 3);
      paint(kit.shirt, x - 4, y - 15, 8, 6);
      paint(kit.shade, x - 4, y - 13, 8, 1);
      // One arm on the ground, one in the air.
      paint(kit.shirt, x - 7, y - 14, 3, 3);
      paint(kit.shade, x - 9, y - 12, 3, 3);
      paint(kit.skin, x - 12, y - 10, 3, 3);
      paint(kit.shirt, x + 4, y - 15, 4, 3);
      paint(kit.skin, x + 8, y - 17, 3, 3);
      head(paint, kit, x, y - 20, 'front');
  }
}

/** Down on one knee: the way into a slide and out of it. */
function kneel(paint: Paint, kit: Kit, view: string): void {
  const x = MIDDLE;
  const y = FEET;
  if (view === 'side') {
    paint(kit.shade, x - 6, y - 3, 5, 3);
    paint(COLOR.night, x - 8, y - 4, 3, 3);
    paint(kit.skin, x, y - 7, 5, 3);
    paint(kit.socks, x + 3, y - 5, 3, 3);
    paint(COLOR.night, x + 3, y - 2, 4, 2);
    paint(kit.shorts, x - 4, y - 9, 6, 4);
    paint(kit.shirt, x - 4, y - 16, 6, 8);
    paint(kit.shade, x - 4, y - 16, 1, 8);
    paint(kit.shade, x - 1, y - 14, 3, 3);
    paint(kit.skin, x + 2, y - 11, 3, 2);
    head(paint, kit, x, y - 22, 'side');
    return;
  }
  paint(kit.skin, x - 5, y - 6, 3, 3);
  paint(kit.socks, x - 5, y - 4, 3, 2);
  paint(COLOR.night, x - 5, y - 2, 3, 2);
  paint(kit.shade, x + 1, y - 4, 4, 3);
  paint(COLOR.night, x + 2, y - 2, 4, 2);
  paint(kit.shorts, x - 4, y - 9, 8, 4);
  paint(kit.shirt, x - 4, y - 16, 8, 8);
  paint(kit.shade, x + 3, y - 16, 1, 8);
  if (view === 'back') digit(paint, kit.number, x - 2, y - 15);
  else paint(kit.shade, x - 4, y - 13, 8, 1);
  paint(kit.shade, x - 7, y - 15, 3, 3);
  paint(kit.skin, x - 7, y - 12, 2, 4);
  paint(kit.shade, x + 4, y - 15, 3, 3);
  paint(kit.skin, x + 5, y - 12, 2, 4);
  head(paint, kit, x, y - 22, view);
}

/** Pose for a slide in this direction of the pitch, and whether it is mirrored. */
export function slidePose(heading: number, stage: 'slide' | 'kneel'): [string, boolean] {
  // From straight up the screen (0) to straight down (180 degrees).
  const away = (Math.abs(Math.atan2(Math.sin(heading), Math.cos(heading))) * 180) / Math.PI;
  const left = Math.sin(heading) > 0;
  if (stage === 'kneel') {
    return [away < 45 ? 'kneel-back' : away > 135 ? 'kneel-front' : 'kneel-side', left];
  }
  const ways = ['up', 'up-side', 'side', 'down-side', 'down'] as const;
  return [`slide-${ways[Math.round(away / 45)] ?? 'down'}`, left];
}

function draw(paint: Paint, kit: Kit, pose: string): void {
  const x = MIDDLE;
  const top = FEET - 24;
  const standing = /^(back|front|side)(\d|-stand)$/.exec(pose);
  if (standing) {
    const [, view = 'back', frame = ''] = standing;
    upright(paint, kit, view, frame === '-stand' ? null : Number(frame));
    return;
  }
  const low = /^(slide|kneel)-(.+)$/.exec(pose);
  if (low) {
    const [, stage, way = 'side'] = low;
    (stage === 'slide' ? slide : kneel)(paint, kit, way);
    return;
  }
  switch (pose) {
    case 'kick':
      paint(kit.skin, x - 3, top + 16, 2, 3);
      paint(kit.socks, x - 3, top + 18, 2, 4);
      paint(COLOR.night, x - 3, top + 22, 2, 2);
      paint(kit.skin, x + 2, top + 14, 3, 2);
      paint(kit.socks, x + 4, top + 11, 3, 4);
      paint(COLOR.night, x + 5, top + 9, 3, 3);
      paint(kit.shorts, x - 4, top + 13, 8, 4);
      paint(kit.shirt, x - 5, top + 6, 8, 8);
      digit(paint, kit.number, x - 3, top + 7);
      paint(kit.shade, x - 8, top + 7, 3, 2);
      paint(kit.skin, x - 10, top + 6, 2, 2);
      paint(kit.skin, x + 3, top + 9, 2, 3);
      head(paint, kit, x - 1, top, 'back');
      return;
    case 'cheer0':
    case 'cheer1': {
      const up = pose === 'cheer1' ? 3 : 0;
      paint(kit.skin, x - 3, top + 16 - up, 2, 3);
      paint(kit.skin, x + 1, top + 16 - up, 2, 3);
      paint(kit.socks, x - 4, top + 18 - up, 2, 4);
      paint(kit.socks, x + 2, top + 18 - up, 2, 4);
      paint(COLOR.night, x - 4, top + 22 - up, 2, 2);
      paint(COLOR.night, x + 2, top + 22 - up, 2, 2);
      paint(kit.shorts, x - 4, top + 13 - up, 8, 4);
      paint(kit.shirt, x - 4, top + 6 - up, 8, 8);
      paint(kit.shade, x - 4, top + 9 - up, 8, 1);
      paint(kit.shirt, x - 6, top + 3 - up, 2, 5);
      paint(kit.shirt, x + 4, top + 3 - up, 2, 5);
      paint(kit.skin, x - 7, top - up, 2, 4);
      paint(kit.skin, x + 5, top - up, 2, 4);
      head(paint, kit, x, top - up, 'front');
      return;
    }
    case 'sad':
      upright(paint, kit, 'front', null);
      // Hands on the head.
      paint(kit.shirt, x - 6, top + 3, 2, 6);
      paint(kit.shirt, x + 4, top + 3, 2, 6);
      paint(kit.skin, x - 6, top + 9, 2, 5);
      paint(kit.skin, x + 4, top + 9, 2, 5);
      paint(kit.shirt, x - 6, top + 8, 2, 6);
      paint(kit.shirt, x + 4, top + 8, 2, 6);
      paint(kit.skin, x - 5, top, 2, 4);
      paint(kit.skin, x + 3, top, 2, 4);
      return;
    case 'fall':
      paint(kit.socks, x + 6, FEET - 4, 5, 2);
      paint(COLOR.night, x + 10, FEET - 5, 2, 3);
      paint(kit.skin, x + 4, FEET - 5, 3, 3);
      paint(kit.shorts, x, FEET - 7, 5, 5);
      paint(kit.shirt, x - 7, FEET - 8, 8, 6);
      paint(kit.skin, x - 6, FEET - 3, 5, 2);
      paint(kit.skin, x - 12, FEET - 8, 5, 5);
      paint(kit.hair, x - 13, FEET - 9, 4, 4);
      return;
    case 'ready':
      paint(kit.socks, x - 6, top + 18, 2, 4);
      paint(kit.socks, x + 4, top + 18, 2, 4);
      paint(kit.skin, x - 5, top + 16, 2, 3);
      paint(kit.skin, x + 3, top + 16, 2, 3);
      paint(COLOR.night, x - 7, top + 22, 3, 2);
      paint(COLOR.night, x + 4, top + 22, 3, 2);
      paint(kit.shorts, x - 4, top + 13, 8, 4);
      paint(kit.shirt, x - 4, top + 7, 8, 7);
      paint(kit.shade, x - 4, top + 10, 8, 1);
      paint(kit.shirt, x - 7, top + 8, 3, 3);
      paint(kit.shirt, x + 4, top + 8, 3, 3);
      paint(kit.gloves ?? kit.skin, x - 9, top + 10, 3, 3);
      paint(kit.gloves ?? kit.skin, x + 6, top + 10, 3, 3);
      head(paint, kit, x, top + 1, 'front');
      return;
    case 'dive':
    case 'dive-low': {
      const y = pose === 'dive' ? FEET - 17 : FEET - 8;
      paint(COLOR.night, x - 16, y + 5, 3, 3);
      paint(kit.socks, x - 14, y + 3, 5, 2);
      paint(kit.socks, x - 14, y + 6, 5, 2);
      paint(kit.skin, x - 10, y + 2, 3, 5);
      paint(kit.shorts, x - 8, y + 1, 5, 6);
      paint(kit.shirt, x - 4, y, 9, 6);
      paint(kit.shade, x - 1, y, 1, 6);
      paint(kit.shirt, x + 4, y - 1, 6, 2);
      paint(kit.shirt, x + 4, y + 4, 6, 2);
      paint(kit.gloves ?? kit.skin, x + 10, y - 2, 4, 4);
      paint(kit.gloves ?? kit.skin, x + 10, y + 3, 4, 4);
      paint(kit.skin, x + 5, y, 4, 5);
      paint(kit.hair, x + 5, y - 1, 5, 2);
      return;
    }
    case 'hold':
      upright(paint, kit, 'front', null);
      paint(kit.shirt, x - 6, top + 8, 12, 3);
      paint(kit.gloves ?? kit.skin, x - 4, top + 10, 8, 3);
      // A ball with a dark edge in front of the shirt, held from both sides.
      paint(COLOR.night, x - 3, top + 7, 7, 9);
      paint(COLOR.night, x - 4, top + 8, 9, 7);
      paint(COLOR.white, x - 2, top + 8, 5, 7);
      paint(COLOR.white, x - 3, top + 9, 7, 5);
      paint(COLOR.night, x, top + 11, 1, 1);
      paint(COLOR.night, x - 2, top + 9, 1, 1);
      paint(COLOR.night, x + 2, top + 13, 1, 1);
      paint(kit.skin, x - 6, top + 10, 2, 3);
      paint(kit.skin, x + 5, top + 10, 2, 3);
      return;
  }
}

/** One pose with a one-pixel outline, in a cell whose top left corner is (left, 0). */
export function drawFigure(
  context: CanvasRenderingContext2D,
  name: KitName,
  pose: string,
  left = 0,
  top = 0,
): void {
  const cells = new Map<number, string>();
  const paint: Paint = (color, x, y, w, h) => {
    for (let row = y; row < y + h; row++) {
      for (let column = x; column < x + w; column++) {
        cells.set(row * CELL_WIDTH + column, css(color));
      }
    }
  };
  draw(paint, KITS[name], pose);
  context.fillStyle = css(COLOR.night);
  for (const cell of cells.keys()) {
    const x = left + (cell % CELL_WIDTH);
    const y = top + Math.floor(cell / CELL_WIDTH);
    context.fillRect(x - 1, y, 3, 1);
    context.fillRect(x, y - 1, 1, 3);
  }
  for (const [cell, color] of cells) {
    context.fillStyle = color;
    context.fillRect(left + (cell % CELL_WIDTH), top + Math.floor(cell / CELL_WIDTH), 1, 1);
  }
}

/** Draws every pose once and registers them as a sprite sheet. */
export function createFigureTexture(scene: Phaser.Scene, name: KitName): string {
  const key = `figure-${name}`;
  if (scene.textures.exists(key)) return key;
  const sheet = scene.textures.createCanvas(key, CELL_WIDTH * POSES.length, CELL_HEIGHT);
  if (!sheet) throw new Error(`cannot create ${key}`);
  POSES.forEach((pose, index) => {
    drawFigure(sheet.getContext(), name, pose, index * CELL_WIDTH);
    sheet.add(pose, 0, index * CELL_WIDTH, 0, CELL_WIDTH, CELL_HEIGHT);
  });
  sheet.refresh();
  return key;
}

/** Vertical origin that puts the feet of a figure on its position. */
export const FEET_ORIGIN = FEET / CELL_HEIGHT;
