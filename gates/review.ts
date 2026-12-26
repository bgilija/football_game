import { readFile } from 'node:fs/promises';
import { measure } from '../tools/gate-rules.ts';
import { loadThresholds } from './pool.ts';
import type { Check } from './types.ts';

interface Review {
  readonly date: string;
  /** One score of 1-5 for each question of plan section 12.4. */
  readonly scores: readonly number[];
}

const QUESTIONS = 6;

/** The recorded result of the independent review of a milestone. */
export async function reviewChecks(milestone: string): Promise<Check[]> {
  const threshold = await loadThresholds();
  const file = `docs/reviews/${milestone}.json`;
  let scores: readonly number[];
  try {
    ({ scores } = JSON.parse(await readFile(file, 'utf8')) as Review);
  } catch {
    return [{ id: 'independent review', measured: 'missing', threshold: file, ok: false }];
  }
  const valid = scores.length === QUESTIONS && scores.every((score) => score >= 1 && score <= 5);
  const average = valid ? scores.reduce((sum, score) => sum + score, 0) / QUESTIONS : NaN;
  return [
    measure('review.averageScore', average, threshold('review.averageScore')),
    measure(
      'review.lowestScore',
      valid ? Math.min(...scores) : NaN,
      threshold('review.lowestScore'),
    ),
  ];
}
