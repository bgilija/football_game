import {
  ALL_KINDS,
  bisectorPoint,
  distance,
  dmath,
  evenAttributes,
  GOAL_LINE,
  groundPassSpeed,
  hashState,
  isSuccess,
  MEET_WIDTH,
  meetPower,
  Moment,
  offsideLine,
  passChance,
  PITCH_WIDTH,
  POST_Y,
  Rng,
  WALL_DISTANCE,
  type Command,
  type MomentEvent,
  type MomentKind,
  type MomentSetup,
  type Player,
} from '@pk/core';
import {
  BOTS,
  heightAt,
  planCurled,
  planShot,
  wallClearance,
  type BotName,
  type BotProfile,
  type PlannedShot,
} from './shooter.ts';

export function momentSetup(kind: MomentKind, bot: BotName, seed: number): MomentSetup {
  const { skill } = BOTS[bot];
  return {
    kind,
    seed,
    attributes: evenAttributes(skill),
    foot: 'right',
    energy: 1,
    keeperSkill: skill,
    defenderSkill: skill,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
  };
}

/** The hardest free kick that still clears the wall and dips under the bar. */
function planOverWall(moment: Moment, targetY: number): PlannedShot {
  const { ball, me } = moment.state;
  const wallX = ball.x + WALL_DISTANCE * dmath.cos(me.facing);
  let plan = planShot(moment, targetY, 2, 0.5);
  for (let power = 0.95; power >= 0.5; power -= 0.05) {
    plan = planShot(moment, targetY, 2, power);
    if (heightAt(moment, plan, wallX) > 2.45) break;
  }
  return plan;
}

/** The last planned free kick: the same place is tried many times with different luck. */
let planned: { readonly key: string; readonly intent: Intent } | null = null;

function freeKick(moment: Moment, targetY: number, variation: number): Intent {
  const { ball } = moment.state;
  const { shooting, technique } = moment.setup.attributes;
  const key = [ball.x, ball.y, targetY, variation, shooting, technique].join(' ');
  if (planned?.key !== key) {
    const intent =
      variation === 0
        ? { plan: planOverWall(moment, targetY) }
        : bentFreeKick(moment, targetY, variation);
    planned = { key, intent };
  }
  return planned.intent;
}

/** Bends the ball round or over the wall into the corner that the wall protects. */
function bentFreeKick(moment: Moment, targetY: number, variation: number): Intent {
  // From outside the wall towards the near post, or over it with some bend.
  const outside = targetY > 0 ? 1 : -1;
  const bend = [0, -0.75, 0.6, -0.5][variation] ?? 0;
  const cx = bend * outside;
  let best: Intent = { plan: planOverWall(moment, targetY) };
  let bestScore = -Infinity;
  for (let power = 1; power >= 0.5; power -= 0.1) {
    for (const height of [0.8, 1.9]) {
      const plan = planCurled(moment, targetY, height, power, cx);
      const score = Math.min(0.35, wallClearance(moment, plan, cx)) + power * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = { plan, cx };
      }
    }
  }
  return best;
}

/** Power that gives a pass this speed. */
function passPower(speed: number): number {
  return dmath.clamp(dmath.pow(Math.max(0, (speed - 6) / 18), 1 / 1.15), 0.1, 1);
}

interface Intent {
  readonly plan: PlannedShot;
  readonly cx?: number;
}

/**
 * Different ways to approach the same moment. The check that a moment can be solved tries
 * them all; ordinary bots use the first.
 */
export const VARIATIONS = 4;

