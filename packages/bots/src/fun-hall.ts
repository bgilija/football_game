import {
  BASKET_GRAVITY,
  BASKET_SPEED,
  Basketball,
  Bricks,
  Cooking,
  dmath,
  Drumming,
  Golf,
  GOLDEN,
  HALL,
  HANDS,
  HOOP_HEIGHT,
  PADDLE_Y,
  POCKETS,
  Pool,
  POOL_RADIUS,
  Rng,
  STEPS_PER_SECOND,
  type Aim,
} from '@pk/core';
import type { FunHand } from './fun.ts';

const steps = (seconds: number): number => Math.round(seconds * STEPS_PER_SECOND);
const { atan2, clamp, cos, length, sin } = dmath;

export function throwBaskets(game: Basketball, hand: FunHand, rng: Rng): number {
  const { state } = game;
  while (game.result === null) {
    if (state.phase === 'aim' && state.since === 0) {
      for (let i = 0; i < steps(1.1 + hand.delay); i++) game.step();
      if (game.result !== null) break;
      // A high throw falls steeply into the ring.
      const angle = 1.02 + 0.05 * hand.clever;
      const [far, up] = [state.distance, HOOP_HEIGHT - HANDS];
      const c = cos(angle);
      const speed = Math.sqrt(
        (BASKET_GRAVITY * far * far) / (2 * c * c * Math.max(0.1, (far * sin(angle)) / c - up)),
      );
      game.throw({
        angle: angle + rng.normal(0, 0.055 * hand.error),
        power: (speed / BASKET_SPEED) * (1 + rng.normal(0, 0.05 * hand.error)),
      });
    }
    game.step();
  }
  return game.result;
}

/** The easiest ball and pocket: a small angle and nobody in the way. */
export function potBalls(game: Pool, hand: FunHand, rng: Rng): number {
  const { state } = game;
  const clear = (ax: number, ay: number, bx: number, by: number, but: readonly number[]): boolean =>
    state.balls.every(({ number, sunk, x, y }) => {
      if (sunk || but.includes(number)) return true;
      const [dx, dy] = [bx - ax, by - ay];
      const long = dx * dx + dy * dy || 1;
      const share = clamp(((x - ax) * dx + (y - ay) * dy) / long, 0, 1);
      return length(x - ax - share * dx, y - ay - share * dy) > POOL_RADIUS * 2;
    });
  while (game.result === null) {
    if (state.phase !== 'aim') {
      game.step();
      continue;
    }
    const { white } = game;
    let best: { aim: Aim; score: number } | null = null;
    for (const ball of state.balls) {
      if (ball.number === 0 || ball.sunk) continue;
      for (const [px, py] of POCKETS) {
        const way = atan2(py - ball.y, px - ball.x);
        const [gx, gy] = [ball.x - cos(way) * POOL_RADIUS * 2, ball.y - sin(way) * POOL_RADIUS * 2];
        const angle = atan2(gy - white.y, gx - white.x);
        const cut = cos(angle - way);
        const [there, on] = [length(gx - white.x, gy - white.y), length(px - ball.x, py - ball.y)];
        if (cut < 0.35 || !clear(white.x, white.y, gx, gy, [0, ball.number])) continue;
        if (!clear(ball.x, ball.y, px, py, [0, ball.number])) continue;
        const score = cut * 2 - there * 0.5 - on * (0.4 + 0.5 * hand.clever);
        const power = clamp(0.24 + (there + on / cut) * 0.17, 0.2, 0.8);
        if (!best || score > best.score) best = { aim: { angle, power }, score };
      }
    }
    const [first] = state.balls.filter(({ number, sunk }) => number > 0 && !sunk);
    const wild = first ? atan2(first.y - white.y, first.x - white.x) : 0;
    const aim = best?.aim ?? { angle: wild, power: 0.7 };
    game.shoot({ angle: aim.angle + rng.normal(0, 0.024 * hand.error), power: aim.power });
  }
  return game.result;
}

