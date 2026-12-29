import { GOAL_LINE, PITCH_WIDTH } from '@pk/core';
import type Phaser from 'phaser';
import { PIXELS_PER_METRE, screenX, screenY } from '../projection.ts';
import { eachPixel, textWidth } from './letters.ts';
import { COLOR, css } from './palette.ts';

/** An advertisement with its colours. */
export interface Board {
  readonly name: string;
  readonly back: number;
  readonly ink: number;
}

const S = PIXELS_PER_METRE;
const MARGIN = 48;
const WIDTH = PITCH_WIDTH * S + 2 * MARGIN;
/** Pixels from the goal line up to the advertising boards. */
const RUN_OFF = 50;
const BOARD = 9;
const STAND = 208;
const ABOVE = RUN_OFF + BOARD + STAND;
/** The half of the pitch in front of the goal, with room for the camera below. */
const BELOW = 80 * S;

/** Highest screen position the camera may show. */
export const STADIUM_TOP = screenY(GOAL_LINE) - ABOVE;

const CROWD = [0xd1495b, 0xf4f1de, 0xf2c14e, 0x3d6fd6, 0x7d8c93, 0x9c2f45, 0xdd8a4e, 0x5b6b72];
const SKIN = [0xe8bd95, 0xc68a5c, 0x8a5a3a, 0xe0ac7e];

/** Small repeatable noise for decoration only. */
function noise(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Pitch, boards and a full stand behind the goal. Returns the two frames of the crowd. */
export function createStadium(
  scene: Phaser.Scene,
  boards: readonly Board[],
): Phaser.GameObjects.Image {
  const key = 'stadium';
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, WIDTH, ABOVE + BELOW);
    if (!texture) throw new Error('cannot create the stadium');
    drawStadium(texture.getContext(), boards);
    texture.refresh();
  }
  return scene.add.image(-WIDTH / 2, STADIUM_TOP, key).setOrigin(0);
}

/** Top left corner of the drawing in the pitch frame of projection.ts. */
export const STADIUM_LEFT = -WIDTH / 2;

export function drawStadium(g: CanvasRenderingContext2D, boards: readonly Board[] = []): void {
  drawPitch(g);
  drawBoards(g, boards);
  drawStand(g, 0);
}

export function createCrowd(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const key = 'crowd';
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, WIDTH, STAND);
    if (!texture) throw new Error('cannot create the crowd');
    drawStand(texture.getContext(), 1);
    texture.refresh();
  }
  return scene.add
    .image(-WIDTH / 2, STADIUM_TOP, key)
    .setOrigin(0)
    .setVisible(false);
}

function drawPitch(g: CanvasRenderingContext2D): void {
  const X = (y: number): number => Math.round(screenX(y)) + WIDTH / 2;
  const Y = (x: number): number => Math.round(screenY(x) - screenY(GOAL_LINE)) + ABOVE;
  const height = ABOVE + BELOW;
  g.fillStyle = css(COLOR.grassDark);
  g.fillRect(0, 0, WIDTH, height);
  const stripe = 5.5 * S;
  for (let i = 0; i * stripe < BELOW; i++) {
    g.fillStyle = css(i % 2 === 0 ? COLOR.grass : COLOR.grassLight);
    g.fillRect(X(PITCH_WIDTH / 2), ABOVE + i * stripe, PITCH_WIDTH * S, stripe);
  }
  // Blades of grass keep large areas from looking flat.
  for (let y = ABOVE - RUN_OFF; y < height; y += 2) {
    for (let x = 0; x < WIDTH; x += 2) {
      const n = noise(x, y);
      if (n > 0.965) g.fillStyle = 'rgba(20,37,28,0.22)';
      else if (n < 0.03) g.fillStyle = 'rgba(244,241,222,0.10)';
      else continue;
      g.fillRect(x, y, 1, 2);
    }
  }
  g.fillStyle = 'rgba(244,241,222,0.82)';
  const across = (x: number, half: number): void => {
    g.fillRect(X(half), Y(x), 2 * half * S + 1, 1);
  };
  const along = (y: number, from: number, to: number): void => {
    g.fillRect(X(y), Y(from), 1, (from - to) * S + 1);
  };
  across(GOAL_LINE, PITCH_WIDTH / 2);
  across(0, PITCH_WIDTH / 2);
  along(PITCH_WIDTH / 2, GOAL_LINE, GOAL_LINE - 80);
  along(-PITCH_WIDTH / 2, GOAL_LINE, GOAL_LINE - 80);
  for (const [half, depth] of [
    [20.16, 16.5],
    [9.16, 5.5],
  ] as const) {
    across(GOAL_LINE - depth, half);
    along(half, GOAL_LINE, GOAL_LINE - depth);
    along(-half, GOAL_LINE, GOAL_LINE - depth);
  }
  // The penalty spot, wide and flat like something painted on the grass.
  g.fillRect(X(0) - 2, Y(GOAL_LINE - 11), 5, 1);
  g.fillRect(X(0) - 1, Y(GOAL_LINE - 11) - 1, 3, 3);
  const arc = (centre: number, from: number, to: number): void => {
    for (let degrees = from; degrees <= to; degrees += 0.7) {
      const a = (degrees * Math.PI) / 180;
      g.fillRect(X(9.15 * Math.sin(a)), Y(centre + 9.15 * Math.cos(a)), 1, 1);
    }
  };
  arc(GOAL_LINE - 11, 127, 233);
  arc(0, 0, 360);
}

