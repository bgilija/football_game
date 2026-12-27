import { readFileSync } from 'node:fs';
import {
  BOTS,
  hashMoments,
  measureShots,
  momentSetup,
  playMoment,
  SITUATIONS,
  type BotName,
  type Situation,
} from '@pk/bots';
import {
  bestDistanceOut,
  CONTACT_SECONDS,
  directionError,
  evenAttributes,
  GOAL_LINE,
  hashState,
  Moment,
  saveChance,
  strike,
  strikeKind,
  type Command,
  type MomentEvent,
  type MomentSetup,
  type MomentState,
} from '@pk/core';
import { describe, expect, it } from 'vitest';
import type { Thresholds } from '../../gates/types.ts';
import golden from '../golden.json' with { type: 'json' };

const calm = { pressure: 0, energy: 1, weakFoot: false };
const from = { x: GOAL_LINE - 16, y: 0 };
const noLuck = [0, 0, 0] as const;
const input = { heading: 0, power: 1, cx: 0, cy: 0 };

describe('strike', () => {
  it('follows the formulas of plan section 4.3', () => {
    const hit = strike(from, input, evenAttributes(50), calm, noLuck);
    expect(Math.hypot(...hit.velocity)).toBeCloseTo(27, 6);
    expect((Math.asin(hit.velocity[2] / 27) * 180) / Math.PI).toBeCloseTo(6, 6);
    const elevation = (cy: number): number => {
      const { velocity } = strike(from, { ...input, cy }, evenAttributes(50), calm, noLuck);
      return (Math.asin(velocity[2] / Math.hypot(...velocity)) * 180) / Math.PI;
    };
    expect(elevation(1)).toBeCloseTo(0, 6);
    expect(elevation(-1)).toBeCloseTo(38, 6);
    // The owner asked for a gentler rise near the middle than the straight line of the plan.
    expect(elevation(-0.3)).toBeCloseTo(6 + 32 * 0.3 ** 1.6, 6);
    expect(elevation(-0.3)).toBeLessThan(11);
    expect(directionError(0, calm)).toBeCloseTo(6.6, 6);
    expect(directionError(50, { pressure: 1, energy: 0, weakFoot: true })).toBeCloseTo(
      (6 * 0.5 ** 1.2 + 0.6) * 1.5 * 1.6 * 1.25,
      6,
    );
  });

  it('bends left from the right side of the ball and loses speed off its edge', () => {
    const right = strike(from, { ...input, cx: 0.5 }, evenAttributes(50), calm, noLuck);
    expect(right.spin[2]).toBeCloseTo(10 * 0.5 * 0.75 * 2 * Math.PI, 6);
    const edge = strike(from, { ...input, cx: 0.9 }, evenAttributes(50), calm, noLuck);
    expect(Math.hypot(...edge.velocity)).toBeCloseTo(27 * 0.75, 6);
  });

  it('tells shots from passes', () => {
    expect(strikeKind(from.x, 0, 0)).toBe('shot');
    expect(strikeKind(from.x, 0, 1.2)).toBe('pass');
    expect(strikeKind(from.x, 0, Math.PI)).toBe('pass');
    expect(strikeKind(GOAL_LINE - 36, 0, 0)).toBe('pass');
  });
});

describe('keeper', () => {
  it('follows the save formula and rushes only close attackers', () => {
    expect(saveChance(1, 1)).toBeCloseTo(0.46, 6);
    expect(saveChance(0, 3)).toBeCloseTo(0.92, 4);
    expect(bestDistanceOut(GOAL_LINE - 7, 0, 50)).toBeGreaterThan(3);
    expect(bestDistanceOut(GOAL_LINE - 20, 0, 50)).toBeLessThan(2);
  });
});

function until(moment: Moment, phase: MomentState['phase'], limit = 2000): number {
  let steps = 0;
  while (moment.state.phase !== phase && steps++ < limit) moment.step();
  expect(moment.state.phase).toBe(phase);
  return steps;
}

const open: MomentSetup = momentSetup('oneOnOne', 'avg', 4);

