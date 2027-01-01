import {
  Basketball,
  Bowling,
  Bricks,
  Chess,
  Cooking,
  dmath,
  Drone,
  Drumming,
  Fishing,
  FISH,
  FUN_INFO,
  Futsal,
  Golf,
  HEAD_HEIGHT,
  HEAD_PIN,
  Juggling,
  KART_DRIFT,
  KART_GRIP,
  KART_SPEED,
  Karting,
  medalOf,
  Photos,
  Pool,
  Quiz,
  Rng,
  Rowing,
  STEPS_PER_SECOND,
  type FunName,
} from '@pk/core';
import { breakBricks, drum, fryPancakes, playGolf, potBalls, throwBaskets } from './fun-hall.ts';
import { answerQuiz, flyDrone, playFutsal, rowBoat, solveChess, takePhotos } from './fun-park.ts';

/** How well somebody plays with a thumb. */
export interface FunHand {
  /** Seconds before he answers to what he sees. */
  readonly delay: number;
  /** 0 for exact to 1 for wild. */
  readonly error: number;
  /** Whether he knows the tricks: braking, spin, changing the part of the body. */
  readonly clever: number;
}

export const FUN_HANDS = {
  weak: { delay: 0.32, error: 1, clever: 0 },
  avg: { delay: 0.23, error: 0.55, clever: 0.5 },
  top: { delay: 0.16, error: 0.2, clever: 1 },
} as const satisfies Record<string, FunHand>;
export type FunHandName = keyof typeof FUN_HANDS;

const steps = (seconds: number): number => Math.round(seconds * STEPS_PER_SECOND);
const { clamp } = dmath;

/** Plays a whole game and returns what was reached. */
export function playFun(game: FunName, hand: FunHand, seed: number): number {
  const rng = Rng.fromSeed(seed).fork('fun bot');
  switch (game) {
    case 'karting':
      return kart(new Karting(seed), hand, rng);
    case 'bowling':
      return bowl(new Bowling(seed), hand, rng);
    case 'fishing':
      return fish(new Fishing(seed), hand, rng);
    case 'juggling':
      return juggle(new Juggling(seed), hand, rng);
    case 'basketball':
      return throwBaskets(new Basketball(seed), hand, rng);
    case 'pool':
      return potBalls(new Pool(seed), hand, rng);
    case 'golf':
      return playGolf(new Golf(seed), hand, rng);
    case 'bricks':
      return breakBricks(new Bricks(seed), hand, rng);
    case 'cooking':
      return fryPancakes(new Cooking(seed), hand, rng);
    case 'drums':
      return drum(new Drumming(seed), hand, rng);
    case 'chess':
      return solveChess(new Chess(seed), hand, rng);
    case 'futsal':
      return playFutsal(new Futsal(seed), hand, rng);
    case 'rowing':
      return rowBoat(new Rowing(seed), hand, rng);
    case 'photos':
      return takePhotos(new Photos(seed), hand, rng);
    case 'drone':
      return flyDrone(new Drone(seed), hand, rng);
    case 'quiz':
      return answerQuiz(new Quiz(seed), hand, rng);
  }
}

function kart(race: Karting, hand: FunHand, rng: Rng): number {
  const { state } = race;
  // What he has decided reaches the wheel a moment later.
  const waiting: { steer: number; brake: boolean }[] = [];
  let now = { steer: 0, brake: false };
  const late = steps(hand.delay);
  while (race.result === null) {
    const near = race.curveAt(state.z + 4);
    const sharp = Math.max(...[10, 18, 26].map((far) => Math.abs(race.curveAt(state.z + far))));
    let goal = clamp(near * 0.6 * hand.clever, -0.6, 0.6);
    const rival = state.rivals.find(({ z }) => z > state.z && z - state.z < 16);
    if (rival && Math.abs(rival.x - goal) < 0.45) {
      goal = rival.x > 0 ? rival.x - 0.55 : rival.x + 0.55;
    } else {
      const pad = state.pads.find(({ z, used }) => !used && z > state.z && z - state.z < 30);
      if (pad && hand.clever > 0.3) goal = pad.x;
    }
    const pace = state.v / KART_SPEED;
    // Beginners answer to where they are, others already to the curve that they see.
    const against = ((near * KART_DRIFT * pace * pace) / KART_GRIP) * hand.clever;
    const wish = against + (goal - state.x) * 2 + rng.normal(0, 1.4 * hand.error);
    // Fast enough to slide outwards a little, never off the road.
    const holds = Math.sqrt(KART_GRIP / (KART_DRIFT * Math.max(0.3, sharp)));
    const limit = KART_SPEED * holds * (1.13 + (1 - hand.clever) * 0.25);
    waiting.push({ steer: clamp(wish, -1, 1), brake: hand.clever > 0 && state.v > limit });
    if (waiting.length > late) now = waiting.shift() ?? now;
    race.step(now);
  }
  return race.result;
}

