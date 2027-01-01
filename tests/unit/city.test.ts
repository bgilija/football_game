import { CAREER_BOTS, liveWeek, measureFun, startCareer } from '@pk/bots';
import { CITY_THEMES, cityTheme } from '@pk/content/cities';
import { LIFE } from '@pk/content/life';
import { WORLD, WORLD_COUNTRIES } from '@pk/content/world';
import {
  Basketball,
  Bowling,
  bowlingScore,
  Bricks,
  BREAK_ACTIONS,
  Career,
  Chess,
  COMPANIONS,
  Cooking,
  Drone,
  Drumming,
  Fishing,
  FISH,
  frameGoesOn,
  FUN_GAMES,
  Futsal,
  Golf,
  GOLF_HOLES,
  hashState,
  HOBBIES,
  HOBBY_DATA,
  JOURNEY_ACTIONS,
  JOURNEY_LIST,
  journeyEffects,
  Juggling,
  Karting,
  levelOf,
  matesIn,
  medalOf,
  movesFrom,
  Photos,
  placeOfGame,
  PLACES,
  pointsFor,
  Pool,
  PUZZLES,
  Quiz,
  QUIZ_QUESTIONS,
  readSave,
  Rng,
  Rowing,
  SESSION,
  VISITS,
  visitsOf,
  World,
  writeSave,
  type Aim,
  type VisitData,
} from '@pk/core';
import { Brush } from '../../packages/game/src/art/brush.ts';
import { POSTCARDS } from '@pk/game/postcards';
import { citySpots } from '@pk/game/city';
import { throwFrom } from '@pk/game/throw';
import { describe, expect, it } from 'vitest';
import { languages, type MessageKey } from '../../packages/ui/src/i18n/index.ts';
import { QUIZ_LENGTH, quizWords } from '../../packages/ui/src/i18n/quiz.ts';

const serbia = WORLD_COUNTRIES.findIndex(({ code }) => code === 'RS');
const start = (): Career => startCareer(WORLD, 12, serbia, LIFE);
const visit = (id: string): VisitData => {
  const found = VISITS.find((each) => each.id === id);
  if (!found) throw new Error(`no visit ${id}`);
  return found;
};
const books = (career: Career): number =>
  Object.values(career.life.state.book).reduce((sum, amount) => sum + amount, 0);

