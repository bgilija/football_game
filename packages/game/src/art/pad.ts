import type Phaser from 'phaser';
import { COLOR, css } from './palette.ts';

/** The big ball is drawn on a coarse grid, so that it belongs to the same pixel world. */
const GRID = 31;

/**
 * Texture of the ball for choosing the point of contact, with arrows for what it does.
 * A ball in the air can also be hit down, so it has one more arrow.
 */
export function createPadTexture(scene: Phaser.Scene, airborne = false): string {
  const KEY = airborne ? 'pad-air' : 'pad';
  if (scene.textures.exists(KEY)) return KEY;
  const texture = scene.textures.createCanvas(KEY, GRID, GRID);
  if (!texture) throw new Error('cannot create the big ball');
  const g = texture.getContext();
  const middle = (GRID - 1) / 2;
  const patches = [{ x: 0, y: 0, size: 0.24 }];
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + ((i + 0.5) * Math.PI * 2) / 5;
    patches.push({ x: Math.cos(angle) * 0.8, y: Math.sin(angle) * 0.8, size: 0.21 });
  }
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const x = (column - middle) / middle;
      const y = (row - middle) / middle;
      const away = Math.hypot(x, y);
      if (away > 1.02) continue;
      const patch = patches.some((p) => Math.hypot(x - p.x, y - p.y) < p.size);
      g.fillStyle = css(patch ? COLOR.night : away > 0.86 && y > 0.1 ? 0xd9d6c3 : COLOR.white);
      g.fillRect(column, row, 1, 1);
    }
  }
  const arrow = (cells: readonly (readonly [number, number])[]): void => {
    for (const [x, y] of cells) {
      g.fillStyle = css(COLOR.night);
      g.fillRect(x - 1, y - 1, 3, 3);
    }
    g.fillStyle = css(COLOR.orange);
    for (const [x, y] of cells) g.fillRect(x, y, 1, 1);
  };
  const m = middle;
  // Under the ball: up. On its sides: the way it will bend.
  arrow([
    [m, 23],
    [m - 1, 24],
    [m + 1, 24],
    [m - 2, 25],
    [m + 2, 25],
    [m, 24],
    [m, 25],
    [m, 26],
  ]);
  arrow([
    [7, m],
    [6, m - 1],
    [6, m + 1],
    [5, m - 2],
    [5, m + 2],
    [4, m],
    [5, m],
    [6, m],
  ]);
  arrow([
    [23, m],
    [24, m - 1],
    [24, m + 1],
    [25, m - 2],
    [25, m + 2],
    [24, m],
    [25, m],
    [26, m],
  ]);
  if (airborne) {
    arrow([
      [m, 7],
      [m - 1, 6],
      [m + 1, 6],
      [m - 2, 5],
      [m + 2, 5],
      [m, 4],
      [m, 5],
      [m, 6],
    ]);
  }
  texture.refresh();
  return KEY;
}

export const PAD_GRID = GRID;
