import { GATE_HALF, type Course, type Mark } from '@pk/core';
import type Phaser from 'phaser';
import { screenX, screenY } from '../projection.ts';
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
      drawTarget(air, mark, color, clock % 0.8 < 0.4);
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

/** A part of the goal in colour. Its brighter end lies at the post, where a shot is worth most. */
function drawTarget(
  g: Phaser.GameObjects.Graphics,
  mark: Mark,
  color: number,
  bright: boolean,
): void {
  const { x, y, z, halfY = 0, halfZ = 0 } = mark;
  const [left, right] = [Math.round(screenX(y + halfY)), Math.round(screenX(y - halfY))];
  const [top, bottom] = [Math.round(screenY(x, z + halfZ)), Math.round(screenY(x, z - halfZ))];
  const [wide, tall] = [right - left, bottom - top];
  g.fillStyle(color, bright ? 0.5 : 0.38).fillRect(left, top, wide, tall);
  const post = Math.round(wide * 0.3);
  g.fillStyle(color, 0.4).fillRect(y > 0 ? left : right - post, top, post, tall);
  for (const [edge, grow] of [
    [COLOR.night, 1],
    [color, 0],
  ] as const) {
    g.fillStyle(edge);
    g.fillRect(left - grow, top - grow, wide + grow * 2, 1).fillRect(
      left - grow,
      bottom - 1 + grow,
      wide + grow * 2,
      1,
    );
    g.fillRect(left - grow, top - grow, 1, tall + grow * 2).fillRect(
      right - 1 + grow,
      top - grow,
      1,
      tall + grow * 2,
    );
  }
}