describe('the city', () => {
  it('has the places and looks of plan section 10.8', () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(18);
    expect(CITY_THEMES.length).toBeGreaterThanOrEqual(12);
    const used = new Set(WORLD_COUNTRIES.map((_, country) => cityTheme(country)));
    expect(used.size).toBe(CITY_THEMES.length);
    for (const place of PLACES) expect(visitsOf(place).length, place).toBeGreaterThan(0);
    for (const width of [180, 195, 215]) {
      const spots = citySpots(width);
      expect(new Set(spots.map(({ place }) => place)).size).toBe(PLACES.length);
      // Large enough for a thumb: two CSS pixels for each.
      for (const spot of spots) {
        expect(spot.x >= 0 && spot.x + spot.width <= width).toBe(true);
        expect(Math.min(spot.width, spot.height) * 2).toBeGreaterThanOrEqual(44);
      }
    }
  });

  it('has words in both languages for everything', () => {
    const keys = [
      ...VISITS.map(({ id }) => `visit.${id}`),
      ...PLACES.map((place) => `place.${place}`),
      ...FISH.map(({ name }) => `fish.${name}`),
      ...FUN_GAMES.flatMap((game) => [`fun.${game}`, `fun.${game}.how`]),
      ...HOBBIES.flatMap((hobby) => [`hobby.${hobby}`, `hobby.perk.${HOBBY_DATA[hobby].perk.of}`]),
      ...[0, 1, 2, 3, 4, 5].map((rank) => `hobby.rank.${rank}`),
      ...JOURNEY_LIST.flatMap(({ id, part }) => [`journey.${id}`, `journey.part.${part}`]),
      ...COMPANIONS.map((companion) => `journey.with.${companion}`),
    ] as MessageKey[];
    for (const { messages } of Object.values(languages)) {
      for (const key of keys) expect(messages[key], key).toBeTruthy();
    }
  });

  it('takes an action and money for a visit, and pays with its effects', () => {
    const career = start();
    const { life } = career;
    const before = { family: life.state.relations.family, left: life.state.actions.left };
    expect(life.problemOf(visit('park.walk'))).toBeNull();
    expect(life.visit('park.walk')).toBe(true);
    expect(life.state.actions.left).toBe(before.left - 1);
    expect(life.state.relations.family).toBeGreaterThan(before.family);
    // The same thing only once a week.
    expect(life.problemOf(visit('park.walk'))).toBe('done');
    expect(life.visit('park.walk')).toBe(false);
    expect(books(career)).toBe(life.state.money);
  });

  it('keeps some doors closed', () => {
    const career = start();
    const { life } = career;
    expect(life.lockOf('park')).toBeNull();
    expect(life.lockOf('auction')).not.toBeNull();
    expect(life.lockOf('airport')?.kind).toBe('savings');
    expect(life.problemOf(visit('restaurant.dinner'))).toBe('single');
    expect(life.problemOf(visit('spa.massage'))).toBe('money');
    life.state.actions.left = 0;
    expect(life.problemOf(visit('park.walk'))).toBe('time');
  });

  it('opens the first game for nothing, keeps it for the arcade and pays every medal once', () => {
    const career = start();
    const { life } = career;
    const race = visit('karting.race');
    expect(life.state.city.games.karting).toBeUndefined();
    expect(life.costOf(race)).toBe(0);
    expect(life.visit(race.id)).toBe(true);
    expect(life.state.city.games.karting).toBeDefined();
    expect(life.costOf(race)).toBeGreaterThan(0);
    const money = life.state.money;
    const silver = life.finishGame('karting', 39.5, true);
    expect(silver.record).toBe(true);
    expect(life.state.money).toBe(money + silver.prize);
    expect(silver.prize).toBeGreaterThan(0);
    expect(life.finishGame('karting', 39.2, true)).toEqual({ record: true, prize: 0 });
    // At home there are records but no prizes.
    expect(life.finishGame('karting', 36, false)).toEqual({ record: true, prize: 0 });
    expect(life.finishGame('karting', 37, true).prize).toBeGreaterThan(0);
    expect(life.state.city.games.karting?.best).toBe(36);
    expect(life.finishGame('fishing', 5000, false)).toEqual({ record: false, prize: 0 });
    expect(books(career)).toBe(life.state.money);
  });

  it('is new in a save from before', () => {
    const career = start();
    const { city, ...life } = career.life.state;
    expect(city).toBeDefined();
    const old = JSON.parse(
      JSON.stringify({
        world: career.world.state,
        career: { ...career.state, life },
        match: null,
      }),
    ) as object;
    const text = JSON.stringify({ saveVersion: 3, savedAt: 5, hash: hashState(old), game: old });
    const loaded = readSave(text);
    if (!loaded.ok) throw new Error(loaded.problem);
    const again = new Career(new World(WORLD, loaded.game.world), loaded.game.career, LIFE);
    expect(again.life.visit('beach.fishing')).toBe(true);
    again.life.finishGame('fishing', 6100, true);
    const saved = readSave(
      writeSave({ world: again.world.state, career: again.state, match: null }, 1),
    );
    if (!saved.ok) throw new Error(saved.problem);
    expect(saved.game.career.life.city).toEqual(again.life.state.city);
  });
});

/** The first week of the break after a season. */
function toBreak(career: Career): Career {
  while (!career.life.onBreak) liveWeek(career, CAREER_BOTS.avg);
  career.life.state.event = null;
  return career;
}

