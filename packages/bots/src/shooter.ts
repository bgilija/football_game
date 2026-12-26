import {
  copyBall,
  dmath,
  evenAttributes,
  GOAL_LINE,
  kick,
  Moment,
  POST_Y,
  Rng,
  stepBall,
  strike,
  type Command,
  type MomentSetup,
  type Outcome,
} from '@pk/core';
import { CALM } from './reference-shots.ts';

/** A bot is a skill level plus the shakiness of the hand that plays it. */
export interface BotProfile {
  readonly skill: number;
  /** Standard deviations of the input: degrees, share of power, contact radius. */
  readonly aimError: number;
  readonly powerError: number;
  readonly contactError: number;
  /** Distance from the post it dares to aim at, metres. */
  readonly margin: number;
}

export const BOTS = {
  weak: { skill: 35, aimError: 2.5, powerError: 0.12, contactError: 0.2, margin: 0.9 },
  avg: { skill: 60, aimError: 1.2, powerError: 0.07, contactError: 0.1, margin: 0.7 },
  top: { skill: 90, aimError: 0.4, powerError: 0.03, contactError: 0.04, margin: 0.5 },
} as const satisfies Record<string, BotProfile>;

export type BotName = keyof typeof BOTS;

export interface PlannedShot {
  readonly heading: number;
  readonly power: number;
  readonly cy: number;
}

/** Height at which an error-free ball passes a line across the pitch. */
export function heightAt(moment: Moment, shot: PlannedShot, x: number): number {
  const ghost = copyBall(moment.state.ball);
  const { velocity, spin } = strike(
    moment.state.me,
    { ...shot, cx: 0 },
    moment.setup.attributes,
    { pressure: 0, energy: 1, weakFoot: false },
    [0, 0, 0],
  );
  kick(ghost, velocity, spin);
  while (ghost.x < x && ghost.vx > 0.5) stepBall(ghost, CALM);
  return ghost.z;
}

/** Input that would send an error-free ball to a point on the goal line. */
export function planShot(
  moment: Moment,
  targetY: number,
  targetZ: number,
  power: number,
): PlannedShot {
  const { ball } = moment.state;
  const heading = dmath.atan2(targetY - ball.y, GOAL_LINE - ball.x);
  let low = -1; // under the ball: high shot
  let high = 1;
  for (let i = 0; i < 9; i++) {
    const cy = (low + high) / 2;
    const height = heightAt(moment, { heading, power, cy }, GOAL_LINE - 0.3);
    if (height > targetZ) low = cy;
    else high = cy;
  }
  return { heading, power, cy: (low + high) / 2 };
}

/** Plays one shot from a fixed place through the real moment, with real commands. */
export function takeShot(setup: MomentSetup, bot: BotProfile): Outcome {
  const moment = new Moment(setup);
  const hand = Rng.fromSeed(setup.seed).fork('bot hand');
  while (moment.state.phase === 'intro') moment.step();
  // The corner with more room beside the keeper.
  const { keeper, ball } = moment.state;
  const atLine = keeper.y + ((keeper.y - ball.y) / (keeper.x - ball.x)) * (GOAL_LINE - keeper.x);
  const side = Math.abs(atLine) < 0.15 ? hand.pick([-1, 1]) : atLine > 0 ? -1 : 1;
  const plan = planShot(moment, side * (POST_Y - bot.margin), hand.range(0.3, 1.4), 0.93);
  const heading = plan.heading + (hand.normal(0, bot.aimError) * dmath.PI) / 180;
  const power = dmath.clamp(plan.power + hand.normal(0, bot.powerError), 0.2, 1);
  const play = (command: Command): void => moment.step([command]);
  play({ type: 'aim', heading, power });
  play({ type: 'release' });
  play({
    type: 'contact',
    cx: hand.normal(0, bot.contactError),
    cy: plan.cy + hand.normal(0, bot.contactError),
  });
  while (moment.state.phase !== 'over') moment.step();
  return moment.state.outcome ?? 'late';
}

export const SITUATIONS = {
  penalty: 11,
  shot12m: 12,
  shot16m: 16,
  shot25m: 25,
} as const;

export type Situation = keyof typeof SITUATIONS;

export function shotSetup(situation: Situation, bot: BotName, seed: number): MomentSetup {
  const place = Rng.fromSeed(seed).fork('place');
  const penalty = situation === 'penalty';
  return {
    kind: penalty ? 'penalty' : 'oneOnOne',
    seed,
    attributes: evenAttributes(BOTS[bot].skill),
    foot: 'right',
    energy: 1,
    keeperSkill: BOTS[bot].skill, // everyone meets goalkeepers of his own level
    defenderSkill: 50,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
    spot: { distance: SITUATIONS[situation], side: penalty ? 0 : place.range(-5, 5) },
    opponents: 0,
  };
}

/** How many shots ended in each way. */
export function measureShots(
  situation: Situation,
  bot: BotName,
  firstSeed: number,
  shots: number,
): Partial<Record<Outcome, number>> {
  const counts: Partial<Record<Outcome, number>> = {};
  for (let i = 0; i < shots; i++) {
    const outcome = takeShot(shotSetup(situation, bot, firstSeed + i), BOTS[bot]);
    counts[outcome] = (counts[outcome] ?? 0) + 1;
  }
  return counts;
}
