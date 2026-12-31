import {
  bestDistanceOut,
  bisectorPoint,
  createKeeper,
  createPlayer,
  loftedKick,
  type Keeper,
  type Player,
  type Role,
  type Side,
} from '../ai/index.ts';
import { STEPS_PER_SECOND } from '../clock.ts';
import { atan2, clamp, cos, length, PI, sin } from '../dmath.ts';
import {
  BALL_RADIUS,
  createBall,
  GOAL_LINE,
  kick,
  PITCH_WIDTH,
  POST_Y,
  type Ball,
} from '../physics/index.ts';
import { Rng } from '../rng.ts';
import { roomFromVision } from './attributes.ts';
import { coursePlace, createCourse, type Course } from './course.ts';
import type { MomentSetup, Script } from './moment.ts';

/** Beside the body rather than under it, so that the ball can always be seen. */
export const FOOT_SIDE = 0.55;
export const WALL_DISTANCE = 9.15;

export interface Layout {
  me: Player;
  others: Player[];
  keeper: Keeper;
  ball: Ball;
  owner: number | null;
  script: Script | null;
  /** The player the ball is on its way to. */
  intended: number | null;
  /** Running direction at the start, 0-1. */
  move: { x: number; y: number };
  /** Gates and targets of an exercise. */
  course: Course | null;
}

