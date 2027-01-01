import { STEPS_PER_SECOND } from '../clock.ts';
import { clamp, cos, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import { bounceOff, discSpeed, roll, type Aim, type Box, type Disc } from './discs.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres of one hole, upright on the screen. */
export const GREEN = { width: 7, length: 12 } as const;
export const GOLF_RADIUS = 0.13;
export const CUP_RADIUS = 0.24;
const CATCH_SPEED = 3.4;
const FASTEST = 11.5;
const GRASS = 2.6;
const SAND = 13;
export const HOLES = 3;
/** After this many strokes the ball is picked up. */
export const MOST_STROKES = 7;
const LONGEST = 9 * STEPS_PER_SECOND;

export interface Course18 {
  readonly tee: readonly [number, number];
  readonly cup: readonly [number, number];
  readonly walls: readonly Box[];
  readonly sand: readonly Box[];
  readonly water: readonly Box[];
}

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

/** Every hole can be done with one good stroke and an idea. */
export const GOLF_HOLES: readonly Course18[] = [
  {
    tee: [3.5, 1],
    cup: [3.5, 10.6],
    walls: [box(2.3, 5.4, 2.4, 0.4)],
    sand: [box(0.4, 7.6, 1.8, 1.8)],
    water: [],
  },
  {
    tee: [1.2, 1],
    cup: [5.8, 10.8],
    walls: [box(0, 4.2, 4.4, 0.4), box(2.6, 7.8, 4.4, 0.4)],
    sand: [box(5, 5.4, 1.6, 1.4)],
    water: [],
  },
  {
    tee: [3.5, 1],
    cup: [1.1, 10.7],
    walls: [box(2.4, 8, 0.4, 4)],
    sand: [box(0.3, 7.2, 1.6, 1.2)],
    water: [box(2.2, 4.2, 4.8, 1.7)],
  },
  {
    tee: [5.8, 1],
    cup: [3.5, 6.6],
    walls: [box(2, 4.8, 3, 0.35), box(2, 4.8, 0.35, 3.2), box(4.65, 4.8, 0.35, 3.2)],
    sand: [box(2.5, 9.8, 2, 1.2)],
    water: [],
  },
  {
    tee: [1.1, 1],
    cup: [1.1, 10.8],
    walls: [box(0, 5.6, 2.6, 0.4), box(4.6, 5.6, 2.4, 0.4)],
    sand: [box(4.6, 9.4, 1.8, 1.8)],
    water: [box(0, 6.6, 2.4, 1.4)],
  },
  {
    tee: [3.5, 1],
    cup: [3.5, 10.8],
    walls: [box(0, 3.4, 2.7, 0.35), box(4.3, 3.4, 2.7, 0.35), box(2.6, 6.6, 1.8, 0.35)],
    sand: [box(0.4, 8.6, 1.5, 1.5), box(5.1, 8.6, 1.5, 1.5)],
    water: [],
  },
];

export interface GolfState {
  phase: 'aim' | 'roll' | 'holed' | 'over';
  since: number;
  /** Numbers of the holes that are played. */
  round: number[];
  hole: number;
  strokes: number[];
  ball: Disc;
  /** Where the ball lay before the stroke. */
  lie: { x: number; y: number };
  result: number | null;
}

/** Three holes with walls, sand and water. The fewest strokes win. */
export class Golf implements FunGame {
  readonly name = 'golf';
  readonly state: GolfState;

  constructor(seed: number) {
    const rng = Rng.fromSeed(seed).fork('golf');
    const round = rng.shuffle(GOLF_HOLES.map((_, i) => i)).slice(0, HOLES);
    this.state = {
      phase: 'aim',
      since: 0,
      round,
      hole: 0,
      strokes: [0],
      ball: { x: 0, y: 0, vx: 0, vy: 0 },
      lie: { x: 0, y: 0 },
      result: null,
    };
    this.#tee();
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number | null {
    return null;
  }

  get course(): Course18 {
    const course = GOLF_HOLES[this.state.round[this.state.hole] ?? 0];
    if (!course) throw new Error('no such hole');
    return course;
  }

  get total(): number {
    return this.state.strokes.reduce((sum, each) => sum + each, 0);
  }

  #tee(): void {
    const [x, y] = this.course.tee;
    this.state.ball = { x, y, vx: 0, vy: 0 };
    this.state.lie = { x, y };
  }

  hit({ angle, power }: Aim, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase !== 'aim') return;
    const speed = clamp(power, 0.05, 1) * FASTEST;
    s.lie = { x: s.ball.x, y: s.ball.y };
    s.ball.vx = cos(angle) * speed;
    s.ball.vy = sin(angle) * speed;
    s.strokes[s.hole] = (s.strokes[s.hole] ?? 0) + 1;
    s.phase = 'roll';
    s.since = 0;
    tell({ type: 'putt' });
  }

  step(tell: Tell = () => {}): void {
    const s = this.state;
    s.since++;
    if (s.phase === 'holed') {
      if (s.since > 0.9 * STEPS_PER_SECOND) this.#next(tell);
      return;
    }
    if (s.phase !== 'roll') return;
    const { ball } = s;
    const { walls, sand, water, cup } = this.course;
    roll(ball, inAny(ball, sand) ? SAND : GRASS);
    for (const wall of [...FENCES, ...walls]) {
      if (bounceOff(ball, GOLF_RADIUS, wall, 0.72) > 0.6) tell({ type: 'cushion' });
    }
    const speed = discSpeed(ball);
    const away = length(ball.x - cup[0], ball.y - cup[1]);
    if (away < CUP_RADIUS && speed < CATCH_SPEED) {
      Object.assign(ball, { x: cup[0], y: cup[1], vx: 0, vy: 0 });
      s.phase = 'holed';
      s.since = 0;
      tell({ type: 'holed' });
      return;
    }
    if (inAny(ball, water)) {
      Object.assign(ball, { ...s.lie, vx: 0, vy: 0 });
      s.strokes[s.hole] = (s.strokes[s.hole] ?? 0) + 1;
      tell({ type: 'splash' });
    }
    if (discSpeed(ball) > 0.05 && s.since < LONGEST) return;
    ball.vx = ball.vy = 0;
    if ((s.strokes[s.hole] ?? 0) >= MOST_STROKES) {
      s.strokes[s.hole] = MOST_STROKES;
      this.#next(tell);
    } else s.phase = 'aim';
  }

  #next(tell: Tell): void {
    const s = this.state;
    if (s.hole + 1 >= HOLES) {
      s.phase = 'over';
      s.result = this.total;
      tell({ type: 'over' });
      return;
    }
    s.hole++;
    s.strokes.push(0);
    s.phase = 'aim';
    this.#tee();
  }
}

/** The fence around every hole. */
const FENCES: readonly Box[] = [
  box(-1, -1, 1, GREEN.length + 2),
  box(GREEN.width, -1, 1, GREEN.length + 2),
  box(-1, -1, GREEN.width + 2, 1),
  box(-1, GREEN.length, GREEN.width + 2, 1),
];

const inAny = ({ x, y }: Disc, boxes: readonly Box[]): boolean =>
  boxes.some((each) => x > each.x && x < each.x + each.w && y > each.y && y < each.y + each.h);
