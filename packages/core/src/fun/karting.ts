import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, PI, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres of road that share one curve. */
export const SEGMENT = 4;
export const RACE_METRES = 860;
const SEGMENTS = RACE_METRES / SEGMENT;
/** Metres per second on a straight. */
export const KART_SPEED = 26;
const GRASS_SPEED = 10;
const READY_STEPS = Math.round(2.1 * STEPS_PER_SECOND);
/** After this nobody waits any more. */
const LONGEST = 60 * STEPS_PER_SECOND;
const BOOST_STEPS = Math.round(1.1 * STEPS_PER_SECOND);
/** Half the width of a kart, when the road reaches from -1 to 1, and its length in metres. */
const KART_WIDTH = 0.3;
const KART_LENGTH = 2.4;
const PAD_WIDTH = 0.3;
/** Road widths per second to the side: what the wheel gives, and what a sharp curve takes. */
export const KART_GRIP = 1.95;
export const KART_DRIFT = 3.7;

export interface Road {
  /** -1 for the sharpest curve to the left to 1 for the right, for every segment. */
  readonly curves: readonly number[];
  /** Metres above the start, for the eye only. */
  readonly heights: readonly number[];
}

export interface Rival {
  z: number;
  x: number;
  v: number;
  readonly pace: number;
  readonly lane: number;
}

export interface KartInput {
  /** -1 for left to 1 for right. */
  readonly steer: number;
  readonly brake: boolean;
}

export interface KartState {
  steps: number;
  phase: 'ready' | 'race' | 'over';
  /** Metres driven, place on the road from -1 to 1, and metres per second. */
  z: number;
  x: number;
  v: number;
  steer: number;
  braking: boolean;
  boost: number;
  /** Steps until the next bump can be felt. */
  shaken: number;
  rivals: Rival[];
  pads: { readonly z: number; readonly x: number; used: boolean }[];
  result: number | null;
}

/** Curves and straights by turns, every track in another order. */
export function buildRoad(seed: number): Road {
  const rng = Rng.fromSeed(seed).fork('road');
  const curves: number[] = Array.from({ length: 14 }, () => 0);
  let side = rng.chance(0.5) ? 1 : -1;
  while (curves.length < SEGMENTS - 12) {
    const long = rng.int(9, 20);
    const sharp = rng.range(0.45, 1) * side;
    for (let i = 0; i < long; i++) curves.push(sharp * sin((PI * (i + 0.5)) / long));
    for (let i = rng.int(3, 9); i > 0; i--) curves.push(0);
    side = rng.chance(0.75) ? -side : side;
  }
  while (curves.length < SEGMENTS + 80) curves.push(0);
  const [first, second] = [rng.range(0, 6), rng.range(0, 6)];
  const heights = curves.map(
    (_, i) =>
      5 * sin(i / 17 + first) + 3 * sin(i / 7.3 + second) - 5 * sin(first) - 3 * sin(second),
  );
  return { curves, heights };
}

/** A race against five others over one round. The clock decides about the medal. */
export class Karting implements FunGame {
  readonly name = 'karting';
  readonly road: Road;
  readonly state: KartState;

