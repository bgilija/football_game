import { matchSetup, playMatch, simulateLeagues, simulateMatch } from '@pk/bots';
import {
  ALL_KINDS,
  clockOf,
  countMoments,
  createSquad,
  expectedGoals,
  hashState,
  KIND_VALUE,
  KINDS_OF_POSITION,
  Match,
  MEAN_XG,
  PLAYABLE_POSITIONS,
  ratingChange,
  Rng,
  worthOf,
  type MatchEvent,
  type MatchState,
  type MomentSummary,
} from '@pk/core';
import { cuesFor, languages, matchSeconds } from '@pk/ui';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import golden from '../golden.json' with { type: 'json' };

const squads = (seed: number, difference = 0) => {
  const rng = Rng.fromSeed(seed);
  return [
    createSquad(60 + difference, rng.fork('home')),
    createSquad(60, rng.fork('away')),
  ] as const;
};

/** Plays a match in which every moment ends as told. */
function withOutcomes(match: Match, outcome: (match: Match) => Partial<MomentSummary>): MatchState {
  while (match.state.stage !== 'over') {
    const { request } = match.state;
    if (request) {
      match.resolve({ kind: request.kind, outcome: 'late', foulAt: null, ...outcome(match) });
    } else match.advance();
  }
  return match.state;
}

describe('simulation', () => {
  it('follows the formula of plan section 7.1', () => {
    expect(expectedGoals(0)).toEqual([1.32 * 1.13, 1.32 * 0.9]);
    const [home, away] = expectedGoals(10);
    expect(home / expectedGoals(0)[0]).toBeCloseTo(Math.exp(0.3), 10);
    expect(away / expectedGoals(0)[1]).toBeCloseTo(Math.exp(-0.3), 10);
    expect(MEAN_XG).toBeGreaterThan(0.06);
    expect(MEAN_XG).toBeLessThan(0.2);
  });

  it('gives leagues with real proportions', () => {
    // A small sample. The gate measures 300 seasons against the exact limits.
    const { matches, goals, draws, homeWins, seasons, championPoints } = simulateLeagues(1, 20);
    expect(goals / matches).toBeGreaterThan(2.65);
    expect(goals / matches).toBeLessThan(2.95);
    expect(draws / matches).toBeGreaterThan(0.21);
    expect(draws / matches).toBeLessThan(0.25);
    expect(homeWins / matches).toBeGreaterThan(0.43);
    expect(homeWins / matches).toBeLessThan(0.465);
    expect(championPoints / seasons).toBeGreaterThan(76);
    expect(championPoints / seasons).toBeLessThan(90);
  });

  it('keeps score, teams and events consistent in every match', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.integer({ min: -25, max: 25 }),
        (seed, d) => {
          const [home, away] = squads(seed, d);
          const { state } = simulateMatch(seed, home, away);
          for (const side of [0, 1] as const) {
            const team = state.teams[side];
            const goals = state.events.filter(
              (event) => event.type === 'goal' && event.side === side,
            );
            expect(goals).toHaveLength(state.score[side]);
            expect(team.on.length + team.sentOff.length).toBe(11);
            expect(new Set([...team.on, ...team.bench, ...team.sentOff]).size).toBe(
              team.on.length + team.bench.length + team.sentOff.length,
            );
            expect(team.substitutions).toBeLessThanOrEqual(5);
            expect(team.stats.onTarget).toBeLessThanOrEqual(team.stats.shots);
            expect(team.stats.onTarget).toBeGreaterThanOrEqual(state.score[side]);
            for (const number of team.sentOff) expect(team.on).not.toContain(number);
          }
          const possession = state.teams[0].stats.possession + state.teams[1].stats.possession;
          expect(possession).toBe(state.tick);
          const ticks = state.events.map(({ tick }) => tick);
          expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
        },
      ),
      { numRuns: 150 },
    );
  });

  it('has cards and changes about as often as real matches', () => {
    let yellows = 0;
    let reds = 0;
    let changes = 0;
    for (let seed = 0; seed < 400; seed++) {
      const [home, away] = squads(seed);
      for (const { type } of simulateMatch(seed, home, away).state.events) {
        if (type === 'yellow') yellows++;
        if (type === 'red' || type === 'secondYellow') reds++;
        if (type === 'substitution') changes++;
      }
    }
    expect(yellows / 400).toBeGreaterThan(2.8);
    expect(yellows / 400).toBeLessThan(4.4);
    expect(reds / 400).toBeGreaterThan(0.08);
    expect(reds / 400).toBeLessThan(0.4);
    expect(changes / 400).toBeGreaterThan(6);
    expect(changes / 400).toBeLessThanOrEqual(10);
  });

  it('shows added time like a stadium clock', () => {
    const stoppage = [2, 4] as const;
    expect(clockOf(45, stoppage)).toEqual({ minute: 45, added: 0 });
    expect(clockOf(47, stoppage)).toEqual({ minute: 45, added: 2 });
    expect(clockOf(48, stoppage)).toEqual({ minute: 46, added: 0 });
    expect(clockOf(92, stoppage)).toEqual({ minute: 90, added: 0 });
    expect(clockOf(96, stoppage)).toEqual({ minute: 90, added: 4 });
  });
});

