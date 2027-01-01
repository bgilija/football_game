import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { atan2, clamp, cos, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import { discSpeed, roll, type Disc } from './discs.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres. He attacks upwards, and walls go around the pitch. */
export const CAGE = { width: 9, length: 14 } as const;
export const SMALL_GOAL = 2.5;
export const FUTSAL_BALL = 0.16;
const BODY = 0.42;
/** Metres from his middle to the ball at his feet. */
const AHEAD = 0.76;
const RUN = 5.9;
const DRIBBLE = 5.1;
const HIS_RUN = 4.45;
const KICK = 15;
const LENGTH = 45 * STEPS_PER_SECOND;
const PAUSE = Math.round(0.9 * STEPS_PER_SECOND);
/** Steps that the other one needs to see what happens. */
const LATE = Math.round(0.22 * STEPS_PER_SECOND);

export interface FutsalMan extends Disc {
  facing: number;
  /** Steps in which he cannot take the ball, after a kick or a loss. */
  stunned: number;
}

export interface FutsalInput {
  /** Where he runs to, each from -1 to 1. Both are 0 for standing. */
  readonly x: number;
  readonly y: number;
  readonly kick: boolean;
}

export interface FutsalState {
  steps: number;
  phase: 'play' | 'goal' | 'over';
  since: number;
  me: FutsalMan;
  him: FutsalMan;
  ball: Disc;
  owner: 'me' | 'him' | null;
  goals: number;
  conceded: number;
  /** The side to which the other one goes around him. */
  swerve: number;
  result: number | null;
}

const man = (x: number, y: number, facing: number): FutsalMan => ({
  x,
  y,
  vx: 0,
  vy: 0,
  facing,
  stunned: 0,
});

/** One against one in a cage, without goalkeepers. */
export class Futsal implements FunGame {
  readonly name = 'futsal';
  readonly state: FutsalState;
  readonly #rng: Rng;
  /** Where he was, as the other one sees it. */
  readonly #seen: { x: number; y: number }[] = [];

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('futsal');
    this.state = {
      steps: 0,
      phase: 'play',
      since: 0,
      me: man(0, 0, 0),
      him: man(0, 0, 0),
      ball: { x: 0, y: 0, vx: 0, vy: 0 },
      owner: null,
      goals: 0,
      conceded: 0,
      swerve: 1,
      result: null,
    };
    this.#kickOff(true);
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  get points(): number {
    return Math.max(0, this.state.goals * 10 - this.state.conceded * 3);
  }

  #kickOff(mine: boolean): void {
    const s = this.state;
    const middle = CAGE.width / 2;
    s.me = man(middle, CAGE.length * (mine ? 0.3 : 0.22), Math.PI / 2);
    s.him = man(middle, CAGE.length * (mine ? 0.78 : 0.7), -Math.PI / 2);
    s.owner = mine ? 'me' : 'him';
    s.swerve = this.#rng.chance(0.5) ? 1 : -1;
    s.phase = 'play';
    s.since = 0;
    this.#seen.length = 0;
    this.#carry();
  }

  step(input: FutsalInput, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    s.since++;
    if (s.phase === 'goal') {
      roll(s.ball, 9);
      if (s.since < PAUSE) return;
      if (s.steps >= LENGTH) this.#finish(tell);
      else this.#kickOff(s.owner === 'me');
      return;
    }
    const long = length(input.x, input.y);
    const share = long > 1 ? 1 / long : 1;
    this.#run(s.me, input.x * share, input.y * share, s.owner === 'me' ? DRIBBLE : RUN);
    this.#think(tell);
    this.#apart();
    if (input.kick && s.owner === 'me') this.#kick(s.me, this.#aim(s.me.facing), KICK, tell);
    this.#ball(tell);
    if (s.steps >= LENGTH && s.owner !== null) this.#finish(tell);
    else if (s.steps >= LENGTH + STEPS_PER_SECOND) this.#finish(tell);
  }

  /** A kick roughly at the goal is drawn towards it, as in the matches. */
  #aim(facing: number): number {
    const { ball } = this.state;
    const goal = atan2(CAGE.length - ball.y, CAGE.width / 2 - ball.x);
    return Math.abs(facing - goal) < 0.5 ? facing + (goal - facing) * 0.35 : facing;
  }

  #run(who: FutsalMan, x: number, y: number, speed: number): void {
    const stunned = who.stunned > 0;
    if (stunned) who.stunned--;
    const fast = speed * (stunned ? 0.35 : 1);
    const pull = Math.min(1, 9 * STEP_SECONDS);
    who.vx += (x * fast - who.vx) * pull;
    who.vy += (y * fast - who.vy) * pull;
    who.x = clamp(who.x + who.vx * STEP_SECONDS, BODY, CAGE.width - BODY);
    who.y = clamp(who.y + who.vy * STEP_SECONDS, BODY, CAGE.length - BODY);
    if (length(x, y) > 0.2) who.facing = atan2(y, x);
  }

  /** The other one: he closes the way to his goal, or goes around and shoots. */
  #think(tell: Tell): void {
    const s = this.state;
    const { me, him, ball } = s;
    this.#seen.push({ x: me.x, y: me.y });
    const seen = this.#seen.length > LATE ? this.#seen.shift() : this.#seen[0];
    let goal = { x: ball.x, y: ball.y };
    let speed = HIS_RUN + Math.min(0.5, s.goals * 0.1);
    if (s.owner === 'me') {
      const from = seen ?? me;
      const away = length(from.x - him.x, from.y - him.y);
      // Between the ball and the middle of the goal, and then at the ball.
      const share = away > 2.6 ? 0.42 : 0;
      goal = {
        x: from.x + (CAGE.width / 2 - from.x) * share,
        y: from.y + (CAGE.length - from.y) * share,
      };
      if (away > 2.6) speed *= 0.8;
    } else if (s.owner === 'him') {
      speed = HIS_RUN * 0.82;
      const near = length(me.x - him.x, me.y - him.y);
      if (near < 2.4 && me.y < him.y) goal = { x: him.x + s.swerve * 3, y: him.y - 2 };
      else goal = { x: CAGE.width / 2, y: 0 };
      if (him.x < 1 || him.x > CAGE.width - 1) s.swerve = him.x < 1 ? 1 : -1;
      const open = Math.abs(me.x - him.x) > 0.9 || me.y > him.y;
      if (him.y < 6 && open && s.since > 50) {
        const side = CAGE.width / 2 + this.#rng.normal(0, 0.75);
        this.#kick(him, atan2(-ball.y, side - ball.x), KICK * 0.85, tell);
      }
    }
    const [dx, dy] = [goal.x - him.x, goal.y - him.y];
    const long = length(dx, dy);
    if (long < 0.1) this.#run(him, 0, 0, speed);
    else this.#run(him, dx / long, dy / long, speed);
  }

  #apart(): void {
    const { me, him } = this.state;
    const [dx, dy] = [him.x - me.x, him.y - me.y];
    const away = length(dx, dy);
    if (away >= BODY * 1.7 || away === 0) return;
    const push = (BODY * 1.7 - away) / 2 / away;
    me.x -= dx * push;
    me.y -= dy * push;
    him.x += dx * push;
    him.y += dy * push;
  }

  #kick(who: FutsalMan, angle: number, speed: number, tell: Tell): void {
    const { ball } = this.state;
    ball.vx = cos(angle) * speed;
    ball.vy = sin(angle) * speed;
    who.stunned = 0;
    who.facing = angle;
    this.state.owner = null;
    this.state.since = 0;
    tell({ type: 'kick' });
  }

  #carry(): void {
    const s = this.state;
    const who = s.owner === 'me' ? s.me : s.him;
    s.ball.x = clamp(who.x + cos(who.facing) * AHEAD, FUTSAL_BALL, CAGE.width - FUTSAL_BALL);
    s.ball.y = clamp(who.y + sin(who.facing) * AHEAD, FUTSAL_BALL, CAGE.length - FUTSAL_BALL);
    s.ball.vx = who.vx;
    s.ball.vy = who.vy;
  }

  #ball(tell: Tell): void {
    const s = this.state;
    const { ball, me, him } = s;
    if (s.owner) {
      this.#carry();
      // Whoever reaches the ball with his foot has it, and the other one stumbles.
      const [holder, other] = s.owner === 'me' ? [me, him] : [him, me];
      if (other.stunned > 0 || s.since < 30) return;
      if (length(other.x - ball.x, other.y - ball.y) > 0.5) return;
      s.owner = s.owner === 'me' ? 'him' : 'me';
      holder.stunned = Math.round(0.55 * STEPS_PER_SECOND);
      s.swerve = this.#rng.chance(0.5) ? 1 : -1;
      s.since = 0;
      tell({ type: 'bump' });
      return;
    }
    roll(ball, 4.5);
    if (ball.x < FUTSAL_BALL || ball.x > CAGE.width - FUTSAL_BALL) {
      ball.x = clamp(ball.x, FUTSAL_BALL, CAGE.width - FUTSAL_BALL);
      ball.vx *= -0.7;
      tell({ type: 'cushion' });
    }
    if (ball.y < FUTSAL_BALL || ball.y > CAGE.length - FUTSAL_BALL) {
      if (Math.abs(ball.x - CAGE.width / 2) < SMALL_GOAL / 2 - FUTSAL_BALL / 2) {
        const mine = ball.y > CAGE.length / 2;
        if (mine) s.goals++;
        else s.conceded++;
        // The one who has let it in starts again.
        s.owner = mine ? 'him' : 'me';
        s.phase = 'goal';
        s.since = 0;
        tell({ type: mine ? 'star' : 'foul' });
        return;
      }
      ball.y = clamp(ball.y, FUTSAL_BALL, CAGE.length - FUTSAL_BALL);
      ball.vy *= -0.7;
      tell({ type: 'cushion' });
    }
    for (const [who, name] of [
      [me, 'me'],
      [him, 'him'],
    ] as const) {
      const near = length(who.x - ball.x, who.y - ball.y) < BODY + FUTSAL_BALL;
      // The one who has kicked cannot stop his own shot at once.
      const own = s.since < 24 && Math.abs(who.facing - atan2(ball.vy, ball.vx)) < 0.3;
      if (!near || own || who.stunned > 0) continue;
      if (discSpeed(ball) > 10.5) {
        // Too fast to take: it jumps off his legs.
        ball.vx *= -0.35;
        ball.vy *= -0.35;
        who.stunned = 20;
        tell({ type: 'bump' });
      } else {
        s.owner = name;
        s.since = 0;
      }
      return;
    }
  }

  #finish(tell: Tell): void {
    this.state.phase = 'over';
    this.state.result = this.points;
    tell({ type: 'over' });
  }
}
