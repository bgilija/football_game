import { STEP_SECONDS } from './clock.ts';
import { atan2, cos, exp, length, pow, sin } from './dmath.ts';
import { hashState } from './hash.ts';
import { Rng } from './rng.ts';

/** One recorded input: from this step on, push in this direction. */
export interface ProbeInput {
  readonly step: number;
  readonly angle: number;
  readonly power: number;
}

/**
 * Small chaotic simulation that touches every deterministic building block. It has
 * no gameplay meaning: tests run it in Node and in browsers and compare the hashes.
 */
export class DeterminismProbe {
  readonly #rng: Rng;
  readonly #inputs: readonly ProbeInput[];
  readonly #bodies: { x: number; y: number; vx: number; vy: number; spin: number }[] = [];
  #step = 0;

  constructor(seed: number, inputs: readonly ProbeInput[]) {
    this.#rng = Rng.fromSeed(seed);
    this.#inputs = inputs;
    const setup = this.#rng.fork('setup');
    for (let i = 0; i < 8; i++) {
      this.#bodies.push({
        x: setup.range(-20, 20),
        y: setup.range(-20, 20),
        vx: setup.normal(0, 5),
        vy: setup.normal(0, 5),
        spin: setup.range(-3, 3),
      });
    }
  }

  step(): void {
    const input = this.#inputs.findLast((item) => item.step <= this.#step);
    for (const body of this.#bodies) {
      const speed = length(body.vx, body.vy);
      const heading = atan2(body.vy, body.vx) + body.spin * STEP_SECONDS;
      const next = speed * exp(-0.2 * STEP_SECONDS) + pow(length(body.x, body.y), 0.7) * 0.01;
      body.vx = cos(heading) * next - body.x * STEP_SECONDS;
      body.vy = sin(heading) * next - body.y * STEP_SECONDS;
      if (input) {
        body.vx += cos(input.angle) * input.power * STEP_SECONDS;
        body.vy += sin(input.angle) * input.power * STEP_SECONDS;
      }
      if (this.#rng.chance(0.01)) body.spin = this.#rng.normal(0, 2);
      body.x += body.vx * STEP_SECONDS;
      body.y += body.vy * STEP_SECONDS;
    }
    this.#step += 1;
  }

  hash(): string {
    return hashState({ step: this.#step, rng: this.#rng.state(), bodies: this.#bodies });
  }
}

/** Hash after a fixed scenario derived only from the seed. */
export function runProbe(seed: number, steps = 1200): string {
  const script = Rng.fromSeed(seed).fork('inputs');
  const inputs: ProbeInput[] = [];
  for (let step = 0; step < steps; step += script.int(10, 90)) {
    inputs.push({ step, angle: script.range(-3, 3), power: script.range(0, 12) });
  }
  const probe = new DeterminismProbe(seed, inputs);
  for (let i = 0; i < steps; i++) probe.step();
  return probe.hash();
}
