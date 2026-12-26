import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { readFile } from 'node:fs/promises';
import type { ShotJob } from './shots-worker.ts';
import type { Threshold, Thresholds } from './types.ts';

function runJob<Result>(job: ShotJob): Promise<Result> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./shots-worker.ts', import.meta.url), { workerData: job });
    worker.once('message', resolve);
    worker.once('error', reject);
  });
}

/** Runs simulations on a few cores and returns the results in the order of the jobs. */
export async function runJobs<Result>(jobs: readonly ShotJob[]): Promise<Result[]> {
  const results: Result[] = [];
  const queue = [...jobs.entries()];
  const lanes = Math.min(4, Math.max(1, availableParallelism() - 1));
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        results[next[0]] = await runJob<Result>(next[1]);
      }
    }),
  );
  return results;
}

export async function loadThresholds(): Promise<(id: string) => Threshold> {
  const thresholds = JSON.parse(await readFile('gates/thresholds.json', 'utf8')) as Thresholds;
  return (id) => {
    const found = thresholds[id];
    if (!found) throw new Error(`no threshold for ${id}`);
    return found;
  };
}
