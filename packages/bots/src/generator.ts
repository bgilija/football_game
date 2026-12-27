import { Rng, type MomentSetup } from '@pk/core';
import { successRate, VARIATIONS } from './player.ts';
import type { BotProfile } from './shooter.ts';

/** A precise hand: the check asks what the player's skill allows, not what a shaky thumb does. */
export const SOLVER: BotProfile = {
  skill: 0,
  aimError: 0.6,
  powerError: 0.04,
  contactError: 0.05,
  margin: 0.6,
};

/**
 * Looks for one way to play a moment that works at least 15% of the time, as the plan asks.
 * Each way is played with different luck. Because that is only a sample, more is required
 * here, and a doubtful result has to be confirmed with fresh luck.
 */
export function solve(setup: MomentSetup): number | null {
  for (let variation = 0; variation < VARIATIONS; variation++) {
    // Clearly hopeless ways are given up early, clearly good ones accepted early.
    const first = successRate(setup, SOLVER, variation, 8, 5, 7000);
    if (first.successes >= 5) return variation;
    if (first.successes === 0) continue;
    const second = successRate(setup, SOLVER, variation, 16, 7 - first.successes, 7008);
    if (first.successes + second.successes < 7) continue;
    if (successRate(setup, SOLVER, variation, 40, 11, 7100).successes >= 11) return variation;
  }
  return null;
}

export interface GeneratedMoment {
  readonly setup: MomentSetup;
  /** The way of playing that was found to work. */
  readonly variation: number;
  /** Seeds that were thrown away as too hard. */
  readonly rejected: number;
}

const MAX_TRIES = 80;
const MATCH_TRIES = 24;
const NEARER_AFTER = 15;

/** A weak player gets a free kick from closer when the usual places are hopeless. */
function bringNearer(setup: MomentSetup, seed: number): MomentSetup {
  if (setup.kind !== 'freeKick') return { ...setup, seed };
  const place = Rng.fromSeed(seed).fork('nearer');
  return { ...setup, seed, spot: { distance: place.range(16.6, 17.6), side: place.range(-6, 6) } };
}

/** Changes the seed until the moment can be solved with the skill of this player. */
export function generateMoment(setup: MomentSetup): GeneratedMoment {
  const found = search(setup, MAX_TRIES);
  if (found) return found;
  throw new Error(`no solvable ${setup.kind} from seed ${setup.seed}`);
}

/**
 * For a match that has to go on: when a tired or weak player has no fair chance in this kind
 * of moment, he gets another one, in which everybody has.
 */
export function generateMatchMoment(setup: MomentSetup): GeneratedMoment {
  return search(setup, MATCH_TRIES) ?? generateMoment({ ...setup, kind: 'getOpen' });
}

function search(setup: MomentSetup, tries: number): GeneratedMoment | null {
  for (let attempt = 0; attempt < tries; attempt++) {
    const seed = (setup.seed + attempt * 7919) >>> 0;
    const candidate = attempt < NEARER_AFTER ? { ...setup, seed } : bringNearer(setup, seed);
    const variation = solve(candidate);
    if (variation !== null) return { setup: candidate, variation, rejected: attempt };
  }
  return null;
}
