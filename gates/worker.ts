import { parentPort, workerData } from 'node:worker_threads';
import {
  BOTS,
  CAREER_BOTS,
  copyCareer,
  generateMoment,
  measureAttribute,
  measureMatches,
  measureScenario,
  measureShots,
  momentSetup,
  playCareer,
  runRandomShots,
  savedPercent,
  simulateLeagues,
  SOLVER,
  startCareer,
  successRate,
  VARIATIONS,
  weeksToDebt,
  type BotName,
  type CareerBotName,
  type ScenarioName,
  type Situation,
} from '@pk/bots';
import { LIFE } from '@pk/content/life';
import { WORLD } from '@pk/content/world';
import {
  ALL_KINDS,
  Career,
  createCareer,
  createWorld,
  hashState,
  readSave,
  World,
  writeSave,
  type Attributes,
  type PlayablePosition,
} from '@pk/core';
import { matchSeconds } from '@pk/ui';

export type ShotJob =
  | { readonly task: 'physics'; readonly seed: number; readonly shots: number }
  | {
      readonly task: 'conversion';
      readonly situation: Situation;
      readonly bot: BotName;
      readonly seed: number;
      readonly shots: number;
    }
  | {
      readonly task: 'scenario';
      readonly scenario: ScenarioName;
      readonly seed: number;
      readonly seeds: number;
    }
  | { readonly task: 'solvable'; readonly first: number; readonly count: number }
  | { readonly task: 'league'; readonly seed: number; readonly seasons: number }
  | { readonly task: 'world'; readonly seed: number; readonly seasons: number }
  | {
      readonly task: 'attribute';
      readonly attribute: keyof Attributes;
      readonly seed: number;
      readonly runs: number;
    }
  | {
      readonly task: 'careers';
      readonly bot: CareerBotName;
      readonly seed: number;
      readonly careers: number;
    }
  | {
      readonly task: 'life';
      readonly bot: CareerBotName;
      readonly seed: number;
      readonly careers: number;
    }
  | {
      readonly task: 'matches';
      readonly bot: BotName;
      readonly position: PlayablePosition;
      readonly seed: number;
      readonly matches: number;
    };

/** Seasons that a world plays without a fault, with a save and a check after each of them. */
function playSeasons(seed: number, seasons: number): { seasons: number; fault: string | null } {
  let world = createWorld(WORLD, seed, 2026);
  const person = { name: null, nation: 0, position: 'striker', foot: 'right' } as const;
  const career = createCareer(world, person, seed);
  const clubs = WORLD.strengths.length;
  for (let done = 0; done < seasons; done++) {
    try {
      for (let week = 0; week < 52; week++) {
        for (const appointment of world.appointments()) {
          const { score, winner } = world.outcome(appointment);
          world.record(appointment, score, appointment.knockout ? winner : null);
        }
        world.advance();
      }
      const all = world.state.leagues.flat(2);
      if (all.length !== clubs || new Set(all).size !== clubs) throw new Error('a club is lost');
      if (world.state.honours.at(-2)?.countries.some((each) => each === null)) {
        throw new Error('a country has no champion');
      }
      WORLD.countries.forEach((_, country) => {
        world.state.leagues[country]?.forEach((_clubs, level) => {
          const rows = world.table(country, level);
          const goals = rows.reduce((sum, row) => sum + row.scored - row.conceded, 0);
          const games = rows.reduce((sum, row) => sum + row.won - row.lost, 0);
          if (goals !== 0 || games !== 0) throw new Error(`wrong table ${country}/${level}`);
        });
      });
      const text = writeSave({ world: world.state, career, match: null }, 0);
      const saved = readSave(text);
      if (!saved.ok) throw new Error(`the save is ${saved.problem}`);
      if (hashState(saved.game.world) !== hashState(world.state))
        throw new Error('the save differs');
      world = new World(WORLD, saved.game.world);
    } catch (error) {
      return { seasons: done, fault: `seed ${seed}, season ${done + 1}: ${String(error)}` };
    }
  }
  return { seasons, fault: null };
}

export interface CareerSample {
  readonly fault: string | null;
  /** Largest save, and the longest time to read one. */
  readonly megabytes: number;
  readonly loadMs: number;
}

/** Week in which the career is saved, read and followed in both copies until the end. */
const HALFWAY = 9 * 52;

/** Whole careers. Halfway a copy goes through a save file and has to end in the same state. */
function playCareers(bot: CareerBotName, seed: number, careers: number): CareerSample[] {
  return Array.from({ length: careers }, (_, i) => {
    const name = `${bot} ${seed + i}`;
    let [megabytes, loadMs] = [0, 0];
    try {
      const nation = ((seed + i) * 37) % WORLD.countries.length;
      let copy: Career | null = null;
      const store = (career: Career): Career => {
        const text = writeSave({ world: career.world.state, career: career.state, match: null }, 0);
        megabytes = Math.max(megabytes, text.length / 1024 / 1024);
        const start = performance.now();
        const saved = readSave(text);
        loadMs = Math.max(loadMs, performance.now() - start);
        if (!saved.ok) throw new Error(`the save is ${saved.problem}`);
        return new Career(new World(WORLD, saved.game.world), saved.game.career, LIFE);
      };
      const start = startCareer(WORLD, seed + i, nation, LIFE);
      const end = playCareer(start, CAREER_BOTS[bot], (career, week) => {
        if (week === HALFWAY) copy = store(copyCareer(career));
        return career;
      });
      store(new Career(start.world, end.state));
      if (!copy) throw new Error('he retired too early to be saved halfway');
      const again = playCareer(copy, CAREER_BOTS[bot]);
      if (hashState(again.state) !== hashState(end.state)) {
        throw new Error('the saved career went another way');
      }
      return { fault: null, megabytes, loadMs };
    } catch (error) {
      return { fault: `${name}: ${String(error)}`, megabytes, loadMs };
    }
  });
}

