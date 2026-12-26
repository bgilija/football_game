import { measureReferenceShots, type ShotReport } from '@pk/bots';
import { measure } from '../tools/gate-rules.ts';
import { loadThresholds, runJobs } from './pool.ts';
import type { Check } from './types.ts';

const BATCH = 2500;

export async function run(): Promise<Check[]> {
  const threshold = await loadThresholds();
  const batches = Math.ceil((threshold('physics.randomShots.count').min ?? 0) / BATCH);
  // Different seeds from the ones used in unit tests.
  const reports = await runJobs<ShotReport>(
    Array.from({ length: batches }, (_, i) => ({ task: 'physics', seed: 1000 + i, shots: BATCH })),
  );
  const failures = reports.flatMap((report) => report.failures);
  const sum = (pick: (report: ShotReport) => number): number =>
    reports.reduce((total, report) => total + pick(report), 0);
  const frame = sum(({ contacts }) => contacts.post + contacts.bar);
  const count = 'physics.randomShots.count';
  const failed = 'physics.randomShots.failures';
  return [
    ...Object.entries(measureReferenceShots()).map(([id, value]) =>
      measure(id, value, threshold(id)),
    ),
    measure(
      count,
      sum(({ shots }) => shots),
      threshold(count),
    ),
    {
      ...measure(failed, failures.length, threshold(failed)),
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
