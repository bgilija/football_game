import {
  assignDefence,
  chooseAction,
  defendShot,
  distance,
  faceShot,
  goDown,
  groundPassSpeed,
  jump,
  loftedKick,
  offsideLine,
  offsidePlayers,
  passChance,
  positionKeeper,
  pressureOn,
  shotChance,
  steer,
  supportPosition,
  thinkingSteps,
  turnTowards,
  type BallAction,
  type Keeper,
  type Player,
  type Situation,
} from '../ai/index.ts';
import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { atan2, clamp, cos, length, PI, sin } from '../dmath.ts';
import {
  BALL_RADIUS,
  BAR_Z,
  copyBall,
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
  evenAttributes,
  speedWithBall,
  topSpeed,
  type Attributes,
} from './attributes.ts';
import { isSuccess, MOMENT_KINDS, type MomentKind, type Outcome } from './kinds.ts';
import { createLayout, FOOT_SIDE } from './layout.ts';
import {
  isBadContact,
  strike,
  strikeKind,
  type StrikeConditions,
  type StrikeInput,
  type StrikeStyle,
} from './strike.ts';

export interface MomentSetup {
  readonly kind: MomentKind;
  /** Decides where everybody starts. */
  readonly seed: number;
  /** Decides errors, saves and duels. The same as the seed unless given. */
  readonly luck?: number;
  readonly attributes: Attributes;
  readonly foot: 'left' | 'right';
  /** 0-1 */
  readonly energy: number;
  readonly keeperSkill: number;
  readonly defenderSkill: number;
  /** Skill of the teammates, the same as the opponents unless given. */
  readonly teamSkill?: number;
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
 * kick is drawn back. contact: choosing the point on the ball. flight: the ball decides.
 */
export type Phase = 'intro' | 'live' | 'aim' | 'contact' | 'flight' | 'over';

/** The factor that decided a failed shot, found by replaying it without that factor. */
export type Cause = 'pressure' | 'tired' | 'weakFoot' | 'badContact';

export type Command =
  /** Direction to run in the pitch frame. Length 0-1; from 0.8 it is a sprint. */
  | { readonly type: 'move'; readonly x: number; readonly y: number }
  /** A jerk to one side: a feint with the ball, a slide tackle while defending. */
  | { readonly type: 'feint'; readonly side: -1 | 1 }
  | { readonly type: 'slide'; readonly heading: number }
  /** Asks a teammate for the ball. */
  | { readonly type: 'call' }
  | { readonly type: 'aim'; readonly heading: number; readonly power: number }
  | { readonly type: 'cancel' }
  | { readonly type: 'release' }
  | { readonly type: 'contact'; readonly cx: number; readonly cy: number };

export type MomentEvent =
  | BallEvent
  | { readonly type: 'whistle' }
  | { readonly type: 'touch' }
  | { readonly type: 'kick'; readonly speed: number; readonly by: number; readonly shot: boolean }
  | { readonly type: 'control'; readonly by: number }
  | { readonly type: 'feint'; readonly side: -1 | 1; readonly fooled: boolean }
  | { readonly type: 'slide' }
  | { readonly type: 'call' }
  | { readonly type: 'tackle'; readonly won: boolean }
  | { readonly type: 'save'; readonly held: boolean }
  | { readonly type: 'result'; readonly outcome: Outcome };

/** What a player of the computer is meant to do in this kind of moment. */
export interface Script {
  /** World step from which it counts. */
  readonly at: number;
  readonly action: 'pass' | 'cross' | 'shoot' | 'run' | 'wait' | 'through';
  readonly to: number;
  readonly x?: number;
  readonly y?: number;
  readonly height?: number;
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
  /** The played person. */
  me: Player;
  others: Player[];
  keeper: Keeper;
  ball: Ball;
  /** Id of the player with the ball at the feet. */
  owner: number | null;
  /** The player a pass is meant for. */
  intended: number | null;
  lastKicker: number | null;
  /** World step of the last kick. */
  kickedAt: number;
  /** A ball on its way to the goal, which the keeper tries to save. */
  shot: boolean;
  /** Attackers who were offside at the last pass. */
  offside: number[];
  /** A teammate got the ball from the played person. */
  fed: boolean;
  script: Script | null;
  /** Steps left of a call for the ball. */
  called: number;
  /** A strike that waits for the ball to arrive. */
  pending: StrikeInput | null;
  /** Where the played person can meet the loose ball, looked up a few times a second. */
  meeting: Meeting | null;
  moveX: number;
  moveY: number;
  aim: { heading: number; power: number };
  /** Steps left of the burst after a feint. */
  burst: number;
  burstSide: number;
  slideHeading: number;
  feintIn: number;
  /** Numbers the random events, so that each has its own luck. */
  rolls: number;
  strikes: number;
  touchedBy: 'keeper' | 'body' | 'post' | 'bar' | null;
  /** Id of the player who last blocked the ball with the body. */
  blockedBy: number | null;
  outcome: Outcome | null;
  cause: Cause | null;
}

const INTRO_STEPS = 0.8 * STEPS_PER_SECOND;
export const CONTACT_SECONDS = 1.5;
const FEINT_PAUSE = 0.8 * STEPS_PER_SECOND;
const MAX_FLIGHT_STEPS = 4 * STEPS_PER_SECOND;
const SPRINT_FROM = 0.8;
/** Turning has to answer the thumb at once, more than a real runner could. */
const TURN_GRIP = 2.6;
/** The strongest bend the plan allows. With 1 the owner hardly noticed it. */
export const CURL_GAIN = 1.3;
/** Seconds before a keeper sees a ball that comes from behind the wall. */
const WALL_BLINDS = 0.38;
const SLIDE_STEPS = Math.round(0.5 * STEPS_PER_SECOND);
/** Seconds within which a flying ball must arrive to be struck first time. */
const FIRST_TIME_SECONDS = 2.2;
const REACH = 1;

/** Where a player can meet a moving ball. */
export interface Meeting {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly seconds: number;
}

export class Moment {
  readonly setup: MomentSetup;
  readonly state: MomentState;
  readonly info: (typeof MOMENT_KINDS)[MomentKind];
  #world: BallWorld;
  /** State just before the kick and the input, to find out why a shot failed. */
  #replay: { state: string; input: StrikeInput } | null = null;
  #ignored: Cause | null = null;
  #onEvent: (event: MomentEvent) => void = () => {};

  constructor(setup: MomentSetup, state: MomentState = createState(setup)) {
    this.setup = setup;
    this.state = state;
    this.info = MOMENT_KINDS[setup.kind];
    this.#world = {
      surface: SURFACES[setup.surface],
      windX: setup.windX,
      windY: setup.windY,
      curlGain: CURL_GAIN,
      bodies: [],
    };
  }

  /** Independent copy that can be played ahead, optionally with different luck. */
  clone(luck = this.setup.luck): Moment {
    const setup = luck === undefined ? this.setup : { ...this.setup, luck };
    return new Moment(setup, JSON.parse(JSON.stringify(this.state)) as MomentState);
  }

  get setPiece(): boolean {
    return this.info.setPiece;
  }

