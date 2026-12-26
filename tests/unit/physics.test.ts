import { readFileSync } from 'node:fs';
import { CALM, measureReferenceShots, REFERENCE_SHOTS, runRandomShots, shoot } from '@pk/bots';
import {
  BALL_RADIUS,
  BAR_Z,
  createBall,
  dmath,
  GOAL_LINE,
  kick,
  Net,
  POST_Y,
  stepBall,
  SURFACES,
  sweepCapsule,
  type Ball,
  type BallEvent,
  type BallWorld,
} from '@pk/core';
import { describe, expect, it } from 'vitest';
import type { Thresholds } from '../../gates/types.ts';
import golden from '../golden.json' with { type: 'json' };

const thresholds = JSON.parse(readFileSync('gates/thresholds.json', 'utf8')) as Thresholds;

function run(ball: Ball, steps: number, world: BallWorld = CALM): BallEvent[] {
  const events: BallEvent[] = [];
  for (let i = 0; i < steps; i++) stepBall(ball, world, (event) => events.push(event));
  return events;
}

const types = (events: BallEvent[]): string[] => [...new Set(events.map(({ type }) => type))];

describe('reference shots', () => {
  it.each(Object.entries(measureReferenceShots()))('%s', (id, value) => {
    const { min = -Infinity, max = Infinity } = thresholds[id] ?? { min: NaN };
    expect(value).toBeGreaterThanOrEqual(min);
    expect(value).toBeLessThanOrEqual(max);
  });
});

describe('spin', () => {
  const drift = (sidespin: number, curlGain = 1): number => {
    const ball = createBall();
    shoot(ball, { ...REFERENCE_SHOTS.freeKick, sidespin });
    run(ball, 120, { ...CALM, curlGain });
    return ball.y;
  };

  it('bends the ball to the side of the spin, symmetrically', () => {
    expect(drift(8)).toBeGreaterThan(2);
    expect(drift(-8)).toBe(-drift(8));
    expect(drift(8, 1.3)).toBeGreaterThan(drift(8) * 1.2);
  });

  it('lifts with backspin and dips with topspin', () => {
    const height = (backspin: number): number => {
      const ball = createBall();
      shoot(ball, { speed: 25, elevationDegrees: 15, backspin, sidespin: 0 });
      run(ball, 90);
      return ball.z;
    };
    expect(height(4)).toBeGreaterThan(height(0) + 0.3);
    expect(height(-4)).toBeLessThan(height(0) - 0.3);
  });
});

describe('surface and wind', () => {
  const roll = (surface: BallWorld['surface']): number => {
    const ball = createBall(-50, 0);
    kick(ball, [10, 0, 0]);
    run(ball, 60 * 120, { ...CALM, surface });
    expect(ball.vx).toBe(0);
    return ball.x + 50;
  };

  it('rolls farthest in the rain and shortest in mud', () => {
    const { dry, rain, mud, snow } = SURFACES;
    expect(roll(rain)).toBeGreaterThan(roll(dry));
    expect(roll(dry)).toBeGreaterThan(roll(snow));
    expect(roll(snow)).toBeGreaterThan(roll(mud));
  });

  it('pushes a flying ball downwind but never moves a resting one', () => {
    const windy = { ...CALM, windY: 8 };
    const flying = createBall();
    kick(flying, [20, 0, 10]);
    run(flying, 120, windy);
    expect(flying.y).toBeGreaterThan(0.5);
    const resting = createBall();
    run(resting, 240, windy);
    expect(resting).toEqual(createBall());
  });
});

