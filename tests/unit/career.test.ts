import { CAREER_BOTS, copyCareer, findFault, liveWeek, playMoment, startCareer } from '@pk/bots';
import { WORLD, WORLD_COUNTRIES } from '@pk/content/world';
import {
  abilityOf,
  ATTRIBUTE_NAMES,
  BAR_Z,
  BEST_TRAINING,
  Career,
  changeAbility,
  createCareer,
  createWorld,
  DRILL_INFO,
  drillQuality,
  DRILLS,
  drillSetup,
  evenAttributes,
  hashState,
  Match,
  Moment,
  negotiate,
  type Offer,
  PLAYABLE_POSITIONS,
  POST_Y,
  readSave,
  SAVE_VERSION,
  scoreOf,
  squadAt,
  START_ABILITY,
  targetQuality,
  type Terms,
  topScorers,
  trainingValue,
  usualTerms,
  wageFor,
  withMe,
  World,
  WORST_TRAINING,
} from '@pk/core';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import golden from '../golden.json' with { type: 'json' };

const serbia = WORLD_COUNTRIES.findIndex(({ code }) => code === 'RS');
const PERSON = { name: null, nation: serbia, position: 'striker', foot: 'right' } as const;

function begin(club: number, seed = 5): Career {
  const world = createWorld(WORLD, seed, 2026);
  while (world.phase(world.homeOf(club).country) !== 0) world.advance();
  return new Career(world, createCareer(world, PERSON, club));
}

const home = WORLD.countries[serbia]?.leagues[1]?.at(-1) ?? 0;

/** Lets weeks pass without playing. */
function pass(career: Career, weeks: number): void {
  for (let i = 0; i < weeks && !career.decision; i++) career.advance();
}

describe('growth', () => {
  it.each(PLAYABLE_POSITIONS)(
    'changes the ability of a %s by exactly what was asked',
    (position) => {
      fc.assert(
        fc.property(
          fc.integer({ min: 30, max: 80 }),
          fc.double({ min: -0.5, max: 0.5, noNaN: true }),
          fc.constantFrom(null, ...DRILLS),
          (level, change, focus) => {
            const before = evenAttributes(level);
            const after = changeAbility(before, position, change, focus);
            const moved = abilityOf(after, position) - abilityOf(before, position);
            expect(moved).toBeCloseTo(change, 2);
          },
        ),
      );
    },
  );

  it('helps what is trained, and takes the legs first', () => {
    const before = evenAttributes(60);
    const trained = changeAbility(before, 'striker', 1, 'slalom');
    expect(trained.dribbling - 60).toBeGreaterThan(2 * (trained.technique - 60));
    const older = changeAbility(before, 'striker', -1, null);
    expect(60 - older.pace).toBeGreaterThan(3 * (60 - older.vision));
  });
});