/** Plays a whole moment with real commands. Returns the finished moment. */
export function playMoment(
  setup: MomentSetup,
  bot: BotName | BotProfile,
  onEvent: (event: MomentEvent) => void = () => {},
  variation = 0,
  onStep: (moment: Moment) => void = () => {},
): Moment {
  const moment = new Moment(setup);
  const profile = typeof bot === 'string' ? BOTS[bot] : bot;
  const hand = Rng.fromSeed(setup.luck ?? setup.seed).fork('bot play');
  let thinkIn = 0;
  let aimFor = -1;
  let contact: Command | null = null;

  for (let step = 0; step < 60 * 120 && moment.state.phase !== 'over'; step++) {
    const commands: Command[] = [];
    const { phase } = moment.state;
    if (phase === 'live' && --thinkIn <= 0) {
      thinkIn = 24; // decides five times a second, like a quick human
      const intent = strikeIntent(moment, profile, hand, variation);
      if (intent) {
        const { plan, cx = 0 } = intent;
        commands.push({
          type: 'aim',
          heading: plan.heading + (hand.normal(0, profile.aimError) * dmath.PI) / 180,
          power: dmath.clamp(plan.power + hand.normal(0, profile.powerError), 0.1, 1),
        });
        contact = {
          type: 'contact',
          cx: cx + hand.normal(0, profile.contactError),
          cy: plan.cy + hand.normal(0, profile.contactError),
        };
        aimFor = 50;
      } else commands.push(...run(moment, hand, variation));
    }
    if (phase === 'meet' && moment.state.phaseSteps === 80) {
      commands.push(meet(moment, profile, hand, variation));
    }
    if (phase === 'aim' && --aimFor <= 0) commands.push({ type: 'release' });
    if (phase === 'contact' && contact) commands.push(contact);
    onStep(moment);
    moment.step(commands, onEvent);
  }
  return moment;
}

/** Hits a ball from the air: into a corner of the goal, or far away from the own one. */
function meet(moment: Moment, profile: BotProfile, hand: Rng, variation: number): Command {
  const { keeper, met } = moment.state;
  const place = moment.ballToStrike();
  let cx: number;
  let cy = -0.5;
  if (moment.defending) cx = [0.4, -0.4, 0, 0.7][variation] ?? 0;
  else {
    const shadow = keeper.y - bisectorPoint(place.x, place.y, GOAL_LINE - keeper.x).y * 0.2;
    let side = shadow > place.y * 0.25 ? -1 : 1;
    if (variation % 2 === 1) side = -side;
    const targetY = side * (POST_Y - profile.margin);
    const height = variation < 2 ? 0.5 : 1.5;
    cx = targetY / MEET_WIDTH;
    cy = planShot(moment, targetY, height, meetPower(met ?? 0)).cy;
  }
  // The ball moves, so the finger is less exact than on a resting one.
  const error = profile.contactError * 1.3;
  return { type: 'contact', cx: cx + hand.normal(0, error), cy: cy + hand.normal(0, error) };
}

const opponentsOf = (moment: Moment): Player[] =>
  moment.state.others.filter(({ side }) => side !== moment.state.me.side);
const matesOf = (moment: Moment): Player[] =>
  moment.state.others.filter(({ side }) => side === moment.state.me.side);