  /** The played person tries to stop the attack at +x instead of playing it. */
  get defending(): boolean {
    return this.info.side === 'defence';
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

  /** Whether a pull on the player would start a kick now. */
  get canStrike(): boolean {
    const { owner, pending } = this.state;
    if (pending) return false;
    return owner === 0 || (owner === null && this.state.meeting !== null);
  }

  /** One real step of 1/120 s with the commands that arrived in it. */
  step(commands: readonly Command[] = [], onEvent: (event: MomentEvent) => void = () => {}): void {
    const s = this.state;
    this.#onEvent = onEvent;
    for (const command of commands) this.#obey(command);
    s.phaseSteps++;
    if (s.phase === 'intro' && s.phaseSteps >= INTRO_STEPS) {
      this.#enter('live');
      onEvent({ type: 'whistle' });
      return;
    }
    if (s.phase === 'contact' && s.phaseSteps >= CONTACT_SECONDS * STEPS_PER_SECOND) {
      this.#choose(0, 0);
    }
    s.worldFraction += this.timeScale;
    while (s.worldFraction >= 1) {
      s.worldFraction -= 1;
      this.#stepWorld();
    }
  }

  /** Path of the ball if it were struck now without error, as [x, y, z] points. */
  preview(cx = 0, cy = 0): [number, number, number][] {
    const { heading, power } = this.state.aim;
    const ball = this.ballToStrike();
    const { velocity, spin } = strike(
      ball,
      { heading, power, cx, cy },
      this.setup.attributes,
      { pressure: 0, energy: 1, weakFoot: false, style: strikeStyle(ball) },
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
    return this.setPiece
      ? null
      : Math.max(0, this.info.seconds - this.state.liveSteps * STEP_SECONDS);
  }

  /** x of the offside line, or null when it does not matter. */
  get offsideX(): number | null {
    if (this.info.group !== 'movement' || this.setup.kind === 'wingRun') return null;
    return offsideLine(this.#side('defence'), this.state.keeper.x);
  }

  conditions(style?: StrikeStyle): StrikeConditions {
    const { me, aim } = this.state;
    const opponents = this.setPiece ? [] : this.#side(this.defending ? 'attack' : 'defence');
    let turn = aim.heading - me.facing;
    if (turn > PI) turn -= 2 * PI;
    if (turn < -PI) turn += 2 * PI;
    const across = this.setup.foot === 'right' ? -turn : turn;
    const awkward = !this.setPiece && style !== 'header' && across > (45 * PI) / 180;
    return {
      pressure: this.#ignored === 'pressure' ? 0 : pressureOn(me, opponents),
      energy: this.#ignored === 'tired' ? 1 : this.setup.energy,
      // Shooting hard across to the side of the good foot needs the other one.
      weakFoot: this.#ignored !== 'weakFoot' && awkward,
      style: style ?? 'ground',
    };
  }

  // Helpers ---------------------------------------------------------------------------

  #enter(phase: Phase): void {
    this.state.phase = phase;
    this.state.phaseSteps = 0;
  }

  #random(label: string): Rng {
    return Rng.fromSeed(this.setup.luck ?? this.setup.seed).fork(label);
  }

  /** Own luck for one event such as a tackle or a touch. */
  #roll(label: string): Rng {
    return this.#random(`${label} ${this.state.rolls++}`);
  }

