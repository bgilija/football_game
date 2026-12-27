import type { Command } from '@pk/core';
import { slidePose } from '../../packages/game/src/art/figure.ts';
import { fullPull, GestureReader, meetPath, PULL_FULL, type TouchContext } from '@pk/game';
import { describe, expect, it } from 'vitest';

const live: TouchContext = {
  phase: 'live',
  setPiece: false,
  canStrike: true,
  canSlide: false,
  hasBall: true,
  defending: false,
  player: { x: 200, y: 400 },
  facing: 0,
  pad: { x: 195, y: 600, radius: 70 },
  stick: { x: 82, y: 698, radius: 50 },
  action: { x: 312, y: 698, radius: 40 },
  width: 390,
  height: 844,
};

const last = (commands: Command[]): Command | undefined => commands.at(-1);

const press = { x: live.stick.x, y: live.stick.y };
const button = { x: live.action.x, y: live.action.y };

describe('running', () => {
  it('maps the screen to the pitch: up is towards the goal, left is left', () => {
    const reader = new GestureReader();
    expect(reader.down(1, press.x, press.y, 0, live)).toEqual([]);
    expect(last(reader.move(1, press.x, press.y - 50, 100))).toEqual({ type: 'move', x: 1, y: -0 });
    const left = last(reader.move(1, press.x - 70, press.y, 400)) as { x: number; y: number };
    expect(left.y).toBeCloseTo(1, 6);
  });

  it('has a fixed middle, so a touch beside it already gives the direction', () => {
    const reader = new GestureReader();
    const [run] = reader.down(1, press.x + 25, press.y, 0, live) as unknown as [
      { x: number; y: number },
    ];
    expect(run.y).toBeCloseTo(-0.5, 6);
    expect(reader.stick).toMatchObject({ originX: press.x, originY: press.y });
    // However far the finger wanders, the middle stays.
    reader.move(1, press.x + 160, press.y, 100);
    expect(reader.stick).toMatchObject({ originX: press.x, originY: press.y });
  });

  it('listens only on its side of the screen', () => {
    const reader = new GestureReader();
    expect(reader.down(1, press.x, 200, 0, live)).toEqual([]);
    expect(reader.stick).toBeNull();
    reader.down(2, 240, press.y - 150, 10, live);
    expect(reader.stick).toBeNull();
  });

  it('stops in the middle and when the thumb lifts, but not when it comes down', () => {
    const stop = { type: 'move', x: 0, y: 0 };
    const reader = new GestureReader();
    reader.down(1, press.x, press.y, 0, live);
    expect(reader.move(1, press.x + 2, press.y - 1, 50)).toEqual([]);
    const soft = last(reader.move(1, press.x, press.y - 20, 200)) as { x: number };
    expect(soft.x).toBeCloseTo(20 / 50, 6);
    expect(last(reader.move(1, press.x + 1, press.y - 2, 600))).toEqual(stop);
    expect(reader.up(1, 900)).toEqual([stop]);
  });

  it('turns a sideways jerk into one feint, but not a slow slide', () => {
    const reader = new GestureReader();
    reader.down(1, press.x, press.y, 0, live);
    reader.move(1, press.x, press.y - 40, 200);
    const jerk = [
      ...reader.move(1, press.x + 25, press.y - 40, 230),
      ...reader.move(1, press.x + 50, press.y - 38, 260),
    ];
    expect(jerk.filter(({ type }) => type === 'feint')).toEqual([{ type: 'feint', side: -1 }]);

    const slow = new GestureReader();
    slow.down(1, press.x, press.y, 0, live);
    const slide = Array.from({ length: 20 }, (_, i) =>
      slow.move(1, press.x + i * 4, press.y, i * 40),
    );
    expect(slide.flat().some(({ type }) => type === 'feint')).toBe(false);
  });
});