function drawBoards(g: CanvasRenderingContext2D, boards: readonly Board[]): void {
  const top = ABOVE - RUN_OFF - BOARD;
  const panel = 52;
  for (let i = 0; i * panel < WIDTH; i++) {
    // Every second board belongs to one of his sponsors. The middle one is behind the goal.
    const board = i % 2 === 0 ? boards[(i / 2) % Math.max(1, boards.length)] : undefined;
    if (board) {
      drawName(g, board, i * panel, top, panel - 1);
      continue;
    }
    const [back, front] = (
      [
        [COLOR.chalk, COLOR.red],
        [COLOR.blueDark, COLOR.gold],
        [COLOR.gold, COLOR.night],
        [COLOR.redDark, COLOR.chalk],
      ] as const
    )[i % 4] ?? [COLOR.chalk, COLOR.red];
    g.fillStyle = css(back);
    g.fillRect(i * panel, top, panel - 1, BOARD);
    g.fillStyle = css(front);
    const x = i * panel;
    if (i % 4 === 0) for (let d = 0; d < 5; d++) g.fillRect(x + 6 + d * 9, top + 3, 4, 3);
    if (i % 4 === 1) g.fillRect(x + 6, top + 2, panel - 13, 1);
    if (i % 4 === 1) g.fillRect(x + 6, top + 6, panel - 13, 1);
    if (i % 4 === 2) {
      for (let d = 0; d < 6; d++) {
        for (let k = 0; k < 5; k++) g.fillRect(x + 6 + d * 7 + k, top + 2 + k, 2, 1);
      }
    }
    if (i % 4 === 3) {
      g.fillRect(x + 6, top + 4, 12, 1);
      g.fillRect(x + panel - 19, top + 4, 12, 1);
      g.fillRect(x + panel / 2 - 3, top + 2, 5, 5);
    }
  }
  g.fillStyle = 'rgba(20,37,28,0.45)';
  g.fillRect(0, top + BOARD, WIDTH, 2);
}

/** The name in the middle of its board, or its first word when it is too long. */
function drawName(
  g: CanvasRenderingContext2D,
  { name, back, ink }: Board,
  x: number,
  top: number,
  width: number,
): void {
  g.fillStyle = css(back);
  g.fillRect(x, top, width, BOARD);
  g.fillStyle = css(ink);
  const text = textWidth(name) <= width - 2 ? name : (name.split(' ')[0] ?? '').slice(0, 12);
  const left = x + Math.floor((width - textWidth(text)) / 2);
  eachPixel(text, (dx, dy) => g.fillRect(left + dx, top + 1 + dy, 1, 1));
}

function drawStand(g: CanvasRenderingContext2D, frame: number): void {
  g.fillStyle = css(COLOR.concreteDark);
  g.fillRect(0, 0, WIDTH, STAND);
  const row = 8;
  for (let r = 0; r * row < STAND; r++) {
    const y = r * row;
    g.fillStyle = css(r % 2 === 0 ? COLOR.concrete : COLOR.concreteDark);
    g.fillRect(0, y + row - 2, WIDTH, 2);
    // A walkway splits the stand into two tiers.
    if (r === 12 || r === 13) {
      g.fillStyle = css(r === 12 ? COLOR.concrete : COLOR.night);
      g.fillRect(0, y, WIDTH, row);
      continue;
    }
    for (let seat = 0; seat * 6 < WIDTH; seat++) {
      if (seat % 21 === 20) continue; // stairs
      const n = noise(seat, r);
      if (n > 0.93) continue;
      const up = frame === 1 && noise(seat + 50, r) > 0.4 ? 2 : 0;
      const x = seat * 6 + (r % 2) * 3;
      g.fillStyle = css(CROWD[Math.floor(noise(r + 7, seat) * CROWD.length)] ?? COLOR.red);
      g.fillRect(x, y + 3 - up, 5, 4 + up);
      g.fillStyle = css(SKIN[Math.floor(n * 4.2) % 4] ?? 0xe8bd95);
      g.fillRect(x + 1, y - up, 3, 3);
      if (up > 0) {
        g.fillRect(x - 1, y - 2, 1, 4);
        g.fillRect(x + 5, y - 2, 1, 4);
      }
    }
  }
  // A darker stand lets the ball stand out in front of it.
  g.fillStyle = 'rgba(20,37,28,0.42)';
  g.fillRect(0, 0, WIDTH, STAND);
}
