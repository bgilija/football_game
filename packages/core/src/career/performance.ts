import { clamp, exp } from '../dmath.ts';
import type { PlayablePosition } from '../matchday/index.ts';
import type { Rng } from '../rng.ts';
import type { SquadRole } from './selection.ts';

/** What he did in a match, whether it was played or only calculated. */
export interface Performance {
  readonly minutes: number;
  /** 1-10 */
  readonly rating: number;
  readonly goals: number;
  readonly assists: number;
  readonly booked: boolean;
  readonly sentOff: boolean;
  /** 0-100 at the end. */
  readonly energy: number;
}

/** Shares of the goals of a team that an average man of the position scores and prepares. */
const SCORES: Readonly<Record<PlayablePosition, readonly [goals: number, assists: number]>> = {
  striker: [0.28, 0.12],
  winger: [0.17, 0.18],
  midfielder: [0.1, 0.16],
  fullBack: [0.02, 0.1],
  centreBack: [0.04, 0.02],
};
const YELLOW: Readonly<Record<PlayablePosition, number>> = {
  striker: 0.08,
  winger: 0.08,
  midfielder: 0.15,
  fullBack: 0.13,
  centreBack: 0.14,
};

/** Defenders have fewer chances to shine, so more is expected of the others. */
const BASE: Readonly<Record<PlayablePosition, number>> = {
  striker: 6.2,
  winger: 6.25,
  midfielder: 6.2,
  fullBack: 6.5,
  centreBack: 6.55,
};

export interface MatchFacts {
  readonly position: PlayablePosition;
  readonly role: Exclude<SquadRole, 'out'>;
  readonly ability: number;
  readonly stamina: number;
  /** 0-100 */
  readonly energy: number;
  /** Strength of the own team and of the opponents. */
  readonly strengths: readonly [own: number, other: number];
  readonly score: readonly [own: number, other: number];
}

/** How well a match is played that nobody plays: a little below what a good thumb does. */
export const COMPUTER_HAND = 0.85;

/**
 * His part in a match that is only calculated. The goals are taken from those of his team, so
 * that everything adds up. `hand` is the skill of whoever would have played, 1 for an average one.
 */
export function perform(facts: MatchFacts, hand: number, rng: Rng): Performance {
  const { position, role, ability, strengths, score, energy } = facts;
  const leaves = rng.chance(0.22) ? rng.int(60, 86) : 90;
  const sentOff = rng.chance(0.004);
  const minutes = role === 'bench' ? 90 - rng.int(52, 76) : sentOff ? rng.int(25, 85) : leaves;
  const share = minutes / 90;
  const fresh = 0.75 + 0.25 * (energy / 100);
  const level = clamp(exp((ability - strengths[0]) * 0.035), 0.35, 2.2) * hand * fresh;
  const [scores, prepares] = SCORES[position];
  let goals = 0;
  let assists = 0;
  for (let i = 0; i < score[0]; i++) {
    if (rng.chance(clamp(scores * level * share, 0, 0.8))) goals++;
    else if (rng.chance(clamp(prepares * level * share, 0, 0.6))) assists++;
  }
  const lead = score[0] - score[1];
  const guards = position === 'centreBack' || position === 'fullBack';
  const rating =
    BASE[position] +
    goals * 0.85 +
    assists * 0.5 +
    (lead > 0 ? 0.25 : lead < 0 ? -0.2 : 0) +
    (guards ? (score[1] === 0 ? 0.35 : -0.12 * score[1]) : 0) +
    (hand - COMPUTER_HAND) * 1.5 +
    clamp((ability - (strengths[0] + strengths[1]) / 2) * 0.03, -0.6, 0.6) +
    (fresh - 0.95) +
    rng.normal(0, 0.5) * (0.4 + 0.6 * share) -
    (sentOff ? 1.2 : 0);
  // The same running as in a match that is played, with about six moments.
  const spent = (0.7 - 0.0065 * facts.stamina) * share + 0.09 * share;
  return {
    minutes,
    rating: Math.round(clamp(rating, 3, 10) * 10) / 10,
    goals,
    assists,
    booked: rng.chance(YELLOW[position] * share),
    sentOff,
    energy: clamp(energy - spent * 100, 0, 100),
  };
}
