/** Simulation rate. Core never sees any other notion of time. */
export const STEPS_PER_SECOND = 120;
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;

/**
 * Turns uneven frame times into a whole number of fixed steps. The caller owns the
 * real clock; the simulation only ever receives step counts.
 */
export class FixedStepper {
  #pending = 0;
  readonly #maxSteps: number;

  /** maxSteps caps the work after a stall, so a paused app does not fast-forward. */
  constructor(maxSteps = 30) {
    this.#maxSteps = maxSteps;
  }

  /** Runs step() for every step that fits. timeScale < 1 is slow motion. */
  advance(elapsedSeconds: number, step: () => void, timeScale = 1): number {
    if (!(elapsedSeconds >= 0 && elapsedSeconds < Infinity && timeScale >= 0)) {
      throw new RangeError(`invalid frame time ${elapsedSeconds} at scale ${timeScale}`);
    }
    this.#pending += elapsedSeconds * timeScale * STEPS_PER_SECOND;
    let count = Math.floor(this.#pending);
    this.#pending -= count;
    if (count > this.#maxSteps) count = this.#maxSteps;
    for (let i = 0; i < count; i++) step();
    return count;
  }

  /** Position between the last two steps, 0-1, for smooth rendering. */
  get alpha(): number {
    return this.#pending;
  }
}