/** Whether and how to kick now. */
function strikeIntent(
  moment: Moment,
  profile: BotProfile,
  hand: Rng,
  variation: number,
): Intent | null {
  const { me, keeper, owner, ball, meeting } = moment.state;
  if (!moment.canStrike) return null;
  const { kind } = moment.setup;
  const { objective } = moment.info;
  const goalAway = dmath.length(GOAL_LINE - me.x, me.y);
  const opponents = opponentsOf(moment);
  const shot = (power: number, height = hand.range(0.3, 1.6)): Intent => {
    const from = meeting && owner !== 0 ? meeting : ball;
    const keeperSide = keeper.y - bisectorPoint(from.x, from.y, GOAL_LINE - keeper.x).y * 0.2;
    let side = keeperSide > from.y * 0.25 ? -1 : 1;
    if (variation % 2 === 1) side = -side;
    return { plan: planShot(moment, side * (POST_Y - profile.margin), height, power) };
  };

  const mark = moment.state.course?.marks.find(({ state }) => state === 'waiting');
  if (mark && kind === 'targets') return { plan: planShot(moment, mark.y, mark.z, 0.85) };
  if (mark && kind === 'gates') return ground(moment, mark.x, mark.y);

  // After a rebound any of these situations is simply a chance to score.
  if (!moment.defending && moment.state.rebounds > 0 && !moment.setPiece) return shot(0.9);
  if (moment.defending) {
    // Away from the goal, high, to the nearer side.
    if (owner !== 0 && moment.info.objective !== 'clear') return null;
    const away = ball.y >= 0 ? 1 : -1;
    const turn = variation % 2 === 0 ? 0.75 : 0.35;
    return { plan: { heading: dmath.PI - away * turn, power: 1, cy: -0.45 } };
  }
  switch (kind) {
    case 'penalty':
      return shot(0.9);
    case 'freeKick': {
      const near = me.y >= 0 ? 1 : -1;
      return freeKick(moment, near * (POST_Y - profile.margin), variation);
    }
    case 'volley':
    case 'header':
    case 'rebound':
      return shot(0.8, hand.range(0.3, 1.2));
    case 'corner':
    case 'cross':
      return cross(moment, variation);
    case 'oneOnOne':
    case 'edgeShot':
    case 'counter': {
      if (owner !== 0) return null;
      const keeperAway = distance(keeper, me);
      const from = [13, 17, 10, 20][variation] ?? 13;
      if (goalAway < from || keeperAway < 4.5 || (kind === 'edgeShot' && variation !== 2)) {
        return shot(0.92);
      }
      if (kind === 'counter' && variation === 1) return bestPass(moment, 0.6);
      return null;
    }
    case 'finalPass':
      return bestPass(moment, [0.5, 0.35, 0.65, 0.2][variation] ?? 0.5);
    case 'switchPlay': {
      const target = matesOf(moment).at(-1);
      if (!target) return null;
      return lofted(moment, target.x + 1.5 + variation, target.y, 26);
    }
    case 'oneTwo': {
      const [mate] = matesOf(moment);
      if (!mate || moment.state.fed) return null;
      if (passChance(ball, mate, opponents) < 0.45 && moment.state.liveSteps < 240) return null;
      return ground(moment, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3);
    }
    default:
      if (objective === 'advance' && variation === 3) return cross(moment, 0);
      return null;
  }
}

function ground(moment: Moment, x: number, y: number): Intent {
  const { ball } = moment.state;
  const metres = dmath.length(x - ball.x, y - ball.y);
  const heading = dmath.atan2(y - ball.y, x - ball.x);
  return { plan: { heading, power: passPower(groundPassSpeed(metres) * 1.05), cy: 0.85 } };
}

/** A high ball: for each contact the power that brings it down at the target. */
function lofted(moment: Moment, x: number, y: number, degrees: number): Intent {
  const { ball } = moment.state;
  const metres = dmath.length(x - ball.x, y - ball.y);
  const heading = dmath.atan2(y - ball.y, x - ball.x);
  const cy = -dmath.pow((degrees - 6) / 32, 1 / 1.6);
  const angle = (degrees * dmath.PI) / 180;
  const speed =
    Math.sqrt((9.81 * metres) / (2 * dmath.sin(angle) * dmath.cos(angle))) * (1 + 0.0025 * metres);
  return { plan: { heading, power: passPower(speed), cy } };
}

function cross(moment: Moment, variation: number): Intent | null {
  const mates = matesOf(moment);
  const target = mates[variation % mates.length];
  if (!target) return null;
  // A little beyond him, so that the ball is still high above his head on the way.
  const { ball } = moment.state;
  const metres = Math.max(1, distance(ball, target));
  const beyond = 2.4;
  const x = target.x + ((target.x - ball.x) / metres) * beyond + target.vx * 0.5;
  const y = target.y + ((target.y - ball.y) / metres) * beyond + target.vy * 0.5;
  return lofted(moment, x, y, variation < 2 ? 27 : 22);
}

