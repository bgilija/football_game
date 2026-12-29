import { readFileSync } from 'node:fs';
import {
  BOTS,
  AI_SCENARIOS,
  CALM,
  generateMoment,
  measureScenario,
  SOLVER,
  successRate,
  type ScenarioName,
  measureShots,
  momentSetup,
  SITUATIONS,
  type BotName,
  type Situation,
} from '@pk/bots';
import {
  Moment,
  ALL_KINDS,
  LIVE_SCALE,
  offsideLine,
  passChance,
  createPlayer,
  threatAt,
  THREAT,
  loftedKick,
  createBall,
  kick,
  stepBall,
} from '@pk/core';
import type { MomentState } from '@pk/core';
import { describe, expect, it } from 'vitest';
import type { Thresholds } from '../../gates/types.ts';

const thresholds = JSON.parse(readFileSync('gates/thresholds.json', 'utf8')) as Thresholds;

function until(moment: Moment, phase: MomentState['phase'], limit = 2000): number {
  let steps = 0;
  while (moment.state.phase !== phase && steps++ < limit) moment.step();
  expect(moment.state.phase).toBe(phase);
  return steps;
}

describe('conversion', () => {
  const cases = Object.keys(BOTS).flatMap((bot) =>
    (Object.keys(SITUATIONS) as Situation[]).map(
      (situation) => [situation, bot as BotName] as const,
    ),
  );
  it.each(cases)('%s by %s is near the target', (situation, bot) => {
    const { min = 0, max = 0 } = thresholds[`conversion.${situation}.${bot}.percent`] ?? {};
    const percent = ((measureShots(situation, bot, 1, 400).goal ?? 0) / 400) * 100;
    // A small sample: the gate measures precisely.
    expect(percent).toBeGreaterThan(min - 6);
    expect(percent).toBeLessThan(max + 6);
  });
});

describe('team play', () => {
  const man = (id: number, side: 'attack' | 'defence', x: number, y: number) =>
    createPlayer(id, side, 'midfielder', 60, x, y);

  it('knows where the threat is', () => {
    expect(THREAT).toHaveLength(12);
    expect(THREAT[0]).toHaveLength(8);
    expect(threatAt(45, 0)).toBeGreaterThan(threatAt(30, 0) * 2);
    expect(threatAt(45, 0)).toBeGreaterThan(threatAt(45, 25));
    expect(threatAt(30, 12)).toBeCloseTo(threatAt(30, -12), 10);
  });

  it('rates a pass by who can reach it', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 15, y: 0 };
    expect(passChance(from, to, [])).toBe(1);
    expect(passChance(from, to, [man(1, 'defence', 8, 0.5)])).toBeLessThan(0.1);
    expect(passChance(from, to, [man(1, 'defence', 8, 9)])).toBeGreaterThan(0.9);
  });

  it('counts the keeper for the offside line', () => {
    const defenders = [man(1, 'defence', 30, 0), man(2, 'defence', 34, 5)];
    expect(offsideLine(defenders, 51)).toBe(34);
    expect(offsideLine(defenders, 20)).toBe(30);
  });

  it('drops a high ball where it was meant to', () => {
    for (const metres of [12, 20, 30, 38]) {
      const ball = createBall();
      kick(ball, loftedKick({ x: 0, y: 0 }, { x: metres, y: 0 }, 1, 0.55));
      while (ball.vz > 0 || ball.z > 1) stepBall(ball, CALM);
      expect(Math.abs(ball.x - metres)).toBeLessThan(1.2);
    }
  });

  it('whistles for offside', () => {
    let offside = 0;
    for (let seed = 0; seed < 60; seed++) {
      const moment = new Moment(momentSetup('beatOffside', 'avg', seed));
      until(moment, 'live');
      // Walks behind the line and only then asks for the ball.
      for (let i = 0; i < 960 / LIVE_SCALE && moment.state.phase !== 'over'; i++) {
        const beyond = moment.state.me.x > (moment.offsideX ?? 0) + 1;
        moment.step(
          beyond
            ? [{ type: 'move', x: 0, y: 0 }, { type: 'call' }]
            : [{ type: 'move', x: 0.15, y: 0 }],
        );
      }
      if (moment.state.outcome === 'offside') offside++;
    }
    expect(offside).toBeGreaterThan(5);
  });

  it('punishes a slide from behind with a foul', () => {
    let fouls = 0;
    for (let seed = 0; seed < 80; seed++) {
      const moment = new Moment(momentSetup('slideTackle', 'avg', seed));
      until(moment, 'live');
      const { me, others } = moment.state;
      const runner = others[0];
      if (!runner) throw new Error('no runner');
      const speed = Math.hypot(runner.vx, runner.vy);
      me.x = runner.x - (runner.vx / speed) * 1;
      me.y = runner.y - (runner.vy / speed) * 1;
      moment.step([{ type: 'slide', heading: Math.atan2(runner.vy, runner.vx) }]);
      until(moment, 'over', 1400);
      if (moment.state.outcome === 'foul') fouls++;
    }
    expect(fouls).toBeGreaterThan(20);
  });

  it('lets him slide for a loose ball in attack, but not with the ball', () => {
    let won = 0;
    for (let seed = 0; seed < 40; seed++) {
      const moment = new Moment({ ...momentSetup('oneOnOne', 'avg', seed), opponents: 0 });
      until(moment, 'live');
      const { state } = moment;
      expect(moment.canSlide).toBe(false);
      moment.step([{ type: 'slide', heading: 0 }]);
      expect(state.me.sliding).toBe(0);
      // The ball lies a slide away.
      state.owner = null;
      Object.assign(state.ball, { x: state.me.x + 4.5, y: state.me.y, vx: 0, vy: 0 });
      expect(moment.canSlide).toBe(true);
      moment.step([{ type: 'slide', heading: 0 }]);
      expect(moment.canSlide).toBe(false);
      for (let i = 0; i < 100 && state.owner !== 0; i++) moment.step();
      if (state.owner === 0) won++;
    }
    expect(won).toBeGreaterThan(25);
  });

  it.each(Object.keys(AI_SCENARIOS) as ScenarioName[])('%s, plan section 6.2', (name) => {
    const { min = 100 } = thresholds[`ai.${name}.percent`] ?? {};
    // The gate uses 200 other seeds and the exact limit.
    expect(measureScenario(name, 1, 60)).toBeGreaterThanOrEqual(min - 5);
  });

  it.each(ALL_KINDS)('only offers a %s that this player can solve', (kind) => {
    const seed = 300 + ALL_KINDS.indexOf(kind);
    const { setup, variation } = generateMoment(momentSetup(kind, 'weak', seed));
    const { successes } = successRate(setup, SOLVER, variation, 60, 9, 40_000);
    expect(successes).toBe(9); // 15% of 60
  });
});