/** Imagines some strokes and takes the one that ends best. */
export function playGolf(game: Golf, hand: FunHand, rng: Rng): number {
  const { state } = game;
  while (game.result === null) {
    if (state.phase !== 'aim') {
      game.step();
      continue;
    }
    const { cup, walls } = game.course;
    const { x, y } = state.ball;
    const straight = atan2(cup[1] - y, cup[0] - x);
    const tries = Math.round(14 + 50 * hand.clever);
    let best: { aim: Aim; left: number } = { aim: { angle: straight, power: 0.5 }, left: 99 };
    for (let i = 0; i < tries; i++) {
      const spread = i % 3 === 0 ? 0.08 : 1.3;
      const aim = { angle: straight + rng.normal(0, spread), power: rng.range(0.12, 1) };
      const idea = new Golf(0);
      Object.assign(idea.state, JSON.parse(JSON.stringify(state)));
      const before = state.strokes[state.hole] ?? 0;
      idea.hit(aim);
      while (idea.state.phase === 'roll') idea.step();
      if (idea.state.phase === 'holed') {
        best = { aim, left: 0 };
        break;
      }
      const { ball } = idea.state;
      // Behind a wall is farther than it looks.
      const hidden = walls.some((wall) => {
        for (let k = 1; k < 12; k++) {
          const at = {
            x: ball.x + ((cup[0] - ball.x) * k) / 12,
            y: ball.y + ((cup[1] - ball.y) * k) / 12,
          };
          if (at.x > wall.x && at.x < wall.x + wall.w && at.y > wall.y && at.y < wall.y + wall.h)
            return true;
        }
        return false;
      });
      const wet = (idea.state.strokes[state.hole] ?? 0) - before - 1;
      const left = length(ball.x - cup[0], ball.y - cup[1]) + (hidden ? 4 : 0) + wet * 8;
      if (left < best.left) best = { aim, left };
    }
    game.hit({
      angle: best.aim.angle + rng.normal(0, 0.05 * hand.error),
      power: best.aim.power * (1 + rng.normal(0, 0.09 * hand.error)),
    });
  }
  return game.result;
}

export function breakBricks(game: Bricks, hand: FunHand, rng: Rng): number {
  const { state } = game;
  let finger = HALL.width / 2;
  let aside = 0;
  let luck = 0.5;
  const seen: number[] = [];
  while (game.result === null) {
    const falling = state.balls.filter(({ vy }) => vy < 0).sort((a, b) => a.y - b.y)[0];
    if (falling) {
      // Where it will come down, with the walls in mind if he is clever.
      const time = (falling.y - PADDLE_Y) / Math.max(1, -falling.vy);
      let x = falling.x + falling.vx * time * (0.4 + 0.6 * hand.clever);
      for (let i = 0; i < 4 && (x < 0 || x > HALL.width); i++) x = x < 0 ? -x : 2 * HALL.width - x;
      // A good hand sends the ball to a brick that is left, with the right part of the paddle.
      const goal = state.bricks[Math.floor(state.bricks.length * luck)];
      const way = goal ? atan2(goal.y - PADDLE_Y, goal.x + 0.6 - x) : 1.57;
      const part = clamp((1.57 - way) / 1.02, -0.75, 0.75) * game.paddleHalf;
      seen.push(x + aside - part * Math.max(0, hand.clever * 2 - 1));
    } else {
      luck = rng.range(0, 1);
      aside = rng.normal(0, 0.25 + 0.8 * hand.error);
      seen.push(state.balls[0]?.x ?? finger);
    }
    if (seen.length > steps(hand.delay)) finger = seen.shift() ?? finger;
    game.step(finger);
  }
  return game.result;
}

export function fryPancakes(game: Cooking, hand: FunHand, rng: Rng): number {
  const { state } = game;
  const goals = state.pans.map(() => 0.7);
  let busy = 0;
  // Beginners look after fewer pans at once.
  const pans = hand.clever >= 0.5 ? 4 : 3;
  while (game.result === null) {
    let touch: number | null = null;
    if (--busy <= 0) {
      const due = state.pans
        .map((cake, place) => ({ cake, place }))
        .filter(
          ({ cake, place }) =>
            place < pans && (cake === null || cake.brown >= (goals[place] ?? 0.7)),
        )
        .sort((a, b) => (b.cake?.brown ?? 0) - (a.cake?.brown ?? 0))[0];
      if (due) {
        touch = due.place;
        const middle = (GOLDEN[0] + GOLDEN[1]) / 2 - hand.delay * 0.3;
        goals[due.place] = clamp(middle + rng.normal(0, 0.16 * hand.error), 0.3, 1.05);
        busy = steps(hand.delay * 1.4 + 0.12);
      }
    }
    game.step(touch);
  }
  return game.result;
}

export function drum(game: Drumming, hand: FunHand, rng: Rng): number {
  const plan = game.state.notes
    .filter(() => !rng.chance(0.16 * hand.error))
    .map(({ at, drum: which }) => ({
      at: Math.round(at + rng.normal(0, steps(0.075) * hand.error + 2)),
      which,
    }))
    .sort((a, b) => a.at - b.at);
  while (game.result === null) {
    const now: number[] = [];
    while (plan[0] && plan[0].at <= game.state.steps) now.push(plan.shift()?.which ?? 0);
    game.step(now);
  }
  return game.result;
}