describe('contracts', () => {
  it('pays the wages of the plan', () => {
    for (const [reputation, wage] of [
      [5, 216],
      [35, 1931],
      [65, 17251],
      [95, 154143],
    ] as const) {
      const paid = wageFor(reputation, 'rotation', 60, 60);
      expect(paid / wage).toBeGreaterThan(0.97);
      expect(paid / wage).toBeLessThan(1.03);
    }
  });

  const offer = (limit: number): Offer => ({
    id: 1,
    kind: 'transfer',
    club: 3,
    terms: usualTerms(60, 'rotation', 60, 60, 22, 3),
    fee: 0,
    expires: 9,
    rounds: 3,
    limit,
    refused: false,
    answer: null,
  });

  it('never lets talks go on for more than three rounds or get out of hand', () => {
    const wishes = fc.array(
      fc.record({
        wage: fc.double({ min: 0.5, max: 5, noNaN: true }),
        bonus: fc.double({ min: 0, max: 9, noNaN: true }),
        years: fc.integer({ min: 1, max: 5 }),
        status: fc.constantFrom('youth', 'reserve', 'rotation', 'starter', 'star'),
        clause: fc.double({ min: 0.1, max: 3, noNaN: true }),
      }),
      { minLength: 1, maxLength: 6 },
    );
    fc.assert(
      fc.property(wishes, fc.double({ min: 1, max: 1.3, noNaN: true }), (list, limit) => {
        const talks = offer(limit);
        const first = talks.terms;
        for (const wish of list) {
          const before = talks.rounds;
          negotiate(talks, {
            wage: first.wage * wish.wage,
            goalBonus: first.goalBonus * wish.bonus,
            years: wish.years,
            status: wish.status,
            releaseClause: first.releaseClause * wish.clause,
          } satisfies Terms);
          expect(talks.rounds).toBe(before === 0 ? 0 : Math.min(before - 1, talks.rounds));
        }
        expect(talks.rounds).toBeGreaterThanOrEqual(0);
        expect(talks.terms.wage).toBeLessThan(first.wage * 2.5);
      }),
    );
  });

  it('accepts a small wish and answers a large one with less', () => {
    const small = offer(1.2);
    const wage = small.terms.wage * 1.1;
    negotiate(small, { ...small.terms, wage });
    expect(small).toMatchObject({ answer: 'accepted', rounds: 2, terms: { wage } });
    const large = offer(1.2);
    const { terms } = large;
    negotiate(large, { ...terms, wage: terms.wage * 1.7 });
    expect(large.answer).toBe('counter');
    expect(large.terms.wage).toBeGreaterThan(terms.wage);
    expect(large.terms.wage).toBeLessThan(terms.wage * 1.3);
  });

  it('always leaves somebody without a club a choice', () => {
    const career = begin(home);
    while (!career.decision) career.advance();
    while (career.decision === 'injury') {
      career.recover('calm');
      while (!career.decision) career.advance();
    }
    const { state } = career;
    expect(career.decision).toBe('contract');
    expect(state.offers.length).toBeGreaterThanOrEqual(2);
    expect(() => career.advance()).toThrow();
    for (const { id } of [...state.offers]) career.decline(id);
    expect(state.offers).toHaveLength(1);
    const [last] = state.offers;
    career.accept(last?.id ?? 0);
    expect(career.club).toBe(last?.club);
    expect(career.decision).toBeNull();
    pass(career, 10);
    expect(findFault(career)).toBeNull();
  });
});

describe('selection', () => {
  it('keeps squads whole with him in them', () => {
    const career = begin(home);
    for (const position of PLAYABLE_POSITIONS) {
      for (const role of ['start', 'bench'] as const) {
        const squad = withMe(
          squadAt(career.world, home),
          { number: 29, position, skill: 50 },
          role,
        );
        expect(squad).toHaveLength(18);
        expect(new Set(squad.map(({ number }) => number)).size).toBe(18);
        expect(squad.filter((each) => each.position === 'keeper')).toHaveLength(2);
        const place = squad.findIndex(({ number }) => number === 29);
        expect(place < 11).toBe(role === 'start');
      }
    }
  });

  it('lets a boy play for the youth side, and a good one for the first team', () => {
    const career = begin(home);
    const [first] = career.engagements();
    expect(first).toMatchObject({ team: 'youth', role: 'start' });
    career.state.attributes = evenAttributes(80);
    expect(['starter', 'star']).toContain(career.status);
    // The coach may still rest him, but not often.
    let senior = 0;
    for (let week = 0; week < 12; week++) {
      for (const { team, role } of career.engagements()) {
        if (team === 'club' && role === 'start') senior++;
      }
      career.advance();
      if (career.decision === 'injury') career.recover('calm');
    }
    expect(senior).toBeGreaterThan(5);
  });

  it('gives the match engine a setup that it can play', () => {
    const career = begin(home);
    const [engagement] = career.engagements();
    if (!engagement) throw new Error('no match');
    const setup = career.matchSetup(engagement);
    expect(new Match(setup).state.me?.onPitch).toBe(true);
    expect(setup.me?.side).toBe(career.sideIn(engagement));
  });
});