/** The pass with the best chance into a dangerous place, if it is good enough. */
function bestPass(moment: Moment, least: number): Intent | null {
  const { ball, keeper } = moment.state;
  const opponents = opponentsOf(moment);
  const line = Math.max(offsideLine(opponents, keeper.x), ball.x);
  let best: Intent | null = null;
  let bestScore = 0;
  for (const mate of matesOf(moment)) {
    if (mate.x > line - 0.1) continue;
    for (const ahead of [0, 3, 6, 9]) {
      const x = Math.min(GOAL_LINE - 6, mate.x + mate.vx * 0.4 + ahead);
      const y = mate.y + mate.vy * 0.4 - Math.sign(mate.y) * ahead * 0.2;
      const chance = passChance(ball, { x, y }, opponents);
      const score = chance * (1 + 0.02 * (x - ball.x));
      if (chance > least && score > bestScore) {
        bestScore = score;
        best = ground(moment, x, y);
      }
    }
  }
  // Better a doubtful pass than none.
  if (!best && moment.state.liveSteps > 420) {
    const [mate] = matesOf(moment);
    if (mate) return ground(moment, mate.x + 4, mate.y);
  }
  return best;
}

const towards = (from: Player, x: number, y: number, effort = 1): Command => {
  const away = Math.max(0.01, dmath.length(x - from.x, y - from.y));
  const push = away < 0.4 ? 0 : effort;
  return { type: 'move', x: ((x - from.x) / away) * push, y: ((y - from.y) / away) * push };
};

/** Running, feints, slides and calls. */
function run(moment: Moment, hand: Rng, variation: number): Command[] {
  const { me, ball, owner, others, feintIn, keeper, liveSteps } = moment.state;
  const { kind } = moment.setup;
  const opponents = opponentsOf(moment);
  if (moment.setPiece) return [];
  const place = moment.meetingPlace;
  if (place) return [towards(me, place.x, place.y)];
  if (moment.defending) return defend(moment, variation);

  const gate = moment.state.course?.marks.find(({ state }) => state === 'waiting');
  if (gate) return [towards(me, gate.x + 0.6, gate.y)];

  if (owner === 0) {
    const commands: Command[] = [];
    const closest = Math.min(9, ...opponents.map((d) => distance(d, me) + d.offBalance / 60));
    if (closest < 1.7 && feintIn === 0) {
      commands.push({ type: 'feint', side: hand.pick([-1, 1]) });
    }
    if (kind === 'wingRun') {
      // Round the full back on the outside or the inside.
      const outside = variation % 2 === 0 ? 1 : -1;
      const flank = me.y >= 0 ? 1 : -1;
      const back = others[0];
      const past = back !== undefined && me.x > back.x + 0.5;
      const lane = past ? me.y : dmath.clamp((back?.y ?? 0) + flank * outside * 4, -32, 32);
      commands.push(
        towards(me, me.x + 5, Math.min(PITCH_WIDTH / 2 - 1.5, Math.abs(lane)) * Math.sign(lane)),
      );
      return commands;
    }
    if (kind === 'finalPass' || kind === 'switchPlay') {
      commands.push(towards(me, me.x + 3, me.y, 0.4));
      return commands;
    }
    commands.push(towards(me, GOAL_LINE, 0));
    return commands;
  }

  if (moment.state.rebounds > 0) return [{ type: 'move', x: 0, y: 0 }];
  if (kind === 'oneTwo' && moment.state.intended === 0) return [{ type: 'move', x: 0, y: 0 }];
  if (kind === 'oneTwo') return [towards(me, me.x + 6, me.y * 0.9 + (me.y >= 0 ? 1.5 : -1.5))];
  if (kind === 'beatOffside') {
    if (moment.state.intended === 0) return [{ type: 'move', x: 0, y: 0 }];
    // Starts far enough behind the line to be onside when the pass is played.
    const line = offsideLine(opponents, keeper.x);
    const room = [3.6, 4.4, 3, 5.2][variation] ?? 3.6;
    const running = me.vx > 1.5;
    if (running || line - me.x > room) return [towards(me, GOAL_LINE - 6, me.y)];
    return [{ type: 'move', x: -0.5, y: 0 }];
  }
  if (kind === 'getOpen') {
    if (moment.state.intended === 0) return [{ type: 'move', x: 0, y: 0 }];
    const passer = others[0];
    if (!passer) return [];
    // The place near him with the clearest way for the ball.
    let best = { x: me.x, y: me.y };
    let bestScore = -1;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * 2 * dmath.PI + variation;
      const x = Math.min(offsideLine(opponents, keeper.x) - 0.5, me.x + dmath.cos(angle) * 5);
      const y = me.y + dmath.sin(angle) * 5;
      const score = passChance(passer, { x, y }, opponents);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
    const commands = [towards(me, best.x, best.y)];
    if (liveSteps > 120 && passChance(passer, me, opponents) > 0.5) commands.push({ type: 'call' });
    return commands;
  }
  // A ball on its way is met without steering.
  return ball.grounded ? [] : [{ type: 'move', x: 0, y: 0 }];
}

