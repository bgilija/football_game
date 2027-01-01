import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, length } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Metres to each side, and the heights between which it flies. */
export const AIR = { half: 3.4, low: 0.6, high: 6 } as const;
const LENGTH = 45 * STEPS_PER_SECOND;
const PULL = 17;
const AIR_DRAG = 2.6;
export const RING_GAP = 15;

export interface Ring {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  passed: 'middle' | 'through' | 'edge' | 'missed' | null;
}

export interface DroneState {
  steps: number;
  phase: 'fly' | 'over';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  rings: Ring[];
  streak: number;
  wind: number;
  points: number;
  result: number | null;
}

/** A drone with a camera between the houses. Rings count, in a row they count more. */
export class Drone implements FunGame {
  readonly name = 'drone';
  readonly state: DroneState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('drone');
    this.state = {
      steps: 0,
      phase: 'fly',
      x: 0,
      y: 2.6,
      z: 0,
      vx: 0,
      vy: 0,
      rings: [],
      streak: 0,
      wind: 0,
      points: 0,
      result: null,
    };
    this.#fill();
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  /** Metres each second. */
  get speed(): number {
    return 11 + 8 * (this.state.steps / LENGTH);
  }

  #fill(): void {
    const s = this.state;
    while ((s.rings.at(-1)?.z ?? 0) < s.z + 90) {
      const last = s.rings.at(-1);
      const late = s.steps / LENGTH;
      const wide = 2 + late * 1.6;
      const from = last ?? { x: 0, y: 2.6, z: 14 };
      s.rings.push({
        x: clamp(from.x + this.#rng.range(-wide, wide), 0.7 - AIR.half, AIR.half - 0.7),
        y: clamp(from.y + this.#rng.range(-wide, wide) * 0.8, 1.3, AIR.high - 0.9),
        z: from.z + RING_GAP,
        radius: 1.05 - late * 0.3,
        passed: null,
      });
    }
  }

  /** Where the stick is pushed, each from -1 to 1. */
  step({ x, y }: { readonly x: number; readonly y: number }, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    if (s.steps % (4 * STEPS_PER_SECOND) === 0) {
      s.wind = this.#rng.range(-1, 1) * (1 + (3 * s.steps) / LENGTH);
    }
    const long = Math.max(1, length(x, y));
    s.vx += ((x / long) * PULL + s.wind - s.vx * AIR_DRAG) * STEP_SECONDS;
    s.vy += ((y / long) * PULL - s.vy * AIR_DRAG) * STEP_SECONDS;
    s.x += s.vx * STEP_SECONDS;
    s.y += s.vy * STEP_SECONDS;
    if (Math.abs(s.x) > AIR.half) [s.x, s.vx] = [clamp(s.x, -AIR.half, AIR.half), 0];
    if (s.y < AIR.low || s.y > AIR.high) [s.y, s.vy] = [clamp(s.y, AIR.low, AIR.high), 0];
    s.z += this.speed * STEP_SECONDS;
    for (const ring of s.rings) if (ring.passed === null && ring.z <= s.z) this.#pass(ring, tell);
    s.rings = s.rings.filter(({ z }) => z > s.z - 6);
    this.#fill();
    if (s.steps < LENGTH) return;
    s.phase = 'over';
    s.result = s.points;
    tell({ type: 'over' });
  }

  #pass(ring: Ring, tell: Tell): void {
    const s = this.state;
    const aside = length(ring.x - s.x, ring.y - s.y);
    if (aside > ring.radius) {
      ring.passed = aside < ring.radius + 0.3 ? 'edge' : 'missed';
      s.streak = 0;
      tell({ type: ring.passed === 'edge' ? 'bump' : 'drop' });
      return;
    }
    ring.passed = aside < ring.radius * 0.4 ? 'middle' : 'through';
    s.streak++;
    s.points += (ring.passed === 'middle' ? 2 : 1) + Math.min(2, Math.floor(s.streak / 5));
    tell({ type: ring.passed === 'middle' ? 'star' : 'boost' });
  }
}