  constructor(seed: number) {
    this.road = buildRoad(seed);
    const rng = Rng.fromSeed(seed).fork('rivals');
    const lanes = rng.shuffle([-0.6, -0.3, 0, 0.35, 0.65]);
    this.state = {
      steps: 0,
      phase: 'ready',
      z: 0,
      x: 0,
      v: 0,
      steer: 0,
      braking: false,
      boost: 0,
      shaken: 0,
      rivals: lanes.map((lane, i) => ({
        z: 7 + i * 6,
        x: i % 2 === 0 ? -0.45 : 0.45,
        v: 0,
        pace: 0.7 + i * 0.045 + rng.range(-0.015, 0.015),
        lane,
      })),
      pads: Array.from({ length: 8 }, (_, i) => ({
        z: 90 + i * 92 + rng.range(-20, 20),
        x: rng.range(-0.65, 0.65),
        used: false,
      })),
      result: null,
    };
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number | null {
    return null;
  }

  /** Seconds since the start. */
  get seconds(): number {
    return Math.max(0, this.state.steps - READY_STEPS) * STEP_SECONDS;
  }

  /** Lights that are on before the start, 0-3. */
  get lights(): number {
    return Math.min(3, Math.floor((this.state.steps / READY_STEPS) * 4));
  }

  /** 1 for the leader. */
  get place(): number {
    return 1 + this.state.rivals.filter(({ z }) => z > this.state.z).length;
  }

  curveAt(z: number): number {
    return this.road.curves[Math.max(0, Math.floor(z / SEGMENT))] ?? 0;
  }

  step(input: KartInput, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    if (s.phase === 'ready') {
      const before = this.lights;
      s.steps++;
      if (this.lights > before) tell({ type: 'light' });
      if (s.steps >= READY_STEPS) {
        s.phase = 'race';
        tell({ type: 'go' });
      }
      return;
    }
    s.steps++;
    const placed = this.place;
    this.#drive(input, tell);
    for (const rival of s.rivals) this.#follow(rival);
    this.#meet(tell);
    if (this.place < placed) tell({ type: 'overtake' });
    if (s.z >= RACE_METRES || s.steps - READY_STEPS >= LONGEST) {
      s.phase = 'over';
      s.result = Math.round(this.seconds * 100) / 100;
      tell({ type: 'finish' });
      tell({ type: 'over' });
    }
  }

  #drive({ steer, brake }: KartInput, tell: Tell): void {
    const s = this.state;
    // The wheel turns quickly, but not at once.
    const wanted = clamp(steer, -1, 1);
    s.steer += clamp(wanted - s.steer, -9 * STEP_SECONDS, 9 * STEP_SECONDS);
    s.braking = brake;
    const grass = Math.abs(s.x) > 1;
    const top = grass ? GRASS_SPEED : KART_SPEED * (s.boost > 0 ? 1.22 : 1);
    if (s.boost > 0) s.boost--;
    if (brake) s.v -= 22 * STEP_SECONDS;
    else if (s.v < top) s.v += (s.boost > 0 ? 26 : 11) * (1.04 - s.v / top) * STEP_SECONDS;
    else s.v -= (grass ? 26 : 6) * STEP_SECONDS;
    s.v = Math.max(0, s.v - Math.abs(s.steer) * 1.1 * STEP_SECONDS);
    const pace = s.v / KART_SPEED;
    const outwards = this.curveAt(s.z) * KART_DRIFT * pace * pace;
    const before = Math.abs(s.x) > 1;
    s.x = clamp(
      s.x + (s.steer * KART_GRIP * Math.min(1, pace * 1.6) - outwards) * STEP_SECONDS,
      -1.7,
      1.7,
    );
    if (!before && Math.abs(s.x) > 1) tell({ type: 'grass' });
    s.z += s.v * STEP_SECONDS;
    if (s.shaken > 0) s.shaken--;
    for (const pad of s.pads) {
      if (pad.used || Math.abs(pad.z - s.z) > 1.6 || Math.abs(pad.x - s.x) > PAD_WIDTH) continue;
      pad.used = true;
      s.boost = BOOST_STEPS;
      tell({ type: 'boost' });
    }
  }

  #follow(rival: Rival): void {
    const curve = this.curveAt(rival.z);
    const top = KART_SPEED * (rival.pace - 0.13 * Math.abs(curve));
    rival.v += clamp(top - rival.v, -14 * STEP_SECONDS, 9 * STEP_SECONDS);
    // They cut the inside of a curve a little.
    const goal = clamp(rival.lane + curve * 0.35, -0.8, 0.8);
    rival.x += clamp(goal - rival.x, -0.5 * STEP_SECONDS, 0.5 * STEP_SECONDS);
    rival.z += rival.v * STEP_SECONDS;
  }

  /** Karts that touch: the one behind loses speed, and both move aside. */
  #meet(tell: Tell): void {
    const s = this.state;
    for (const rival of s.rivals) {
      const ahead = rival.z - s.z;
      const beside = rival.x - s.x;
      if (Math.abs(ahead) > KART_LENGTH || Math.abs(beside) > KART_WIDTH) continue;
      const push = (beside >= 0 ? 1 : -1) * 0.9 * STEP_SECONDS;
      s.x -= push;
      rival.x += push;
      if (ahead > 0 && s.v > rival.v) {
        s.v = Math.max(rival.v * 0.82, s.v - 60 * STEP_SECONDS);
        rival.v += 4 * STEP_SECONDS;
      }
      if (s.shaken === 0) tell({ type: 'bump' });
      s.shaken = Math.round(0.4 * STEPS_PER_SECOND);
    }
  }
}
