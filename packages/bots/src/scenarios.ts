import {
  createBall,
  createPlayer,
  distance,
  dmath,
  evenAttributes,
  GOAL_LINE,
  Moment,
  offsidePlayers,
  Rng,
  type MomentEvent,
  type MomentKind,
  type Player,
  type Role,
  type Side,
} from '@pk/core';
import { momentSetup, playMoment } from './player.ts';
import type { BotName } from './shooter.ts';

/** The behaviours of plan section 6.2. Each function plays one seed: true if it was right. */
export const AI_SCENARIOS = {
  strikerShootsOrDribbles,
  pressuredPlayerPasses,
  wingerOnside,
  centreBackGoalSide,
  teammatesSpread,
  nobodyIdle,
  keeperStaysHome,
} as const satisfies Record<string, (seed: number) => boolean>;

export type ScenarioName = keyof typeof AI_SCENARIOS;

const BOT_LEVELS: readonly BotName[] = ['weak', 'avg', 'top'];
const level = (seed: number): BotName => BOT_LEVELS[seed % 3] ?? 'avg';

interface Actor {
  readonly side: Side;
  readonly role: Role;
  /** Metres from the goal line, and to the left. */
  readonly distance: number;
  readonly y: number;
}

/**
 * A scene of computer players only. The played person is an idle defender far away. The
 * first actor has the ball.
 */
function stage(seed: number, actors: readonly Actor[]): Moment {
  const setup = momentSetup('slideTackle', level(seed), seed);
  const moment = new Moment({ ...setup, attributes: evenAttributes(50) });
  const { state } = moment;
  const first = actors[0];
  if (!first) throw new Error('a scene needs actors');
  const ball = { x: GOAL_LINE - first.distance, y: first.y };
  state.others = actors.map((actor, i): Player => {
    const x = GOAL_LINE - actor.distance;
    const home = { x: x - ball.x, y: actor.y - ball.y * 0.35 };
    return createPlayer(i + 1, actor.side, actor.role, setup.defenderSkill, x, actor.y, home);
  });
  state.ball = createBall(ball.x, ball.y);
  state.owner = 1;
  state.script = null;
  state.me.x = -20;
  state.me.y = 30;
  state.me.offBalance = 100_000;
  return moment;
}

/** Plays until the first kick, at most for some seconds. */
function firstKick(
  moment: Moment,
  seconds: number,
): { readonly shot: boolean; readonly to: number | null; readonly forward: number } | null {
  let kick: { shot: boolean; to: number | null; forward: number } | null = null;
  const onEvent = (event: MomentEvent): void => {
    if (event.type !== 'kick' || kick) return;
    kick = { shot: event.shot, to: moment.state.intended, forward: moment.state.ball.vx };
  };
  for (let i = 0; i < (seconds + 0.8) * 120 && !kick && moment.state.phase !== 'over'; i++) {
    moment.step([], onEvent);
  }
  return kick;
}

/** Alone in front of the keeper he shoots or dribbles and never plays the ball back. */
function strikerShootsOrDribbles(seed: number): boolean {
  const rng = Rng.fromSeed(seed).fork('scene');
  const from = rng.range(9, 18);
  const side = rng.range(-6, 6);
  const moment = stage(seed, [
    { side: 'attack', role: 'striker', distance: from, y: side },
    { side: 'attack', role: 'midfielder', distance: from + rng.range(7, 11), y: rng.range(-6, 6) },
    { side: 'attack', role: 'winger', distance: from + rng.range(3, 8), y: side + 14 },
    { side: 'defence', role: 'centreBack', distance: from + rng.range(3, 6), y: rng.range(-6, 6) },
  ]);
  const kick = firstKick(moment, 3);
  return !kick || kick.shot || kick.forward > 0;
}

/** Under pressure he gives the ball to a free teammate ten metres away. */
function pressuredPlayerPasses(seed: number): boolean {
  const rng = Rng.fromSeed(seed).fork('scene');
  const from = rng.range(30, 45);
  const side = rng.range(-12, 12);
  // Free means that nobody stands near him or in between.
  const angle = rng.range(0.6, 1.5) * rng.pick([-1, 1]);
  const mate = { x: from - dmath.cos(angle) * 10, y: side + dmath.sin(angle) * 10 };
  const moment = stage(seed, [
    { side: 'attack', role: 'midfielder', distance: from, y: side },
    { side: 'attack', role: 'midfielder', distance: mate.x, y: mate.y },
    {
      side: 'defence',
      role: 'midfielder',
      distance: from - rng.range(0.9, 1.5),
      y: side - Math.sign(angle) * rng.range(0.3, 1),
    },
    { side: 'defence', role: 'centreBack', distance: from - 16, y: side - Math.sign(angle) * 4 },
    { side: 'defence', role: 'centreBack', distance: from - 18, y: mate.y + Math.sign(angle) * 6 },
  ]);
  const kick = firstKick(moment, 2);
  return kick !== null && !kick.shot && kick.to === 2;
}

const OPEN_PLAY: readonly MomentKind[] = [
  'edgeShot',
  'finalPass',
  'cross',
  'switchPlay',
  'oneTwo',
  'counter',
  'interception',
  'track',
  'getOpen',
  'wingRun',
  'slideTackle',
];

