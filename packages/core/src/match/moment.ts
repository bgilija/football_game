import {
  bestDistanceOut,
  bisectorPoint,
  createKeeper,
  defendShot,
  faceShot,
  goDown,
  positionKeeper,
  type Keeper,
} from '../ai/keeper.ts';
import { chase, createDefender, jump, steer, type Defender } from '../ai/defender.ts';
import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { atan2, clamp, cos, length, PI, sin } from '../dmath.ts';
import {
  BALL_RADIUS,
  BAR_Z,
  copyBall,
  createBall,
  GOAL_LINE,
  kick,
  PITCH_WIDTH,
  POST_Y,
  stepBall,
  SURFACES,
  type Ball,
  type BallEvent,
  type BallWorld,
  type SurfaceName,
} from '../physics/index.ts';
import { Rng } from '../rng.ts';
import {
  acceleration,
  aimPreviewSeconds,
  aimTimeScale,
  speedWithBall,
  topSpeed,
  type Attributes,
} from './attributes.ts';
import { isBadContact, strike, type StrikeConditions, type StrikeInput } from './strike.ts';

export type MomentKind = 'oneOnOne' | 'freeKick' | 'penalty';

export interface MomentSetup {
  readonly kind: MomentKind;
  readonly seed: number;
  readonly attributes: Attributes;
  readonly foot: 'left' | 'right';
  /** 0-1 */
  readonly energy: number;
  readonly keeperSkill: number;
  readonly defenderSkill: number;
  readonly surface: SurfaceName;
  readonly windX: number;
  readonly windY: number;
  /** Sides of earlier penalties in this career, which the keeper has studied. */
  readonly penaltyHistory: readonly (-1 | 0 | 1)[];
  /** Overrides the random starting place, in metres from the goal line and to the left. */
  readonly spot?: { readonly distance: number; readonly side: number };
  /** Overrides the number of opponents besides the keeper. */
  readonly opponents?: number;
}

/**
 * intro: still picture with the task. live: the player runs. aim: time is slow while a
 * shot is drawn back. contact: choosing the point on the ball. flight: the ball decides.
 */
export type Phase = 'intro' | 'live' | 'aim' | 'contact' | 'flight' | 'over';

export type Outcome =
  | 'goal'
  | 'saved'
  | 'post'
  | 'bar'
  | 'wide'
  | 'over'
  | 'blocked'
  | 'short'
  | 'tackled'
  | 'smothered'
  | 'late';

/** The factor that decided a failed shot, found by replaying it without that factor. */
export type Cause = 'pressure' | 'tired' | 'weakFoot' | 'badContact';

export type Command =
  /** Direction to run in the pitch frame. Length 0-1; from 0.8 it is a sprint. */
  | { readonly type: 'move'; readonly x: number; readonly y: number }
  | { readonly type: 'feint'; readonly side: -1 | 1 }
  | { readonly type: 'aim'; readonly heading: number; readonly power: number }
  | { readonly type: 'cancel' }
  | { readonly type: 'release' }
  | { readonly type: 'contact'; readonly cx: number; readonly cy: number };

export type MomentEvent =
  | BallEvent
  | { readonly type: 'whistle' }
  | { readonly type: 'touch' }
  | { readonly type: 'kick'; readonly speed: number }
  | { readonly type: 'feint'; readonly side: -1 | 1; readonly fooled: boolean }
  | { readonly type: 'tackle'; readonly won: boolean }
  | { readonly type: 'save'; readonly held: boolean }
  | { readonly type: 'result'; readonly outcome: Outcome };

export interface Me {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hasBall: boolean;
  /** Steps left of the burst after a feint. */
  burst: number;
  burstSide: number;
}

/** Plain data: it can be hashed, saved and copied at any step. */
export interface MomentState {
  phase: Phase;
  /** Real steps in the current phase. */
  phaseSteps: number;
  /** Fraction of the next world step that has passed, for slow motion. */
  worldFraction: number;
  worldSteps: number;
  liveSteps: number;
  me: Me;
  ball: Ball;
  keeper: Keeper;
  defenders: Defender[];
  moveX: number;
  moveY: number;
  aim: { heading: number; power: number };
  feintIn: number;
  feints: number;
  tackles: number;
  strikes: number;
  touchedBy: 'keeper' | 'body' | 'post' | 'bar' | null;
  outcome: Outcome | null;
  cause: Cause | null;
}

