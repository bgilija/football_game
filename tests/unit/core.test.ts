import {
  DeterminismProbe,
  dmath,
  FixedStepper,
  hashState,
  Rng,
  runProbe,
  STEP_SECONDS,
} from '@pk/core';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import golden from '../golden.json' with { type: 'json' };

const seeds = fc.integer({ min: 0, max: 0xffffffff });

describe('dmath', () => {
  it('stays within rounding distance of the built-in functions', () => {
    fc.assert(
      fc.property(fc.double({ min: -1000, max: 1000, noNaN: true }), (x) => {
        expect(Math.abs(dmath.sin(x) - Math.sin(x))).toBeLessThan(1e-14);
        expect(Math.abs(dmath.cos(x) - Math.cos(x))).toBeLessThan(1e-14);
        expect(Math.abs(dmath.atan(x) - Math.atan(x))).toBeLessThan(1e-15);
        const small = x / 10;
        expect(Math.abs(dmath.exp(small) / Math.exp(small) - 1)).toBeLessThan(1e-14);
        const positive = Math.abs(x) + 1e-6;
        expect(Math.abs(dmath.log(positive) - Math.log(positive))).toBeLessThan(1e-14);
        expect(dmath.pow(positive, 1.15) / positive ** 1.15).toBeCloseTo(1, 12);
      }),
      { numRuns: 5000 },
    );
  });

  it('covers every quadrant of atan2', () => {
    for (let degrees = -179; degrees <= 180; degrees++) {
      const angle = (degrees * Math.PI) / 180;
      expect(dmath.atan2(Math.sin(angle), Math.cos(angle))).toBeCloseTo(angle, 12);
    }
    expect(dmath.atan2(0, 0)).toBe(0);
  });

  it('handles the edges', () => {
    expect(dmath.exp(0)).toBe(1);
    expect(dmath.exp(1000)).toBe(Infinity);
    expect(dmath.exp(-1000)).toBe(0);
    expect(dmath.exp(709.7)).toBeCloseTo(Math.exp(709.7), -300);
    expect(Number.isFinite(dmath.exp(709.7))).toBe(true);
    expect(dmath.log(0)).toBe(-Infinity);
    expect(dmath.log(-1)).toBeNaN();
    expect(dmath.log(5e-324)).toBeCloseTo(Math.log(5e-324), 10);
    expect(dmath.pow(0, 2)).toBe(0);
    expect(dmath.pow(-2, 2)).toBeNaN();
    expect(() => dmath.sin(Infinity)).toThrow(RangeError);
    expect(() => dmath.cos(NaN)).toThrow(RangeError);
  });
});

describe('Rng', () => {
  it('repeats the same sequence for the same seed and for a restored state', () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const a = Rng.fromSeed(seed);
        const b = Rng.fromSeed(seed);
        for (let i = 0; i < 20; i++) expect(a.uint32()).toBe(b.uint32());
        const restored = Rng.fromState(JSON.parse(JSON.stringify(a.state())));
        for (let i = 0; i < 20; i++) expect(restored.float()).toBe(a.float());
      }),
    );
  });

  it('forks independent streams without advancing the parent', () => {
    const rng = Rng.fromSeed(5);
    const before = rng.state();
    const first = rng.fork('ai').uint32();
    expect(rng.state()).toEqual(before);
    expect(rng.fork('ai').uint32()).toBe(first);
    expect(rng.fork('weather').uint32()).not.toBe(first);
  });

  it('keeps integers in range and close to uniform', () => {
    const rng = Rng.fromSeed('uniform');
    const counts = new Array<number>(6).fill(0);
    for (let i = 0; i < 60_000; i++) {
      const roll = rng.int(1, 6) - 1;
      counts[roll] = (counts[roll] ?? 0) + 1;
    }
    expect(counts).toHaveLength(6);
    for (const count of counts) expect(Math.abs(count - 10_000)).toBeLessThan(500);
  });

  it('matches the requested normal distribution', () => {
    const rng = Rng.fromSeed(11);
    const values = Array.from({ length: 50_000 }, () => rng.normal(10, 3));
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
    expect(mean).toBeCloseTo(10, 1);
    expect(Math.sqrt(variance)).toBeCloseTo(3, 1);
  });

  it('respects weights and keeps every item when shuffling', () => {
    const rng = Rng.fromSeed(3);
    const hits = [0, 0, 0];
    for (let i = 0; i < 30_000; i++) {
      const index = rng.weighted([1, 0, 2]);
      hits[index] = (hits[index] ?? 0) + 1;
    }
    expect(hits[1]).toBe(0);
    expect((hits[2] ?? 0) / (hits[0] ?? 1)).toBeCloseTo(2, 0);
    const items = Array.from({ length: 30 }, (_, i) => i);
    expect(rng.shuffle(items).sort((a, b) => a - b)).toEqual(items);
  });

  it('rejects invalid requests', () => {
    const rng = Rng.fromSeed(1);
    expect(() => rng.int(2, 1)).toThrow(RangeError);
    expect(() => rng.int(0.5, 2)).toThrow(RangeError);
    expect(() => rng.pick([])).toThrow(RangeError);
    expect(() => rng.weighted([0, 0])).toThrow(RangeError);
    expect(() => rng.weighted([NaN])).toThrow(RangeError);
    expect(() => Rng.fromState([0, 0, 0, 0])).toThrow(RangeError);
  });
});

