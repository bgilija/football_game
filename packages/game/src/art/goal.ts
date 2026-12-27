import { BAR_Z, GOAL_DEPTH, GOAL_LINE, POST_Y, type Net, type NetFace } from '@pk/core';
import type Phaser from 'phaser';
import { screenX, screenY } from '../projection.ts';
import { COLOR } from './palette.ts';

/** The real dent is only 2-3 pixels deep, so it is drawn larger to be seen. */
const NET_EXAGGERATION = 3;

export function drawFrame(g: Phaser.GameObjects.Graphics): void {
  const top = Math.round(screenY(GOAL_LINE, BAR_Z));
  const bottom = Math.round(screenY(GOAL_LINE));
  const left = Math.round(screenX(POST_Y));
  const right = Math.round(screenX(-POST_Y));
  g.fillStyle(COLOR.night);
  g.fillRect(left - 2, top - 2, right - left + 5, 4);
  g.fillRect(left - 2, top, 4, bottom - top + 1);
  g.fillRect(right - 1, top, 4, bottom - top + 1);
  g.fillStyle(COLOR.white);
  g.fillRect(left - 1, top - 1, right - left + 3, 2);
  g.fillRect(left - 1, top, 2, bottom - top + 1);
  g.fillRect(right, top, 2, bottom - top + 1);
}

export function drawNet(g: Phaser.GameObjects.Graphics, net: Net, face: NetFace): void {
  const { columns, rows, offset } = net.sheets[face];
  // The back edge of the roof moves with the loose top of the back net.
  const back = net.sheets.back;
  const pull = (column: number): number =>
    (back.offset[(back.rows - 1) * back.columns + column] ?? 0) * NET_EXAGGERATION;
  const place = (column: number, row: number): readonly [number, number] => {
    const u = column / (columns - 1);
    const v = row / (rows - 1);
    const push = (offset[row * columns + column] ?? 0) * NET_EXAGGERATION;
    const across = (2 * u - 1) * POST_Y;
    const x = GOAL_LINE + GOAL_DEPTH * (face === 'back' ? 1 : face === 'roof' ? v : u);
    switch (face) {
      case 'back':
        return [screenX(across), screenY(x + push, v * BAR_Z)];
      case 'roof':
        return [screenX(across), screenY(x + pull(column) * v, BAR_Z + push)];
      case 'left':
        return [screenX(POST_Y + push), screenY(x, v * BAR_Z)];
      case 'right':
        return [screenX(-POST_Y - push), screenY(x, v * BAR_Z)];
    }
  };
  if (face === 'back') {
    // The lower part of the net lies on the grass and runs forward to the posts.
    const [left, right] = [Math.round(screenX(POST_Y)), Math.round(screenX(-POST_Y))];
    const [far, line] = [
      Math.round(screenY(GOAL_LINE + GOAL_DEPTH)),
      Math.round(screenY(GOAL_LINE)),
    ];
    g.fillStyle(COLOR.night, 0.3).fillRect(left, far, right - left, line - far);
    g.fillStyle(COLOR.net, 0.45);
    for (let x = left; x <= right; x += 4) g.fillRect(x, far, 1, line - far);
    for (let y = far; y < line; y += 4) g.fillRect(left, y, right - left, 1);
  }
  g.lineStyle(1, COLOR.net, face === 'back' ? 0.8 : 0.5);
  // Roof threads run only backwards, so the back net stays visible through them.
  const lengthwise = face === 'roof';
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column += lengthwise ? 2 : 1) {
      const from = place(column, row);
      for (const to of [
        column + 1 < columns && !lengthwise ? place(column + 1, row) : null,
        row + 1 < rows ? place(column, row + 1) : null,
      ]) {
        if (to) g.lineBetween(from[0], from[1], to[0], to[1]);
      }
    }
  }
}
