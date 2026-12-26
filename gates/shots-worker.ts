import { parentPort, workerData } from 'node:worker_threads';
import { runRandomShots } from '@pk/bots';

const { seed, shots } = workerData as { seed: number; shots: number };
parentPort?.postMessage(runRandomShots(seed, shots));
