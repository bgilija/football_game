import { readFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { measureReferenceShots, type ShotReport } from '@pk/bots';
import { measure } from '../tools/gate-rules.ts';
import type { Check, Threshold, Thresholds } from './types.ts';

const BATCH = 2500;

/** Different seeds from the ones used in unit tests. */
function shotsInWorker(seed: number): Promise<ShotReport> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./shots-worker.ts', import.meta.url), {
      workerData: { seed, shots: BATCH },
    });
    worker.once('message', resolve);
    worker.once('error', reject);
  });
}

export async function run(): Promise<Check[]> {
  const thresholds = JSON.parse(await readFile('gates/thresholds.json', 'utf8')) as Thresholds;
  const threshold = (id: string): Threshold => {
    const found = thresholds[id];
    if (!found) throw new Error(`no threshold for ${id}`);
    return found;
  };

  const checks = Object.entries(measureReferenceShots()).map(([id, value]) =>
    measure(id, value, threshold(id)),
  );

  const batches = Math.ceil((threshold('physics.randomShots.count').min ?? 0) / BATCH);
  const reports: ShotReport[] = [];
  const queue = Array.from({ length: batches }, (_, i) => 1000 + i);
  const lanes = Math.min(4, Math.max(1, availableParallelism() - 1));
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let seed = queue.shift(); seed !== undefined; seed = queue.shift()) {
        reports.push(await shotsInWorker(seed));
      }
    }),
  );
  const failures = reports.flatMap((report) => report.failures);
  const sum = (pick: (report: ShotReport) => number): number =>
    reports.reduce((total, report) => total + pick(report), 0);
  const frame = sum(({ contacts }) => contacts.post + contacts.bar);
  return [
    ...checks,
    measure(
      'physics.randomShots.count',
      sum(({ shots }) => shots),
      threshold('physics.randomShots.count'),
    ),
    {
      ...measure(
        'physics.randomShots.failures',
        failures.length,
        threshold('physics.randomShots.failures'),
      ),
      target: false, // broken physics is a bug, not a missed target
      detail: failures.slice(0, 20).join('\n'),
    },
    {
      id: 'random shots reach the frame',
      measured: `${frame} hits`,
      threshold: '>= 500 hits',
      ok: frame >= 500,
    },
  ];
}