describe('without the ball', () => {
  const waiting: TouchContext = { ...live, canStrike: false, hasBall: false };

  it('calls for the ball with a double tap, and only then', () => {
    const reader = new GestureReader();
    expect(reader.down(1, press.x, press.y, 0, waiting)).toEqual([]);
    reader.up(1, 80);
    expect(reader.down(2, press.x + 4, press.y + 2, 220, waiting)).toEqual([{ type: 'call' }]);
    reader.up(2, 300);
    expect(reader.down(3, press.x + 4, press.y + 2, 1500, waiting)).toEqual([]);
  });

  it('gives the button nothing to do while he can neither kick nor slide', () => {
    const reader = new GestureReader();
    expect(reader.down(1, button.x, button.y, 0, waiting)).toEqual([]);
    expect(reader.move(1, button.x, button.y + 60, 100)).toEqual([]);
    expect(reader.sling).toBeNull();
    expect(reader.up(1, 200)).toEqual([]);
  });
});

describe('sliding', () => {
  /** The same in attack and in defence: only the ball matters. */
  const defending: TouchContext = {
    ...live,
    canStrike: false,
    hasBall: false,
    defending: true,
    canSlide: true,
  };

  it('goes the way he runs when the button is tapped', () => {
    const reader = new GestureReader();
    reader.down(1, press.x, press.y, 0, defending);
    reader.move(1, press.x + 30, press.y - 30, 100);
    const [slide] = reader.down(2, button.x, button.y, 300, defending) as [
      { type: string; heading: number },
    ];
    expect(slide.type).toBe('slide');
    // Up and to the right on the screen: forward and to the right on the pitch.
    expect(slide.heading).toBeCloseTo(-Math.PI / 4, 6);
    expect(reader.up(2, 350)).toEqual([]);
    expect(reader.stick).not.toBeNull();
  });

  it('goes the way he faces when he stands, and not while he is down', () => {
    const reader = new GestureReader();
    expect(reader.down(1, button.x, button.y, 0, { ...defending, facing: 2 })).toEqual([
      { type: 'slide', heading: 2 },
    ]);
    expect(reader.down(2, button.x, button.y, 90, { ...defending, canSlide: false })).toEqual([]);
  });

  it('is drawn with the feet towards the place he slides to', () => {
    const drawn = (degrees: number): [string, boolean] =>
      slidePose((degrees * Math.PI) / 180, 'slide');
    // 0 is up the screen, 90 to the left. Pictures face right and are mirrored for the left.
    expect(drawn(0)[0]).toBe('slide-up');
    expect(drawn(45)).toEqual(['slide-up-side', true]);
    expect(drawn(-45)).toEqual(['slide-up-side', false]);
    expect(drawn(90)).toEqual(['slide-side', true]);
    expect(drawn(-90)).toEqual(['slide-side', false]);
    expect(drawn(-135)).toEqual(['slide-down-side', false]);
    expect(drawn(180)[0]).toBe('slide-down');
    expect(drawn(-270)).toEqual(['slide-side', true]);
    expect(slidePose(-Math.PI / 2, 'kneel')).toEqual(['kneel-side', false]);
  });

  it('never starts from the stick', () => {
    const reader = new GestureReader();
    reader.down(1, press.x, press.y, 0, defending);
    const jerk = [1, 2, 3, 4, 5].flatMap((i) =>
      reader.move(1, press.x + i * 10, press.y, 600 + i * 12),
    );
    expect([...jerk, ...reader.up(1, 670)].some(({ type }) => type !== 'move')).toBe(false);
  });
});

