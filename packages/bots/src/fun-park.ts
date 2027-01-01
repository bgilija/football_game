import {
  BEST_STROKE,
  CAGE,
  Chess,
  dmath,
  Drone,
  Futsal,
  Photos,
  Quiz,
  RIVER_HALF,
  Rng,
  Rowing,
  STEPS_PER_SECOND,
} from '@pk/core';
import type { FunHand } from './fun.ts';

const steps = (seconds: number): number => Math.round(seconds * STEPS_PER_SECOND);
const { atan2, clamp, cos, length, sin } = dmath;

/** Finds the mate after some thinking, or takes another move. */
export function solveChess(game: Chess, hand: FunHand, rng: Rng): number {
  const { state } = game;
  let wait = -1;
  while (game.result === null) {
    let square: number | null = null;
    if (state.phase === 'play' && state.since === 0) {
      const hard = 1 + Math.min(1, state.at * 0.06);
      wait = steps(Math.max(1.5, rng.normal(3 + 9 * hand.error, 1 + 2 * hand.error)) * hard);
    }
    if (state.phase === 'play' && state.since >= wait) {
      const { answer } = game;
      if (answer && state.chosen === null) square = answer.from;
      else if (answer) {
        const other = game.choices.filter((to) => to !== answer.to);
        const wrong = rng.chance(0.42 * hand.error) && other.length > 0;
        square = wrong ? rng.pick(other) : answer.to;
      }
    }
    game.step(square);
  }
  return game.result;
}

export function playFutsal(game: Futsal, hand: FunHand, rng: Rng): number {
  const { state } = game;
  const late = steps(hand.delay);
  const waiting: { x: number; y: number; kick: boolean }[] = [];
  let side = 1;
  let wobble = 0;
  while (game.result === null) {
    const { me, him, ball, owner } = state;
    if (state.steps % 60 === 0) wobble = rng.normal(0, 0.5 * hand.error);
    let goal = { x: ball.x, y: ball.y };
    let kick = false;
    if (owner === 'me') {
      const near = length(him.x - me.x, him.y - me.y);
      if (near > 3) side = me.x < CAGE.width / 2 ? 1 : -1;
      // Around the other one, and then straight to the goal.
      if (him.y > me.y && near < 1.8 + 1.4 * hand.clever) {
        goal = { x: me.x + side * 3, y: me.y + 1.2 };
      } else goal = { x: CAGE.width / 2, y: CAGE.length };
      const way = atan2(CAGE.length - me.y, CAGE.width / 2 - me.x);
      const open = him.y < me.y || Math.abs(him.x - me.x) > 0.8;
      const far = 5.5 + 2.5 * hand.clever;
      kick = CAGE.length - me.y < far && open && Math.abs(me.facing - way) < 0.3;
    } else if (owner === 'him') {
      goal = { x: him.x, y: him.y - 0.8 * hand.clever };
    }
    const way = atan2(goal.y - me.y, goal.x - me.x) + wobble;
    waiting.push({ x: cos(way), y: sin(way), kick });
    const now = waiting.length > late ? waiting.shift() : undefined;
    game.step(now ?? { x: 0, y: 0, kick: false });
  }
  return game.result;
}

export function rowBoat(game: Rowing, hand: FunHand, rng: Rng): number {
  const { state } = game;
  let side: -1 | 1 = 1;
  let wait = 0;
  while (game.result === null) {
    const strokes: (-1 | 1)[] = [];
    if (state.phase === 'row' && --wait <= 0) {
      const rock = state.rocks.find((each) => !each.hit && each.z > state.z - 0.5);
      let goal = 0;
      if (rock && rock.z - state.z < 5 + 5 * hand.clever) {
        const beside = Math.abs(rock.x - state.x) < rock.size * 0.5 + 0.9;
        const room = state.x === rock.x ? -Math.sign(rock.x) || 1 : Math.sign(state.x - rock.x);
        const way = Math.abs(rock.x + room * 1.6) > RIVER_HALF - 0.6 ? -room : room;
        goal = beside ? rock.x + way * 1.7 : state.x;
      }
      // To the right with the left oar, and the other way round.
      const wanted = (goal - state.x) * 0.2 - state.turn;
      side = Math.abs(wanted) > 0.2 ? (wanted > 0 ? -1 : 1) : side === 1 ? -1 : 1;
      strokes.push(side);
      wait = Math.max(20, Math.round(rng.normal(BEST_STROKE, steps(0.13) * hand.error + 3)));
    }
    game.step(strokes);
  }
  return game.result;
}

export function takePhotos(game: Photos, hand: FunHand, rng: Rng): number {
  const { state } = game;
  const late = steps(hand.delay);
  const seen: { x: number; y: number }[] = [];
  let press = -1;
  let off = { x: 0, y: 0 };
  while (game.result === null) {
    // The nearest one that is well in the picture.
    const inside = state.animals.filter(({ x }) => x > 0.8 && x < 9.2);
    const [animal] = inside.sort(
      (a, b) => length(a.x - state.x, a.y - state.y) - length(b.x - state.x, b.y - state.y),
    );
    if (state.steps % 50 === 0) {
      off = { x: rng.normal(0, 0.7 * hand.error), y: rng.normal(0, 0.5 * hand.error) };
    }
    seen.push(animal ? { x: animal.x + off.x, y: animal.y + off.y } : { x: 5, y: 7 });
    const at = seen.length > late ? (seen.shift() ?? null) : null;
    const wanted = 5 + 4 * hand.clever - (state.steps > steps(36) ? 2 : 0);
    if (press < 0 && state.reload === 0 && game.look().points >= wanted) press = late;
    game.step(at, press-- === 0);
  }
  return game.result;
}

export function flyDrone(game: Drone, hand: FunHand, rng: Rng): number {
  const { state } = game;
  const late = steps(hand.delay);
  const waiting: { x: number; y: number }[] = [];
  let off = { x: 0, y: 0 };
  let last = 0;
  while (game.result === null) {
    const ring = state.rings.find(({ passed }) => passed === null);
    if (ring && ring.z !== last) {
      last = ring.z;
      off = { x: rng.normal(0, 0.55 * hand.error), y: rng.normal(0, 0.55 * hand.error) };
    }
    const calm = 0.25 + 0.15 * hand.clever;
    const [dx, dy] = ring
      ? [ring.x + off.x - state.x - state.vx * calm, ring.y + off.y - state.y - state.vy * calm]
      : [0, 0];
    waiting.push({ x: clamp(dx * 1.6, -1, 1), y: clamp(dy * 1.6, -1, 1) });
    game.step((waiting.length > late ? waiting.shift() : null) ?? { x: 0, y: 0 });
  }
  return game.result;
}

export function answerQuiz(game: Quiz, hand: FunHand, rng: Rng): number {
  const { state } = game;
  let wait = 0;
  while (game.result === null) {
    if (state.phase === 'ask' && state.since === 0) {
      wait = steps(Math.max(1.6, rng.normal(2.2 + 3 * hand.error, 0.5 + hand.error)));
    }
    const now = state.phase === 'ask' && state.since >= wait;
    const right = state.places.indexOf(0);
    const answer = rng.chance(0.5 * hand.error) ? (right + rng.int(1, 3)) % 4 : right;
    game.step(now ? answer : null);
  }
  return game.result;
}
