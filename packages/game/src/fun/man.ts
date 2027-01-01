import { INK, type Brush } from '../art/brush.ts';
import { darker } from '../art/people.ts';

export type Pose = 'stand' | 'run' | 'foot' | 'knee' | 'head' | 'throw';

/** A footballer from the front, 74 pixels tall. */
export function man(b: Brush, pose: Pose, shirt: number): void {
  const x = 20;
  const up = pose === 'head' ? -3 : 0;
  const leg = (hipX: number, kneeX: number, kneeY: number, footX: number, footY: number): void => {
    b.line(INK.skin, hipX, 46, kneeX, kneeY, 6);
    b.line(INK.white, kneeX, kneeY, footX, footY, 5.4);
    b.line(
      shirt,
      kneeX,
      kneeY + 2,
      kneeX + (footX - kneeX) * 0.2,
      kneeY + (footY - kneeY) * 0.2,
      5.6,
    );
    b.box(INK.black, Math.min(footX, footX + 4) - 3, footY, 9, 4);
  };
  if (pose === 'foot') {
    leg(16, 15, 58, 14, 69);
    leg(24, 29, 55, 35, 61);
  } else if (pose === 'knee') {
    leg(16, 15, 58, 14, 69);
    leg(24, 32, 46, 31, 58);
  } else if (pose === 'run') {
    leg(16, 11, 56, 7, 67);
    leg(24, 29, 57, 29, 69);
  } else {
    leg(16, 14, 58, 13, 69);
    leg(24, 25, 58, 24, 69);
  }
  b.shape(INK.white, 11, 40, 29, 40, 31, 51, 21, 51, 20, 47, 19, 51, 9, 51);
  if (pose === 'throw') {
    for (const side of [-1, 1]) {
      b.line(shirt, 20 + side * 9, 24, 20 + side * 13, 15, 6);
      b.line(INK.skin, 20 + side * 13, 14, 20 + side * 8, 3, 4.4);
    }
  } else {
    const wide = pose === 'stand' ? 0 : 5;
    b.line(shirt, 11, 24, 6 - wide * 0.6, 31 - wide, 6);
    b.line(shirt, 29, 24, 34 + wide * 0.6, 31 - wide, 6);
    b.line(INK.skin, 6 - wide * 0.6, 32 - wide, 4 - wide * 0.5, 40 - wide * 2, 4.4);
    b.line(INK.skin, 34 + wide * 0.6, 32 - wide, 36 + wide * 0.4, 40 - wide * 2, 4.4);
  }
  b.shape(shirt, 11, 20, 29, 20, 30, 42, 10, 42);
  b.box(darker(shirt), 27, 24, 3, 18);
  b.box(INK.white, 11, 29, 18, 3);
  b.box(darker(INK.skin), 17, 16, 6, 6);
  b.oval(INK.skin, x, 11 + up, 7, 8);
  b.oval(INK.hair, x, 6 + up, 7.6, 5);
  b.box(INK.hair, 12, 5 + up, 2, 6);
  b.box(INK.hair, 26, 5 + up, 2, 6);
  // He looks up at the ball.
  b.box(INK.black, 16, 9 + up, 2, 2);
  b.box(INK.black, 22, 9 + up, 2, 2);
  b.box(0xa2453f, 18, 15 + up, 4, 1);
}
