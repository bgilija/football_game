import { hashMoments, momentSetup, playMoment } from '@pk/bots';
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
  ALL_KINDS,
  isSuccess,
  LIVE_SCALE,
  MEET_RADIUS,
  MEET_SECONDS,
} from '@pk/core';
import { describe, expect, it } from 'vitest';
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
  it('opens with a still picture of 1.2 s', () => {
    const moment = new Moment(open);
    const before = { ...moment.state.me };
    expect(until(moment, 'live')).toBe(144);
    expect(moment.state.me).toEqual(before);
  });

  it('slows time while aiming, more for a calm player', () => {
    const scale = (composure: number): number => {
      const moment = new Moment({ ...open, attributes: { ...open.attributes, composure } });
      until(moment, 'live');
      moment.step([{ type: 'aim', heading: 0, power: 0.5 }]);
      expect(moment.timeScale).toBeGreaterThan(LIVE_SCALE * 0.9); // bends gently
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
    until(moment, 'over', 1200 / LIVE_SCALE);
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

  it.each(ALL_KINDS)('%s always reaches exactly one result', (kind) => {
    for (let seed = 0; seed < 30; seed++) {
      const events: MomentEvent[] = [];
      const { state } = playMoment(momentSetup(kind, 'weak', seed), 'weak', (e) => events.push(e));
      expect(state.phase, `${kind} ${seed}`).toBe('over');
      expect(events.filter(({ type }) => type === 'result')).toEqual([
        { type: 'result', outcome: state.outcome },
      ]);
      const scored = ['goal', 'assist', 'conceded'].includes(state.outcome ?? '');
      expect(events.some(({ type }) => type === 'goal')).toBe(scored);
    }
  });

  it.each(ALL_KINDS.filter((kind) => !['penalty', 'freeKick', 'corner'].includes(kind)))(
    '%s ends by itself and is not won by doing nothing',
    (kind) => {
      let won = 0;
      for (let seed = 0; seed < 25; seed++) {
        const moment = new Moment(momentSetup(kind, 'avg', seed));
        until(moment, 'over', 30 * 120);
        if (moment.state.outcome && isSuccess(moment.state.outcome)) won++;
      }
      // A clearance is sometimes made by a teammate.
      expect(won / 25).toBeLessThan(kind === 'clearance' ? 0.75 : 0.35);
    },
  );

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
    all.push({ type: 'slide', heading: 3 }, { type: 'call' });
    for (let seed = 0; seed < 84; seed++) {
      const kind = ALL_KINDS[seed % ALL_KINDS.length] ?? 'oneOnOne';
      const moment = new Moment(momentSetup(kind, 'avg', seed));
      for (let i = 0; i < 4800; i++) {
        moment.step((i * 7 + seed) % 23 === 0 ? [all[(i + seed) % all.length] as Command] : []);
      }
      if (!moment.setPiece) expect(moment.state.phase, kind).toBe('over');
      expect(() => hashState(moment.state)).not.toThrow();
    }
  });

  it('plays on after the post or a save until somebody has the ball', () => {
    let rebounds = 0;
    for (let seed = 0; seed < 120; seed++) {
      const events: MomentEvent[] = [];
      const { state } = playMoment(momentSetup('oneOnOne', 'avg', seed), 'avg', (e) => {
        events.push(e);
      });
      const hit = events.findIndex(({ type }) => type === 'post' || type === 'save');
      if (hit < 0 || state.rebounds === 0 || state.outcome === 'goal') continue;
      rebounds++;
      // Out of play, in the hands of the keeper, or under the control of an opponent.
      const { ball, keeper, owner, others } = state;
      const out = ball.x > GOAL_LINE || Math.abs(ball.y) > 34;
      const theirs = owner !== null && owner > 0 && others[owner - 1]?.side === 'defence';
      const timeUp = state.liveSteps >= state.until;
      expect(out || keeper.mode === 'hold' || theirs || timeUp, String(seed)).toBe(true);
    }
    expect(rebounds).toBeGreaterThan(5);
  });

  it('calls an attack stopped only when somebody has the ball', () => {
    for (const kind of ['interception', 'track', 'slideTackle'] as const) {
      for (let seed = 0; seed < 60; seed++) {
        const { state } = playMoment(momentSetup(kind, 'avg', seed), 'avg');
        if (state.outcome !== 'won' && state.outcome !== 'stopped') continue;
        const { ball, keeper, owner, others } = state;
        const ours = owner === 0 || (owner !== null && others[owner - 1]?.side === 'defence');
        const gone = Math.abs(ball.y) > 34 || GOAL_LINE - ball.x > 38 || ball.x > GOAL_LINE;
        expect(ours || gone || keeper.mode === 'hold', `${kind} ${seed}`).toBe(true);
      }
    }
  });

  const toCircle = (seed: number, kind: 'volley' | 'header' | 'clearance'): Moment => {
    const moment = new Moment(momentSetup(kind, 'avg', seed));
    until(moment, 'live');
    for (let i = 0; i < 900 && moment.state.phase === 'live'; i++) {
      const place = moment.meetingPlace;
      if (!place) break;
      const { me } = moment.state;
      const away = Math.hypot(place.x - me.x, place.y - me.y);
      const push = away < 0.4 ? 0 : 1 / away;
      moment.step([{ type: 'move', x: (place.x - me.x) * push, y: (place.y - me.y) * push }]);
    }
    return moment;
  };

  it.each(['volley', 'header', 'clearance'] as const)(
    '%s: the ball can be hit from the circle, and only from there',
    (kind) => {
      let met = 0;
      for (let seed = 0; seed < 30; seed++) {
        const moment = toCircle(seed, kind);
        if (moment.state.phase === 'meet') met++;
        const idle = new Moment(momentSetup(kind, 'avg', seed));
        const place = idle.meetingPlace;
        const { me } = idle.state;
        for (let i = 0; i < 900 && idle.state.phase !== 'meet'; i++) idle.step();
        const far = place && Math.hypot(place.x - me.x, place.y - me.y) > MEET_RADIUS + 1.5;
        if (far) expect(idle.state.phase, String(seed)).not.toBe('meet');
      }
      expect(met).toBeGreaterThan(24);
    },
  );

  it('sends a tapped ball away from the side that was hit', () => {
    const hit = (cx: number, cy: number): { vy: number; vz: number } => {
      const moment = toCircle(3, 'volley');
      expect(moment.state.phase).toBe('meet');
      moment.step([{ type: 'contact', cx, cy }]);
      let speed = { vy: 0, vz: 0 };
      for (let i = 0; i < 200 && moment.state.strikes === 0; i++) {
        moment.step([], (event) => {
          if (event.type === 'kick') speed = { ...moment.state.ball };
        });
      }
      return speed;
    };
    expect(hit(0.7, 0).vy).toBeGreaterThan(hit(-0.7, 0).vy + 5);
    expect(hit(0, 0.8).vz).toBeLessThan(-1);
    expect(hit(0, -0.6).vz).toBeGreaterThan(4);
  });

  it('lets the ball pass when nobody taps it', () => {
    const moment = toCircle(3, 'header');
    expect(moment.state.phase).toBe('meet');
    expect(until(moment, 'live')).toBeLessThanOrEqual(MEET_SECONDS * 120);
    expect(moment.state.verdict).toBe('missed');
    until(moment, 'over', 4000);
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
    expect(hashMoments(1, 63)).toBe(golden.moments);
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