describe('the played person', () => {
  it('gets the number of moments from plan section 7.2', () => {
    const rng = Rng.fromSeed(4);
    const mean = (form: number, trust: number, share = 1): number => {
      let sum = 0;
      for (let i = 0; i < 2000; i++) {
        const count = countMoments(form, trust, share, rng);
        expect(count).toBeGreaterThanOrEqual(share === 1 ? 3 : 1);
        expect(count).toBeLessThanOrEqual(9);
        sum += count;
      }
      return sum / 2000;
    };
    expect(mean(0, 0)).toBeCloseTo(4, 0);
    expect(mean(0.6, 0.6)).toBeCloseTo(6.4, 0);
    expect(mean(1, 1)).toBeCloseTo(8, 0);
    expect(mean(0.6, 0.6, 0.3)).toBeCloseTo(1.9, 0);
  });

  it.each(PLAYABLE_POSITIONS)(
    '%s: moments fit the position and never repeat at once',
    (position) => {
      for (let seed = 0; seed < 60; seed++) {
        const { state } = new Match(matchSetup('avg', position, seed));
        const plan = state.me?.plan ?? [];
        plan.forEach(({ kind, tick }, i) => {
          expect(KINDS_OF_POSITION[position]).toHaveProperty(kind);
          expect(kind).not.toBe(plan[i - 1]?.kind);
          expect(tick).toBeGreaterThan(plan[i - 1]?.tick ?? 0);
        });
      }
    },
  );

  it('is paid for goals and good passes, and not only when they end in the net', () => {
    expect(ratingChange('edgeShot', 'goal')).toBeGreaterThan(0.8);
    expect(ratingChange('finalPass', 'chance')).toBeGreaterThan(0);
    expect(ratingChange('penalty', 'saved')).toBeLessThan(ratingChange('freeKick', 'saved'));
    expect(ratingChange('track', 'conceded')).toBeLessThan(-0.4);
    expect(worthOf('assist')).toBeLessThan(worthOf('goal'));
    for (const { goals, conceded, expected } of ALL_KINDS.map((kind) => KIND_VALUE[kind])) {
      expect(goals + conceded).toBeLessThan(1);
      expect(expected).toBeGreaterThan(0);
    }
  });

  it('ends with a better rating when he plays better, always from 1 to 10', () => {
    const rating = (seed: number, outcome: MomentSummary['outcome']): number =>
      withOutcomes(new Match(matchSetup('avg', 'striker', seed)), () => ({ outcome })).me?.rating ??
      0;
    for (let seed = 0; seed < 25; seed++) {
      const [good, poor] = [rating(seed, 'goal'), rating(seed, 'intercepted')];
      expect(good).toBeGreaterThan(poor + 2);
      expect(good).toBeLessThanOrEqual(10);
      expect(poor).toBeGreaterThanOrEqual(1);
    }
  });

  it('counts his goals and assists in the score', () => {
    const match = new Match(matchSetup('avg', 'striker', 12));
    const side = match.setup.me?.side ?? 0;
    const { me, score, events } = withOutcomes(match, ({ state }) => ({
      outcome: (state.me?.moments ?? 0) % 2 === 0 ? 'goal' : 'assist',
    }));
    expect(me?.goals).toBeGreaterThan(0);
    expect(me?.assists).toBeGreaterThan(0);
    expect(score[side]).toBeGreaterThanOrEqual((me?.goals ?? 0) + (me?.assists ?? 0));
    const mine = events.filter((e) => e.type === 'goal' && e.side === side && e.scorer === 9);
    expect(mine).toHaveLength(me?.goals ?? -1);
  });

  it('is booked and sent off for fouls, and then the match goes on without him', () => {
    let sentOff = 0;
    for (let seed = 0; seed < 60; seed++) {
      const match = new Match(matchSetup('avg', 'centreBack', seed));
      const side = match.setup.me?.side ?? 0;
      const state = withOutcomes(match, () => ({
        outcome: 'foul',
        foulAt: { distance: 25, side: 3 },
      }));
      expect(state.stage).toBe('over');
      if (!state.teams[side].sentOff.includes(4)) continue;
      sentOff++;
      expect(state.me?.onPitch).toBe(false);
      expect(state.me?.plan).toEqual([]);
      expect(state.teams[side].on).toHaveLength(11 - state.teams[side].sentOff.length);
      const card = state.events.findIndex(
        (e) => (e.type === 'red' || e.type === 'secondYellow') && e.side === side && e.player === 4,
      );
      expect(state.events.slice(card).some(({ type }) => type === 'moment')).toBe(false);
    }
    expect(sentOff).toBeGreaterThan(20);
  });

  it('takes the penalty after a foul in the box as an extra moment', () => {
    const match = new Match(matchSetup('avg', 'winger', 3));
    while (!match.state.request) match.advance();
    const { kind } = match.state.request;
    const planned = match.state.me?.plan.length;
    match.resolve({ kind, outcome: 'fouled', foulAt: { distance: 9, side: 4 } });
    expect(match.state.request?.kind).toBe('penalty');
    expect(match.state.me?.plan).toHaveLength(planned ?? 0);
    expect(() => match.advance()).toThrow();
    const before = match.state.score[match.setup.me?.side ?? 0];
    match.resolve({ kind: 'penalty', outcome: 'goal', foulAt: null });
    expect(match.state.score[match.setup.me?.side ?? 0]).toBe(before + 1);
  });

  it('never gets more than nine moments, however many fouls he wins', () => {
    for (let seed = 0; seed < 40; seed++) {
      const { me } = withOutcomes(new Match(matchSetup('avg', 'striker', seed)), () => ({
        outcome: 'fouled',
        foulAt: { distance: 10, side: 0 },
      }));
      expect(me?.moments).toBeLessThanOrEqual(9);
    }
  });

  it('comes on from the bench and is taken off when he plays badly', () => {
    let off = 0;
    for (let seed = 0; seed < 60; seed++) {
      const bench = new Match(matchSetup('avg', 'striker', seed, { bench: true }));
      const side = bench.setup.me?.side ?? 0;
      const { me, teams } = withOutcomes(bench, () => ({ outcome: 'wide' }));
      expect(me?.played).toBeGreaterThan(10);
      expect(me?.played).toBeLessThan(50);
      expect(me?.moments).toBeGreaterThanOrEqual(1);
      expect(teams[side].on).toContain(19);
      const poor = new Match(matchSetup('avg', 'striker', seed));
      if (!withOutcomes(poor, () => ({ outcome: 'intercepted' })).me?.onPitch) off++;
    }
    expect(off).toBeGreaterThan(8);
  });

  it('gets tired, more without stamina, and the coming moment knows it in advance', () => {
    const setup = matchSetup('avg', 'midfielder', 21);
    const { me: person } = setup;
    if (!person) throw new Error('nobody plays');
    const energy = (stamina: number): number => {
      const me = { ...person, attributes: { ...person.attributes, stamina } };
      const played = new Match({ ...setup, me });
      return withOutcomes(played, () => ({ outcome: 'completed' })).me?.energy ?? NaN;
    };
    expect(energy(20)).toBeLessThan(energy(90) - 0.1);
    const match = new Match(setup);
    const over = (): boolean => match.state.stage === 'over';
    let compared = 0;
    for (let next = match.upcoming; next && !over(); next = match.upcoming) {
      const early = match.momentSetup(next);
      while (!match.state.request && !over()) match.advance();
      if (!match.state.request) break;
      expect(match.momentSetup(match.state.request)).toEqual(early);
      compared++;
      match.resolve({ kind: next.kind, outcome: 'late', foulAt: null });
    }
    expect(compared).toBeGreaterThan(2);
  });
});