/** Starting positions. Places are given in metres from the goal line and to the left. */
export function createLayout(setup: MomentSetup): Layout {
  const rng = Rng.fromSeed(setup.seed).fork('start');
  const others: Player[] = [];
  const spot = setup.spot ?? place(setup, rng);
  const flank = spot.side >= 0 ? 1 : -1;
  const ballAt = { x: GOAL_LINE - spot.distance, y: spot.side };

  const add = (
    side: Side,
    role: Role,
    distance: number,
    y: number,
    running = { x: 0, y: 0 },
    inWall = false,
  ): Player => {
    const mine = (side === 'attack') === !DEFENSIVE.has(setup.kind);
    const x = GOAL_LINE - distance;
    const player = createPlayer(
      others.length + 1,
      side,
      role,
      mine ? (setup.teamSkill ?? setup.defenderSkill) : setup.defenderSkill,
      x,
      y,
      { x: x - ballAt.x, y: y - ballAt.y * 0.35 },
      inWall,
    );
    player.vx = running.x;
    player.vy = running.y;
    others.push(player);
    return player;
  };
  const near = (value: number, by: number): number => value + rng.range(-by, by);

  let mePlace: { x: number; y: number } | null = null;
  let owner: number | null = 0;
  let script: Script | null = null;
  let intended: number | null = null;
  let ball = createBall(ballAt.x, ballAt.y);
  let move = { x: 0, y: 0 };
  let meRunning = { x: 0, y: 0 };
  let keeperDown = 0;
  const steps = (from: number, to: number): number =>
    Math.round(rng.range(from, to) * STEPS_PER_SECOND);
  const facing = atan2(-ballAt.y, spot.distance);
  const towardsGoal = { x: cos(facing), y: sin(facing) };

  switch (setup.kind) {
    case 'penalty':
    case 'targets':
    case 'slalom':
    case 'gates':
      break;
    case 'oneOnOne': {
      for (let i = 0; i < (setup.opponents ?? 1); i++) {
        const side = rng.chance(0.5) ? 1 : -1;
        add(
          'defence',
          'centreBack',
          spot.distance + rng.range(0.5, 2) + i * 4,
          ballAt.y + side * rng.range(1.8, 3.2),
          { x: towardsGoal.x * 5.5, y: towardsGoal.y * 5.5 },
        );
      }
      if (!setup.spot) {
        meRunning = { x: towardsGoal.x * 4.5, y: towardsGoal.y * 4.5 };
        move = { x: towardsGoal.x * 0.6, y: towardsGoal.y * 0.6 };
      }
      break;
    }
    case 'freeKick': {
      const count = setup.opponents ?? (spot.distance < 21 ? 5 : spot.distance < 25 ? 4 : 3);
      const nearPost = ballAt.y >= 0 ? POST_Y : -POST_Y;
      const angle = atan2(nearPost - ballAt.y, spot.distance);
      // The outer man stands on the line to the post, the others towards the middle.
      const inwards = nearPost > 0 ? -1 : 1;
      for (let i = 0; i < count; i++) {
        const along = (i - 0.5) * 0.72 * inwards;
        const x = ballAt.x + cos(angle) * WALL_DISTANCE - sin(angle) * along;
        const y = ballAt.y + sin(angle) * WALL_DISTANCE + cos(angle) * along;
        add('defence', 'centreBack', GOAL_LINE - x, y, undefined, true);
      }
      break;
    }
    case 'corner': {
      for (const [distance, y] of [
        [5.5, 5],
        [7.5, 0.8],
        [10, 3],
        [12.5, -0.5],
      ] as const) {
        const mate = add('attack', 'striker', near(distance, 0.8), near(y * flank, 1));
        add(
          'defence',
          'centreBack',
          GOAL_LINE - mate.x - rng.range(0.8, 1.6),
          mate.y + rng.range(-0.9, 0.9),
        );
      }
      add('defence', 'fullBack', 3, 3.2 * flank);
      break;
    }
    case 'edgeShot': {
      add(
        'defence',
        'centreBack',
        spot.distance - near(4.4, 0.6),
        ballAt.y * 0.75 + rng.range(-2.6, -1.2),
      );
      add(
        'defence',
        'centreBack',
        spot.distance - near(5, 0.6),
        ballAt.y * 0.75 + rng.range(1.4, 2.8),
      );
      const striker = add('attack', 'striker', near(10.5, 1), -flank * near(5, 1));
      add('defence', 'fullBack', GOAL_LINE - striker.x - 1.4, striker.y + flank * 0.8);
      add('attack', 'winger', near(17, 1.5), flank * near(17, 2));
      break;
    }
    case 'volley':
    case 'header': {
      const high = setup.kind === 'header';
      mePlace = {
        x: GOAL_LINE - (high ? rng.range(7, 9) : rng.range(8, 11)),
        y: flank * rng.range(-1, 3.5),
      };
      const crosser = add('attack', 'winger', spot.distance, ballAt.y);
      owner = crosser.id;
      intended = 0;
      script = {
        at: steps(0.35, 0.6),
        action: 'cross',
        to: 0,
        // A few steps away: he has to run to the place where the ball comes down.
        x: Math.min(GOAL_LINE - 5, mePlace.x + rng.range(0.5, 2.5)),
        y: mePlace.y + rng.pick([-1, 1]) * rng.range(1.8, 3),
        height: high ? 2.05 : 0.75,
      };
      add('defence', 'fullBack', spot.distance - 2.5, ballAt.y - flank * 2.5);
      add(
        'defence',
        'centreBack',
        GOAL_LINE - mePlace.x - rng.range(1.8, 2.6),
        mePlace.y - flank * rng.range(2.4, 3.4),
      );
      const mate = add('attack', 'striker', near(9, 1), -flank * near(6.5, 1));
      add('defence', 'centreBack', GOAL_LINE - mate.x - 1.2, mate.y + flank * 0.8);
      break;
    }
    case 'rebound': {
      owner = null;
      ball = createBall(ballAt.x, ballAt.y, 0.5);
      const away = rng.range(-0.5, 0.5);
      kick(ball, [-cos(away) * rng.range(3, 5), sin(away) * 4, rng.range(1.5, 3)]);
      keeperDown = steps(0.7, 1.1);
      mePlace = { x: ballAt.x - rng.range(4.5, 6), y: ballAt.y + rng.range(-3, 3) };
      add(
        'defence',
        'centreBack',
        spot.distance - rng.range(2.5, 3.5),
        ballAt.y - rng.range(3.5, 5),
      );
      add('defence', 'centreBack', spot.distance + rng.range(-1, 2), ballAt.y + rng.range(4.5, 6));
      break;
    }
    case 'finalPass': {
      add(
        'defence',
        'midfielder',
        spot.distance - near(5.5, 0.8),
        ballAt.y * 0.8 + rng.range(-1.5, 1.5),
      );
      const line = rng.range(17, 19);
      for (const y of [-9, -0.5, 8]) add('defence', 'centreBack', near(line, 0.4), near(y, 1.2));
      add('attack', 'striker', line + 1, near(-4.6, 0.8), { x: 2, y: 0 });
      add('attack', 'striker', line + 1.2, near(4, 0.8), { x: 2, y: 0 });
      add('attack', 'winger', line + 3, -flank * near(17, 2));
      break;
    }
    case 'cross': {
      add('defence', 'fullBack', spot.distance - near(2.5, 0.5), ballAt.y - flank * near(3.4, 0.6));
      for (const [distance, y] of [
        [7.5, 2],
        [7, -5],
        [12.5, -1],
      ] as const) {
        const mate = add('attack', 'striker', near(distance, 0.8), near(y * flank, 1));
        add(
          'defence',
          'centreBack',
          GOAL_LINE - mate.x - rng.range(1, 1.8),
          mate.y + rng.range(-1.2, 1.2),
        );
      }
      break;
    }
    case 'switchPlay': {
      add('defence', 'midfielder', spot.distance - 4.5, ballAt.y - flank * 2);
      add('defence', 'midfielder', spot.distance - 9, ballAt.y - flank * 11);
      add('defence', 'centreBack', 22, flank * 7);
      add('defence', 'centreBack', 20, -flank * 3);
      add('defence', 'fullBack', near(23, 1), -flank * near(12, 1.5));
      add('attack', 'striker', 23, flank * 3);
      add('attack', 'winger', near(28, 2), -flank * near(19.5, 1.2));
      break;
    }
    case 'oneTwo': {
      add('defence', 'midfielder', spot.distance - near(3.4, 0.4), ballAt.y * 0.8);
      const mate = add('attack', 'striker', near(19.5, 1), ballAt.y - flank * near(5.5, 0.8));
      add('defence', 'centreBack', GOAL_LINE - mate.x - 1.7, mate.y - flank * 0.6);
      add('defence', 'centreBack', 14, ballAt.y + flank * 6);
      break;
    }
    case 'counter': {
      const run = { x: 5, y: 0 };
      meRunning = run;
      move = { x: 0.7, y: 0 };
      add(
        'attack',
        'striker',
        spot.distance - rng.range(0, 3),
        ballAt.y - flank * near(13, 1.5),
        run,
      );
      add('defence', 'centreBack', near(25, 1.5), ballAt.y * 0.5 + flank * 1.5);
      add('defence', 'centreBack', near(24, 1.5), ballAt.y * 0.5 - flank * near(8, 1));
      add('defence', 'midfielder', spot.distance + 3, ballAt.y + flank * 4, run);
      break;
    }
    case 'interception': {
      const passer = add('attack', 'midfielder', spot.distance, ballAt.y);
      const target = add('attack', 'striker', near(17, 1.5), ballAt.y - flank * near(12, 1.5));
      const other = add('attack', 'winger', near(22, 2), ballAt.y + flank * 10);
      owner = passer.id;
      script = { at: steps(1.1, 1.8), action: 'pass', to: target.id };
      // Near the lane but not in it: he has to read the pass and step in.
      const share = rng.range(0.5, 0.65);
      mePlace = {
        x: passer.x + (target.x - passer.x) * share + rng.range(2, 3),
        y: passer.y + (target.y - passer.y) * share + flank * rng.range(1.5, 2.5),
      };
      add('defence', 'centreBack', GOAL_LINE - other.x - 1.5, other.y - flank);
      add('defence', 'midfielder', spot.distance - 4, ballAt.y + flank * 5);
      break;
    }
    case 'slideTackle': {
      const runner = add('attack', 'winger', spot.distance, ballAt.y, {
        x: towardsGoal.x * 5,
        y: towardsGoal.y * 5,
      });
      owner = runner.id;
      script = { at: 0, action: 'run', to: 0 };
      mePlace = {
        x: ballAt.x + rng.range(1.5, 3.5),
        y: ballAt.y - flank * rng.range(3.5, 4.8),
      };
      add('defence', 'centreBack', 9, -flank * 9);
      break;
    }
    case 'block': {
      const shooter = add('attack', 'striker', spot.distance, ballAt.y);
      owner = shooter.id;
      script = { at: steps(0.85, 1.2), action: 'shoot', to: 0 };
      const side = rng.chance(0.5) ? 1 : -1;
      mePlace = {
        x: ballAt.x + rng.range(2.5, 4),
        y: ballAt.y * 0.8 + side * rng.range(2.6, 3.6),
      };
      add('attack', 'winger', near(16, 1), -flank * 14);
      add('defence', 'fullBack', 14, -flank * 12);
      break;
    }
    case 'track': {
      const passer = add('attack', 'midfielder', spot.distance, ballAt.y);
      const runner = add('attack', 'striker', near(22, 1), -flank * near(5, 1.5), { x: 3, y: 0 });
      owner = passer.id;
      script = { at: steps(1.3, 1.9), action: 'pass', to: runner.id };
      mePlace = { x: runner.x + rng.range(-0.5, 1), y: runner.y + flank * rng.range(1.8, 2.6) };
      add('defence', 'midfielder', spot.distance - 4, ballAt.y + flank * 5);
      break;
    }
    case 'clearance': {
      owner = null;
      const target = { x: GOAL_LINE - rng.range(7, 10), y: rng.range(-4, 4) };
      ball = createBall(ballAt.x, ballAt.y, BALL_RADIUS);
      kick(ball, loftedKick(ballAt, target, 1.2, (34 * PI) / 180));
      const side = rng.chance(0.5) ? 1 : -1;
      mePlace = { x: target.x + rng.range(-1, 2), y: target.y + side * rng.range(3, 4.5) };
      // He has just played the ball and does not take it back at once.
      add('attack', 'winger', spot.distance + 0.8, ballAt.y).touchIn = STEPS_PER_SECOND;
      add(
        'attack',
        'striker',
        GOAL_LINE - target.x + rng.range(3, 4.5),
        target.y - side * rng.range(2.5, 4),
      );
      const other = add('attack', 'striker', 12, -flank * 8);
      add('defence', 'fullBack', GOAL_LINE - other.x - 1.5, other.y);
      break;
    }
    case 'getOpen': {
      const passer = add('attack', 'midfielder', spot.distance, ballAt.y);
      owner = passer.id;
      script = { at: 0, action: 'wait', to: 0 };
      mePlace = { x: GOAL_LINE - rng.range(20, 23), y: ballAt.y * 0.4 - flank * rng.range(2, 6) };
      add('defence', 'centreBack', GOAL_LINE - mePlace.x - 1.1, mePlace.y + flank * 0.5);
      add('defence', 'midfielder', spot.distance - 6, ballAt.y - flank * 2);
      const mate = add('attack', 'winger', 22, flank * 18);
      add('defence', 'fullBack', GOAL_LINE - mate.x - 1.5, mate.y - flank * 1.5);
      break;
    }
    case 'beatOffside': {
      const passer = add('attack', 'midfielder', spot.distance, ballAt.y);
      owner = passer.id;
      script = { at: 0, action: 'through', to: 0 };
      const line = rng.range(20, 23);
      const gap = rng.range(-1.5, 1.5);
      add('defence', 'centreBack', line, gap - 4);
      add('defence', 'centreBack', near(line, 0.3), gap + 4);
      add('defence', 'fullBack', near(line, 0.4), gap + flank * 13);
      add('defence', 'midfielder', spot.distance - 4, ballAt.y + flank * 5);
      mePlace = { x: GOAL_LINE - line - rng.range(3.6, 5.2), y: gap + rng.range(-1.5, 1.5) };
      break;
    }
    case 'wingRun': {
      add('defence', 'fullBack', spot.distance - near(5.5, 0.6), ballAt.y - flank * near(0.8, 0.4));
      add('defence', 'centreBack', near(11, 1), flank * 11);
      const mate = add('attack', 'striker', 13, -flank * 2);
      add('defence', 'centreBack', GOAL_LINE - mate.x - 1.4, mate.y);
      meRunning = { x: 3, y: 0 };
      break;
    }
  }

  // Time to see the situation before the first tackle.
  for (const player of others) {
    player.tackleIn = steps(1.5, 1.7);
    if (setup.kind === 'wingRun' && player.role === 'fullBack') player.tackleIn = 50;
  }

  const meSide: Side = DEFENSIVE.has(setup.kind) ? 'defence' : 'attack';
  const foot = setup.foot === 'right' ? -FOOT_SIDE : FOOT_SIDE;
  const start = mePlace ?? {
    // The ball lies beside the kicking foot.
    x: ballAt.x - cos(facing) * 0.45 + sin(facing) * foot,
    y: ballAt.y - sin(facing) * 0.45 - cos(facing) * foot,
  };
  const me = createPlayer(0, meSide, 'midfielder', 0, start.x, start.y);
  me.vx = meRunning.x;
  me.vy = meRunning.y;
  me.facing = mePlace ? atan2(ballAt.y - start.y, ballAt.x - start.x) : facing;

  if (meSide === 'attack') {
    // Whoever sees the situation early has already moved away from the nearest opponents.
    const room = roomFromVision(setup.attributes.vision);
    for (const player of others) {
      const away = length(player.x - me.x, player.y - me.y);
      if (player.side === 'attack' || player.inWall || away > 9 || away < 1) continue;
      player.x += ((player.x - me.x) / away) * room;
      player.y += ((player.y - me.y) / away) * room;
    }
  }

  if (setup.kind === 'targets' || setup.kind === 'slalom' || setup.kind === 'gates') {
    const course = createCourse(setup.kind, ballAt, rng, setup.target);
    // Nobody is in the goal: the keeper stands beside the pitch.
    const keeper = createKeeper(50, 0);
    keeper.y = PITCH_WIDTH;
    return { me, others, keeper, ball, owner, script, intended, move, course };
  }

  const keeper = placeKeeper(setup, ballAt, others);
  if (keeperDown > 0) {
    keeper.mode = 'down';
    keeper.downFor = keeperDown;
    const side = rng.chance(0.5) ? 1 : -1;
    keeper.y = clamp(ballAt.y * 0.3 + side * 1.3, -2.4, 2.4);
    keeper.leanY = side * 0.9;
  }
  return { me, others, keeper, ball, owner, script, intended, move, course: null };
}