describe('free time', () => {
  it('has enough to do, plan section 10.8', () => {
    expect(FUN_GAMES.length).toBeGreaterThanOrEqual(16);
    expect(HOBBIES.length).toBeGreaterThanOrEqual(10);
    expect(JOURNEY_LIST.length).toBeGreaterThanOrEqual(25);
    expect(VISITS.length + HOBBIES.length + JOURNEY_LIST.length).toBeGreaterThanOrEqual(90);
    // Every game can be found somewhere.
    for (const game of FUN_GAMES) {
      expect(
        VISITS.some((each) => each.game === game),
        game,
      ).toBe(true);
    }
  });

  it('a hobby has fifty levels, quick ones first', () => {
    expect(levelOf(undefined)).toBe(0);
    expect(levelOf(0)).toBe(1);
    expect(levelOf(pointsFor(50))).toBe(50);
    expect(levelOf(1e9)).toBe(50);
    for (let level = 2; level <= 50; level++) {
      expect(levelOf(pointsFor(level))).toBe(level);
      expect(levelOf(pointsFor(level) - 0.01)).toBe(level - 1);
    }
    // About a month for the first title, and four years of every week for the last one.
    expect(pointsFor(5) / SESSION).toBeLessThan(3);
    expect(pointsFor(50) / SESSION).toBeGreaterThan(150);
    expect(pointsFor(50) / SESSION).toBeLessThan(250);
  });

  it('a hobby takes an action once a week, and gives more with every level', () => {
    const career = start();
    const { life } = career;
    const before = life.comfort.energy;
    expect(life.hobbyCost('cooking')).toBe(0);
    expect(life.practise('cooking')).toBe(4);
    expect(life.hobbyProblem('cooking')).toBe('done');
    expect(life.practise('cooking')).toBeNull();
    expect(life.hobbyCost('cooking')).toBeGreaterThan(0);
    life.state.hobbies.cooking = pointsFor(50);
    expect(life.comfort.energy - before).toBeCloseTo(HOBBY_DATA.cooking.perk.most, 5);
    life.state.hobbies.yoga = pointsFor(50);
    expect(life.comfort.safety).toBeGreaterThan(0.07);
    expect(books(career)).toBe(life.state.money);
  });

  it('tells about a new title', () => {
    const career = start();
    const { life } = career;
    life.state.money = 1000;
    life.state.hobbies.guitar = pointsFor(12) - 1;
    career.state.news = [];
    expect(life.practise('guitar')).toBe(12);
    expect(career.state.news).toEqual([{ kind: 'hobby', item: 'guitar', weeks: 12 }]);
  });

  it('gives five actions in each of the six weeks between two seasons', () => {
    const career = toBreak(start());
    const weeks: number[] = [];
    while (career.life.onBreak) {
      // A week with two matches stays short.
      if (career.engagements().length < 2) weeks.push(career.life.state.actions.left);
      liveWeek(career, CAREER_BOTS.avg);
    }
    expect(weeks.length).toBeGreaterThanOrEqual(5);
    expect(weeks.length).toBeLessThanOrEqual(6);
    expect(new Set(weeks)).toEqual(new Set([BREAK_ACTIONS]));
    expect(career.life.state.actions.left).toBeLessThan(BREAK_ACTIONS);
  });

  it('a journey is only for the break, and leaves a card in the album', () => {
    const early = start();
    const [journey] = JOURNEY_LIST;
    if (!journey) throw new Error('no journeys');
    early.life.state.money = 1e6;
    expect(early.life.journeyProblem(journey, 'alone')).toBe('season');
    expect(early.life.travel(journey.id, 'alone')).toBeNull();
    const career = toBreak(start());
    const { life } = career;
    life.state.money = 0;
    life.state.book = {};
    expect(life.journeyProblem(journey, 'family')).toBe('money');
    life.state.money = 1e6;
    life.state.book = { gifts: 1e6 };
    life.state.partner = null;
    life.state.wear = 20;
    expect(life.journeyProblem(journey, 'partner')).toBe('single');
    const family = life.state.relations.family;
    expect(life.travel(journey.id, 'family')).not.toBeNull();
    expect(life.state.actions.left).toBe(BREAK_ACTIONS - JOURNEY_ACTIONS);
    expect(life.state.album).toEqual([{ id: journey.id, week: career.now, with: 'family' }]);
    expect(life.state.wear).toBeLessThan(15);
    expect(life.state.relations.family).toBeGreaterThan(family);
    expect(life.journeyProblem(journey, 'alone')).toBe('done');
    expect(books(career)).toBe(life.state.money);
  });

  it('meets somebody on about every second journey', () => {
    const met = new Set<string>();
    let count = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const career = toBreak(startCareer(WORLD, seed, serbia, LIFE));
      career.life.state.money = 1e6;
      if (career.life.travel('kotor', 'alone')?.met) count++;
      const { event } = career.life.state;
      if (event) met.add(event.event);
    }
    expect(count).toBeGreaterThan(10);
    expect(count).toBeLessThan(30);
    expect(met.size).toBeGreaterThan(4);
    for (const id of met) expect(id).toMatch(/^trip/);
  });

  it('every journey is worth something else', () => {
    const worth = JOURNEY_LIST.flatMap(({ kind }) =>
      COMPANIONS.map((companion) => JSON.stringify(journeyEffects(kind, companion))),
    );
    expect(new Set(worth).size).toBe(20);
  });

  it('ideas follow what he likes, and a third of them are new', () => {
    const career = start();
    const { life } = career;
    let [fresh, liked, all] = [0, 0, 0];
    life.state.city.visits = { park: 8 };
    life.state.city.tried = VISITS.filter((_, i) => i % 2 === 0).map(({ id }) => id);
    for (let week = 0; week < 150; week++) {
      const ideas = life.proposals;
      expect(ideas).toHaveLength(3);
      expect(life.proposals).toEqual(ideas);
      all += ideas.length;
      fresh += ideas.filter((idea) => idea.fresh).length;
      liked += ideas.filter(({ id }) => id.startsWith('park.')).length;
      liveWeek(career, CAREER_BOTS.weak);
      if (career.state.retired) break;
    }
    expect(fresh / all).toBeGreaterThanOrEqual(0.3);
    expect(liked / all).toBeGreaterThan(0.2);
  });

  it('every place has a picture of its own', () => {
    const seen = new Set<string>();
    for (const { id } of JOURNEY_LIST) {
      const brush = new Brush(70, 46);
      POSTCARDS[id](brush);
      const colors: unknown[] = [];
      brush.stamp(
        {
          fillStyle: '',
          fillRect() {
            colors.push(this.fillStyle);
          },
        },
        0,
        0,
      );
      expect(new Set(colors).size, id).toBeGreaterThan(6);
      seen.add(hashState(colors));
    }
    expect(seen.size).toBe(JOURNEY_LIST.length);
  });
});

