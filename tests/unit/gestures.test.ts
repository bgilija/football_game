import type { Command } from '@pk/core';
import { GestureReader, PULL_FULL, type TouchContext } from '@pk/game';
import { describe, expect, it } from 'vitest';

const live: TouchContext = {
  phase: 'live',
  setPiece: false,
  player: { x: 200, y: 400 },
  facing: 0,
  pad: { x: 195, y: 600, radius: 70 },
};

const last = (commands: Command[]): Command | undefined => commands.at(-1);

describe('running', () => {
  it('maps the screen to the pitch: up is towards the goal, left is left', () => {
    const reader = new GestureReader();
    expect(reader.down(1, 100, 700, 0, live)).toEqual([]);
    expect(last(reader.move(1, 100, 654, 100))).toEqual({ type: 'move', x: 1, y: -0 });
    const left = last(reader.move(1, 20, 700, 400)) as { x: number; y: number };
    expect(left.y).toBeGreaterThan(0.99);
  });

  it('pushes gently near the middle and keeps running when the thumb lifts', () => {
    const reader = new GestureReader();
    reader.down(1, 100, 700, 0, live);
    const soft = last(reader.move(1, 100, 680, 300)) as { x: number };
    expect(soft.x).toBeCloseTo(20 / 46, 5);
    expect(reader.up(1, 400)).toEqual([]);
  });

  it('turns a sideways jerk into one feint, but not a slow slide', () => {
    const reader = new GestureReader();
    reader.down(1, 100, 700, 0, live);
    reader.move(1, 100, 660, 200);
    const jerk = [...reader.move(1, 125, 660, 230), ...reader.move(1, 150, 662, 260)];
    expect(jerk.filter(({ type }) => type === 'feint')).toEqual([{ type: 'feint', side: -1 }]);

    const slow = new GestureReader();
    slow.down(1, 100, 700, 0, live);
    const slide = Array.from({ length: 20 }, (_, i) => slow.move(1, 100 + i * 4, 700, i * 40));
    expect(slide.flat().some(({ type }) => type === 'feint')).toBe(false);
  });
});

describe('aiming', () => {
  it('starts on the player and shoots the opposite way of the pull', () => {
    const reader = new GestureReader();
    expect(reader.down(1, 210, 410, 0, live)).toEqual([{ type: 'aim', heading: 0, power: 0 }]);
    expect(last(reader.move(1, 210, 410 + PULL_FULL, 50))).toEqual({
      type: 'aim',
      heading: 0,
      power: 1,
    });
    const right = last(reader.move(1, 210 - 50, 410 + 50, 90)) as { heading: number };
    expect(right.heading).toBeCloseTo(-Math.PI / 4, 5);
    expect(last(reader.up(1, 95))).toEqual({ type: 'release' });
  });

  it('cancels when the finger returns', () => {
    const reader = new GestureReader();
    reader.down(1, 200, 400, 0, live);
    reader.move(1, 200, 480, 50);
    reader.move(1, 200, 405, 100);
    expect(reader.up(1, 200)).toEqual([{ type: 'cancel' }]);
  });

  it('ignores the roll of a lifting finger', () => {
    const reader = new GestureReader();
    reader.down(1, 200, 400, 0, live);
    const aimed = last(reader.move(1, 200, 500, 50));
    reader.move(1, 207, 494, 300);
    expect(reader.up(1, 310)).toEqual([aimed, { type: 'release' }]);
  });

  it('works from anywhere at a set piece', () => {
    const reader = new GestureReader();
    expect(reader.down(1, 20, 800, 0, { ...live, setPiece: true })[0]?.type).toBe('aim');
  });
});

describe('contact', () => {
  const contact = { ...live, phase: 'contact' as const };

  it('previews while the finger rests on the ball and strikes when it lifts', () => {
    const reader = new GestureReader();
    expect(reader.down(1, 195, 600, 0, contact)).toEqual([]);
    expect(reader.contact).toEqual({ cx: 0, cy: -0 });
    reader.move(1, 195 + 35, 600 + 35, 50);
    expect(reader.contact).toEqual({ cx: 0.5, cy: -0.5 }); // up is positive
    expect(reader.up(1, 80)).toEqual([{ type: 'contact', cx: 0.5, cy: -0.5 }]);
    expect(reader.contact).toBeNull();
  });

  it('forgives a near miss and ignores a far one', () => {
    const reader = new GestureReader();
    expect(reader.down(1, 20, 100, 0, contact)).toEqual([]);
    expect(reader.contact).toBeNull();
    reader.down(1, 195 + 84, 600, 10, contact);
    expect(reader.up(1, 20)).toEqual([{ type: 'contact', cx: 1, cy: -0 }]);
  });

  it('follows only the first finger', () => {
    const reader = new GestureReader();
    reader.down(1, 100, 700, 0, live);
    expect(reader.down(2, 200, 400, 10, live)).toEqual([]);
    expect(reader.move(2, 0, 0, 20)).toEqual([]);
    expect(reader.up(2, 30)).toEqual([]);
  });
});
