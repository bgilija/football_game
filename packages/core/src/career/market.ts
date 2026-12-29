import { clamp, exp } from '../dmath.ts';
import type { PlayablePosition } from '../matchday/index.ts';
import type { Rng } from '../rng.ts';
import type { World } from '../world/world.ts';
import { marketValue, ROUNDS, usualTerms } from './contract.ts';
import { rivalSkill, statusFor, YOUTH_AGE } from './selection.ts';
import { squadAt } from './squads.ts';
import type { Offer, OfferKind, Status } from './types.ts';

export interface Candidate {
  readonly position: PlayablePosition;
  readonly ability: number;
  readonly age: number;
  /** Recent matches, 0-1. */
  readonly form: number;
  /** Clubs that are out of the question: his own and the one that lent him. */
  readonly except: readonly number[];
  /** The country in which he plays. */
  readonly country: number;
}

/** What clubs believe that he is worth: young men are bought for what they will become. */
export function reputedAbility({ ability, age, form }: Candidate): number {
  return ability + clamp(23 - age, 0, 6) * 0.7 + (form - 0.5) * 5;
}

/**
 * A club that could use somebody like him. The nearer its strength to `wanted`, and the nearer
 * its country, the likelier it is.
 */
export function findClub(
  world: World,
  candidate: Candidate,
  wanted: number,
  spread: number,
  sameCountry: number,
  rng: Rng,
): number | null {
  const { confederation } = world.country(candidate.country);
  // Boys seldom go to another continent.
  const far = candidate.age < 21 ? 0.03 : 0.25;
  const clubs: number[] = [];
  const weights: number[] = [];
  for (const [country, leagues] of world.state.leagues.entries()) {
    const near =
      country === candidate.country
        ? sameCountry
        : world.country(country).confederation === confederation
          ? 1
          : far;
    if (near === 0) continue;
    for (const club of leagues.flat()) {
      const away = (world.strength(club) - wanted) / spread;
      if (away > 2.5 || away < -2.5 || candidate.except.includes(club)) continue;
      clubs.push(club);
      weights.push(near * exp(-away * away));
    }
  }
  if (clubs.length === 0) return null;
  return clubs[rng.weighted(weights)] ?? null;
}

/** The status that a club can honestly offer him. */
export function offeredStatus(world: World, club: number, candidate: Candidate): Status {
  const { position, age } = candidate;
  const ability = reputedAbility(candidate);
  const status = statusFor(squadAt(world, club), position, ability, 55, 'reserve', age);
  return status === 'youth' && age >= YOUTH_AGE - 1 ? 'reserve' : status;
}

export function createOffer(
  world: World,
  club: number,
  candidate: Candidate,
  kind: OfferKind,
  id: number,
  expires: number,
  rng: Rng,
  seasons = rng.int(2, candidate.age >= 32 ? 2 : 4),
): Offer {
  const { ability, age } = candidate;
  const status = offeredStatus(world, club, candidate);
  const strength = world.strength(club);
  const reputation = world.state.reputations[club] ?? strength;
  const years = kind === 'loan' ? 1 : age >= 33 ? 1 : seasons;
  return {
    id,
    kind,
    club,
    terms: usualTerms(reputation, status, ability, strength, age, years),
    fee: kind === 'transfer' ? Math.round(marketValue(ability, age) * rng.range(0.8, 1.7)) : 0,
    expires,
    rounds: kind === 'loan' ? 0 : ROUNDS,
    limit: 1 + rng.range(0.06, 0.3),
    refused: false,
    answer: null,
  };
}

/** How much he would play at a club: his lead over the weakest starter in his position. */
export function leadAt(world: World, club: number, candidate: Candidate): number {
  return candidate.ability - rivalSkill(squadAt(world, club), candidate.position);
}
