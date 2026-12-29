import { clamp } from '../dmath.ts';
import type { Rng } from '../rng.ts';
import type { Deal, DealTerm, LifeState, SponsorData } from './types.ts';

/** Euros per week and the fame that every rank asks for. */
const RANKS: readonly (readonly [weekly: number, fame: number])[] = [
  [50, 0],
  [280, 14],
  [1500, 30],
  [6500, 48],
  [24_000, 68],
];
export const MOST_DEALS = 5;
export const DUTY_WEEKS = 9;
const MOST_OFFERS = 2;

export const fameFor = (rank: number): number => RANKS[rank - 1]?.[1] ?? 0;

function termFor(rank: number, scorer: boolean, rng: Rng): DealTerm {
  const kinds = ['rating', 'discipline', 'style', 'fame'] as DealTerm['kind'][];
  if (scorer) kinds.push('goals', 'goals');
  const kind = rng.pick(kinds);
  switch (kind) {
    case 'goals':
      return { kind, value: rng.int(1, 2) + Math.floor(rank / 2), matches: 8 };
    case 'rating':
      return { kind, value: 6.3 + rank * 0.1, matches: 6 };
    case 'style':
      return { kind, value: 4 + rank * 7, matches: 8 };
    case 'fame':
      return { kind, value: Math.max(3, fameFor(rank) - 4), matches: 8 };
    default:
      return { kind: 'discipline', value: 0, matches: 10 };
  }
}

const round = (value: number): number => {
  const step = value < 200 ? 5 : value < 2000 ? 50 : value < 20_000 ? 250 : 1000;
  return Math.max(step, Math.round(value / step) * step);
};

/** A company that wants him, or null. Rivals of his sponsors do not ask. */
export function findSponsor(
  life: LifeState,
  sponsors: readonly SponsorData[],
  scorer: boolean,
  rng: Rng,
): Deal | null {
  if (life.dealOffers.length >= MOST_OFFERS || life.deals.length >= MOST_DEALS) return null;
  const known = [...life.deals, ...life.dealOffers].map(({ sponsor }) => sponsor);
  const fields = sponsors.filter(({ id }) => known.includes(id)).map(({ field }) => field);
  const open = sponsors.filter(
    ({ field, rank }) => !fields.includes(field) && fameFor(rank) <= life.fame,
  );
  if (open.length === 0) return null;
  // The better the agent, the more often a big one calls.
  const push = 1.4 + life.relations.agent / 60;
  const chosen = open[rng.weighted(open.map(({ rank }) => rank * rank * (rank >= 3 ? push : 1)))];
  if (!chosen) return null;
  const { rank, id } = chosen;
  const [base] = RANKS[rank - 1] ?? [70];
  const mood = 0.75 + life.relations.sponsors / 250 + life.relations.agent / 500;
  const weekly = round(base * mood * rng.range(0.75, 1.35));
  return {
    sponsor: id,
    weekly,
    bonus: round(weekly * rng.range(2, 5)),
    term:
      chosen.field === 'boots'
        ? { kind: 'boots', value: 0, matches: 8 }
        : termFor(rank, scorer, rng),
    until: rng.int(26, 104),
    duty: 0,
    warnings: 0,
    played: 0,
    reached: 0,
  };
}

export interface MatchForSponsors {
  readonly goals: number;
  readonly rating: number;
  readonly sentOff: boolean;
  /** Brand of the boots that he wore. */
  readonly brand: string | null;
  readonly style: number;
}

/** Counts a match. Returns whether the term was kept once enough matches are over. */
export function countMatch(deal: Deal, match: MatchForSponsors, fame: number): boolean | null {
  const { kind, value, matches } = deal.term;
  deal.played++;
  if (kind === 'goals') deal.reached += match.goals;
  else if (kind === 'rating') deal.reached += match.rating;
  else if (kind === 'discipline') deal.reached += match.sentOff ? 1 : 0;
  else if (kind === 'boots') deal.reached += match.brand === deal.sponsor ? 1 : 0;
  if (deal.played < matches) return null;
  const { reached } = deal;
  deal.played = 0;
  deal.reached = 0;
  switch (kind) {
    case 'goals':
      return reached >= value;
    case 'rating':
      return reached / matches >= value;
    case 'discipline':
      return reached === 0;
    case 'boots':
      return reached >= matches - 2;
    case 'style':
      return match.style >= value;
    case 'fame':
      return fame >= value;
  }
}

/** Money for shirts with his name on them. */
export function shirtSales(fame: number, fans: number, reputation: number): number {
  const known = clamp(fame, 0, 100) / 100;
  return Math.round(known * known * (fans / 50) * reputation * reputation * 0.45);
}
