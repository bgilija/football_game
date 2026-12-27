import { exp } from '../dmath.ts';
import { expectedGoals } from '../matchday/chances.ts';
import { Rng } from '../rng.ts';
import type { Score, Tie } from './types.ts';

/** One number from many, so that every match of the world has its own luck. */
export function mixSeed(...parts: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const part of parts) {
    hash = Math.imul(hash ^ (part & 0xffff), 0x01000193);
    hash = Math.imul(hash ^ (part >>> 16), 0x01000193);
    hash ^= hash >>> 13;
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return (hash ^ (hash >>> 13)) >>> 0;
}

/** Number of goals when `expected` are expected (Poisson). */
function drawGoals(expected: number, rng: Rng): number {
  const limit = exp(-expected);
  let goals = 0;
  for (let product = rng.float(); product > limit && goals < 15; product *= rng.float()) goals++;
  return goals;
}

/** Quick result from the formula of plan section 7.1, without events. */
export function quickScore(home: number, away: number, seed: number, neutral = false): Score {
  const rng = Rng.fromSeed(seed);
  let [atHome, onTour] = expectedGoals(home - away);
  if (neutral) {
    // Without a home side the advantage is shared.
    atHome = (atHome * 1.015) / 1.13;
    onTour = (onTour * 1.015) / 0.9;
  }
  return [drawGoals(atHome, rng), drawGoals(onTour, rng)];
}

/** Penalties after a draw. The better team has a small advantage. */
export function decideTie(
  home: number,
  away: number,
  score: Score,
  difference: number,
  seed: number,
): Tie {
  if (score[0] !== score[1]) {
    return { home, away, score, penalties: null, winner: score[0] > score[1] ? home : away };
  }
  const rng = Rng.fromSeed(mixSeed(seed, 77));
  const homeWins = rng.chance(Math.min(0.65, Math.max(0.35, 0.5 + difference * 0.006)));
  const loser = rng.int(2, 4);
  const margin = loser === 4 ? 1 : rng.int(1, Math.min(2, 5 - loser));
  const penalties: Score = homeWins ? [loser + margin, loser] : [loser, loser + margin];
  return { home, away, score, penalties, winner: homeWins ? home : away };
}
