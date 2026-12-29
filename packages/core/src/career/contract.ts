import { clamp, exp } from '../dmath.ts';
import { STATUSES, type Offer, type Status, type Terms } from './types.ts';

const STATUS_WAGE: Readonly<Record<Status, number>> = {
  youth: 0.5,
  reserve: 0.7,
  rotation: 1,
  starter: 1.4,
  star: 2,
};

const round = (value: number): number => {
  const step = value < 1000 ? 10 : value < 10_000 ? 50 : value < 100_000 ? 500 : 5000;
  return Math.max(step, Math.round(value / step) * step);
};

/** Weekly wage, plan section 10.4. */
export function wageFor(
  reputation: number,
  status: Status,
  ability: number,
  strength: number,
): number {
  const better = clamp(1 + (ability - strength) * 0.04, 0.7, 1.6);
  return round(150 * exp(0.073 * reputation) * STATUS_WAGE[status] * better);
}

/** What clubs pay for a player, in euros. */
export function marketValue(ability: number, age: number): number {
  const young = age <= 23 ? 1.3 : age <= 28 ? 1 : Math.max(0.08, 1 - 0.14 * (age - 28));
  return round(4000 * exp(0.115 * ability) * young);
}

export function usualTerms(
  reputation: number,
  status: Status,
  ability: number,
  strength: number,
  age: number,
  years: number,
): Terms {
  const wage = wageFor(reputation, status, ability, strength);
  return {
    wage,
    goalBonus: round(wage * 0.15),
    years,
    status,
    releaseClause: round(marketValue(ability, age) * 2),
  };
}

const rankOf = (status: Status): number => STATUSES.indexOf(status);

/** How much dearer some terms are for the club than its first offer, 1 for the same. */
export function demandOf(terms: Terms, first: Terms): number {
  const wage = terms.wage / first.wage;
  // Counted as fifteen goals in fifty weeks.
  const bonus = ((terms.goalBonus - first.goalBonus) * 0.3) / first.wage;
  const status = (rankOf(terms.status) - rankOf(first.status)) * 0.14;
  // A low clause is a risk for the club, a high one is worth a little.
  const clause = clamp((1 - terms.releaseClause / first.releaseClause) * 0.3, -0.05, 0.25);
  const years = Math.abs(terms.years - first.years) * 0.03;
  return wage + bonus + status + clause + years;
}

/** Terms on the way from one set to another. */
function between(from: Terms, to: Terms, share: number): Terms {
  const mix = (a: number, b: number): number => a + (b - a) * share;
  const near = share >= 0.5;
  return {
    wage: round(mix(from.wage, to.wage)),
    goalBonus: round(mix(from.goalBonus, to.goalBonus)),
    years: near ? to.years : from.years,
    status: near ? to.status : from.status,
    releaseClause: round(mix(from.releaseClause, to.releaseClause)),
  };
}

/** Rounds of talks, plan section 9.4. */
export const ROUNDS = 3;

/**
 * The club answers to a wish. It agrees when it can pay for it, otherwise it comes as near as
 * it can. After the last round its terms are final, and a wish out of all reason costs one more.
 */
export function negotiate(offer: Offer, wish: Terms): void {
  if (offer.rounds <= 0) return;
  const first = offer.terms;
  offer.rounds--;
  const demand = demandOf(wish, first);
  // The present terms were already moved in earlier rounds, so less is left to give.
  const limit = 1 + (offer.limit - 1) * ((offer.rounds + 1) / ROUNDS);
  if (demand <= limit) {
    offer.terms = wish;
    offer.answer = 'accepted';
    return;
  }
  if (demand > limit + 0.6) offer.rounds = Math.max(0, offer.rounds - 1);
  let share = 0.9;
  while (share > 0 && demandOf(between(first, wish, share), first) > limit) share -= 0.1;
  if (share > 0.05) offer.terms = between(first, wish, share);
  offer.answer = offer.rounds > 0 ? 'counter' : 'final';
}