  #player(id: number): Player {
    const player = id === 0 ? this.state.me : this.state.others[id - 1];
    if (!player) throw new Error(`no player ${id}`);
    return player;
  }

  #everyone(): Player[] {
    return [this.state.me, ...this.state.others];
  }

  /** All players of one side. The played person appears with the skill that matters. */
  #side(side: Player['side']): Player[] {
    const { me, others } = this.state;
    const team = others.filter((player) => player.side === side);
    if (me.side === side) {
      const { defending, pace } = this.setup.attributes;
      team.unshift({ ...me, skill: side === 'defence' ? defending : pace });
    }
    return team;
  }

  #situation(): Situation {
    const { keeper, ball } = this.state;
    return { attackers: this.#side('attack'), defenders: this.#side('defence'), keeper, ball };
  }

  /** Attributes of anybody. */
  #ability(player: Player): Attributes {
    return player.id === 0 ? this.setup.attributes : evenAttributes(player.skill);
  }

  #isMate(player: Player): boolean {
    return player.side === this.state.me.side;
  }

  /** The flying ball as the played person can meet it, or null. */
  #findMeeting(): Meeting | null {
    const { me, ball, kickedAt, worldSteps, lastKicker, owner } = this.state;
    if (owner !== null || (lastKicker === 0 && worldSteps - kickedAt < 40)) return null;
    return meetBall(
      ball,
      me,
      topSpeed(this.setup.attributes.pace),
      2.45,
      FIRST_TIME_SECONDS,
      this.#world,
    );
  }

  get #beside(): number {
    return this.setup.foot === 'right' ? -FOOT_SIDE : FOOT_SIDE;
  }

  /** Copy of the ball at the place where it will be struck. */
  ballToStrike(): Ball {
    const { me, ball, owner } = this.state;
    const copy = copyBall(ball);
    if (this.setPiece) return copy;
    if (owner === 0) {
      copy.x = me.x + cos(me.facing) * 0.45 - sin(me.facing) * this.#beside;
      copy.y = me.y + sin(me.facing) * 0.45 + cos(me.facing) * this.#beside;
      copy.z = BALL_RADIUS;
      return copy;
    }
    const { meeting } = this.state;
    if (meeting) {
      copy.x = meeting.x;
      copy.y = meeting.y;
      copy.z = meeting.z;
    }
    return copy;
  }

  // Commands --------------------------------------------------------------------------

  #obey(command: Command): void {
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
        if (s.phase !== 'live' || this.setPiece) return;
        if (s.owner === 0) {
          if (s.feintIn === 0) this.#feint(command.side);
        } else if (this.defending) {
          // A jerk to the side while defending is a slide that way.
          this.#slide(s.me.facing + command.side * (PI / 2));
        }
        return;
      case 'slide':
        if (s.phase === 'live' && this.defending) this.#slide(command.heading);
        return;
      case 'call':
        if (s.phase === 'live' && !this.defending && s.owner !== 0) {
          s.called = STEPS_PER_SECOND;
          this.#onEvent({ type: 'call' });
        }
        return;
      case 'aim':
        if (s.phase === 'live' && this.canStrike) this.#enter('aim');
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
        if (s.phase === 'contact') this.#choose(command.cx, command.cy);
        return;
    }
  }

  /** The point of contact is chosen: strike now, or as soon as the ball arrives. */
  #choose(cx: number, cy: number): void {
    const s = this.state;
    const input: StrikeInput = { ...s.aim, cx, cy };
    if (s.owner === 0 || this.setPiece) this.#strike(input);
    else {
      s.pending = input;
      this.#enter('live');
    }
  }

  #slide(heading: number): void {
    const s = this.state;
    if (s.me.sliding > 0 || s.me.offBalance > 0) return;
    s.me.sliding = SLIDE_STEPS;
    s.slideHeading = heading;
    s.me.facing = heading;
    this.#onEvent({ type: 'slide' });
  }

  #feint(side: -1 | 1): void {
    const s = this.state;
    const luck = this.#roll('feint');
    s.feintIn = FEINT_PAUSE;
    const { dribbling } = this.setup.attributes;
    let fooled = false;
    for (const defender of s.others) {
      if (defender.side === s.me.side) continue;
      const away = distance(defender, s.me);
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
    const toKeeper = distance(keeper, s.me);
    if (toKeeper < 4 && keeper.downFor === 0) {
      const chance = 0.4 + (dribbling - keeper.skill) * 0.006 + (toKeeper < 2.8 ? 0.12 : 0);
      if (luck.chance(clamp(chance, 0.1, 0.85))) {
        goDown(keeper, -side, 0.9);
        fooled = true;
      }
    }
    s.burst = Math.round(0.22 * STEPS_PER_SECOND);
    s.burstSide = side;
    this.#onEvent({ type: 'feint', side, fooled });
  }

  // Kicks -----------------------------------------------------------------------------

  /** Every kick goes through here: it frees the ball and tells everybody about it. */
  #kick(
    by: Player,
    velocity: readonly [number, number, number],
    spin: readonly [number, number, number],
    shot: boolean,
    intended: number | null,
  ): void {
    const s = this.state;
    kick(s.ball, velocity, spin);
    s.owner = null;
    s.lastKicker = by.id;
    s.kickedAt = s.worldSteps;
    s.intended = intended;
    s.touchedBy = null;
    s.blockedBy = null;
    by.touchIn = 45;
    s.offside =
      by.side === 'attack' && !shot && !this.setPiece
        ? offsidePlayers(by, this.#side('attack'), this.#side('defence'), s.keeper.x)
        : [];
    s.shot = shot || (by.side === 'attack' && this.#headsForGoal());
    if (s.shot) {
      const guess = this.setup.kind === 'penalty' ? this.#penaltyGuess() : null;
      faceShot(s.keeper, guess, s.others.some(({ inWall }) => inWall) ? WALL_BLINDS : 0);
    }
    for (const player of s.others) player.decideIn = Math.min(player.decideIn, 18);
    this.#onEvent({ type: 'kick', speed: length(...velocity), by: by.id, shot: s.shot });
  }

  /** Whether a ball that was not meant as a shot will end up in the goal. */
  #headsForGoal(): boolean {
    const ghost = copyBall(this.state.ball);
    if (ghost.vx < 3) return false;
    for (let step = 0; step < 300 && ghost.vx > 1; step++) {
      stepBall(ghost, this.#world);
      if (ghost.x > GOAL_LINE) return Math.abs(ghost.y) < POST_Y + 0.5 && ghost.z < BAR_Z + 0.5;
    }
    return false;
  }

  /** The played person strikes the ball. */
  #strike(input: StrikeInput): void {
    const s = this.state;
    if (!this.#ignored) this.#replay = { state: JSON.stringify(s), input };
    if (s.owner === 0 && !this.setPiece) Object.assign(s.ball, this.ballToStrike());
    const style = this.setPiece ? 'ground' : strikeStyle(s.ball);
    const softened =
      this.#ignored === 'badContact' ? 0.8 / Math.max(0.8, length(input.cx, input.cy)) : 1;
    const luck = this.#random(`strike ${s.strikes}`);
    s.aim = { heading: input.heading, power: input.power };
    const result = strike(
      s.ball,
      { ...input, cx: input.cx * softened, cy: input.cy * softened },
      this.setup.attributes,
      this.conditions(style),
      [luck.normal(), luck.normal(), luck.normal()],
    );
    s.pending = null;
    s.me.facing = input.heading;
    s.strikes++;
    const shot = !this.defending && result.kind === 'shot' && this.info.objective !== 'feed';
    const receiver = shot || this.defending ? null : this.#likelyReceiver(result.velocity);
    this.#kick(s.me, result.velocity, result.spin, shot, receiver);
    const wall = this.#random('wall');
    for (const player of s.others) {
      if (player.inWall && wall.chance(0.8)) player.jumpIn = wall.int(8, 26);
    }
    // After a pass the run goes on, for example to get the ball back.
    const runsOn = !s.shot && (this.info.objective === 'receive' || this.setup.kind === 'counter');
    this.#enter(runsOn ? 'live' : 'flight');
  }

  /** The teammate who gets to the ball first. */
  #likelyReceiver(velocity: readonly [number, number, number]): number | null {
    const ghost = copyBall(this.state.ball);
    kick(ghost, velocity);
    let best: number | null = null;
    let soonest = Infinity;
    for (const mate of this.state.others) {
      if (mate.side !== this.state.me.side) continue;
      const meeting = meetBall(ghost, mate, topSpeed(mate.skill) * 0.95, 2.3, 4, this.#world);
      if (meeting && meeting.seconds < soonest) {
        soonest = meeting.seconds;
        best = mate.id;
      }
    }
    return best;
  }

  /** The keeper leans towards the sides this player has used before. */
  #penaltyGuess(): -1 | 0 | 1 {
    const weights = [0.42, 0.16, 0.42];
    for (const side of this.setup.penaltyHistory) {
      weights[side + 1] = (weights[side + 1] ?? 0) + 0.12;
    }
    return (this.#random('guess').weighted(weights) - 1) as -1 | 0 | 1;
  }

  #shoot(by: Player): void {
    const s = this.state;
    const luck = this.#roll('shot');
    const { keeper, ball } = s;
    // The corner with more room beside the keeper.
    const share = (GOAL_LINE - ball.x) / Math.max(0.5, keeper.x - ball.x);
    const shadow = ball.y + (keeper.y - ball.y) * clamp(share, 0, 3);
    const corner = shadow > 0 ? -1 : 1;
    const targetY = corner * (POST_Y - luck.range(0.5, 1.1));
    const style = strikeStyle(ball);
    const opponents = this.#side(by.side === 'attack' ? 'defence' : 'attack');
    const { velocity, spin } = strike(
      ball,
      {
        heading: atan2(targetY - ball.y, GOAL_LINE - ball.x),
        power: luck.range(0.8, 1),
        cx: 0,
        cy: style === 'header' ? luck.range(0, 0.7) : luck.range(-0.15, 0.6),
      },
      this.#ability(by),
      { pressure: pressureOn(by, opponents), energy: 1, weakFoot: false, style },
      [luck.normal(), luck.normal(), luck.normal()],
    );
    by.facing = atan2(targetY - ball.y, GOAL_LINE - ball.x);
    this.#kick(by, velocity, spin, true, null);
  }

  #pass(by: Player, to: number, x: number, y: number): void {
    const { ball } = this.state;
    const luck = this.#roll('pass');
    const metres = Math.max(1, length(x - ball.x, y - ball.y));
    const error = ((6 * (1 - by.skill / 100) + 0.8) * PI) / 180;
    const heading = atan2(y - ball.y, x - ball.x) + luck.normal() * error * 0.8;
    const speed = groundPassSpeed(metres) * (1 + luck.normal() * 0.04);
    by.facing = heading;
    this.#kick(by, [cos(heading) * speed, sin(heading) * speed, 0], [0, 0, 0], false, to);
  }

  #loft(by: Player, to: number, x: number, y: number, height: number, degrees = 30): void {
    const { ball } = this.state;
    const luck = this.#roll('cross');
    const spread = 0.35 + (100 - by.skill) * 0.012;
    const target = { x: x + luck.normal() * spread, y: y + luck.normal() * spread };
    by.facing = atan2(target.y - ball.y, target.x - ball.x);
    this.#kick(by, loftedKick(ball, target, height, (degrees * PI) / 180), [0, 0, 0], false, to);
  }

  /** Any ball away from the own goal, high and to the side. */
  #clear(by: Player): void {
    const { ball } = this.state;
    const luck = this.#roll('clearance');
    const heading = PI + (ball.y >= 0 ? -1 : 1) * luck.range(0.2, 0.9);
    const speed = luck.range(13, 19);
    this.#kick(
      by,
      [cos(heading) * speed, sin(heading) * speed, luck.range(4, 8)],
      [0, 0, 0],
      false,
      null,
    );
  }

  // World -----------------------------------------------------------------------------

  #stepWorld(): void {
    const s = this.state;
    s.worldSteps++;
    const waiting = this.setPiece && s.strikes === 0;
    if (s.phase === 'over') {
      this.#windDown();
      return;
    }
    if (s.feintIn > 0) s.feintIn--;
    if (s.called > 0) s.called--;
    for (const player of this.#everyone()) {
      if (player.offBalance > 0) player.offBalance--;
      if (player.tackleIn > 0) player.tackleIn--;
      if (player.touchIn > 0) player.touchIn--;
      if (player.inWall || player.z > 0) jump(player);
    }
    if (waiting) {
      if (this.setup.kind !== 'penalty') positionKeeper(s.keeper, s.ball, true);
      return;
    }
    s.liveSteps++;
    if (s.owner !== null) s.meeting = null;
    else if (s.worldSteps % 6 === 0 || s.worldSteps - s.kickedAt < 2)
      s.meeting = this.#findMeeting();
    this.#moveMe();
    this.#think();
    for (const player of s.others) {
      if (!player.inWall) this.#moveOther(player);
    }
    this.#keepApart();
    this.#moveKeeper();
    if (this.state.phase === ('over' as Phase)) return;
    if (s.owner !== null) this.#duel();
    else this.#looseBall();
    if ((s.phase as Phase) === 'over') return;
    if (!this.setPiece && s.liveSteps >= this.info.seconds * STEPS_PER_SECOND && !s.shot) {
      const inTime = s.owner === null && s.worldSteps - s.kickedAt < 1.5 * STEPS_PER_SECOND;
      if (!inTime) this.#finish(this.defending ? 'stopped' : 'late');
    }
  }

  /** After the result: everybody slows down and the ball rolls out. */
  #windDown(): void {
    const s = this.state;
    for (const player of this.#everyone()) {
      if (player.inWall || player.z > 0) jump(player);
      if (player.sliding > 0) player.sliding--;
      steer(player, player.vx * 0.9, player.vy * 0.9, 8);
    }
    s.keeper.vx *= 0.94;
    s.keeper.vy *= 0.94;
    if (s.owner !== null) {
      this.#carry(this.#player(s.owner));
    } else if (s.keeper.mode !== 'hold') stepBall(s.ball, this.#world, this.#onEvent);
  }

  #moveMe(): void {
    const s = this.state;
    const { me } = s;
    const { attributes, energy } = this.setup;
    if (me.sliding > 0) {
      me.sliding--;
      const speed = 5 + (6 * me.sliding) / SLIDE_STEPS;
      steer(me, cos(s.slideHeading) * speed, sin(s.slideHeading) * speed, 60);
      if (me.sliding === 0) me.offBalance = Math.round(0.6 * STEPS_PER_SECOND);
      return;
    }
    const withBall = s.owner === 0;
    const push = length(s.moveX, s.moveY);
    const best =
      topSpeed(attributes.pace) *
      (withBall ? speedWithBall(attributes.dribbling) : 1) *
      (0.88 + 0.12 * energy);
    let wantX = 0;
    let wantY = 0;
    const own = s.phase === 'flight' ? null : this.#ownRun(best);
    if (me.offBalance > 0) {
      // On the ground or stumbling.
    } else if (own) {
      wantX = own.x;
      wantY = own.y;
    } else if (push >= 0.1 && s.phase !== 'flight') {
      // A light push is a controlled run, a full one a sprint.
      const speed = push >= SPRINT_FROM ? best : best * (0.35 + 0.45 * push);
      wantX = (s.moveX / push) * speed;
      wantY = (s.moveY / push) * speed;
    }
    let limit = acceleration(attributes.pace) * TURN_GRIP;
    if (s.phase === 'flight') limit = 6;
    if (s.burst > 0) {
      s.burst--;
      wantX += -sin(me.facing) * s.burstSide * 7;
      wantY += cos(me.facing) * s.burstSide * 7;
      limit = 60;
    }
    steer(me, wantX, wantY, limit);
    keepInside(me);
    const moving = length(me.vx, me.vy);
    if (moving > 0.6 && s.burst === 0 && s.phase !== 'flight') {
      me.facing = turnTowards(me.facing, atan2(me.vy, me.vx), 14 * STEP_SECONDS);
    }
    if (withBall && moving > 1 && s.liveSteps % 58 === 14) this.#onEvent({ type: 'touch' });
  }

  /** Runs that need no thumb: to a ball that is already meant to be struck or received. */
  #ownRun(best: number): { x: number; y: number } | null {
    const s = this.state;
    if (s.owner !== null) return null;
    const steering = length(s.moveX, s.moveY) >= 0.1;
    const committed = s.pending !== null || s.phase === 'aim' || s.phase === 'contact';
    const helped = !steering && !this.defending && (s.intended === 0 || this.info.firstTime);
    if (!committed && !helped) return null;
    const { meeting } = s;
    if (!meeting) return null;
    const dx = meeting.x - s.me.x;
    const dy = meeting.y - s.me.y;
    const away = length(dx, dy);
    if (away < 0.25) return { x: 0, y: 0 };
    // Arrives with the ball, not long before it.
    const speed = Math.min(best, Math.max(2, (away / Math.max(0.15, meeting.seconds)) * 1.15));
    return { x: (dx / away) * speed, y: (dy / away) * speed };
  }

  // Minds -----------------------------------------------------------------------------

  #think(): void {
    const s = this.state;
    const { owner, ball } = s;
    const chasers = owner === null ? this.#chasers() : null;
    if (s.worldSteps % 18 === 1) this.#organiseDefence(chasers);
    for (const player of s.others) {
      if (player.inWall) continue;
      if (chasers?.has(player.id)) {
        if (s.worldSteps % 6 !== player.id % 6) continue;
        const meeting = meetBall(ball, player, topSpeed(player.skill), 2.3, 4, this.#world);
        if (meeting) {
          player.targetX = meeting.x;
          player.targetY = meeting.y;
          player.effort = 1;
        }
        continue;
      }
      if (player.decideIn-- > 0) continue;
      player.decideIn = thinkingSteps(player.skill);
      if (player.id === owner) this.#playBall(player);
      else if (player.side === 'attack') this.#support(player);
      if ((s.phase as Phase) === 'over') return;
    }
  }

  /** The quickest man of each side goes for a loose ball. */
  #chasers(): Set<number> {
    const s = this.state;
    const chasers = new Set<number>();
    for (const side of ['attack', 'defence'] as const) {
      if (this.#surprised(side)) continue;
      const meant = s.intended;
      if (side === 'attack' && meant !== null) {
        if (meant !== 0) chasers.add(meant);
        continue;
      }
      let best: Player | null = null;
      for (const player of s.others) {
        if (player.side !== side || player.offBalance > 0 || player.inWall) continue;
        if (!best || distance(player, s.ball) < distance(best, s.ball)) best = player;
      }
      if (best) chasers.add(best.id);
    }
    return chasers;
  }

  /** Opponents need a moment to see where a ball is going. */
  #surprised(side: Player['side']): boolean {
    const s = this.state;
    if (s.owner !== null || s.lastKicker === null) return false;
    if (this.#player(s.lastKicker).side === side) return false;
    const runner = s.intended === null ? null : this.#player(s.intended);
    // Turning and chasing a man who is already at full speed takes longer.
    const late = runner && length(runner.vx, runner.vy) > 4 ? 85 : 40;
    return s.worldSteps - s.kickedAt < late;
  }

  #organiseDefence(chasers: Set<number> | null): void {
    const s = this.state;
    if (this.#surprised('defence')) return;
    const defenders = s.others.filter(({ side, id }) => side === 'defence' && !chasers?.has(id));
    const carrier = s.owner === null ? s.ball : this.#player(s.owner);
    const tasks = assignDefence(defenders, this.#side('attack'), carrier, s.owner);
    // While a scripted pass is coming, computer defenders only stand in the way from afar.
    const waits = s.script !== null && s.owner !== null && s.owner !== 0;
    for (const [id, task] of tasks) {
      const player = this.#player(id);
      if (waits && s.script?.action !== 'run' && distance(task, carrier) < 4) {
        player.targetX = player.x;
        player.targetY = player.y;
        player.effort = 0.3;
        continue;
      }
      player.targetX = task.x;
      player.targetY = task.y;
      player.effort = task.effort;
    }
  }

  #support(player: Player): void {
    const s = this.state;
    const { script } = s;
    if (this.setup.kind === 'track' && script?.to === player.id && s.owner !== null) {
      // Runs in behind, bending the run to stay onside until the pass.
      const line = Math.max(offsideLine(this.#side('defence'), s.keeper.x), s.ball.x);
      player.targetX = Math.min(player.x + 6, Math.max(line - 0.3, player.x - 1));
      player.targetY = player.y * 0.93;
      player.effort = 0.9;
      return;
    }
    const ownerId = s.owner ?? s.lastKicker ?? player.id;
    const owner = this.#player(ownerId);
    if (owner.side !== 'attack') return;
    const place = supportPosition(player, owner, this.#situation());
    player.targetX = place.x;
    player.targetY = place.y;
    player.effort = place.effort;
  }

  /** Decision of a computer player who has the ball. */
  #playBall(owner: Player): void {
    const s = this.state;
    if (owner.side === 'defence') {
      this.#clear(owner);
      return;
    }
    if (s.script) {
      if (this.#followScript(owner, s.script)) return;
    }
    const situation = this.#situation();
    if (s.fed && !this.defending) {
      this.#finishMove(owner, situation);
      return;
    }
    this.#act(owner, chooseAction(owner, situation, this.#roll('mind')));
  }

  /** A teammate who was found by a good pass brings the attack to an end. */
  #finishMove(owner: Player, situation: Situation): void {
    const s = this.state;
    if (this.setup.kind === 'oneTwo' && s.lastKicker === 0) {
      this.#returnPass(owner);
      return;
    }
    const held = s.worldSteps - s.kickedAt;
    const good =
      shotChance(owner.x, owner.y) > 0.16 || pressureOn(owner, situation.defenders) > 0.6;
    if (good || held > 2.5 * STEPS_PER_SECOND) this.#shoot(owner);
    else this.#dribbleTo(owner, GOAL_LINE - 4, owner.y * 0.3);
  }

  /** Along the ground behind the line, so that it slows down in front of the runner. */
  #throughBall(owner: Player, x: number): void {
    const { me, ball } = this.state;
    const y = clamp(me.y + me.vy * 0.8, -12, 12);
    if (passChance(owner, { x, y }, this.#side('defence')) < 0.6) {
      // The way along the ground is closed, so it goes over the heads.
      this.#loft(owner, 0, x, y, 0.3, 33);
      return;
    }
    const metres = length(x - ball.x, y - ball.y);
    const luck = this.#roll('pass');
    const heading = atan2(y - ball.y, x - ball.x) + luck.normal() * 0.02;
    // It would stop about eight metres beyond the meeting point.
    const speed = Math.sqrt(2 * 1.75 * (metres + 8)) * 1.12;
    owner.facing = heading;
    this.#kick(owner, [cos(heading) * speed, sin(heading) * speed, 0], [0, 0, 0], false, 0);
  }

  /** First-time lay-off into the run of the played person. */
  #returnPass(owner: Player): void {
    const { me } = this.state;
    const seconds = clamp(distance(owner, me) / 11, 0.3, 1);
    const running = length(me.vx, me.vy) > 2;
    const x = running ? me.x + me.vx * seconds : me.x + 3;
    const y = running ? me.y + me.vy * seconds : me.y;
    this.#pass(owner, 0, Math.min(x, GOAL_LINE - 5), y);
  }

  #act(owner: Player, action: BallAction): void {
    if (action.type === 'shoot') this.#shoot(owner);
    else if (action.type === 'pass') this.#pass(owner, action.to, action.x, action.y);
    else this.#dribbleTo(owner, action.x, action.y);
  }

  #dribbleTo(owner: Player, x: number, y: number): void {
    owner.targetX = x;
    owner.targetY = y;
    owner.effort = 1;
  }

  /** Returns false when the script is over and the player decides for himself. */
  #followScript(owner: Player, script: Script): boolean {
    const s = this.state;
    const { me, keeper } = s;
    const now = s.worldSteps >= script.at;
    const defenders = this.#side('defence');
    const near = GOAL_LINE - owner.x;
    switch (script.action) {
      case 'cross':
        if (now) {
          this.#loft(owner, script.to, script.x ?? 0, script.y ?? 0, script.height ?? 1);
          s.script = null;
        } else owner.decideIn = 2;
        return true;
      case 'shoot':
        if (now) this.#shoot(owner);
        else {
          owner.decideIn = 2;
          this.#dribbleTo(owner, owner.x + 1.5, owner.y * 0.98);
          owner.effort = 0.35;
        }
        return true;
      case 'run':
        if (near < 13 || (near < 17 && pressureOn(owner, defenders) < 0.2)) this.#shoot(owner);
        else this.#dribbleTo(owner, GOAL_LINE - 7, owner.y * 0.35);
        return true;
      case 'pass': {
        const target = this.#player(script.to);
        owner.targetX = owner.x;
        owner.targetY = owner.y;
        if (!now) {
          owner.decideIn = 4;
          return true;
        }
        const seconds = distance(owner, target) / 14;
        const x = Math.min(GOAL_LINE - 4, target.x + target.vx * seconds);
        this.#pass(owner, target.id, x, target.y + target.vy * seconds);
        s.script = null;
        return true;
      }
      case 'wait': {
        // Holds the ball until the played person is open, or asks for it.
        const seconds = distance(owner, me) / 14;
        const to = { x: me.x + me.vx * seconds * 0.8, y: me.y + me.vy * seconds * 0.8 };
        const open = passChance(owner, to, defenders);
        const offside = me.x > Math.max(offsideLine(defenders, keeper.x), owner.x) + 0.1;
        owner.decideIn = 10;
        const patience = s.called > 0 ? 0.45 : 0.72;
        if (!offside && s.liveSteps > 0.6 * STEPS_PER_SECOND && open > patience) {
          this.#pass(owner, 0, Math.min(to.x, GOAL_LINE - 4), to.y);
          s.script = null;
        } else this.#dribbleTo(owner, owner.x - 0.5, owner.y);
        owner.effort = 0.25;
        return true;
      }
      case 'through': {
        // Plays the ball behind the line a moment after he has seen the run, so the runner
        // must not be over the line yet at that time.
        owner.decideIn = 2;
        const line = offsideLine(defenders, keeper.x);
        const seen = script.at > 0;
        const runs = (me.vx > 4 || s.called > 0) && line - me.x < 4.6;
        this.#dribbleTo(owner, owner.x, owner.y);
        if (seen && now) {
          this.#throughBall(owner, Math.min(GOAL_LINE - 9, Math.max(line + 5, me.x + 10)));
          s.script = null;
        } else if (!seen && runs && s.liveSteps > 0.3 * STEPS_PER_SECOND) {
          s.script = { ...script, at: s.worldSteps + this.#roll('look').int(20, 32) };
        }
        owner.effort = 0.2;
        return true;
      }
    }
  }

  // Bodies ----------------------------------------------------------------------------

  #moveOther(player: Player): void {
    const s = this.state;
    if (player.offBalance > 0) {
      steer(player, 0, 0, 8);
      return;
    }
    const withBall = s.owner === player.id;
    const top = topSpeed(player.skill) * (withBall ? speedWithBall(player.skill) : 1);
    const dx = player.targetX - player.x;
    const dy = player.targetY - player.y;
    const away = length(dx, dy);
    const speed = Math.min(top * clamp(player.effort + 0.15, 0.3, 1), away * 4);
    let wantX = away > 0.05 ? (dx / away) * speed : 0;
    let wantY = away > 0.05 ? (dy / away) * speed : 0;
    // Teammates spread out, except in the crowd in front of the goal.
    if (!withBall && GOAL_LINE - player.x > 15) {
      for (const mate of s.others) {
        if (mate.id === player.id || mate.side !== player.side) continue;
        const gap = distance(mate, player);
        if (gap > 3.6 || gap === 0) continue;
        const push = (3 * (3.6 - gap)) / gap;
        wantX += (player.x - mate.x) * push;
        wantY += (player.y - mate.y) * push;
      }
    }
    if (!withBall && speed < 1) {
      // Nobody stands still while the ball is in play: small steps on the spot.
      const phase = s.worldSteps * STEP_SECONDS * 2.4 + player.id * 1.7;
      wantX += cos(phase) * 0.9;
      wantY += sin(phase) * 0.9;
    }
    steer(player, wantX, wantY, acceleration(player.skill) * 1.25);
    keepInside(player);
    if (length(player.vx, player.vy) > 1.2) {
      player.facing = turnTowards(player.facing, atan2(player.vy, player.vx), 10 * STEP_SECONDS);
    } else {
      const look = atan2(s.ball.y - player.y, s.ball.x - player.x);
      player.facing = turnTowards(player.facing, look, 6 * STEP_SECONDS);
    }
  }

  /** Two players cannot stand in the same place. */
  #keepApart(): void {
    const all = this.#everyone();
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1)) {
        if ((a.inWall && b.inWall) || a.sliding > 0 || b.sliding > 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const away = length(dx, dy);
        const overlap = 1.25 - away;
        if (overlap <= 0 || away === 0) continue;
        // The played person is pushed around less.
        const share = a.id === 0 ? 0.2 : 0.5;
        const push = Math.min(overlap, 6 * STEP_SECONDS);
        a.x -= (dx / away) * push * share;
        a.y -= (dy / away) * push * share;
        b.x += (dx / away) * push * (1 - share);
        b.y += (dy / away) * push * (1 - share);
      }
    }
  }

  /** The ball is pushed ahead and caught up with again; better dribblers keep it close. */
  #carry(owner: Player): void {
    const { ball, liveSteps } = this.state;
    const { dribbling } = this.#ability(owner);
    const moving = length(owner.vx, owner.vy);
    const beside = owner.id === 0 ? this.#beside : -FOOT_SIDE;
    const stride = 0.5 + 0.5 * sin(liveSteps * STEP_SECONDS * 13);
    const loose = (0.1 + 0.035 * moving) * (1.35 - dribbling / 130);
    const ahead = 0.45 + loose * stride * 1.6;
    const targetX = owner.x + cos(owner.facing) * ahead - sin(owner.facing) * beside;
    const targetY = owner.y + sin(owner.facing) * ahead + cos(owner.facing) * beside;
    const beforeX = ball.x;
    const beforeY = ball.y;
    ball.x += (targetX - ball.x) * 0.25;
    ball.y += (targetY - ball.y) * 0.25;
    ball.z = BALL_RADIUS;
    ball.grounded = true;
    ball.vx = (ball.x - beforeX) / STEP_SECONDS;
    ball.vy = (ball.y - beforeY) / STEP_SECONDS;
    ball.vz = 0;
  }

  #moveKeeper(): void {
    const s = this.state;
    const { keeper, ball } = s;
    if (keeper.mode === 'hold') return;
    if (s.shot) {
      const action = defendShot(keeper, ball, this.#world, () =>
        // Counted from the kick, so that waiting before a shot does not change the luck.
        this.#random(`save ${s.strikes} ${s.worldSteps - s.kickedAt}`),
      );
      if (action !== 'catch' && action !== 'parry') return;
      s.touchedBy = 'keeper';
      this.#onEvent({ type: 'save', held: action === 'catch' });
      if (action === 'catch') this.#settleShot();
      return;
    }
    if (s.owner === null && keeper.downFor === 0 && this.#keeperGathers()) return;
    positionKeeper(keeper, ball, s.phase === 'aim' || s.phase === 'contact');
  }

  /** Leaves the goal for a loose ball that he reaches first. */
  #keeperGathers(): boolean {
    const { keeper, ball, others, me } = this.state;
    const away = distance(keeper, ball);
    if (GOAL_LINE - ball.x > 14 || Math.abs(ball.y) > 14 || ball.z > 2.4) return false;
    let nearest = this.defending ? Infinity : distance(me, ball) / 7.5;
    for (const o of others) {
      if (o.side === 'attack') nearest = Math.min(nearest, distance(o, ball) / 7.5);
    }
    if (away / 5.8 > nearest - 0.15) return false;
    const speed = length(ball.vx, ball.vy);
    if (away < 1.2 && speed < 17) {
      this.#keeperHolds();
      return true;
    }
    const lead = Math.min(0.6, away / 8);
    const dx = ball.x + ball.vx * lead - keeper.x;
    const dy = ball.y + ball.vy * lead - keeper.y;
    const size = Math.max(0.1, length(dx, dy));
    steer(keeper, (dx / size) * 5.8, (dy / size) * 5.8, 14);
    return true;
  }

  #keeperHolds(): void {
    const s = this.state;
    s.keeper.mode = 'hold';
    s.owner = null;
    Object.assign(s.ball, { x: s.keeper.x, y: s.keeper.y, vx: 0, vy: 0, vz: 0 });
    this.#onEvent({ type: 'save', held: true });
    if (this.defending) this.#finish('stopped');
    else
      this.#finish(s.lastKicker === 0 && s.strikes > 0 && !s.fed ? this.#lostPass() : 'smothered');
  }

  #lostPass(): Outcome {
    return this.info.objective === 'score' && !this.state.fed ? 'saved' : 'intercepted';
  }

  /** Tackles against the player with the ball, and the keeper diving at the feet. */
  #duel(): void {
    const s = this.state;
    const owner = this.#player(s.owner ?? 0);
    this.#carry(owner);
    const ability = this.#ability(owner);
    for (const rival of this.#everyone()) {
      if (rival.side === owner.side || rival.offBalance > 0) continue;
      const away = distance(rival, s.ball);
      if (rival.sliding > 0) {
        const reaches = away < 1.2 || distance(rival, owner) < 0.9;
        if (reaches && this.#slideHits(rival, owner)) return;
        continue;
      }
      if (away > 1.35 || rival.tackleIn > 0 || this.#leavesAlone(rival)) continue;
      const luck = this.#roll('tackle');
      const mine = rival.id === 0;
      const { defending } = this.#ability(rival);
      // Standing tackles of the played person are weaker: the slide is the real weapon.
      const base = mine ? 0.34 : 0.5;
      const won = luck.chance(clamp(base + (defending - ability.dribbling) * 0.006, 0.12, 0.88));
      this.#onEvent({ type: 'tackle', won });
      if (won) {
        this.#loseBall(rival, luck);
        return;
      }
      if (mine) {
        rival.tackleIn = Math.round(0.7 * STEPS_PER_SECOND);
        continue;
      }
      rival.offBalance = Math.round(0.55 * STEPS_PER_SECOND);
      rival.tackleIn = STEPS_PER_SECOND;
    }
    if (owner.side !== 'attack') return;
    const { keeper } = s;
    if (keeper.downFor === 0 && distance(keeper, s.ball) < 1.15) {
      const luck = this.#roll('smother');
      const chance = 0.72 + (keeper.skill - ability.dribbling) * 0.005;
      if (luck.chance(clamp(chance, 0.2, 0.95))) {
        this.#keeperHolds();
        return;
      }
      goDown(keeper, s.ball.y > keeper.y ? 1 : -1, 0.9);
    }
    // Walking the ball over the line is a goal too.
    if (s.ball.x > GOAL_LINE - BALL_RADIUS && Math.abs(s.ball.y) < POST_Y - 0.2) {
      this.#kick(owner, [Math.max(3, owner.vx), owner.vy * 0.3, 0], [0, 0, 0], true, null);
      s.keeper.settled = true;
      if (owner.id === 0) this.#enter('flight');
      return;
    }
    if (this.info.objective === 'advance' && owner.id === 0 && GOAL_LINE - owner.x < 6) {
      this.#finish('through');
    } else if (s.ball.x > GOAL_LINE || Math.abs(s.ball.y) > PITCH_WIDTH / 2) {
      this.#kick(owner, [owner.vx, owner.vy, 0], [0, 0, 0], false, null);
      this.#finish(this.defending ? 'stopped' : 'out');
    }
  }

  /** The scripted part of a moment is not cut short by a computer defender. */
  #leavesAlone(rival: Player): boolean {
    const { script, owner } = this.state;
    return rival.id !== 0 && script !== null && script.action !== 'run' && owner !== 0;
  }

  /** A slide reaches the ball or the man. */
  #slideHits(rival: Player, owner: Player): boolean {
    const s = this.state;
    const luck = this.#roll('slide');
    const { defending } = this.#ability(rival);
    const speed = Math.max(0.1, length(owner.vx, owner.vy));
    const along = (cos(rival.facing) * owner.vx + sin(rival.facing) * owner.vy) / speed;
    // From behind he meets the legs before the ball.
    const throughMan = along > 0.7 && distance(rival, owner) < distance(rival, s.ball);
    if (throughMan && luck.chance(0.65)) {
      owner.offBalance = 90;
      this.#onEvent({ type: 'tackle', won: false });
      this.#finish(rival.id === 0 ? 'foul' : this.defending ? 'stopped' : 'fouled');
      return true;
    }
    const won = luck.chance(clamp(0.62 + (defending - 50) * 0.005, 0.3, 0.95));
    this.#onEvent({ type: 'tackle', won });
    if (!won) {
      rival.sliding = Math.min(rival.sliding, 1);
      return false;
    }
    this.#loseBall(rival, luck);
    return true;
  }

  /** The ball is knocked away from its owner by an opponent. */
  #loseBall(winner: Player, luck: Rng): void {
    const s = this.state;
    s.owner = null;
    s.lastKicker = winner.id;
    s.kickedAt = s.worldSteps;
    const away = winner.side === 'defence' ? -1 : 1;
    kick(s.ball, [
      winner.vx * 0.4 + away * luck.range(2, 5),
      winner.vy * 0.4 + luck.range(-5, 5),
      0,
    ]);
    if (this.defending) this.#finish(winner.id === 0 ? 'won' : 'stopped');
    else this.#finish(s.fed ? 'chance' : 'tackled');
  }

  // Loose ball ------------------------------------------------------------------------

  #looseBall(): void {
    const s = this.state;
    // The flag goes up as soon as it is clear that he runs for the ball.
    if (s.intended !== null && s.worldSteps - s.kickedAt === 50) {
      if (this.#isOffside(this.#player(s.intended))) return;
    }
    if (this.#touchBall()) return;
    this.#fly();
    if (s.phase === 'over') return;
    const { ball } = s;
    if (s.pending) {
      // The ball has passed or died before it could be struck.
      if (!s.meeting && distance(s.me, ball) > REACH) {
        s.pending = null;
        if (this.info.firstTime && !this.defending) this.#finish('missed');
      }
    }
    if (this.info.objective === 'clear' && s.lastKicker === 0) {
      const safe = GOAL_LINE - ball.x > 21 || Math.abs(ball.y) > 22;
      if (safe) this.#finish('cleared');
    }
  }

  /** Somebody reaches the loose ball: a strike, a header, or control. */
  #touchBall(): boolean {
    const s = this.state;
    const { ball, me } = s;
    if (s.pending && distance(me, ball) < REACH && ball.z < 2.45) {
      // Waits for the ball to come closer while it still does.
      const leaving =
        (ball.x - me.x) * (ball.vx - me.vx) + (ball.y - me.y) * (ball.vy - me.vy) >= 0;
      if (leaving || distance(me, ball) < 0.6) {
        this.#strike(s.pending);
        return true;
      }
    }
    const speed = length(ball.vx, ball.vy, ball.vz);
    if (s.shot && speed > 10) return false;
    const near = this.#everyone()
      .filter(
        (p) => p.touchIn === 0 && p.offBalance === 0 && !p.inWall && distance(p, ball) < REACH,
      )
      .sort((a, b) => distance(a, ball) - distance(b, ball));
    if (near.length === 0) return false;

    if (ball.z > 1.25 && ball.z < 2.5) return this.#contestHeader(near);
    if (ball.z >= 1.25) return false;
    for (const player of near) {
      if (player.id === 0 && (s.phase === 'aim' || s.phase === 'contact' || s.pending)) continue;
      if (this.#volleys(player, speed)) return true;
      const { technique, defending } = this.#ability(player);
      const meant = player.id === s.intended;
      const skill = player.side === 'defence' ? defending : technique;
      // Reading an opponent's pass is harder than taking one's own.
      const chance = (meant ? 1.12 : 0.9) - speed * 0.026 * (1.4 - skill / 100);
      player.touchIn = 30;
      if (!this.#roll('touch').chance(clamp(chance, 0.08, 0.98))) {
        // It bounces off him.
        ball.vx *= 0.55;
        ball.vy = ball.vy * 0.55 + this.#roll('bounce').range(-2, 2);
        continue;
      }
      this.#control(player);
      return true;
    }
    return false;
  }

  /** Computer players in front of the goal do not wait for a bouncing ball. */
  #volleys(player: Player, speed: number): boolean {
    const { ball } = this.state;
    if (player.id === 0) return false;
    const close = GOAL_LINE - player.x < 14 && Math.abs(player.y) < 11;
    if (!close || (ball.z < 0.45 && speed < 13)) return false;
    if (player.side === 'defence') {
      this.#clear(player);
      this.#defenceTouched(player);
      return true;
    }
    if (this.#isOffside(player)) return true;
    this.#noteTouch(player);
    this.#shoot(player);
    return true;
  }

  #contestHeader(near: readonly Player[]): boolean {
    const s = this.state;
    const jumpers = near.filter((p) => p.id !== 0 || this.defending);
    if (jumpers.length === 0) return false;
    const luck = this.#roll('header');
    const weights = jumpers.map((p) => {
      const { strength, defending } = this.#ability(p);
      const force = p.side === 'defence' ? defending : strength;
      return (30 + force) * (1.6 - distance(p, s.ball)) * (p.id === s.intended ? 1.35 : 1);
    });
    const winner = jumpers[luck.weighted(weights)];
    if (!winner) return false;
    for (const p of jumpers) {
      p.touchIn = 50;
      if (p.z === 0) p.jumpIn = 0;
    }
    if (winner.side === 'defence') {
      this.#clear(winner);
      this.#defenceTouched(winner);
      return true;
    }
    if (this.#isOffside(winner)) return true;
    this.#noteTouch(winner);
    if (GOAL_LINE - winner.x < 15) this.#shoot(winner);
    else this.#control(winner);
    return true;
  }

  #isOffside(player: Player): boolean {
    const s = this.state;
    if (!s.offside.includes(player.id)) return false;
    this.#finish(this.defending ? 'stopped' : 'offside');
    return true;
  }

  /** Remembers that a pass of the played person arrived. */
  #noteTouch(player: Player): void {
    const s = this.state;
    if (s.lastKicker === 0 && player.id !== 0 && this.#isMate(player)) s.fed = true;
  }

  /** The defence got to the ball. */
  #defenceTouched(player: Player): void {
    if (this.defending) {
      // A clearance must be made by the played person; anything else counts as stopped.
      this.#finish(player.id === 0 ? 'won' : 'stopped');
    } else this.#finish(this.state.fed ? 'chance' : 'intercepted');
  }

  #control(player: Player): void {
    const s = this.state;
    if (player.side === 'attack' && this.#isOffside(player)) return;
    this.#noteTouch(player);
    const meant = s.intended === player.id;
    s.owner = player.id;
    s.intended = null;
    s.shot = false;
    // The next decision comes after the first touch.
    player.decideIn = 24;
    this.#onEvent({ type: 'control', by: player.id });
    if (player.side === 'defence') {
      this.#defenceTouched(player);
      return;
    }
    const { kind } = this.setup;
    if (this.defending) {
      // The pass that had to be prevented has arrived.
      if (meant && (kind === 'interception' || kind === 'track')) this.#finish('escaped');
      return;
    }
    if (player.id === 0) {
      if (this.info.objective === 'receive' && (kind !== 'oneTwo' || s.fed))
        this.#finish('received');
      return;
    }
    if (kind === 'switchPlay' && s.fed) {
      const flank = this.state.me.y >= 0 ? -1 : 1;
      this.#finish(player.y * flank > 8 ? 'completed' : 'short');
    } else if (kind === 'oneTwo') player.decideIn = 6;
  }

  /** Ball in the air or rolling, until something settles it. */
  #fly(): void {
    const s = this.state;
    const { ball } = s;
    const kicker = s.lastKicker === null ? null : this.#player(s.lastKicker);
    const bodies = this.#everyone().filter(
      (p) => p.offBalance === 0 && p.sliding === 0 && kicker !== null && p.side !== kicker.side,
    );
    let goal = false;
    stepBall(ball, { ...this.#world, bodies }, (event) => {
      this.#onEvent(event);
      if (event.type === 'goal') goal = true;
      if (event.type === 'post' || event.type === 'bar') s.touchedBy ??= event.type;
      if (event.type === 'body') {
        s.touchedBy = 'body';
        s.blockedBy = bodies[event.body]?.id ?? null;
      }
      if (event.type === 'post' || event.type === 'bar' || event.type === 'body') {
        // The path changed, so the keeper has to react again from where he is.
        const { keeper } = s;
        if (!keeper.settled && s.shot) {
          keeper.y += keeper.leanY;
          keeper.leanY = 0;
          faceShot(keeper);
        }
      }
    });
    if (goal) {
      const mine = s.lastKicker === 0;
      this.#finish(this.defending ? 'conceded' : mine ? 'goal' : 'assist');
      return;
    }
    const age = s.worldSteps - s.kickedAt;
    if (s.shot) {
      if (this.#shotIsOver(age)) this.#settleShot();
      return;
    }
    const out = ball.x > GOAL_LINE + BALL_RADIUS || Math.abs(ball.y) > PITCH_WIDTH / 2;
    const dead = ball.grounded && length(ball.vx, ball.vy) < 0.3;
    if (!out && age < MAX_FLIGHT_STEPS && !(dead && s.phase === 'flight')) return;
    if (this.defending) this.#finish(s.lastKicker === 0 ? 'cleared' : 'stopped');
    else if (s.lastKicker === 0 || out) {
      this.#finish(s.fed ? 'chance' : out ? 'out' : 'short');
    }
  }

  #shotIsOver(age: number): boolean {
    const { ball, touchedBy } = this.state;
    const stopped = ball.grounded && length(ball.vx, ball.vy) < 0.8;
    const out = ball.x > GOAL_LINE + BALL_RADIUS && ball.inGoal === 0;
    const sideOut = Math.abs(ball.y) > PITCH_WIDTH / 2;
    const cleared = touchedBy !== null && ball.vx < 0 && age > 0.5 * STEPS_PER_SECOND;
    return stopped || out || sideOut || cleared || age >= MAX_FLIGHT_STEPS;
  }

  /** The result of a shot that did not go in. */
  #settleShot(): void {
    const s = this.state;
    const { ball, touchedBy } = s;
    if (this.defending) {
      if (touchedBy === 'body') this.#finish(s.blockedBy === 0 ? 'block' : 'stopped');
      else this.#finish('escaped');
      return;
    }
    if (s.lastKicker !== 0) {
      this.#finish('chance');
      return;
    }
    if (touchedBy === 'keeper') this.#finish('saved');
    else if (touchedBy === 'body') this.#finish('blocked');
    else if (touchedBy !== null) this.#finish(touchedBy);
    else if (ball.x > GOAL_LINE) {
      this.#finish(Math.abs(ball.y) < POST_Y && ball.z > BAR_Z ? 'over' : 'wide');
    } else this.#finish(Math.abs(ball.y) > PITCH_WIDTH / 2 ? 'wide' : 'short');
  }

  #finish(outcome: Outcome): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.outcome = outcome;
    this.#enter('over');
    const shot = this.info.objective === 'score' && !this.defending && !s.fed;
    if (!isSuccess(outcome) && shot && this.#replay) s.cause = this.#explain();
    this.#onEvent({ type: 'result', outcome });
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
      again.#strike(input);
      for (let i = 0; i < 6 * STEPS_PER_SECOND && again.state.phase !== 'over'; i++) again.step();
      if (again.state.outcome === 'goal') return cause;
    }
    return null;
  }
}

