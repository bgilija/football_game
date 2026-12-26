import { parentPort, workerData } from 'node:worker_threads';
import { measureShots, runRandomShots, type BotName, type Situation } from '@pk/bots';

export type ShotJob =
  | { readonly task: 'physics'; readonly seed: number; readonly shots: number }
  | {
      readonly task: 'conversion';
      readonly situation: Situation;
      readonly bot: BotName;
      readonly seed: number;
      readonly shots: number;
    };

const job = workerData as ShotJob;
parentPort?.postMessage(
  job.task === 'physics'
    ? runRandomShots(job.seed, job.shots)
    : measureShots(job.situation, job.bot, job.seed, job.shots),
);
