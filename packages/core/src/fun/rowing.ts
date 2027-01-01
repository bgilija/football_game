import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, exp } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres of the course, and half of the width of the river. */
export const COURSE = 170;
export const RIVER_HALF = 4.2;
/** Steps between two strokes that fit best. */
export const BEST_STROKE = Math.round(0.5 * STEPS_PER_SECOND);
const LONGEST = 75 * STEPS_PER_SECOND;
const READY = 2 * STEPS_PER_SECOND;

export interface Rock {
  readonly x: number;
  readonly z: number;
  readonly size: number;
  hit: boolean;
}

export interface RowingState {
  steps: number;
  phase: 'ready' | 'row' | 'over';
  x: number;
  z: number;
  v: number;
  /** Metres to the side for each metre ahead. */
  turn: number;
  /** Steps since the last stroke, and its side. */
  since: number;
  side: -1 | 1 | 0;
  /** How good the last stroke was, 0-1. */
  quality: number;
  rocks: Rock[];
  rivals: { z: number; readonly pace: number; readonly x: number }[];
  result: number | null;
}

/** A race of rowing boats: oars left and right in an even rhythm, and around the rocks. */
export class Rowing implements FunGame {
  readonly name = 'rowing';
  readonly state: RowingState;

  constructor(seed: number) {
    const rng = Rng.fromSeed(seed).fork('rowing');
    const rocks: Rock[] = [];
    let before = 0;
    for (let z = 22; z < COURSE - 8; z += rng.range(9, 13)) {
      // Never twice in the same place, and always with room to one side.
      const x = clamp(before + rng.pick([-1, 1]) * rng.range(1.6, 4), -3.2, 3.2);
      rocks.push({ x, z, size: rng.range(0.6, 0.95), hit: false });
      before = x;
    }
    this.state = {
      steps: 0,
      phase: 'ready',
      x: 0,
      z: 0,
      v: 0,
      turn: 0,
      since: 999,
      side: 0,
      quality: 0,
      rocks,
      rivals: [-1, 1].map((side) => ({
        z: 0,
        pace: rng.range(4.2, 4.9),
        x: side * (RIVER_HALF + 1.4),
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

  get seconds(): number {
    return Math.max(0, this.state.steps - READY) / STEPS_PER_SECOND;
  }

  get place(): number {
    return 1 + this.state.rivals.filter(({ z }) => z > this.state.z).length;
  }

  /** `strokes` are the sides on which an oar goes into the water: -1 left, 1 right. */
  step(strokes: readonly (-1 | 1)[], tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    if (s.phase === 'ready') {
      if (s.steps === 1 || s.steps === READY / 2) tell({ type: 'light' });
      if (s.steps < READY) return;
      s.phase = 'row';
      tell({ type: 'go' });
      return;
    }
    s.since++;
    for (const side of strokes) this.#stroke(side, tell);
    s.v *= exp(-0.42 * STEP_SECONDS);
    s.turn *= exp(-1.5 * STEP_SECONDS);
    s.z += s.v * STEP_SECONDS;
    s.x += s.turn * s.v * STEP_SECONDS;
    if (Math.abs(s.x) > RIVER_HALF - 0.5) {
      // Reeds at the bank hold the boat.
      s.x = clamp(s.x, 0.5 - RIVER_HALF, RIVER_HALF - 0.5);
      s.v *= exp(-1.6 * STEP_SECONDS);
      s.turn *= 0.97;
    }
    for (const rock of s.rocks) {
      if (rock.hit || Math.abs(rock.z - s.z) > rock.size * 0.6 + 0.9) continue;
      if (Math.abs(rock.x - s.x) > rock.size * 0.5 + 0.42) continue;
      rock.hit = true;
      s.v *= 0.35;
      s.turn = (s.x >= rock.x ? 1 : -1) * 0.5;
      tell({ type: 'bump' });
    }
    for (const rival of s.rivals) rival.z += rival.pace * STEP_SECONDS;
    if (s.z < COURSE && s.steps < LONGEST) return;
    s.phase = 'over';
    s.result = Math.round(this.seconds * 100) / 100;
    tell({ type: 'finish' });
    tell({ type: 'over' });
  }

  #stroke(side: -1 | 1, tell: Tell): void {
    const s = this.state;
    const off = (s.since - BEST_STROKE) / STEPS_PER_SECOND;
    // Too early costs more than too late. The same side twice has less strength, but it turns.
    const rhythm = off < 0 ? exp(-(off * off) / 0.018) : exp(-(off * off) / 0.12);
    s.quality = s.side === 0 ? 0.8 : rhythm * (side === s.side ? 0.55 : 1);
    s.v = Math.min(7.5, s.v + 1.25 * s.quality);
    s.turn = clamp(s.turn - side * 0.17, -0.7, 0.7);
    s.side = side;
    s.since = 0;
    tell({ type: s.quality > 0.55 ? 'oar' : 'splash' });
  }
}