describe('goal', () => {
  const at = (y: number, z: number, speed = 25, x = GOAL_LINE - 5): Ball => {
    const ball = createBall(x, y, z);
    kick(ball, [speed, 0, z > BALL_RADIUS ? 0.5 * 9.81 * (5 / speed) : 0]);
    return ball;
  };

  it('keeps 70% of the speed of a head-on hit on the post', () => {
    const ball = at(POST_Y, BALL_RADIUS);
    let before = 0;
    for (let i = 0; i < 60; i++) {
      const speed = ball.vx;
      let hit = false;
      stepBall(ball, CALM, ({ type }) => (hit ||= type === 'post'));
      if (hit) {
        before = speed;
        break;
      }
    }
    expect(before).toBeGreaterThan(20);
    expect(-ball.vx / before).toBeCloseTo(0.7, 1);
  });

  it('hits the bar and counts no goal', () => {
    expect(types(run(at(0, BAR_Z), 60))).toEqual(['bar']);
  });

  it('counts one goal, moves the net and keeps the ball inside', () => {
    for (const speed of [3, 12, 25, 45]) {
      const ball = at(1, 1, speed);
      const events = run(ball, 600);
      expect(events.filter(({ type }) => type === 'goal')).toEqual([{ type: 'goal', end: 1 }]);
      expect(ball.inGoal, `at ${speed} m/s`).toBe(1);
      expect(ball.x).toBeGreaterThan(GOAL_LINE);
      if (speed > 3) expect(types(events)).toContain('net');
    }
  });

  it('needs the whole ball over the line', () => {
    const ball = createBall(GOAL_LINE + BALL_RADIUS * 0.8 - 0.01, 0);
    ball.inGoal = 1;
    kick(ball, [0.1, 0, 0]);
    expect(types(run(ball, 240))).not.toContain('goal');
  });

  it('works the same at both ends', () => {
    const mirror = createBall(-(GOAL_LINE - 5), -1, 1);
    kick(mirror, [-25, 0, 1]);
    const original = createBall(GOAL_LINE - 5, 1, 1);
    kick(original, [25, 0, 1]);
    expect(types(run(mirror, 300))).toEqual(types(run(original, 300)));
    expect(mirror.x).toBe(-original.x);
    expect(mirror.y).toBe(-original.y);
  });

  it('stops a shot at the side net from outside', () => {
    const ball = createBall(GOAL_LINE + 1, 8, 1);
    kick(ball, [0, -30, 1]);
    const events = run(ball, 240);
    expect(types(events)).toContain('net');
    expect(types(events)).not.toContain('goal');
    expect(ball.y).toBeGreaterThan(POST_Y);
  });

  it('makes a wave in the net that dies down', () => {
    const net = new Net(1);
    const ball = at(1, 1);
    let deepest = 0;
    const step = (): void => {
      stepBall(ball, CALM, (event) => {
        if (event.type === 'net') net.press(event.face, ball, event.depth);
      });
      net.step();
    };
    for (let i = 0; i < 90; i++) {
      step();
      deepest = Math.max(deepest, net.movement());
    }
    expect(deepest).toBeGreaterThan(0.2);
    expect(deepest).toBeLessThan(1);
    const { offset, columns } = net.sheets.back;
    const farColumn = offset.filter((_, i) => i % columns === 2);
    expect(Math.max(...farColumn.map(Math.abs))).toBeGreaterThan(0);
    for (let i = 0; i < 600; i++) net.step();
    expect(net.movement()).toBeLessThan(0.01);
  });
});

describe('players', () => {
  it('stop the ball, and a running one pushes it away', () => {
    const ball = createBall();
    kick(ball, [15, 0, 0]);
    run(ball, 60, { ...CALM, bodies: [{ x: 3, y: 0, vx: 0, vy: 0 }] });
    expect(ball.vx).toBeLessThan(0);
    const resting = createBall();
    run(resting, 1, { ...CALM, bodies: [{ x: -0.5, y: 0, vx: 8, vy: 0 }] });
    expect(resting.vx).toBeCloseTo(8 * 1.35, 1);
  });

  it('let a high ball pass over their head', () => {
    const ball = createBall(0, 0, 2.2);
    kick(ball, [20, 0, 1]);
    const events = run(ball, 30, { ...CALM, bodies: [{ x: 2, y: 0, vx: 0, vy: 0 }] });
    expect(types(events)).not.toContain('body');
  });
});

describe('sweepCapsule', () => {
  const axis = { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 2 };
  const sweep = (from: [number, number, number], by: [number, number, number]) => {
    const hit = { time: Infinity, nx: 0, ny: 0, nz: 0 };
    return sweepCapsule(...from, ...by, axis, 0.5, hit) ? hit : null;
  };

  it('finds the exact contact at any speed', () => {
    expect(sweep([-10, 0, 1], [1000, 0, 0])).toEqual({ time: 0.0095, nx: -1, ny: 0, nz: 0 });
    expect(sweep([0, 0, 10], [0, 0, -15])?.nz).toBe(1);
  });

  it('ignores misses, late contacts and movement away', () => {
    expect(sweep([-10, 0.6, 1], [1000, 0, 0])).toBeNull();
    expect(sweep([-10, 0, 1], [5, 0, 0])).toBeNull();
    expect(sweep([-0.5, 0, 1], [-5, 0, 0])).toBeNull();
    expect(sweep([-0.4, 0, 1], [5, 0, 0])?.time).toBe(0);
  });
});

describe('random shots', () => {
  it('break no rule and match the recorded hash', () => {
    const report = runRandomShots(1, 500);
    expect(report.failures).toEqual([]);
    expect(Math.min(...Object.values(report.contacts))).toBeGreaterThan(5);
    expect(report.hash).toBe(golden.shots500);
  });

  it('continue identically from a copy made halfway', () => {
    const ball = at30();
    run(ball, 50);
    const saved = JSON.parse(JSON.stringify(ball)) as Ball;
    run(ball, 200);
    run(saved, 200);
    expect(saved).toEqual(ball);
  });
});

function at30(): Ball {
  const ball = createBall(GOAL_LINE - 30, 3);
  kick(ball, [24, -3, 6], [0, -5, dmath.PI * 6]);
  return ball;
}
