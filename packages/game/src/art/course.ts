import { GATE_HALF, TARGET_RADIUS, type Course } from '@pk/core';
import type Phaser from 'phaser';
import { HEIGHT_PIXELS_PER_METRE, PIXELS_PER_METRE, screenX, screenY } from '../projection.ts';
import { COLOR } from './palette.ts';

const STATE_COLOR = { waiting: COLOR.gold, good: COLOR.white, bad: COLOR.red } as const;

/** Cones of the gates on the grass, and the target in the goal. */
export function drawCourse(
  grass: Phaser.GameObjects.Graphics,
  air: Phaser.GameObjects.Graphics,
  course: Course | null,
  clock: number,
): void {
  if (!course) return;
  const next = course.marks.find(({ state }) => state === 'waiting');
  for (const mark of course.marks) {
    const color = STATE_COLOR[mark.state];
    if (mark.z > 0) {
      drawTarget(air, screenX(mark.y), screenY(mark.x, mark.z), color);
      continue;
    }
    const [sideX, sideY] = [-Math.sin(mark.heading), Math.cos(mark.heading)];
    const left = { x: mark.x + sideX * GATE_HALF, y: mark.y + sideY * GATE_HALF };
    const right = { x: mark.x - sideX * GATE_HALF, y: mark.y - sideY * GATE_HALF };
    // The next gate has a dashed line that blinks slowly.
    const bright = mark === next && clock % 0.8 < 0.5;
    grass.fillStyle(color, bright ? 0.9 : 0.35);
    for (let i = 1; i < 8; i++) {
      const x = left.x + ((right.x - left.x) * i) / 8;
      const y = left.y + ((right.y - left.y) * i) / 8;
      grass.fillRect(Math.round(screenX(y)) - 1, Math.round(screenY(x)), 2, 1);
    }
    for (const cone of [left, right]) {
      drawCone(grass, Math.round(screenX(cone.y)), Math.round(screenY(cone.x)), mark.state);
    }
  }
}

function drawCone(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  state: keyof typeof STATE_COLOR,
): void {
  g.fillStyle(COLOR.night, 0.45).fillRect(x - 3, y, 8, 2);
  g.fillStyle(state === 'waiting' ? COLOR.orange : STATE_COLOR[state]);
  g.fillRect(x - 3, y - 1, 7, 2)
    .fillRect(x - 2, y - 4, 5, 3)
    .fillRect(x - 1, y - 7, 3, 3);
  g.fillStyle(COLOR.chalk).fillRect(x - 2, y - 4, 5, 1);
}

/** Rings of coarse blocks, wider than high like everything in this view. */
function drawTarget(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number): void {
  const wide = TARGET_RADIUS * PIXELS_PER_METRE;
  const high = Math.min(wide, TARGET_RADIUS * HEIGHT_PIXELS_PER_METRE);
  for (const [share, fill] of [
    [1.15, COLOR.night],
    [1, color],
    [0.66, COLOR.red],
    [0.33, COLOR.white],
  ] as const) {
    g.fillStyle(fill);
    const reach = high * share;
    for (let dy = -Math.ceil(reach); dy < reach; dy++) {
      const half = wide * share * Math.sqrt(Math.max(0, 1 - ((dy + 0.5) / reach) ** 2));
      const size = Math.round(half);
      if (size > 0) g.fillRect(Math.round(x) - size, Math.round(y) + dy, size * 2, 1);
    }
  }
}