describe('moment', () => {
  it('opens with a still picture of 0.8 s', () => {
    const moment = new Moment(open);
    const before = { ...moment.state.me };
    expect(until(moment, 'live')).toBe(96);
    expect(moment.state.me).toEqual(before);
  });

  it('slows time while aiming, more for a calm player', () => {
    const scale = (composure: number): number => {
      const moment = new Moment({ ...open, attributes: { ...open.attributes, composure } });
      until(moment, 'live');
      moment.step([{ type: 'aim', heading: 0, power: 0.5 }]);
      expect(moment.timeScale).toBeGreaterThan(0.9); // bends gently
      for (let i = 0; i < 12; i++) moment.step();
      return moment.timeScale;
    };
    expect(scale(0)).toBeCloseTo(0.3, 6);
    expect(scale(100)).toBeCloseTo(0.12, 6);
  });

  it('can be cancelled, and strikes the middle when the contact time runs out', () => {
    const moment = new Moment(open);
    until(moment, 'live');
    moment.step([{ type: 'aim', heading: 0, power: 0.7 }]);
    moment.step([{ type: 'cancel' }]);
    expect(moment.state.phase).toBe('live');
    moment.step([{ type: 'aim', heading: 0, power: 0.7 }, { type: 'release' }]);
    expect(moment.state.phase).toBe('contact');
    expect(until(moment, 'flight')).toBe(CONTACT_SECONDS * 120 - 1);
  });

  it('ends after eight seconds without a shot', () => {
    const moment = new Moment({ ...open, opponents: 0 });
    until(moment, 'live');
    moment.step([{ type: 'move', x: -0.3, y: 0 }]);
    until(moment, 'over', 1200);
    expect(moment.state.outcome).toBe('late');
  });

  it('gives the same free kick the same result however long the player waits', () => {
    for (let seed = 0; seed < 40; seed++) {
      const after = (wait: number): unknown => {
        const moment = new Moment(momentSetup('freeKick', 'avg', seed));
        until(moment, 'live');
        for (let i = 0; i < wait; i++) moment.step();
        moment.step([
          { type: 'aim', heading: moment.state.me.facing, power: 0.65 },
          { type: 'release' },
        ]);
        moment.step([{ type: 'contact', cx: 0.4, cy: -0.5 }]);
        until(moment, 'over');
        return [moment.state.outcome, moment.state.ball.y];
      };
      expect(after(317)).toEqual(after(300));
      expect(after(1000)).toEqual(after(300));
    }
  });

  it('always reaches exactly one result', () => {
    for (const kind of ['oneOnOne', 'freeKick', 'penalty'] as const) {
      for (let seed = 0; seed < 150; seed++) {
        const events: MomentEvent[] = [];
        const { state } = playMoment(momentSetup(kind, 'weak', seed), 'weak', (e) =>
          events.push(e),
        );
        expect(state.phase, `${kind} ${seed}`).toBe('over');
        expect(events.filter(({ type }) => type === 'result')).toEqual([
          { type: 'result', outcome: state.outcome },
        ]);
        expect(events.some(({ type }) => type === 'goal')).toBe(state.outcome === 'goal');
      }
    }
  });

  it('survives random commands in any order', () => {
    const all: Command[] = [
      { type: 'move', x: 1, y: 1 },
      { type: 'move', x: 0, y: 0 },
      { type: 'feint', side: 1 },
      { type: 'aim', heading: 2, power: 3 },
      { type: 'cancel' },
      { type: 'release' },
      { type: 'contact', cx: -5, cy: 0.3 },
    ];
    for (let seed = 0; seed < 60; seed++) {
      const moment = new Moment(momentSetup('oneOnOne', 'avg', seed));
      for (let i = 0; i < 2400; i++) {
        moment.step((i * 7 + seed) % 23 === 0 ? [all[(i + seed) % all.length] as Command] : []);
      }
      expect(moment.state.phase).toBe('over');
      expect(() => hashState(moment.state)).not.toThrow();
    }
  });

  it('continues identically from a copy and matches the recorded hash', () => {
    const moment = new Moment(open);
    for (let i = 0; i < 200; i++) moment.step();
    const copy = moment.clone();
    const script = (i: number): Command[] =>
      i === 5 ? [{ type: 'aim', heading: 0.1, power: 0.9 }, { type: 'release' }] : [];
    for (let i = 0; i < 900; i++) {
      moment.step(script(i));
      copy.step(script(i));
    }
    expect(hashState(copy.state)).toBe(hashState(moment.state));
    expect(hashMoments(1, 60)).toBe(golden.moments60);
  });

  it('names pressure as the cause only when it decided the shot', () => {
    let named = 0;
    for (let seed = 0; seed < 300; seed++) {
      const { state } = playMoment(momentSetup('oneOnOne', 'weak', seed), 'weak');
      if (state.cause) {
        named++;
        expect(state.outcome).not.toBe('goal');
      }
    }
    expect(named).toBeGreaterThan(3);
    expect(named).toBeLessThan(100);
  });

  it('makes a keeper who knows the favourite corner better at penalties', () => {
    const goals = (history: readonly (-1 | 0 | 1)[]): number => {
      let count = 0;
      for (let seed = 0; seed < 400; seed++) {
        const moment = new Moment({
          ...momentSetup('penalty', 'avg', seed),
          penaltyHistory: history,
        });
        until(moment, 'live');
        moment.step([{ type: 'aim', heading: 0.26, power: 0.75 }, { type: 'release' }]);
        moment.step([{ type: 'contact', cx: 0, cy: 0.2 }]);
        until(moment, 'over');
        if (moment.state.outcome === 'goal') count++;
      }
      return count;
    };
    expect(goals([1, 1, 1, 1, 1, 1, 1, 1])).toBeLessThan(goals([]) - 20);
  });
});

describe('conversion', () => {
  const thresholds = JSON.parse(readFileSync('gates/thresholds.json', 'utf8')) as Thresholds;
  const cases = Object.keys(BOTS).flatMap((bot) =>
    (Object.keys(SITUATIONS) as Situation[])
      .filter((situation) => situation !== 'shot25m') // its gate is M3
      .map((situation) => [situation, bot as BotName] as const),
  );
  it.each(cases)('%s by %s is near the target', (situation, bot) => {
    const { min = 0, max = 0 } = thresholds[`conversion.${situation}.${bot}.percent`] ?? {};
    const percent = ((measureShots(situation, bot, 1, 400).goal ?? 0) / 400) * 100;
    // A small sample: the gate measures precisely.
    expect(percent).toBeGreaterThan(min - 6);
    expect(percent).toBeLessThan(max + 6);
  });
});