const DEFENSIVE = new Set<string>(['interception', 'slideTackle', 'block', 'track', 'clearance']);

function placeKeeper(
  setup: MomentSetup,
  ball: { readonly x: number; readonly y: number },
  others: readonly Player[],
): Keeper {
  if (setup.kind === 'penalty') return createKeeper(setup.keeperSkill, 0.1);
  const out = bestDistanceOut(ball.x, ball.y, setup.keeperSkill);
  const keeper = createKeeper(setup.keeperSkill, out);
  // In open play he starts nearer to his line and has to come out.
  const start = setup.kind !== 'freeKick' && !setup.spot ? Math.min(out, 2.5) : out;
  Object.assign(keeper, bisectorPoint(ball.x, ball.y, start));
  if (others.some(({ inWall }) => inWall)) {
    // Weaker keepers trust the wall more and leave the corner behind it open.
    const trust = 1.4 - setup.keeperSkill * 0.01;
    keeper.shade = ball.y >= 0 ? -trust : trust;
    keeper.y += keeper.shade;
  }
  return keeper;
}

/** Where the ball is at the start. */
function place(setup: MomentSetup, rng: Rng): { distance: number; side: number } {
  const wide = (from: number, to: number): number => rng.pick([-1, 1]) * rng.range(from, to);
  switch (setup.kind) {
    case 'penalty':
      return { distance: 11, side: 0 };
    case 'freeKick':
      return { distance: rng.range(18, 23), side: rng.range(-8, 8) };
    case 'oneOnOne':
      return { distance: rng.range(19, 24), side: rng.range(-7, 7) };
    case 'corner':
      return { distance: 0.4, side: wide(33.4, 33.5) };
    case 'edgeShot':
      return { distance: rng.range(16.5, 19), side: rng.range(-6, 6) };
    case 'volley':
    case 'header':
      return { distance: rng.range(7, 13), side: wide(15, 18.5) };
    case 'rebound':
      return { distance: rng.range(6, 8.5), side: rng.range(-4, 4) };
    case 'finalPass':
      return { distance: rng.range(28, 32), side: wide(0, 7) };
    case 'cross':
      return { distance: rng.range(9, 15), side: wide(20, 24) };
    case 'switchPlay':
      return { distance: rng.range(33, 38), side: wide(9, 12.5) };
    case 'oneTwo':
      return { distance: rng.range(24, 27), side: wide(1, 7) };
    case 'counter':
      return { distance: rng.range(36, 41), side: wide(2, 9) };
    case 'interception':
      return { distance: rng.range(27, 31), side: wide(3, 9) };
    case 'slideTackle':
      return { distance: rng.range(23, 27), side: wide(9, 15) };
    case 'block':
      return { distance: rng.range(16, 19), side: wide(1, 6) };
    case 'track':
      return { distance: rng.range(31, 35), side: wide(2, 8) };
    case 'clearance':
      return { distance: rng.range(12, 18), side: wide(20, 25) };
    case 'getOpen':
      return { distance: rng.range(31, 35), side: wide(2, 9) };
    case 'beatOffside':
      return { distance: rng.range(31, 34), side: wide(1, 8) };
    case 'wingRun':
      return { distance: rng.range(22, 26), side: wide(23, 27) };
    case 'targets':
    case 'slalom':
    case 'gates':
      return coursePlace(setup.kind, rng);
  }
}