describe('small games', () => {
  it.each(FUN_GAMES)('%s: a beginner gets bronze, gold needs a good hand', (game) => {
    const games = game === 'karting' ? 40 : 60;
    const [weak, avg, top] = (['weak', 'avg', 'top'] as const).map(
      (hand) => measureFun(game, hand, games).medals,
    );
    expect(weak?.[0], 'bronze for beginners').toBeGreaterThan(50);
    expect(weak?.[2], 'gold for beginners').toBeLessThan(15);
    expect(avg?.[1], 'silver for most').toBeGreaterThan(50);
    expect(top?.[2], 'gold for the best').toBeGreaterThan(20);
    expect(top?.[2]).toBeGreaterThan(avg?.[2] ?? 100);
    expect(placeOfGame(game)).toBeTruthy();
  });

  it('end within a minute and a half whatever the fingers do', () => {
    for (let seed = 0; seed < 12; seed++) {
      const rng = Rng.fromSeed(seed);
      const [kart, fishing, juggling] = [new Karting(seed), new Fishing(seed), new Juggling(seed)];
      let [steer, hold] = [0, false];
      for (let i = 0; i < 90 * 120; i++) {
        if (i % 20 === 0) [steer, hold] = [rng.range(-2, 2), rng.chance(0.5)];
        kart.step({ steer, brake: rng.chance(0.1) });
        fishing.step(hold);
        juggling.step(rng.chance(0.05) ? { x: rng.range(-2, 2), y: rng.range(0, 5) } : null);
      }
      const [bricks, cooking, drums] = [new Bricks(seed), new Cooking(seed), new Drumming(seed)];
      const hoop = new Basketball(seed);
      const aim = (): Aim => ({ angle: rng.range(-3, 3), power: rng.range(0, 1) });
      for (let i = 0; i < 90 * 120; i++) {
        const now = rng.chance(0.03);
        bricks.step(now ? rng.range(-3, 13) : null);
        cooking.step(now ? rng.int(0, 3) : null);
        drums.step(now ? [rng.int(0, 3)] : []);
        if (now) hoop.throw(aim());
        hoop.step();
      }
      const [chess, futsal, rowing] = [new Chess(seed), new Futsal(seed), new Rowing(seed)];
      const [photos, drone, quiz] = [new Photos(seed), new Drone(seed), new Quiz(seed)];
      let way = { x: 0, y: 0 };
      for (let i = 0; i < 110 * 120; i++) {
        const now = rng.chance(0.03);
        if (now) way = { x: rng.range(-2, 2), y: rng.range(-2, 2) };
        chess.step(now ? rng.int(0, 63) : null);
        futsal.step({ ...way, kick: now });
        rowing.step(now ? [rng.pick([-1, 1] as const)] : []);
        photos.step(now ? { x: rng.range(-3, 13), y: rng.range(-3, 18) } : null, now);
        drone.step(way);
        quiz.step(now ? rng.int(0, 3) : null);
      }
      // These two have no clock, only a number of strokes.
      const [pool, golf] = [new Pool(seed), new Golf(seed)];
      for (let i = 0; i < 9 * 120 * 8; i++) {
        pool.shoot(aim());
        pool.step();
      }
      for (let i = 0; i < 9 * 120 * 21; i++) {
        golf.hit(aim());
        golf.step();
      }
      const first = [kart, fishing, juggling, bricks, cooking, drums, hoop, pool, golf];
      for (const game of [...first, chess, futsal, rowing, photos, drone, quiz]) {
        expect(game.result, `${game.name} ${seed}`).not.toBeNull();
        expect(Number.isFinite(game.result)).toBe(true);
      }
      expect(medalOf('karting', kart.result ?? 0)).toBeLessThanOrEqual(3);
    }
  });

  it('play the same with the same fingers', () => {
    const play = (): string => {
      const game = new Fishing(9);
      for (let i = 0; i < 5000; i++) game.step(i % 190 < 90);
      const bowl = new Bowling(9);
      for (let i = 0; i < 9000; i++) {
        if (bowl.state.phase === 'aim') bowl.throw({ x: 0.1, angle: -0.005, speed: 7, spin: 0.1 });
        bowl.step();
      }
      return hashState({ fishing: game.state, bowling: bowl.state });
    };
    expect(play()).toBe(play());
  });

  it('every chess puzzle has exactly one mate', () => {
    expect(new Set(PUZZLES).size).toBe(PUZZLES.length);
    for (const board of PUZZLES) {
      expect(board).toHaveLength(64);
      expect(matesIn(board), board).toHaveLength(1);
    }
  });

  it('pieces move as in chess, and never leave their king in check', () => {
    const empty = '.'.repeat(64);
    const put = (pieces: Readonly<Record<number, string>>): string =>
      [...empty].map((dot, at) => pieces[at] ?? dot).join('');
    const count = (pieces: Readonly<Record<number, string>>, from: number): number =>
      movesFrom(put(pieces), from).length;
    const kings = { 7: 'K', 56: 'k' };
    expect(count({ ...kings, 27: 'Q' }, 27)).toBe(27);
    expect(count({ ...kings, 27: 'R' }, 27)).toBe(14);
    expect(count({ ...kings, 27: 'N' }, 27)).toBe(8);
    expect(count({ ...kings, 12: 'P', 19: 'n' }, 12)).toBe(3);
    // The rook on e2 stands between its king and a rook.
    expect(
      movesFrom(put({ 4: 'K', 12: 'R', 60: 'r', 56: 'k' }), 12).every((to) => to % 8 === 4),
    ).toBe(true);
  });

  it('the quiz has words for every question, and asks none twice', () => {
    expect(QUIZ_LENGTH).toBe(QUIZ_QUESTIONS);
    for (const language of ['en', 'sr'] as const) {
      const asked = new Set<string>();
      for (let i = 0; i < QUIZ_QUESTIONS; i++) {
        const [question, ...answers] = quizWords(language, i);
        expect(new Set(answers).size, question).toBe(4);
        asked.add(question);
      }
      expect(asked.size).toBe(QUIZ_QUESTIONS);
    }
    const quiz = new Quiz(5);
    expect(new Set(quiz.state.questions).size).toBe(10);
    quiz.step(quiz.state.places.indexOf(0));
    expect(quiz.state.right).toBe(1);
  });

  it('strokes in rhythm move a boat faster than wild ones', () => {
    const metres = (every: number): number => {
      const boat = new Rowing(1);
      boat.state.rocks = [];
      let side: -1 | 1 = 1;
      for (let i = 0; i < 15 * 120; i++) {
        const now = i % every === 0;
        if (now) side = side === 1 ? -1 : 1;
        boat.step(now ? [side] : []);
      }
      return boat.state.z;
    };
    expect(metres(60)).toBeGreaterThan(metres(25) * 1.5);
    expect(metres(60)).toBeGreaterThan(metres(110) * 1.3);
  });

  it('a clean throw counts three, and one in the other direction nothing', () => {
    const points = (angle: number, power: number): number => {
      const game = new Basketball(4);
      game.state.distance = 3;
      game.state.ball.x = -3;
      game.throw({ angle, power });
      while (game.state.phase === 'fly') game.step();
      return game.state.points;
    };
    const all = Array.from({ length: 60 }, (_, i) => points(1.1, 0.4 + i * 0.01));
    expect(Math.max(...all)).toBe(3);
    expect(all.filter((each) => each > 0).length).toBeGreaterThan(3);
    expect(all.filter((each) => each > 0).length).toBeLessThan(30);
    expect(points(2, 0.8)).toBe(0);
  });

  it('balls on the table keep their number and lose speed', () => {
    const game = new Pool(2);
    game.shoot({ angle: 1.57, power: 1 });
    let before = Infinity;
    while (game.state.phase === 'roll') {
      game.step();
      const energy = game.state.balls.reduce((sum, { vx, vy }) => sum + vx * vx + vy * vy, 0);
      expect(energy).toBeLessThanOrEqual(before + 1e-9);
      before = energy;
      for (const { x, y } of game.state.balls) {
        expect(x > -0.1 && x < 1.1 && y > -0.1 && y < 2).toBe(true);
      }
    }
    expect(game.state.balls).toHaveLength(7);
  });

  it('every hole of golf can be done in two strokes', () => {
    const settle = (game: Golf): void => {
      while (game.state.phase === 'roll') game.step();
    };
    for (const [hole] of GOLF_HOLES.entries()) {
      const rng = Rng.fromSeed(hole);
      const fresh = (): Golf => {
        const game = new Golf(0);
        game.state.round[0] = hole;
        const [x, y] = game.course.tee;
        Object.assign(game.state.ball, { x, y });
        return game;
      };
      let done = false;
      for (let i = 0; i < 2500 && !done; i++) {
        const game = fresh();
        for (let stroke = 0; stroke < 2 && game.state.phase === 'aim'; stroke++) {
          game.hit({ angle: rng.range(-0.6, 3.7), power: rng.range(0.2, 1) });
          settle(game);
        }
        done = game.state.phase === 'holed' && (game.state.strokes[0] ?? 9) <= 2;
      }
      expect(done, `hole ${hole}`).toBe(true);
    }
  });

  it('bowling counts strikes and spares as usual', () => {
    const strike = [10];
    expect(bowlingScore([strike, strike, strike, strike, [10, 10, 10]])).toBe(150);
    expect(
      bowlingScore([
        [9, 0],
        [9, 0],
        [9, 0],
        [9, 0],
        [9, 0],
      ]),
    ).toBe(45);
    expect(
      bowlingScore([
        [5, 5],
        [3, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ]),
    ).toBe(16);
    expect(bowlingScore([strike, [3, 4], [0, 0], [0, 0], [0, 0]])).toBe(24);
    expect(frameGoesOn([10], false)).toBe(false);
    expect(frameGoesOn([10], true)).toBe(true);
    expect(frameGoesOn([4, 6], true)).toBe(true);
    expect(frameGoesOn([4, 5], true)).toBe(false);
  });

  it('a ball in the gutter takes no pins, and one in the middle takes some', () => {
    const roll = (x: number, angle: number): number => {
      const game = new Bowling(3);
      game.throw({ x, angle, speed: 7.5, spin: 0 });
      while (game.state.phase !== 'aim' || game.state.frames.flat().length === 0) game.step();
      return game.state.frames[0]?.[0] ?? -1;
    };
    expect(roll(0.4, 0.07)).toBe(0);
    expect(roll(0.02, 0)).toBeGreaterThanOrEqual(5);
  });

  it('a swing of the finger becomes a throw', () => {
    const swing = (points: readonly (readonly [number, number])[], ms = 160) =>
      throwFrom(
        points.map(([x, y], i) => ({ x, y, time: (i * ms) / (points.length - 1) })),
        0.1,
      );
    const up = [0, 1, 2, 3, 4, 5, 6].map((i) => [200, 700 - i * 40] as const);
    const straight = swing(up);
    expect(straight?.x).toBe(0.1);
    expect(straight?.angle).toBeCloseTo(0, 5);
    expect(straight?.spin).toBeCloseTo(0, 5);
    expect(swing(up, 90)?.speed).toBeGreaterThan(swing(up, 220)?.speed ?? 99);
    expect(swing(up.map(([x, y], i) => [x + i * 6, y]))?.angle).toBeGreaterThan(0.01);
    // First to the right and then back to the left: it turns to the left.
    expect(swing(up.map(([x, y], i) => [x + i * (6 - i) * 4, y]))?.spin).toBeLessThan(-0.3);
    expect(
      swing([
        [200, 700],
        [205, 690],
        [210, 692],
      ]),
    ).toBeNull();
  });
});