describe('FixedStepper', () => {
  it('runs 120 steps per second for any mix of frame times', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 0.1, noNaN: true })), (frames) => {
        const stepper = new FixedStepper();
        let steps = 0;
        for (const frame of frames) stepper.advance(frame, () => steps++);
        const elapsed = frames.reduce((sum, frame) => sum + frame, 0);
        const simulated = (steps + stepper.alpha) * STEP_SECONDS;
        expect(simulated).toBeCloseTo(elapsed, 9);
        expect(stepper.alpha).toBeGreaterThanOrEqual(0);
        expect(stepper.alpha).toBeLessThan(1);
      }),
    );
  });

  it('slows down, caps long stalls and rejects invalid times', () => {
    const slow = new FixedStepper(1000);
    expect(slow.advance(1, () => {}, 0.25)).toBe(30);
    const stalled = new FixedStepper(30);
    expect(stalled.advance(60, () => {})).toBe(30);
    expect(stalled.advance(0, () => {})).toBe(0);
    expect(() => stalled.advance(-1, () => {})).toThrow(RangeError);
    expect(() => stalled.advance(NaN, () => {})).toThrow(RangeError);
  });
});

describe('hashState', () => {
  it('ignores key order and notices the smallest numeric change', () => {
    expect(hashState({ a: 1, b: [true, null, 'š'] })).toBe(
      hashState({ b: [true, null, 'š'], a: 1 }),
    );
    expect(hashState(0.1 + 0.2)).not.toBe(hashState(0.3));
    expect(hashState([1, [2]])).not.toBe(hashState([[1], 2]));
  });

  it('refuses values that cannot be saved', () => {
    expect(() => hashState({ x: NaN })).toThrow('state.x');
    expect(() => hashState(new Map())).toThrow(TypeError);
    expect(() => hashState({ x: undefined })).toThrow(TypeError);
  });
});

describe('determinism', () => {
  it('matches the recorded hashes', () => {
    for (const [seed, hash] of Object.entries(golden.probe)) {
      expect(runProbe(Number(seed)), `seed ${seed}`).toBe(hash);
    }
  });

  it('does not depend on how frames split the steps', () => {
    const inputs = [{ step: 40, angle: 1, power: 9 }];
    const run = (frame: (i: number) => number): string => {
      const probe = new DeterminismProbe(9, inputs);
      const stepper = new FixedStepper();
      let steps = 0;
      for (let i = 0; steps < 600; i++) {
        stepper.advance(frame(i), () => {
          if (steps < 600) probe.step();
          steps++;
        });
      }
      return probe.hash();
    };
    const smooth = run(() => 1 / 60);
    expect(run((i) => (i % 3) * 0.013)).toBe(smooth);
    expect(run(() => 0.2)).toBe(smooth);
  });
});