function defend(moment: Moment, variation: number): Command[] {
  const { me, ball, owner, others, script, intended } = moment.state;
  const carrier = owner === null ? null : others[owner - 1];
  if (!carrier) {
    // The ball is loose or on its way: cut it off.
    const lead = 0.35 + variation * 0.1;
    const target = intended === null ? null : others[intended - 1];
    if (target && distance(target, ball) < distance(me, ball) * 0.6) {
      return [towards(me, target.x, target.y)];
    }
    return [towards(me, ball.x + ball.vx * lead, ball.y + ball.vy * lead)];
  }
  const { kind } = moment.setup;
  if (kind === 'interception' || kind === 'track') {
    const target = others[(script?.to ?? 1) - 1];
    if (target) {
      // In the lane, a step in front of the receiver.
      const share = kind === 'track' ? 0.9 : ([0.72, 0.8, 0.62, 0.88][variation] ?? 0.72);
      const x = carrier.x + (target.x + target.vx * 0.4 - carrier.x) * share;
      const y = carrier.y + (target.y + target.vy * 0.4 - carrier.y) * share;
      return [towards(me, x, y)];
    }
  }
  const away = distance(me, ball);
  const heading = dmath.atan2(ball.y + ball.vy * 0.2 - me.y, ball.x + ball.vx * 0.2 - me.x);
  const reach = [2.1, 2.7, 1.7, 3][variation] ?? 2.1;
  if (away < reach && (kind !== 'block' || variation < 2)) return [{ type: 'slide', heading }];
  if (kind === 'block') {
    // Into the lane between the ball and the goal.
    const share = 1.6 + variation * 0.3;
    const goal = Math.max(1, dmath.length(GOAL_LINE - ball.x, ball.y));
    return [
      towards(me, ball.x + ((GOAL_LINE - ball.x) / goal) * share, ball.y - (ball.y / goal) * share),
    ];
  }
  return [towards(me, ball.x + carrier.vx * 0.35 + 0.6, ball.y + carrier.vy * 0.35)];
}

/** Chance of success over many lucks, stopping early once the answer is clear. */
export function successRate(
  setup: MomentSetup,
  bot: BotName | BotProfile,
  variation: number,
  runs: number,
  enough = Infinity,
  firstLuck = 1,
): { readonly successes: number; readonly runs: number } {
  let successes = 0;
  for (let i = 0; i < runs; i++) {
    const { state } = playMoment({ ...setup, luck: firstLuck + i }, bot, undefined, variation);
    if (state.outcome && isSuccess(state.outcome)) successes++;
    if (successes >= enough) return { successes, runs: i + 1 };
  }
  return { successes, runs };
}

/** Fingerprint of many complete moments, to compare engines. */
export function hashMoments(seed: number, count: number): string {
  return hashState(
    Array.from({ length: count }, (_, i) => {
      const kind = ALL_KINDS[i % ALL_KINDS.length] ?? 'oneOnOne';
      return playMoment(momentSetup(kind, 'avg', seed + i), 'avg').state as unknown as object;
    }),
  );
}