/** Head above 1.3 m, foot in the air above knee height, otherwise a normal kick. */
export function strikeStyle(ball: Ball): StrikeStyle {
  return ball.z > 1.3 ? 'header' : ball.z > 0.4 ? 'volley' : 'ground';
}

function keepInside(player: Player): void {
  player.x = clamp(player.x, -GOAL_LINE, GOAL_LINE + 1.5);
  player.y = clamp(player.y, -PITCH_WIDTH / 2 - 1, PITCH_WIDTH / 2 + 1);
}

/** First moment at which a runner can touch a free ball, looking ahead in small steps. */
export function meetBall(
  ball: Ball,
  runner: { readonly x: number; readonly y: number },
  speed: number,
  maxHeight: number,
  seconds: number,
  world: BallWorld,
): Meeting | null {
  const ghost = copyBall(ball);
  const steps = Math.round(seconds * STEPS_PER_SECOND);
  for (let step = 0; step <= steps; step++) {
    const time = step * STEP_SECONDS;
    if (step % 4 === 0 && ghost.z <= maxHeight) {
      const away = length(ghost.x - runner.x, ghost.y - runner.y);
      if (away <= 0.55 + speed * Math.max(0, time - 0.12)) {
        return { x: ghost.x, y: ghost.y, z: ghost.z, seconds: time };
      }
    }
    if (ghost.x > GOAL_LINE || ghost.inGoal !== 0) return null;
    stepBall(ghost, world);
  }
  return null;
}

/** Shot or pass, judged from the place of the ball. */
export function wouldShoot(moment: Moment): boolean {
  const { ball, aim } = moment.state;
  return !moment.defending && strikeKind(ball.x, ball.y, aim.heading) === 'shot';
}

function createState(setup: MomentSetup): MomentState {
  const layout = createLayout(setup);
  const { me } = layout;
  return {
    phase: 'intro',
    phaseSteps: 0,
    worldFraction: 0,
    worldSteps: 0,
    liveSteps: 0,
    me,
    others: layout.others,
    keeper: layout.keeper,
    ball: layout.ball,
    owner: layout.owner,
    intended: layout.intended,
    lastKicker: null,
    kickedAt: 0,
    shot: false,
    offside: [],
    fed: false,
    script: layout.script,
    called: 0,
    pending: null,
    meeting: null,
    moveX: layout.move.x,
    moveY: layout.move.y,
    aim: { heading: me.facing, power: 0 },
    burst: 0,
    burstSide: 0,
    slideHeading: 0,
    feintIn: 0,
    rolls: 0,
    strikes: 0,
    touchedBy: null,
    blockedBy: null,
    outcome: null,
    cause: null,
  };
}