/** Ages at which somebody suddenly starts to buy everything. Before 18 nobody gets credit. */
const SPREES = [18, 20, 23, 26, 29];

export interface LifeSample {
  /** Money left at the end, in percent of everything earned after tax. */
  readonly saved: number;
  readonly weeksToDebt: readonly number[];
  /** Fewest weeks between two times that the same event came. */
  readonly repeat: number;
  readonly events: readonly string[];
}

/** Whole lives. For the moderate bot also what would happen if he suddenly bought everything. */
function live(bot: CareerBotName, seed: number, careers: number): LifeSample[] {
  return Array.from({ length: careers }, (_, i) => {
    const nation = ((seed + i) * 37) % WORLD.countries.length;
    const last = new Map<string, number>();
    const sprees: number[] = [];
    let repeat = Infinity;
    let age = 0;
    const note = (career: Career, week: number): Career => {
      const id = career.life.state.event?.event;
      if (id !== undefined) {
        repeat = Math.min(repeat, week - (last.get(id) ?? -Infinity));
        last.set(id, week);
      }
      if (bot === 'avg' && career.age !== age && SPREES.includes(career.age))
        sprees.push(weeksToDebt(career));
      age = career.age;
      return career;
    };
    const { state } = playCareer(
      startCareer(WORLD, seed + i, nation, LIFE),
      CAREER_BOTS[bot],
      note,
    );
    // Meetings on a journey come and go within one week, but he remembers them.
    const events = Object.keys(state.life.seen);
    return { saved: savedPercent(state), weeksToDebt: sprees, repeat, events };
  });
}

/** Matches of a bot who starts in one position. */
export interface MatchSample {
  /** Real seconds of every match, with the pauses of the screens. */
  readonly seconds: readonly number[];
  /** Moments in the matches that he was not sent off in. */
  readonly moments: readonly number[];
  readonly sameKindInRow: number;
}

function playMatches(
  bot: BotName,
  position: PlayablePosition,
  seed: number,
  matches: number,
): MatchSample {
  const seconds: number[] = [];
  const moments: number[] = [];
  const { sameKindInRow } = measureMatches(bot, position, seed, matches, true, (played) => {
    const { state, setup } = played.match;
    if (!state.me || !setup.me) return;
    seconds.push(matchSeconds(state.events, played.momentSeconds));
    const { sentOff } = state.teams[setup.me.side];
    if (!sentOff.includes(setup.me.number)) moments.push(state.me.moments);
  });
  return { seconds, moments, sameKindInRow };
}

const LEAST = 0.15;

/**
 * Generates moments and measures again, with luck that the generator never saw, whether
 * some way of playing them works at least 15% of the time. Returns those that do not.
 */
function findUnsolvable(first: number, count: number): string[] {
  const levels = Object.keys(BOTS) as BotName[];
  const unsolvable: string[] = [];
  for (let i = first; i < first + count; i++) {
    const kind = ALL_KINDS[i % ALL_KINDS.length] ?? 'oneOnOne';
    const level = levels[Math.floor(i / ALL_KINDS.length) % levels.length] ?? 'avg';
    const { setup, variation } = generateMoment(momentSetup(kind, level, 2_000_000 + i * 31));
    // Clear cases are settled quickly, the others with 400 runs and every way of playing.
    const quick = successRate(setup, SOLVER, variation, 60, 18, 500_000);
    if (quick.successes >= 18) continue;
    let best = 0;
    for (let way = 0; way < VARIATIONS && best < LEAST; way++) {
      const played = (variation + way) % VARIATIONS;
      best = Math.max(best, successRate(setup, SOLVER, played, 400, 60, 600_000).successes / 400);
    }
    if (best < LEAST)
      unsolvable.push(`${kind} ${level} ${setup.seed}: ${(best * 100).toFixed(1)}%`);
  }
  return unsolvable;
}

function run(job: ShotJob): unknown {
  switch (job.task) {
    case 'physics':
      return runRandomShots(job.seed, job.shots);
    case 'conversion':
      return measureShots(job.situation, job.bot, job.seed, job.shots);
    case 'scenario':
      return measureScenario(job.scenario, job.seed, job.seeds);
    case 'league':
      return simulateLeagues(job.seed, job.seasons);
    case 'world':
      return playSeasons(job.seed, job.seasons);
    case 'attribute':
      return measureAttribute(job.attribute, job.seed, job.runs);
    case 'careers':
      return playCareers(job.bot, job.seed, job.careers);
    case 'life':
      return live(job.bot, job.seed, job.careers);
    case 'matches':
      return playMatches(job.bot, job.position, job.seed, job.matches);
    case 'solvable':
      return findUnsolvable(job.first, job.count);
  }
}

parentPort?.postMessage(run(workerData as ShotJob));
