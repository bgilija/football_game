import type { MomentSetup } from '@pk/core';

/**
 * Finds solvable moments in the background, because the search can take longer than a
 * frame. Requests are answered in order.
 */
export class MomentPreparer {
  readonly #worker = new Worker(new URL('./generator.worker.ts', import.meta.url), {
    type: 'module',
  });
  readonly #waiting: ((setup: MomentSetup) => void)[] = [];

  constructor() {
    this.#worker.onmessage = ({ data }: MessageEvent<MomentSetup>) => this.#waiting.shift()?.(data);
  }

  prepare(setup: MomentSetup): Promise<MomentSetup> {
    return new Promise((resolve) => {
      this.#waiting.push(resolve);
      this.#worker.postMessage(setup);
    });
  }

  close(): void {
    this.#worker.terminate();
  }
}
