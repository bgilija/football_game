import { Rng } from '../rng.ts';
import type { Score, TableRow } from './types.ts';

/** How often everybody meets everybody. Small leagues play more rounds to fill the season. */
export function cyclesOf(clubs: number): number {
  return clubs <= 10 ? 4 : clubs <= 12 ? 3 : 2;
}

export function roundsOf(clubs: number): number {
  return cyclesOf(clubs) * (clubs % 2 === 0 ? clubs - 1 : clubs);
}

/** Pairs of places in the list of clubs, home first, for one round (circle method). */
export function pairsOfRound(clubs: number, round: number): [number, number][] {
  const even = clubs + (clubs % 2);
  const perCycle = even - 1;
  const cycle = Math.floor(round / perCycle);
  const turn = round % perCycle;
  const pairs: [number, number][] = [];
  for (let i = 0; i < even / 2; i++) {
    const a = i === 0 ? even - 1 : (turn + i) % perCycle;
    const b = (turn - i + perCycle) % perCycle;
    if (a >= clubs || b >= clubs) continue; // this club rests
    // Home and away alternate for everybody, and swap in the next cycle.
    const atHome = (i === 0 ? turn % 2 === 0 : i % 2 === 1) === (cycle % 2 === 0);
    pairs.push(atHome ? [a, b] : [b, a]);
  }
  return pairs;
}

/** Clubs in the order of the draw, which differs every season. */
export function drawOrder(clubs: readonly number[], seed: number): number[] {
  return Rng.fromSeed(seed).shuffle([...clubs].sort((a, b) => a - b));
}

export function emptyRow(club: number): TableRow {
  return { club, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0 };
}

export function addResult(home: TableRow, away: TableRow, [h, a]: Score): void {
  home.played++;
  away.played++;
  home.scored += h;
  home.conceded += a;
  away.scored += a;
  away.conceded += h;
  if (h === a) {
    home.drawn++;
    away.drawn++;
    home.points++;
    away.points++;
    return;
  }
  const [winner, loser] = h > a ? [home, away] : [away, home];
  winner.won++;
  winner.points += 3;
  loser.lost++;
}

/** Points, goal difference, goals, and then the order of the draw. */
export function sortTable(rows: readonly TableRow[]): TableRow[] {
  return [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.scored - b.conceded - (a.scored - a.conceded) ||
      b.scored - a.scored ||
      a.club - b.club,
  );
}
