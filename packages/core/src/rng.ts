import { cos, log, PI } from './dmath.ts';

export type RngState = readonly [number, number, number, number];

/** Turns text into a 32-bit seed (FNV-1a over UTF-16 code units). */
export function seedFromText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

/** One number from many, so that every match of the world has its own luck. */
export function mixSeed(...parts: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const part of parts) {
    hash = Math.imul(hash ^ (part & 0xffff), 0x01000193);
    hash = Math.imul(hash ^ (part >>> 16), 0x01000193);
    hash ^= hash >>> 13;
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return (hash ^ (hash >>> 13)) >>> 0;
}

function rotl(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits));
}

/**
 * Seeded generator (xoshiro128**). It is the only allowed source of randomness in
 * core, and its state is four integers, so it can be stored in a save file.
 */
export class Rng {
  #a: number;
  #b: number;
  #c: number;
  #d: number;

  private constructor(state: RngState) {
    [this.#a, this.#b, this.#c, this.#d] = state;
  }

  static fromSeed(seed: number | string): Rng {
    let s = typeof seed === 'string' ? seedFromText(seed) : seed | 0;
    // splitmix32 spreads similar seeds far apart and never yields four zeros.
    const next = (): number => {
      s = (s + 0x9e3779b9) | 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return z ^ (z >>> 16);
    };
    return new Rng([next(), next(), next(), next()]);
  }

  static fromState(state: RngState): Rng {
    if (state.length !== 4 || !state.every(Number.isInteger) || state.every((n) => n === 0)) {
      throw new RangeError('invalid RNG state');
    }
    return new Rng([state[0] | 0, state[1] | 0, state[2] | 0, state[3] | 0]);
  }

  state(): RngState {
    return [this.#a, this.#b, this.#c, this.#d];
  }

  /**
   * Independent stream derived from the current state and a label. It does not
   * advance this generator, so adding a new system never shifts existing ones.
   */
  fork(label: string): Rng {
    const mixed = seedFromText(`${this.#a},${this.#b},${this.#c},${this.#d}/${label}`);
    return Rng.fromSeed(mixed);
  }

  /** Uniform integer in [0, 2^32). */
  uint32(): number {
    const result = Math.imul(rotl(Math.imul(this.#b, 5), 7), 9) >>> 0;
    const t = this.#b << 9;
    this.#c ^= this.#a;
    this.#d ^= this.#b;
    this.#b ^= this.#c;
    this.#a ^= this.#d;
    this.#c ^= t;
    this.#d = rotl(this.#d, 11);
    return result;
  }

  /** Uniform float in [0, 1) with 53 random bits. */
  float(): number {
    const high = this.uint32() >>> 5;
    const low = this.uint32() >>> 6;
    return (high * 67108864 + low) / 9007199254740992;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.float();
  }

  /** Uniform integer in [min, max], both inclusive and without modulo bias. */
  int(min: number, max: number): number {
    const span = max - min + 1;
    if (!Number.isInteger(min) || !Number.isInteger(max) || span < 1 || span > 0x100000000) {
      throw new RangeError(`invalid integer range [${min}, ${max}]`);
    }
    const limit = 0x100000000 - (0x100000000 % span);
    let value = this.uint32();
    while (value >= limit) value = this.uint32();
    return min + (value % span);
  }

  chance(probability: number): boolean {
    return this.float() < probability;
  }

  /** Normal distribution. Always consumes the same amount of randomness. */
  normal(mean = 0, deviation = 1): number {
    const radius = Math.sqrt(-2 * log(1 - this.float()));
    return mean + deviation * radius * cos(2 * PI * this.float());
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('cannot pick from an empty list');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** Index chosen in proportion to its weight. */
  weighted(weights: readonly number[]): number {
    let total = 0;
    for (const weight of weights) {
      if (!(weight >= 0 && weight < Infinity)) throw new RangeError(`invalid weight ${weight}`);
      total += weight;
    }
    if (total <= 0) throw new RangeError('weights must have a positive sum');
    let roll = this.float() * total;
    let last = 0;
    for (const [index, weight] of weights.entries()) {
      if (weight === 0) continue;
      if (roll < weight) return index;
      roll -= weight;
      last = index;
    }
    return last; // reached only through floating point rounding
  }

  /** New array in random order. */
  shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const held = result[i] as T;
      result[i] = result[j] as T;
      result[j] = held;
    }
    return result;
  }
}