/** Plays a normal moment and looks at every world step. */
function watch(
  kind: MomentKind,
  seed: number,
  look: (moment: Moment) => void,
  onEvent: (event: MomentEvent, moment: Moment) => void = () => {},
): void {
  const seen: { moment: Moment | null } = { moment: null };
  let step = -1;
  playMoment(
    momentSetup(kind, level(seed), seed),
    level(seed),
    (event) => {
      if (seen.moment) onEvent(event, seen.moment);
    },
    0,
    (moment) => {
      seen.moment = moment;
      const { phase, worldSteps } = moment.state;
      // Seconds on the pitch count, not those of the player who watches in slow motion.
      if (phase !== 'over' && phase !== 'intro' && worldSteps !== step) look(moment);
      step = worldSteps;
    },
  );
}

/** A winger waits for the pass before he runs behind the line. */
function wingerOnside(seed: number): boolean {
  const kinds: readonly MomentKind[] = ['finalPass', 'switchPlay', 'getOpen', 'edgeShot'];
  let right = true;
  let before: { others: Player[]; keeperX: number; ballX: number } | null = null;
  watch(
    kinds[seed % kinds.length] ?? 'finalPass',
    seed,
    ({ state }) => {
      before = {
        others: state.others.map((player) => ({ ...player })),
        keeperX: state.keeper.x,
        ballX: state.ball.x,
      };
    },
    (event) => {
      if (event.type !== 'kick' || event.shot || !before) return;
      const { others, keeperX, ballX } = before;
      const attackers = others.filter(({ side, role }) => side === 'attack' && role === 'winger');
      const defenders = others.filter(({ side }) => side === 'defence');
      if (offsidePlayers({ x: ballX, y: 0 }, attackers, defenders, keeperX).length > 0)
        right = false;
    },
  );
  return right;
}

/**
 * During a counter a centre back is between the ball and the goal. It is about where he
 * runs, so it ends with the first duel: a man who was dribbled past is behind the ball.
 */
function centreBackGoalSide(seed: number): boolean {
  let steps = 0;
  let good = 0;
  let duel = false;
  watch('counter', seed, ({ state }) => {
    duel ||= state.others.some(({ role, offBalance }) => role === 'centreBack' && offBalance > 0);
    duel ||= state.shot || state.rebounds > 0;
    if (duel || state.liveSteps < 60) return;
    steps++;
    const { ball } = state;
    const between = state.others.some((player) => {
      if (player.role !== 'centreBack' || player.x < ball.x + 0.3) return false;
      const share = (player.x - ball.x) / Math.max(1, GOAL_LINE - ball.x);
      return Math.abs(player.y - ball.y * (1 - share)) < 4.5;
    });
    if (between) good++;
  });
  return steps === 0 || good / steps >= 0.9;
}

const inBox = ({ x, y }: { x: number; y: number }): boolean =>
  GOAL_LINE - x < 16.5 && Math.abs(y) < 20.2;

/** Two teammates are never closer than three metres for more than a second. */
function teammatesSpread(seed: number): boolean {
  const close = new Map<string, number>();
  let right = true;
  watch(OPEN_PLAY[seed % OPEN_PLAY.length] ?? 'finalPass', seed, ({ state }) => {
    for (const [i, a] of state.others.entries()) {
      for (const b of state.others.slice(i + 1)) {
        if (a.side !== b.side) continue;
        const key = `${a.id} ${b.id}`;
        const together = distance(a, b) < 3 && !inBox(a) && !inBox(b);
        const steps = together ? (close.get(key) ?? 0) + 1 : 0;
        close.set(key, steps);
        if (steps > 120) right = false;
      }
    }
  });
  return right;
}

/** Nobody stands still for two seconds while the ball is in play near him. */
function nobodyIdle(seed: number): boolean {
  const still = new Map<number, number>();
  let right = true;
  watch(OPEN_PLAY[seed % OPEN_PLAY.length] ?? 'finalPass', seed, ({ state }) => {
    for (const player of state.others) {
      const idle =
        dmath.length(player.vx, player.vy) < 0.3 &&
        distance(player, state.ball) < 25 &&
        player.offBalance === 0;
      const steps = idle ? (still.get(player.id) ?? 0) + 1 : 0;
      still.set(player.id, steps);
      if (steps > 240) right = false;
    }
  });
  return right;
}

/** The keeper leaves his goal only for a near attacker or a ball he can get. */
function keeperStaysHome(seed: number): boolean {
  let right = true;
  watch(OPEN_PLAY[seed % OPEN_PLAY.length] ?? 'finalPass', seed, ({ state }) => {
    const { keeper, ball } = state;
    const out = GOAL_LINE - keeper.x;
    const ballAway = distance(ball, { x: GOAL_LINE, y: 0 });
    if (out > 3.5 && ballAway > 19) right = false;
    if (Math.abs(keeper.y) > 9 && ballAway > 19) right = false;
  });
  return right;
}

/** Share of the seeds in which the behaviour was right, in percent. */
export function measureScenario(name: ScenarioName, firstSeed: number, seeds: number): number {
  let right = 0;
  for (let i = 0; i < seeds; i++) if (AI_SCENARIOS[name](firstSeed + i)) right++;
  return (right / seeds) * 100;
}