describe('a career', () => {
  it('trains once a week and pays for it with energy', () => {
    const career = begin(home);
    expect(career.trainingValue).toBe(WORST_TRAINING);
    career.train('targets', 1.2);
    career.train('slalom', 1.3);
    expect(career.trainingValue).toBe(1.2);
    expect(career.state.energy).toBe(92);
    career.advance();
    expect(career.canTrain).toBe(true);
    // What was mastered may be left to routine.
    expect(career.trainingValue).toBe(0.9);
    career.trainByRoutine('slalom');
    expect(career.canTrain).toBe(true);
    career.trainByRoutine('targets');
    expect(career.canTrain).toBe(false);
  });

  it('starts as the plan says and grows faster with better training', () => {
    const lazy = begin(home);
    expect(lazy.ability).toBeGreaterThan(START_ABILITY - 1);
    expect(lazy.ability).toBeLessThan(START_ABILITY + 1);
    expect(lazy.age).toBe(16);
    const busy = copyCareer(lazy);
    for (let week = 0; week < 30; week++) {
      busy.train('targets', BEST_TRAINING);
      for (const career of [lazy, busy]) {
        career.advance();
        if (career.decision === 'injury') career.recover('calm');
        career.state.energy = 100;
      }
    }
    expect(busy.ability).toBeGreaterThan(lazy.ability + 1);
  });

  it('comes back earlier from an injury when he takes the risk', () => {
    const career = begin(home);
    career.state.injury = { kind: 'ankle', weeks: 5, total: 5, plan: null };
    expect(career.decision).toBe('injury');
    expect(career.engagements()[0]).toMatchObject({ role: 'out', reason: 'injury' });
    career.recover('early');
    expect(career.state.injury.weeks).toBe(3);
    pass(career, 3);
    expect(career.state.injury).toBeNull();
    expect(career.state.fragile).toBeGreaterThan(0);
  });

  it('plays for the country when he is good enough, and the result counts', () => {
    const career = begin(home);
    const { state, world } = career;
    state.attributes = evenAttributes(85);
    let played = 0;
    for (let week = 0; week < 104; week++) {
      for (let i = 0; i < 5; i++) {
        const [next] = career.engagements();
        if (!next) break;
        if (next.team === 'nation') {
          played++;
          expect([next.appointment.home, next.appointment.away]).toContain(serbia);
          career.finish(next, career.tieOf(next, [3, 1]), null);
          expect(world.state.played[next.appointment.key]?.slice(0, 2)).toEqual([3, 1]);
        } else career.simulate(next, 1);
        if (career.decision === 'injury') state.injury = null;
      }
      if (career.decision === 'contract') career.accept(state.offers[0]?.id ?? 0);
      career.advance();
      if (career.decision === 'injury') state.injury = null;
    }
    expect(played).toBeGreaterThanOrEqual(4);
  });

  it('counts his goals among the scorers of the league', () => {
    const career = begin(home);
    pass(career, 20);
    const { country, level } = career.world.homeOf(career.club);
    const goals = career.world.table(country, level).find(({ club }) => club === career.club);
    const me = { club: career.club, goals: goals?.scored ?? 0 };
    const list = topScorers(career.world, country, level, me, 500);
    expect(list.find(({ number }) => number === null)?.goals).toBe(me.goals);
    // Nothing is left for the others of his club then.
    const others = list.filter(({ club, number }) => club === me.club && number !== null);
    expect(others.every((each) => each.goals === 0)).toBe(true);
  });

  it('ends with a score', () => {
    const career = begin(home);
    pass(career, 30);
    career.retire();
    expect(career.state.retired?.score).toBe(scoreOf(career.state));
    expect(() => career.advance()).toThrow();
  });

  it('lives without faults, and the same again from a copy', () => {
    const career = startCareer(WORLD, 21, serbia);
    for (let week = 0; week < 100; week++) liveWeek(career, CAREER_BOTS.avg);
    const copy = copyCareer(career);
    for (const each of [career, copy]) {
      for (let week = 0; week < 60; week++) {
        liveWeek(each, CAREER_BOTS.avg);
        expect(findFault(each)).toBeNull();
      }
    }
    expect(hashState(copy.state)).toBe(hashState(career.state));
    expect(hashState(career.state)).toBe(golden.career);
  });
});