describe('aiming', () => {
  it('starts on the button and shoots the opposite way of the pull', () => {
    const reader = new GestureReader();
    const { x, y } = button;
    expect(reader.down(1, x + 10, y - 10, 0, live)).toEqual([
      { type: 'aim', heading: 0, power: 0 },
    ]);
    expect(last(reader.move(1, x + 10, y - 10 + PULL_FULL, 50))).toEqual({
      type: 'aim',
      heading: 0,
      power: 1,
    });
    const right = last(reader.move(1, x - 40, y + 40, 90)) as { heading: number };
    expect(right.heading).toBeCloseTo(-Math.PI / 4, 5);
    expect(last(reader.up(1, 95))).toEqual({ type: 'release' });
  });

  it('cancels when the finger returns', () => {
    const reader = new GestureReader();
    reader.down(1, button.x, button.y, 0, live);
    reader.move(1, button.x, button.y + 80, 50);
    reader.move(1, button.x, button.y + 5, 100);
    expect(reader.up(1, 200)).toEqual([{ type: 'cancel' }]);
  });

  it('ignores the roll of a lifting finger', () => {
    const reader = new GestureReader();
    reader.down(1, button.x, button.y, 0, live);
    const aimed = last(reader.move(1, button.x, button.y + 100, 50));
    reader.move(1, button.x + 7, button.y + 94, 300);
    expect(reader.up(1, 310)).toEqual([aimed, { type: 'release' }]);
  });

  it('works from anywhere at a set piece', () => {
    const reader = new GestureReader();
    expect(reader.down(1, 20, 800, 0, { ...live, setPiece: true })[0]?.type).toBe('aim');
  });

  it('works while another finger runs', () => {
    const reader = new GestureReader();
    reader.down(1, press.x, press.y, 0, live);
    expect(reader.down(2, button.x, button.y, 10, live)[0]?.type).toBe('aim');
    expect(last(reader.move(1, press.x, press.y - 50, 20))?.type).toBe('move');
    const aim = last(reader.move(2, button.x, button.y + PULL_FULL, 60));
    expect(aim).toEqual({ type: 'aim', heading: 0, power: 1 });
    expect(last(reader.up(2, 70))).toEqual({ type: 'release' });
    expect(reader.stick).not.toBeNull();
  });

  it('gives full power on the way to a near edge of the screen', () => {
    const screen = { width: 390, height: 844 };
    expect(fullPull({ x: 195, y: 500 }, 0, 1, screen)).toBe(PULL_FULL);
    // A corner from the right: the kick goes left, so the finger goes right.
    expect(fullPull({ x: 312, y: 500 }, 1, 0, screen)).toBeCloseTo(70, 6);
    const reader = new GestureReader();
    reader.down(1, 312, 500, 0, { ...live, setPiece: true });
    expect(last(reader.move(1, 382, 500, 60))).toMatchObject({ power: 1 });
  });
});

describe('a ball from the air', () => {
  const meet = { ...live, phase: 'meet' as const };

  it('is hit by the first touch, even while the other finger still runs', () => {
    const reader = new GestureReader();
    reader.down(1, 100, 700, 0, live);
    expect(reader.down(2, 195 - 35, 600 - 35, 500, meet)).toEqual([
      { type: 'contact', cx: -0.5, cy: 0.5 },
    ]);
    expect(reader.down(3, 20, 100, 510, meet)).toEqual([]);
  });

  it('crosses the whole screen and hangs in the middle', () => {
    const at = (t: number): number => meetPath(t, true).x;
    expect(at(0)).toBeLessThan(-0.1);
    expect(at(1)).toBeGreaterThan(1.1);
    expect(at(0.5)).toBeCloseTo(0.5, 6);
    for (let t = 0; t < 1; t += 0.02) expect(at(t + 0.02)).toBeGreaterThan(at(t));
    expect(at(0.55) - at(0.45)).toBeLessThan((at(0.1) - at(0)) * 0.4);
    expect(meetPath(0.2, false).x).toBeCloseTo(1 - at(0.2), 6);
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

  it('ignores a second finger on the grass', () => {
    const reader = new GestureReader();
    reader.down(1, press.x, press.y, 0, live);
    expect(reader.down(2, 60, 500, 10, live)).toEqual([]);
    expect(reader.move(2, 0, 0, 20)).toEqual([]);
    expect(reader.up(2, 30)).toEqual([]);
  });
});