describe('a whole match', () => {
  it('continues identically from a saved state and matches the recorded hash', () => {
    const setup = matchSetup('avg', 'winger', 77);
    const { match, summaries } = playMatch(setup, 'avg', false);
    const ends = [...summaries];
    let saved = new Match(setup);
    while (saved.state.stage !== 'over') {
      // Written and read after every minute, as a save file would be.
      saved = new Match(setup, JSON.parse(JSON.stringify(saved.state)) as MatchState);
      const end = saved.state.request ? ends.shift() : undefined;
      if (end) saved.resolve(end);
      else saved.advance();
    }
    expect(hashState(saved.state)).toBe(hashState(match.state));
    expect(hashState(match.state)).toBe(golden.match);
  });

  it('lasts between two and a half and four minutes for a bot', () => {
    let seconds = 0;
    for (let seed = 0; seed < 20; seed++) {
      const { match, momentSeconds } = playMatch(matchSetup('avg', 'striker', seed), 'avg', false);
      seconds += matchSeconds(match.state.events, momentSeconds) / 20;
    }
    expect(seconds).toBeGreaterThan(150);
    expect(seconds).toBeLessThan(240);
  });

  it('fills every placeholder of the messages in both languages', () => {
    const names = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
    const { en, sr } = languages;
    for (const key of Object.keys(en.messages) as (keyof typeof en.messages)[]) {
      expect(new Set(names(sr.messages[key])), key).toEqual(new Set(names(en.messages[key])));
    }
  });
});

describe('sounds of a match', () => {
  const goal = (side: 0 | 1): MatchEvent => ({
    tick: 30,
    type: 'goal',
    side,
    scorer: 9,
    assist: null,
    penalty: false,
  });
  const end: MatchEvent = { tick: 93, type: 'fulltime' };

  it('are joy for the own team, a groan for the other one, and a whistle at the end', () => {
    expect(cuesFor([goal(0)], 0)).toEqual(['goal']);
    expect(cuesFor([goal(0)], 1)).toEqual(['against']);
    expect(cuesFor([goal(1), end], 1)).toEqual(['goal', 'fulltime']);
    expect(cuesFor([{ tick: 46, type: 'halftime' }], 0)).toEqual([]);
  });

  it('do not repeat what the pitch has already played', () => {
    expect(cuesFor([goal(0)], 0, 'goal')).toEqual([]);
    expect(cuesFor([goal(0)], 0, 'assist')).toEqual([]);
    expect(cuesFor([goal(1), end], 0, 'conceded')).toEqual(['fulltime']);
    // A teammate scores after a good pass: that is news.
    expect(cuesFor([goal(0)], 0, 'completed')).toEqual(['goal']);
  });
});