const INTRO_STEPS = 0.8 * STEPS_PER_SECOND;
export const LIVE_SECONDS = 8;
export const CONTACT_SECONDS = 1.5;
const FEINT_PAUSE = 0.8 * STEPS_PER_SECOND;
const MAX_FLIGHT_STEPS = 4 * STEPS_PER_SECOND;
const SPRINT_FROM = 0.8;
/** Beside the body rather than under it, so that the ball can always be seen. */
const FOOT_SIDE = 0.55;
/** Turning has to answer the thumb at once, more than a real runner could. */
const TURN_GRIP = 2.6;
export const WALL_DISTANCE = 9.15;
/** The strongest bend the plan allows. With 1 the owner hardly noticed it. */
const CURL_GAIN = 1.3;
/** Seconds before a keeper sees a ball that comes from behind the wall. */
const WALL_BLINDS = 0.3;

export class Moment {
  readonly setup: MomentSetup;
  readonly state: MomentState;
  #world: BallWorld;
  /** State just before the kick and the input, to find out why a shot failed. */
  #replay: { state: string; input: StrikeInput } | null = null;
  #ignored: Cause | null = null;

  constructor(setup: MomentSetup, state: MomentState = createState(setup)) {
    this.setup = setup;
    this.state = state;
    this.#world = {
      surface: SURFACES[setup.surface],
      windX: setup.windX,
      windY: setup.windY,
      curlGain: CURL_GAIN,
      bodies: [],
    };
  }

  /** Independent copy that can be played ahead. */
  clone(): Moment {
    return new Moment(this.setup, JSON.parse(JSON.stringify(this.state)) as MomentState);
  }

  get setPiece(): boolean {
    return this.setup.kind !== 'oneOnOne';
  }

  /** Speed of the world compared with real time. */
  get timeScale(): number {
    const { phase, phaseSteps } = this.state;
    if (phase === 'intro') return 0;
    if (this.setPiece) return 1;
    const slow = aimTimeScale(this.setup.attributes.composure);
    // Time bends over a tenth of a second instead of snapping.
    const settled = Math.min(1, phaseSteps / 12);
    if (phase === 'aim') return 1 + (slow - 1) * settled;
    if (phase === 'contact') return slow * (1 - 0.7 * settled);
    return 1;
  }

  /** One real step of 1/120 s with the commands that arrived in it. */
  step(commands: readonly Command[] = [], onEvent: (event: MomentEvent) => void = () => {}): void {
    const s = this.state;
    for (const command of commands) this.#obey(command, onEvent);
    s.phaseSteps++;
    if (s.phase === 'intro' && s.phaseSteps >= INTRO_STEPS) {
      this.#enter('live');
      onEvent({ type: 'whistle' });
      return;
    }
    if (s.phase === 'contact' && s.phaseSteps >= CONTACT_SECONDS * STEPS_PER_SECOND) {
      this.#strike(0, 0, onEvent);
    }
    s.worldFraction += this.timeScale;
    while (s.worldFraction >= 1) {
      s.worldFraction -= 1;
      this.#stepWorld(onEvent);
    }
  }

  /** Path of the ball if it were struck now without error, as [x, y, z] points. */
  preview(cx = 0, cy = 0): [number, number, number][] {
    const { heading, power } = this.state.aim;
    const ball = this.#ballAtFeet();
    const { velocity, spin } = strike(
      this.state.me,
      { heading, power, cx, cy },
      this.setup.attributes,
      { pressure: 0, energy: 1, weakFoot: false },
      [0, 0, 0],
    );
    kick(ball, velocity, spin);
    const steps = Math.round(aimPreviewSeconds(this.setup.attributes.technique) * STEPS_PER_SECOND);
    const points: [number, number, number][] = [];
    for (let i = 0; i < steps; i++) {
      stepBall(ball, this.#world);
      if (i % 4 === 3) points.push([ball.x, ball.y, ball.z]);
    }
    return points;
  }

  /** Seconds left before the chance is gone, or null for set pieces. */
  get secondsLeft(): number | null {
    return this.setPiece ? null : Math.max(0, LIVE_SECONDS - this.state.liveSteps * STEP_SECONDS);
  }

  conditions(): StrikeConditions {
    const { me, defenders, aim } = this.state;
    let nearest = Infinity;
    if (!this.setPiece) {
      for (const d of defenders) nearest = Math.min(nearest, length(d.x - me.x, d.y - me.y));
    }
    let turn = aim.heading - me.facing;
    if (turn > PI) turn -= 2 * PI;
    if (turn < -PI) turn += 2 * PI;
    const across = this.setup.foot === 'right' ? -turn : turn;
    return {
      pressure: this.#ignored === 'pressure' ? 0 : clamp(1 - (nearest - 1) / 2.5, 0, 1),
      energy: this.#ignored === 'tired' ? 1 : this.setup.energy,
      // Shooting hard across to the side of the good foot needs the other one.
      weakFoot: this.#ignored !== 'weakFoot' && !this.setPiece && across > (45 * PI) / 180,
    };
  }

  #enter(phase: Phase): void {
    this.state.phase = phase;
    this.state.phaseSteps = 0;
  }

  #random(label: string): Rng {
    return Rng.fromSeed(this.setup.seed).fork(label);
  }

  #obey(command: Command, onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    switch (command.type) {
      case 'move': {
        const size = length(command.x, command.y);
        const share = size > 1 ? 1 / size : 1;
        s.moveX = command.x * share;
        s.moveY = command.y * share;
        return;
      }
      case 'feint':
        if (s.phase === 'live' && !this.setPiece && s.feintIn === 0) {
          this.#feint(command.side, onEvent);
        }
        return;
      case 'aim':
        if (s.phase === 'live' && s.me.hasBall) this.#enter('aim');
        if (s.phase === 'aim') {
          s.aim.heading = command.heading;
          s.aim.power = clamp(command.power, 0, 1);
        }
        return;
      case 'cancel':
        if (s.phase === 'aim') this.#enter('live');
        return;
      case 'release':
        if (s.phase === 'aim') this.#enter('contact');
        return;
      case 'contact':
        if (s.phase === 'contact') this.#strike(command.cx, command.cy, onEvent);
        return;
    }
  }

  /** Metres to the left of the body at which the ball is carried. */
  get #beside(): number {
    return this.setup.foot === 'right' ? -FOOT_SIDE : FOOT_SIDE;
  }

  #ballAtFeet(): Ball {
    const { me, ball } = this.state;
    const feet = copyBall(ball);
    if (!this.setPiece && me.hasBall) {
      feet.x = me.x + cos(me.facing) * 0.45 - sin(me.facing) * this.#beside;
      feet.y = me.y + sin(me.facing) * 0.45 + cos(me.facing) * this.#beside;
      feet.z = BALL_RADIUS;
    }
    return feet;
  }

  #strike(cx: number, cy: number, onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    const input: StrikeInput = { ...s.aim, cx, cy };
    if (!this.#ignored) this.#replay = { state: JSON.stringify(s), input };
    const softened = this.#ignored === 'badContact' ? 0.8 / Math.max(0.8, length(cx, cy)) : 1;
    const luck = this.#random('strike');
    const result = strike(
      s.me,
      { ...input, cx: cx * softened, cy: cy * softened },
      this.setup.attributes,
      this.conditions(),
      [luck.normal(), luck.normal(), luck.normal()],
    );
    Object.assign(s.ball, this.#ballAtFeet());
    kick(s.ball, result.velocity, result.spin);
    s.me.hasBall = false;
    s.me.facing = s.aim.heading;
    s.strikes++;
    faceShot(
      s.keeper,
      this.setup.kind === 'penalty' ? this.#penaltyGuess() : null,
      s.defenders.some(({ inWall }) => inWall) ? WALL_BLINDS : 0,
    );
    const wall = this.#random('wall');
    for (const defender of s.defenders) {
      if (defender.inWall && wall.chance(0.8)) defender.jumpIn = wall.int(8, 26);
    }
    this.#enter('flight');
    onEvent({ type: 'kick', speed: length(...result.velocity) });
  }

  /** The keeper leans towards the sides this player has used before. */
  #penaltyGuess(): -1 | 0 | 1 {
    const weights = [0.42, 0.16, 0.42];
    for (const side of this.setup.penaltyHistory)
      weights[side + 1] = (weights[side + 1] ?? 0) + 0.12;
    return (this.#random('guess').weighted(weights) - 1) as -1 | 0 | 1;
  }

  #feint(side: -1 | 1, onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    const luck = this.#random(`feint ${s.feints++}`);
    s.feintIn = FEINT_PAUSE;
    const { dribbling } = this.setup.attributes;
    let fooled = false;
    for (const defender of s.defenders) {
      const away = length(defender.x - s.me.x, defender.y - s.me.y);
      if (away > 3.2 || defender.offBalance > 0) continue;
      // Too early or too late is easier to read than right in front of him.
      const timing = away > 0.9 && away < 2.4 ? 0.12 : -0.08;
      const chance = 0.5 + timing + (dribbling - defender.skill) * 0.006;
      if (luck.chance(clamp(chance, 0.1, 0.92))) {
        defender.offBalance = Math.round(0.75 * STEPS_PER_SECOND);
        fooled = true;
      }
    }
    const { keeper } = s;
    const toKeeper = length(keeper.x - s.me.x, keeper.y - s.me.y);
    if (toKeeper < 4 && keeper.downFor === 0) {
      const chance = 0.4 + (dribbling - keeper.skill) * 0.006 + (toKeeper < 2.8 ? 0.12 : 0);
      if (luck.chance(clamp(chance, 0.1, 0.85))) {
        goDown(keeper, -side, 0.9);
        fooled = true;
      }
    }
    s.me.burst = Math.round(0.22 * STEPS_PER_SECOND);
    s.me.burstSide = side;
    onEvent({ type: 'feint', side, fooled });
  }

  #stepWorld(onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    s.worldSteps++;
    if (s.feintIn > 0) s.feintIn--;
    const carrying = s.me.hasBall && !this.setPiece;
    if (carrying && s.phase !== 'over') {
      s.liveSteps++;
      this.#runWithBall(onEvent);
    } else if (!this.setPiece) {
      // Follow through after the shot.
      steer(s.me, s.me.vx * 0.9, s.me.vy * 0.9, 6);
    }
    this.#moveOpponents(carrying);
    if (carrying) {
      if (s.phase !== 'over') this.#duel(onEvent);
      if (s.me.hasBall && s.liveSteps >= LIVE_SECONDS * STEPS_PER_SECOND) {
        this.#finish('late', onEvent);
      }
      return;
    }
    if (s.strikes > 0 || s.phase === 'over') this.#fly(onEvent);
  }

  #runWithBall(onEvent: (event: MomentEvent) => void): void {
    const { me, ball, moveX, moveY } = this.state;
    const { attributes, energy } = this.setup;
    const push = length(moveX, moveY);
    const best =
      topSpeed(attributes.pace) * speedWithBall(attributes.dribbling) * (0.88 + 0.12 * energy);
    // A light push is a controlled run, a full one a sprint.
    const speed = push < 0.1 ? 0 : push >= SPRINT_FROM ? best : best * (0.35 + 0.45 * push);
    let wantX = push > 0 ? (moveX / push) * speed : 0;
    let wantY = push > 0 ? (moveY / push) * speed : 0;
    let limit = acceleration(attributes.pace) * TURN_GRIP;
    if (me.burst > 0) {
      me.burst--;
      wantX += -sin(me.facing) * me.burstSide * 7;
      wantY += cos(me.facing) * me.burstSide * 7;
      limit = 60;
    }
    steer(me, wantX, wantY, limit);
    const moving = length(me.vx, me.vy);
    if (moving > 0.6 && me.burst === 0) {
      me.facing = turnTowards(me.facing, atan2(me.vy, me.vx), 14 * STEP_SECONDS);
    }
    // The ball is pushed ahead and caught up with again; better dribblers keep it close.
    const stride = 0.5 + 0.5 * sin(this.state.liveSteps * STEP_SECONDS * 13);
    const loose = (0.1 + 0.035 * moving) * (1.35 - attributes.dribbling / 130);
    const ahead = 0.45 + loose * stride * 1.6;
    // On the side of the good foot, where it can also be seen from behind.
    const targetX = me.x + cos(me.facing) * ahead - sin(me.facing) * this.#beside;
    const targetY = me.y + sin(me.facing) * ahead + cos(me.facing) * this.#beside;
    const beforeX = ball.x;
    const beforeY = ball.y;
    ball.x += (targetX - ball.x) * 0.25;
    ball.y += (targetY - ball.y) * 0.25;
    ball.z = BALL_RADIUS;
    ball.vx = (ball.x - beforeX) / STEP_SECONDS;
    ball.vy = (ball.y - beforeY) / STEP_SECONDS;
    if (moving > 1 && this.state.liveSteps % 58 === 14) onEvent({ type: 'touch' });
  }

  #moveOpponents(carrying: boolean): void {
    const { me, defenders, keeper, ball, phase } = this.state;
    for (const defender of defenders) {
      if (defender.offBalance > 0) defender.offBalance--;
      if (defender.tackleIn > 0) defender.tackleIn--;
      if (defender.inWall) jump(defender);
      else if (carrying) chase(defender, me);
      else steer(defender, defender.vx * 0.9, defender.vy * 0.9, 8);
      if (!defender.inWall) shoulder(me, defender);
    }
    if (this.setup.kind === 'penalty' && phase !== 'flight' && phase !== 'over') return;
    if (carrying || this.state.strikes === 0) {
      positionKeeper(keeper, ball, this.setPiece || phase === 'aim' || phase === 'contact');
    }
  }

  /** Tackles, and the keeper diving at the feet. */
  #duel(onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    const { attributes } = this.setup;
    for (const defender of s.defenders) {
      const away = length(defender.x - s.ball.x, defender.y - s.ball.y);
      if (away > 1.35 || defender.offBalance > 0 || defender.tackleIn > 0) continue;
      const luck = this.#random(`tackle ${s.tackles++}`);
      const chance = 0.5 + (defender.skill - attributes.dribbling) * 0.006;
      const won = luck.chance(clamp(chance, 0.12, 0.88));
      onEvent({ type: 'tackle', won });
      if (won) {
        this.#loseBall(luck, defender.vx, defender.vy);
        this.#finish('tackled', onEvent);
        return;
      }
      defender.offBalance = Math.round(0.55 * STEPS_PER_SECOND);
      defender.tackleIn = STEPS_PER_SECOND;
    }
    const { keeper } = s;
    if (keeper.downFor === 0 && length(keeper.x - s.ball.x, keeper.y - s.ball.y) < 1.15) {
      const luck = this.#random(`smother ${s.tackles++}`);
      if (luck.chance(clamp(0.72 + (keeper.skill - attributes.dribbling) * 0.005, 0.2, 0.95))) {
        keeper.mode = 'hold';
        s.me.hasBall = false;
        s.ball.x = keeper.x;
        s.ball.y = keeper.y;
        s.ball.vx = s.ball.vy = 0;
        onEvent({ type: 'save', held: true });
        this.#finish('smothered', onEvent);
        return;
      }
      goDown(keeper, s.ball.y > keeper.y ? 1 : -1, 0.9);
    }
    // Walking the ball over the line is a goal too.
    if (s.ball.x > GOAL_LINE - BALL_RADIUS && Math.abs(s.ball.y) < POST_Y - 0.2) {
      s.me.hasBall = false;
      kick(s.ball, [Math.max(3, s.me.vx), s.me.vy * 0.3, 0]);
      s.strikes++;
      s.keeper.settled = true;
      this.#enter('flight');
    } else if (s.ball.x > GOAL_LINE || Math.abs(s.ball.y) > PITCH_WIDTH / 2) {
      s.me.hasBall = false;
      kick(s.ball, [s.me.vx, s.me.vy, 0]);
      this.#finish('wide', onEvent);
    }
  }

  #loseBall(luck: Rng, vx: number, vy: number): void {
    this.state.me.hasBall = false;
    kick(this.state.ball, [vx * 0.4 - luck.range(2, 5), vy * 0.4 + luck.range(-6, 6), 0]);
  }

  /** Ball in the air or loose, until something settles it. */
  #fly(onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    const { ball, keeper } = s;
    if (keeper.mode === 'hold') return;
    const fresh = s.phase === 'flight';
    const world: BallWorld = { ...this.#world, bodies: s.defenders };

    if (fresh) {
      // Counted from the kick, so that waiting before a shot does not change the luck.
      const action = defendShot(keeper, ball, this.#world, this.#random(`save ${s.phaseSteps}`));
      if (action === 'catch' || action === 'parry') {
        s.touchedBy = 'keeper';
        onEvent({ type: 'save', held: action === 'catch' });
        if (action === 'catch') {
          this.#finish('saved', onEvent);
          return;
        }
      }
    }
    const beforeX = ball.x;
    let goal = false;
    stepBall(ball, world, (event) => {
      onEvent(event);
      if (event.type === 'goal') goal = true;
      if (event.type === 'post' || event.type === 'bar') {
        if (s.touchedBy === null) s.touchedBy = event.type;
      }
      if (event.type === 'body') s.touchedBy = 'body';
      if (event.type === 'post' || event.type === 'bar' || event.type === 'body') {
        // The path changed, so the keeper has to react again from where he is.
        if (!keeper.settled && fresh) {
          keeper.y += keeper.leanY;
          keeper.leanY = 0;
          faceShot(keeper);
        }
      }
    });
    if (!fresh) return;
    if (goal) {
      this.#finish('goal', onEvent);
      return;
    }
    const stopped = ball.grounded && length(ball.vx, ball.vy) < 0.8;
    const out = ball.x > GOAL_LINE + BALL_RADIUS && ball.inGoal === 0;
    const sideOut = Math.abs(ball.y) > PITCH_WIDTH / 2;
    const cleared = s.touchedBy !== null && ball.vx < 0 && s.phaseSteps > 0.5 * STEPS_PER_SECOND;
    if (!stopped && !out && !sideOut && !cleared && s.phaseSteps < MAX_FLIGHT_STEPS) return;
    if (s.touchedBy === 'keeper') this.#finish('saved', onEvent);
    else if (s.touchedBy === 'body') this.#finish('blocked', onEvent);
    else if (s.touchedBy !== null) this.#finish(s.touchedBy, onEvent);
    else if (out && beforeX <= GOAL_LINE + BALL_RADIUS) {
      this.#finish(Math.abs(ball.y) < POST_Y && ball.z > BAR_Z ? 'over' : 'wide', onEvent);
    } else this.#finish(sideOut ? 'wide' : 'short', onEvent);
  }

  #finish(outcome: Outcome, onEvent: (event: MomentEvent) => void): void {
    const s = this.state;
    s.outcome = outcome;
    this.#enter('over');
    if (outcome !== 'goal' && this.#replay) s.cause = this.#explain();
    onEvent({ type: 'result', outcome });
  }

  /** Plays the same shot again without each factor: the first that gives a goal decided it. */
  #explain(): Cause | null {
    if (!this.#replay) return null;
    const { state, input } = this.#replay;
    const before = new Moment(this.setup, JSON.parse(state) as MomentState);
    const { pressure, energy, weakFoot } = before.conditions();
    const causes: Cause[] = [];
    if (isBadContact(input.cx, input.cy)) causes.push('badContact');
    if (pressure > 0.25) causes.push('pressure');
    if (weakFoot) causes.push('weakFoot');
    if (energy < 0.8) causes.push('tired');
    for (const cause of causes) {
      const again = new Moment(this.setup, JSON.parse(state) as MomentState);
      again.#ignored = cause;
      again.#strike(input.cx, input.cy, () => {});
      while (again.state.phase !== 'over') again.step();
      if (again.state.outcome === 'goal') return cause;
    }
    return null;
  }
}