describe('old saves', () => {
  it('become careers', () => {
    const world = createWorld(WORLD, 8, 2026);
    world.state.club = home;
    for (let week = 0; week < 20; week++) world.advance();
    const game = JSON.parse(
      JSON.stringify({ world: world.state, position: 'winger', match: null, ratings: [6.5] }),
    ) as object;
    const text = JSON.stringify({ saveVersion: 1, savedAt: 5, hash: hashState(game), game });
    const loaded = readSave(text);
    if (!loaded.ok) throw new Error(loaded.problem);
    expect(SAVE_VERSION).toBe(4);
    const career = new Career(new World(WORLD, loaded.game.world), loaded.game.career);
    expect(career.club).toBe(home);
    expect(career.age).toBe(22);
    expect(career.ability - world.strength(home)).toBeCloseTo(3, 0);
    pass(career, 60);
    expect(findFault(career)).toBeNull();
  });
});

describe('exercises', () => {
  it('asks for half of the goal first and then for two different quarters', () => {
    const person = { attributes: evenAttributes(50), foot: 'right' } as const;
    for (let seed = 0; seed < 30; seed++) {
      const marks = [0, 1, 2].map((round) => {
        const moment = new Moment(drillSetup('targets', round, seed, person, 50));
        const mark = moment.state.course?.marks[0];
        if (!mark) throw new Error('no target');
        return mark;
      });
      const areas = marks.map(({ halfY = 0, halfZ = 0 }) => halfY * halfZ * 4);
      expect(areas[0]).toBeCloseTo(POST_Y * BAR_Z, 5);
      expect(areas[1]).toBeCloseTo((POST_Y * BAR_Z) / 2, 5);
      expect(`${marks[1]?.y} ${marks[1]?.z}`).not.toBe(`${marks[2]?.y} ${marks[2]?.z}`);
      for (const mark of marks) {
        const post = Math.sign(mark.y) * (POST_Y - 0.3);
        expect(targetQuality(mark, post, mark.z)).toBeGreaterThan(0.9);
        expect(targetQuality(mark, mark.y, mark.z)).toBeGreaterThanOrEqual(0.75);
        expect(targetQuality(mark, -mark.y, mark.z)).toBeLessThan(0.4);
      }
    }
  });

  it.each(DRILLS)('%s rewards a good player and can be done well', (drill) => {
    const average = (bot: 'weak' | 'top', level: number): number => {
      let sum = 0;
      for (let i = 0; i < 24; i++) {
        const person = { attributes: evenAttributes(level), foot: 'right' } as const;
        const rounds = Array.from({ length: DRILL_INFO[drill].rounds }, (_, round) =>
          drillQuality(playMoment(drillSetup(drill, round, 900 + i, person, level), bot)),
        );
        const value = trainingValue(rounds);
        expect(value).toBeGreaterThanOrEqual(WORST_TRAINING);
        expect(value).toBeLessThanOrEqual(BEST_TRAINING);
        sum += value / 24;
      }
      return sum;
    };
    const top = average('top', 85);
    expect(top).toBeGreaterThan(1);
    expect(top).toBeGreaterThanOrEqual(average('weak', 40) - 0.05);
  });

  it('ends also for somebody who does nothing', () => {
    for (const drill of ['slalom', 'gates'] as const) {
      const person = { attributes: evenAttributes(50), foot: 'left' } as const;
      const moment = playMoment(drillSetup(drill, 0, 3, person, 50), {
        skill: 0,
        aimError: 90,
        powerError: 0.5,
        contactError: 0.5,
        margin: 0,
      });
      expect(moment.state.phase).toBe('over');
    }
  });

  it('gives every attribute somewhere to grow', () => {
    const trained = new Set(DRILLS.flatMap((drill) => DRILL_INFO[drill].attributes));
    expect(ATTRIBUTE_NAMES.filter((name) => !trained.has(name))).toEqual([]);
  });
});
