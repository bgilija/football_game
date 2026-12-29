import { BALL_RADIUS, GOAL_LINE } from '@pk/core';
import type Phaser from 'phaser';
import { screenX, screenY } from '../projection.ts';
import { COLOR } from './palette.ts';

export interface BallPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The ball with everything that tells its height: a shadow on the grass, a line with
 * a notch for each metre, and a larger ball the higher it is.
 */
export function drawBall(g: Phaser.GameObjects.Graphics, ball: BallPoint, roll = 0): void {
  const cx = Math.round(screenX(ball.y));
  const ground = Math.round(screenY(ball.x));
  const height = ball.z - BALL_RADIUS;
  const cy = Math.round(screenY(ball.x, height)) - 2;
  // The shadow is dark and wide on the ground and shrinks away from the ball in the air.
  const onPitch = ball.x < GOAL_LINE + 4;
  if (onPitch) {
    // It falls to the side, so that it is seen beside a ball that lies on the ground.
    g.fillStyle(COLOR.night, 0.6).fillRect(cx - 1, ground, 7, 3);
    g.fillStyle(COLOR.night, 0.75).fillRect(cx - 3, ground - 1, 7, 2);
    g.fillStyle(COLOR.night, 0.75).fillRect(cx - 2, ground - 2, 5, 4);
  }
  if (height > 0.35 && onPitch) {
    g.fillStyle(COLOR.night, 0.8).fillRect(cx - 1, cy, 3, ground - cy);
    g.fillStyle(COLOR.white).fillRect(cx, cy, 1, ground - cy);
    // One notch for each metre.
    for (let metre = 1; metre < height; metre++) {
      g.fillRect(cx - 1, Math.round(screenY(ball.x, metre)), 3, 1);
    }
  }
  // 5 pixels on the ground, 7 above 1 m, 9 above 3 m.
  const r = height > 3 ? 4 : height > 1 ? 3 : 2;
  g.fillStyle(COLOR.night);
  g.fillRect(cx - r, cy - r - 1, 2 * r + 1, 2 * r + 3);
  g.fillRect(cx - r - 1, cy - r, 2 * r + 3, 2 * r + 1);
  g.fillStyle(COLOR.white);
  g.fillRect(cx - r + 1, cy - r, 2 * r - 1, 2 * r + 1);
  g.fillRect(cx - r, cy - r + 1, 2 * r + 1, 2 * r - 1);
  const size = r > 2 ? 2 : 1;
  const spot = [
    [0, 0],
    [1, -1],
    [0, 1],
    [-1, 0],
  ][Math.floor(roll) & 3] ?? [0, 0];
  g.fillStyle(COLOR.night).fillRect(cx + (spot[0] ?? 0), cy + (spot[1] ?? 0), size, size);
}