/** Two players cannot stand in the same place. The one behind gives way more. */
function shoulder(me: Me, defender: Defender): void {
  const dx = defender.x - me.x;
  const dy = defender.y - me.y;
  const away = length(dx, dy);
  const overlap = 1.25 - away;
  if (overlap <= 0 || away === 0) return;
  defender.x += (dx / away) * overlap * 0.8;
  defender.y += (dy / away) * overlap * 0.8;
  me.x -= (dx / away) * overlap * 0.2;
  me.y -= (dy / away) * overlap * 0.2;
}

function turnTowards(from: number, to: number, most: number): number {
  let difference = to - from;
  if (difference > PI) difference -= 2 * PI;
  if (difference < -PI) difference += 2 * PI;
  const next = from + clamp(difference, -most, most);
  return next > PI ? next - 2 * PI : next <= -PI ? next + 2 * PI : next;
}

function createState(setup: MomentSetup): MomentState {
  const rng = Rng.fromSeed(setup.seed).fork('start');
  const spot = setup.spot ?? randomSpot(setup.kind, rng);
  const x = GOAL_LINE - spot.distance;
  const y = spot.side;
  const facing = atan2(-y, spot.distance);
  const penalty = setup.kind === 'penalty';
  const out = penalty ? 0.1 : bestDistanceOut(x, y, setup.keeperSkill);
  const keeper = createKeeper(setup.keeperSkill, out);
  if (!penalty) {
    // In open play he starts nearer to his line and has to come out.
    const start = setup.kind === 'oneOnOne' && !setup.spot ? Math.min(out, 2.5) : out;
    Object.assign(keeper, bisectorPoint(x, y, start));
  }

  const defenders: Defender[] = [];
  if (setup.kind === 'oneOnOne') {
    for (let i = 0; i < (setup.opponents ?? 1); i++) {
      const side = rng.chance(0.5) ? 1 : -1;
      const defender = createDefender(
        x - rng.range(0.5, 2) - i * 4,
        y + side * rng.range(1.8, 3.2),
        setup.defenderSkill,
      );
      // Time to see the situation before the first tackle.
      defender.tackleIn = Math.round(1.5 * STEPS_PER_SECOND);
      // Already running back at the attacker's shoulder.
      defender.vx = cos(facing) * 5.5;
      defender.vy = sin(facing) * 5.5;
      defenders.push(defender);
    }
  } else if (setup.kind === 'freeKick') {
    const count = setup.opponents ?? (spot.distance < 21 ? 5 : spot.distance < 25 ? 4 : 3);
    defenders.push(...createWall(x, y, count, setup.defenderSkill));
    if (count > 0) {
      keeper.shade = y >= 0 ? -1.1 : 1.1;
      keeper.y += keeper.shade;
    }
  }

  const ball = createBall(x, y);
  const footSide = setup.foot === 'right' ? -FOOT_SIDE : FOOT_SIDE;
  const me: Me = {
    // The ball lies beside the kicking foot.
    x: x - cos(facing) * 0.45 + sin(facing) * footSide,
    y: y - sin(facing) * 0.45 - cos(facing) * footSide,
    vx: 0,
    vy: 0,
    facing,
    hasBall: true,
    burst: 0,
    burstSide: 0,
  };
  if (setup.kind === 'oneOnOne' && !setup.spot) {
    // The picture opens in the middle of a run.
    me.vx = cos(facing) * 4.5;
    me.vy = sin(facing) * 4.5;
  }
  return {
    phase: 'intro',
    phaseSteps: 0,
    worldFraction: 0,
    worldSteps: 0,
    liveSteps: 0,
    me,
    ball,
    keeper,
    defenders,
    moveX: setup.kind === 'oneOnOne' && !setup.spot ? cos(facing) * 0.6 : 0,
    moveY: setup.kind === 'oneOnOne' && !setup.spot ? sin(facing) * 0.6 : 0,
    aim: { heading: facing, power: 0 },
    feintIn: 0,
    feints: 0,
    tackles: 0,
    strikes: 0,
    touchedBy: null,
    outcome: null,
    cause: null,
  };
}

function randomSpot(kind: MomentKind, rng: Rng): { distance: number; side: number } {
  if (kind === 'penalty') return { distance: 11, side: 0 };
  if (kind === 'freeKick') return { distance: rng.range(18, 23), side: rng.range(-8, 8) };
  return { distance: rng.range(19, 24), side: rng.range(-7, 7) };
}

/** Covers the near post side, 9.15 m from the ball, shoulder to shoulder. */
function createWall(x: number, y: number, count: number, skill: number): Defender[] {
  const nearPost = y >= 0 ? POST_Y : -POST_Y;
  const angle = atan2(nearPost - y, GOAL_LINE - x);
  const cx = x + cos(angle) * WALL_DISTANCE;
  const cy = y + sin(angle) * WALL_DISTANCE;
  // The outer player stands on the line to the post, the others towards the middle.
  const inwards = nearPost > 0 ? -1 : 1;
  return Array.from({ length: count }, (_, i) => {
    const along = (i - 0.5) * 0.72 * inwards;
    return createDefender(cx - sin(angle) * along, cy + cos(angle) * along, skill, true);
  });
}
