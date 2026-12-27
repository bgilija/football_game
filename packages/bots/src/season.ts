import { createSquad, Match, Rng, type MatchSetup, type Squad } from '@pk/core';

/** Totals of simulated leagues, to compare with plan section 7.1. */
export interface LeagueTotals {
  matches: number;
  goals: number;
  draws: number;
  homeWins: number;
  seasons: number;
  championPoints: number;
}

/** A match without a played person from start to end. */
export function simulateMatch(seed: number, home: Squad, away: Squad): Match {
  const setup: MatchSetup = {
    seed,
    squads: [home, away],
    me: null,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
  };
  const match = new Match(setup);
  while (match.state.stage !== 'over') match.advance();
  return match;
}

const CLUBS = 20;

/** Whole seasons in which everybody plays everybody at home and away. */
export function simulateLeagues(firstSeed: number, seasons: number): LeagueTotals {
  const totals: LeagueTotals = {
    matches: 0,
    goals: 0,
    draws: 0,
    homeWins: 0,
    seasons,
    championPoints: 0,
  };
  for (let season = 0; season < seasons; season++) {
    const rng = Rng.fromSeed(firstSeed + season).fork('league');
    // Leagues differ in how far their clubs are apart, as in the prototype of the plan.
    const spread = rng.range(5, 9);
    const clubs = Array.from({ length: CLUBS }, (_, i) =>
      createSquad(rng.normal(60, spread), rng.fork(`club ${i}`)),
    );
    const points = clubs.map(() => 0);
    clubs.forEach((home, h) => {
      clubs.forEach((away, a) => {
        if (h === a) return;
        const { score } = simulateMatch(rng.uint32(), home, away).state;
        totals.matches++;
        totals.goals += score[0] + score[1];
        if (score[0] === score[1]) totals.draws++;
        if (score[0] > score[1]) totals.homeWins++;
        points[h] = (points[h] ?? 0) + (score[0] > score[1] ? 3 : score[0] === score[1] ? 1 : 0);
        points[a] = (points[a] ?? 0) + (score[1] > score[0] ? 3 : score[0] === score[1] ? 1 : 0);
      });
    });
    totals.championPoints += Math.max(...points);
  }
  return totals;
}