function bowl(game: Bowling, hand: FunHand, rng: Rng): number {
  const { state } = game;
  while (game.result === null) {
    if (state.phase !== 'aim') {
      game.step();
      continue;
    }
    const pins = state.pins.filter(({ standing, gone }) => standing && !gone);
    const full = pins.length === 10;
    const nearest = pins.reduce((best, pin) => (pin.y < best.y ? pin : best));
    // Clever players come from the side with some spin into the gap beside the head pin.
    const pocket = full ? 0.075 * hand.clever : 0;
    const x = full ? 0.2 * hand.clever : clamp(nearest.x * 0.5, -0.4, 0.4);
    const spin = full ? -0.55 * hand.clever : 0;
    const speed = 7.6;
    const seconds = HEAD_PIN / speed;
    const hook = spin * 0.62 * 0.5 * (seconds * 0.5) ** 2;
    const aim = nearest.x + pocket - x - hook;
    const angle = aim / HEAD_PIN + rng.normal(0, 0.011 * hand.error);
    game.throw({
      x: x + rng.normal(0, 0.03 * hand.error),
      angle,
      speed: speed + rng.normal(0, 0.8 * hand.error),
      spin: spin + rng.normal(0, 0.25 * hand.error),
    });
  }
  return game.result;
}

function fish(game: Fishing, hand: FunHand, rng: Rng): number {
  const { state } = game;
  let hold = false;
  let react = 0;
  let goal = 0;
  while (game.result === null) {
    if (state.phase === 'aim') {
      if (!hold) {
        // The largest shadow that swims in front of him, or whatever is near for beginners.
        const worth = (kind: number): number => (FISH[kind]?.grams[1] ?? 0) ** 0.5;
        const wanted = [...state.shadows].sort(
          (a, b) =>
            worth(b.kind) * hand.clever -
            Math.abs(b.side) * 3 -
            (worth(a.kind) * hand.clever - Math.abs(a.side) * 3),
        )[0];
        goal = clamp((wanted?.away ?? 12) + rng.normal(0, 3 * hand.error), 5.5, 29);
        hold = true;
      } else if (Math.abs(game.target - goal) < 0.4 && state.since > 8) hold = false;
    } else if (state.phase === 'bite') {
      if (state.since === 1) react = steps(hand.delay * rng.range(0.9, 1.6 + hand.error));
      hold = state.since >= react;
    } else if (state.phase === 'reel') {
      if (state.steps % steps(hand.delay * 0.7) === 0) {
        const most = state.pulling ? 0.62 : 0.78;
        hold = state.tension < most - hand.error * 0.1 + rng.normal(0, 0.12 * hand.error);
      }
    } else hold = false;
    game.step(hold);
  }
  return game.result;
}

function juggle(game: Juggling, hand: FunHand, rng: Rng): number {
  const { state } = game;
  let height = 0.6;
  while (game.result === null) {
    const { ball } = state;
    let tap: { x: number; y: number } | null = null;
    if (state.phase === 'play' && ball.vy < 0 && ball.y < height && ball.y < HEAD_HEIGHT) {
      // Towards the star, or back to the middle.
      const goal = state.star && hand.clever > 0.4 ? state.star.x : 0;
      const wanted = clamp((goal - ball.x) * 0.55, -0.9, 0.9);
      const spread = 0.05 + 0.24 * hand.error;
      tap = {
        x: ball.x - wanted / 3.4 + rng.normal(0, spread),
        y: ball.y + rng.normal(0, spread) + ball.vy * hand.delay * hand.error * 0.25,
      };
      const other = rng.chance(hand.clever) ? [0.6, 1.2, 1.85] : [0.6];
      height = rng.pick(other) + rng.normal(0, 0.12 * hand.error);
    }
    game.step(tap);
  }
  return game.result;
}

/** Results of many games, sorted from the worst to the best, and the share that earned medals. */
export function measureFun(
  game: FunName,
  hand: FunHandName,
  games: number,
  seed = 1,
): { readonly results: readonly number[]; readonly medals: readonly number[] } {
  const results = Array.from({ length: games }, (_, i) => playFun(game, FUN_HANDS[hand], seed + i));
  const medals = [1, 2, 3].map(
    (medal) => (100 * results.filter((each) => medalOf(game, each) >= medal).length) / games,
  );
  const low = FUN_INFO[game].best === 'low';
  return { results: results.sort((a, b) => (low ? b - a : a - b)), medals };
}
