import { clamp } from '../dmath.ts';
import { mixSeed, Rng } from '../rng.ts';
import {
  GROUP_WEEKS,
  HONOURS_PHASE,
  KNOCKOUT_WEEKS,
  phaseOf,
  phaseOfCupRound,
  phaseOfRound,
  QUALIFIER_WEEKS,
  ROLLOVER_PHASE,
  roundsUntil,
  seasonOf,
  TOURNAMENT_WEEKS,
  WEEKS,
} from './calendar.ts';
import { addResult, drawOrder, emptyRow, pairsOfRound, roundsOf, sortTable } from './league.ts';
import { decideTie, quickScore } from './results.ts';
import {
  CONFEDERATIONS,
  type Confederation,
  type CountryData,
  type Honours,
  type NationsResult,
  type Score,
  type TableRow,
  type Tie,
  type WorldData,
  type WorldState,
} from './types.ts';

/** Labels that keep the luck of different competitions apart. */
const LUCK = { league: 1, cup: 2, playoff: 3, continental: 4, nations: 5, growth: 6 } as const;
const CUP_CLUBS = 64;
/** Places of the first league that are remembered for the continental cups. */
const REMEMBERED = 8;
const GROUPS = 8;

/** How often two has to be doubled to reach a number of clubs. */
function doublings(clubs: number): number {
  let rounds = 0;
  while (1 << rounds < clubs) rounds++;
  return rounds;
}

/** Nations of every confederation in the tournament of the world, 32 together. */
const WORLD_PLACES: Readonly<Record<Confederation, number>> = {
  europe: 13,
  southAmerica: 5,
  northAmerica: 4,
  africa: 5,
  asia: 4,
  oceania: 1,
};
const CONTINENT_PLACES = 16;

/** Group days and knockout rounds of a tournament with this many nations. */
function stepsOf(nations: number): number {
  let rounds = 0;
  while (2 << rounds <= nations) rounds++;
  // Two of each group of four go through, which saves one round.
  return rounds >= 3 ? 3 + rounds - 1 : rounds;
}

/** The week of the tournament in which a step is played. */
function weekOfStep(step: number, steps: number): number {
  return Math.floor((step * TOURNAMENT_WEEKS.length) / steps);
}

/** The tie as it was really decided on penalties. */
function withWinner(tie: Tie, winner: number): Tie {
  if (winner === tie.winner || !tie.penalties) return tie;
  const [home, away] = tie.penalties;
  return { ...tie, penalties: [away, home], winner };
}

export type CompetitionId =
  | { readonly type: 'league'; readonly country: number; readonly level: number }
  | { readonly type: 'cup'; readonly country: number }
  | { readonly type: 'continental'; readonly confederation: Confederation; readonly cup: 0 | 1 }
  /** National teams. Without a confederation it is the tournament of the whole world. */
  | {
      readonly type: 'nations';
      readonly confederation: Confederation | null;
      readonly stage: 'qualifying' | 'finals';
    };

/** A match of the followed club or nation that is still to be played. Nations are countries. */
export interface Appointment {
  readonly key: string;
  readonly competition: CompetitionId;
  readonly round: number;
  readonly home: number;
  readonly away: number;
  /** A draw is decided by penalties. */
  readonly knockout: boolean;
  readonly neutral: boolean;
  readonly seed: number;
}

export interface Fixture {
  readonly home: number;
  readonly away: number;
  readonly score: Score | null;
}

export interface GroupStage {
  readonly tables: readonly (readonly TableRow[])[];
  /** Matches of every group in the order of the match days. */
  readonly matches: readonly (readonly Fixture[])[];
}

/** Clubs that change leagues at the end of a season. */
export interface Movement {
  readonly up: readonly number[];
  readonly down: readonly number[];
  readonly playoff: readonly Tie[];
}

export function createWorld(data: WorldData, seed: number, year: number): World {
  const state: WorldState = {
    seed,
    year,
    week: 0,
    club: null,
    strengths: [...data.strengths],
    reputations: [...data.strengths],
    leagues: data.countries.map(({ leagues }) => leagues.map((clubs) => [...clubs])),
    finals: [],
    continental: [],
    played: {},
    honours: [],
  };
  const world = new World(data, state);
  world.begin();
  return world;
}

/** The football of the whole world, week by week. All results follow from the state. */
export class World {
  readonly data: WorldData;
  readonly state: WorldState;
  /** Tables that were already calculated in this week. */
  #tables = new Map<string, TableRow[]>();
  /** Leagues with matches that were really played, such as `l14.0`. */
  #real: ReadonlySet<string> | null = null;

  constructor(data: WorldData, state: WorldState) {
    this.data = data;
    this.state = state;
  }

  // Lookups -----------------------------------------------------------------------------

  country(index: number): CountryData {
    const country = this.data.countries[index];
    if (!country) throw new Error(`no country ${index}`);
    return country;
  }

  strength(club: number): number {
    return this.state.strengths[club] ?? 50;
  }

  /** Country and level at which a club plays now. */
  homeOf(club: number): { readonly country: number; readonly level: number } {
    for (const [country, leagues] of this.state.leagues.entries()) {
      const level = leagues.findIndex((clubs) => clubs.includes(club));
      if (level >= 0) return { country, level };
    }
    throw new Error(`club ${club} is in no league`);
  }

  season(country: number): number {
    return seasonOf(this.country(country), this.state.year, this.state.week);
  }

  phase(country: number): number {
    return phaseOf(this.country(country), this.state.week);
  }

  // Leagues -----------------------------------------------------------------------------

  #clubs(country: number, level: number): readonly number[] {
    return this.state.leagues[country]?.[level] ?? [];
  }

  #drawn(country: number, level: number, season: number): number[] {
    const seed = mixSeed(this.state.seed, LUCK.league, country, level, season);
    return drawOrder(this.#clubs(country, level), seed);
  }

  #leagueKey(country: number, level: number, season: number, round: number, home: number): string {
    return `l${country}.${level}.${season}.${round}.${home}`;
  }

  /** Matches of one round. Results are given for rounds that are over. */
  leagueRound(country: number, level: number, round: number, done = true): Fixture[] {
    const season = this.season(country);
    const drawn = this.#drawn(country, level, season);
    return pairsOfRound(drawn.length, round).map(([h, a]) => {
      const [home, away] = [drawn[h] ?? 0, drawn[a] ?? 0];
      const score = done ? this.#leagueScore(country, level, season, round, home, away) : null;
      return { home, away, score };
    });
  }

  #leagueScore(
    country: number,
    level: number,
    season: number,
    round: number,
    home: number,
    away: number,
  ): Score {
    // Only leagues in which somebody really played have results to look up.
    if (this.#realLeagues().has(`l${country}.${level}`)) {
      const played = this.state.played[this.#leagueKey(country, level, season, round, home)];
      if (played) return [played[0], played[1]];
    }
    const seed = mixSeed(this.state.seed, LUCK.league, country, level, season, round, home);
    return quickScore(this.strength(home), this.strength(away), seed);
  }

  #realLeagues(): ReadonlySet<string> {
    this.#real ??= new Set(
      Object.keys(this.state.played).map((key) => key.split('.').slice(0, 2).join('.')),
    );
    return this.#real;
  }

  /** Rounds of a league that are over at the start of this week, and all of them. */
  progress(country: number, level: number): { readonly done: number; readonly rounds: number } {
    const rounds = roundsOf(this.#clubs(country, level).length);
    return { done: roundsUntil(this.phase(country) - 1, rounds), rounds };
  }

  /** The table after the rounds that are over, or after a given number. */
  table(country: number, level: number, rounds = this.progress(country, level).done): TableRow[] {
    return this.#table(country, level, this.season(country), rounds);
  }

  #table(country: number, level: number, season: number, rounds: number): TableRow[] {
    const key = `${country} ${level} ${season} ${rounds}`;
    const known = this.#tables.get(key);
    if (known) return known;
    const drawn = this.#drawn(country, level, season);
    const rows = drawn.map(emptyRow);
    for (let round = 0; round < rounds; round++) {
      for (const [h, a] of pairsOfRound(drawn.length, round)) {
        const [home, away] = [rows[h], rows[a]];
        if (!home || !away) continue;
        const score = this.#leagueScore(country, level, season, round, home.club, away.club);
        addResult(home, away, score);
      }
    }
    const table = sortTable(rows);
    this.#tables.set(key, table);
    return table;
  }

  #finalTable(country: number, level: number, season = this.season(country)): TableRow[] {
    return this.#table(country, level, season, roundsOf(this.#clubs(country, level).length));
  }

  /** How many clubs go up from a league and down from the one above it. */
  exchanged(country: number, upper: number): number {
    const [above, below] = [this.#clubs(country, upper), this.#clubs(country, upper + 1)];
    if (below.length === 0) return 0;
    const least = Math.min(above.length, below.length);
    return least >= 18 ? 3 : least >= 14 ? 2 : 1;
  }

  /** Who changes leagues between a level and the one below it after this season. */
  movement(country: number, upper: number): Movement {
    const count = this.exchanged(country, upper);
    if (count === 0) return { up: [], down: [], playoff: [] };
    const above = this.#finalTable(country, upper).map(({ club }) => club);
    const below = this.#finalTable(country, upper + 1).map(({ club }) => club);
    const down = above.slice(-count);
    if (!this.country(country).playoff || count < 2) {
      return { up: below.slice(0, count), down, playoff: [] };
    }
    const direct = below.slice(0, count - 1);
    const [a = 0, b = 0, c = 0, d = 0] = below.slice(count - 1, count + 3);
    const season = this.season(country);
    const tie = (home: number, away: number, part: number): Tie => {
      const seed = mixSeed(this.state.seed, LUCK.playoff, country, upper, season, part);
      return this.#tie(home, away, seed, part === 2);
    };
    const first = tie(a, d, 0);
    const second = tie(b, c, 1);
    const final = tie(first.winner, second.winner, 2);
    return { up: [...direct, final.winner], down, playoff: [first, second, final] };
  }

  #tie(home: number, away: number, seed: number, neutral = false, key?: string): Tie {
    const difference = this.strength(home) - this.strength(away);
    const played = key === undefined ? undefined : this.state.played[key];
    if (played) {
      const score: Score = [played[0], played[1]];
      const tie = decideTie(home, away, score, difference, seed);
      const winner = played[2];
      return winner === undefined ? tie : withWinner(tie, winner);
    }
    const score = quickScore(this.strength(home), this.strength(away), seed, neutral);
    return decideTie(home, away, score, difference, seed);
  }

  // Cups --------------------------------------------------------------------------------

  /** Number of knockout rounds of the cup of a country. */
  cupRounds(country: number): number {
    const clubs = Math.min(CUP_CLUBS, (this.state.leagues[country] ?? []).flat().length);
    return doublings(clubs);
  }

  /** Ties of the cup up to a round. Clubs without an opponent in the first round go through. */
  cup(
    country: number,
    rounds = this.#cupRoundsDone(country),
    season = this.season(country),
  ): Tie[][] {
    return this.#cup(country, rounds, season).ties;
  }

  #cupRoundsDone(country: number): number {
    const all = this.cupRounds(country);
    const phase = this.phase(country);
    let done = 0;
    while (done < all && phaseOfCupRound(done, all) < phase) done++;
    return done;
  }

  #cup(country: number, rounds: number, season: number): { ties: Tie[][]; left: number[] } {
    const all = this.cupRounds(country);
    // The best leagues enter first when there are too many clubs.
    const clubs = (this.state.leagues[country] ?? []).flat().slice(0, CUP_CLUBS);
    const seed = mixSeed(this.state.seed, LUCK.cup, country, season);
    const seeded = [...clubs].sort((a, b) => this.strength(b) - this.strength(a) || a - b);
    const byes = (1 << all) - clubs.length;
    let left = Rng.fromSeed(seed).shuffle(seeded.slice(byes));
    const resting = seeded.slice(0, byes);
    const ties: Tie[][] = [];
    for (let round = 0; round < rounds; round++) {
      const current: Tie[] = [];
      for (let i = 0; i + 1 < left.length; i += 2) {
        const [home = 0, away = 0] = [left[i], left[i + 1]];
        const key = `c${country}.${season}.${round}.${home}`;
        const luck = mixSeed(seed, round, home);
        current.push(this.#tie(home, away, luck, round === all - 1, key));
      }
      ties.push(current);
      left = current.map(({ winner }) => winner);
      if (round === 0) left.push(...resting);
      left = Rng.fromSeed(mixSeed(seed, round, 99)).shuffle(left);
    }
    return { ties, left };
  }

  // Continental cups --------------------------------------------------------------------

  /** Groups of a continental cup with the results of the match days that are over. */
  groups(confederation: Confederation, cup: 0 | 1): GroupStage {
    const done = GROUP_WEEKS.filter((week) => week < this.state.week).length;
    return this.#groups(confederation, cup, done);
  }

  #entrants(confederation: Confederation, cup: 0 | 1): readonly number[] {
    return this.state.continental[CONFEDERATIONS.indexOf(confederation)]?.[cup] ?? [];
  }

  #continentalSeed(confederation: Confederation, cup: number): number {
    const { seed, year } = this.state;
    return mixSeed(seed, LUCK.continental, CONFEDERATIONS.indexOf(confederation), cup, year);
  }

  #drawGroups(confederation: Confederation, cup: 0 | 1): number[][] {
    const clubs = this.#entrants(confederation, cup);
    const count = clubs.length / 4;
    const seeded = [...clubs].sort((a, b) => this.strength(b) - this.strength(a) || a - b);
    const rng = Rng.fromSeed(this.#continentalSeed(confederation, cup));
    const groups: number[][] = Array.from({ length: count }, () => []);
    for (let pot = 0; pot < 4; pot++) {
      rng.shuffle(seeded.slice(pot * count, (pot + 1) * count)).forEach((club, group) => {
        groups[group]?.push(club);
      });
    }
    return groups;
  }

  #groups(confederation: Confederation, cup: 0 | 1, days: number): GroupStage {
    const seed = this.#continentalSeed(confederation, cup);
    const stage = this.#drawGroups(confederation, cup).map((clubs, group) => {
      const rows = clubs.map(emptyRow);
      const matches: Fixture[] = [];
      for (let day = 0; day < GROUP_WEEKS.length; day++) {
        for (const [h, a] of pairsOfRound(4, day)) {
          const [home, away] = [rows[h], rows[a]];
          if (!home || !away) continue;
          if (day >= days) {
            matches.push({ home: home.club, away: away.club, score: null });
            continue;
          }
          const key = this.#groupKey(confederation, cup, day, home.club);
          const played = this.state.played[key];
          const score: Score = played
            ? [played[0], played[1]]
            : quickScore(
                this.strength(home.club),
                this.strength(away.club),
                mixSeed(seed, group, day, home.club),
              );
          addResult(home, away, score);
          matches.push({ home: home.club, away: away.club, score });
        }
      }
      return { table: sortTable(rows), matches };
    });
    return {
      tables: stage.map(({ table }) => table),
      matches: stage.map(({ matches }) => matches),
    };
  }

  #groupKey(confederation: Confederation, cup: number, day: number, home: number): string {
    return `g${CONFEDERATIONS.indexOf(confederation)}.${cup}.${this.state.year}.${day}.${home}`;
  }

  /** Knockout rounds of a continental cup that are over. */
  knockouts(confederation: Confederation, cup: 0 | 1): Tie[][] {
    return this.#knockouts(confederation, cup, this.#knockoutsDone(confederation, cup)).ties;
  }

  #knockoutRounds(confederation: Confederation, cup: 0 | 1): number {
    // Two of every group go through.
    return doublings(this.#entrants(confederation, cup).length / 2);
  }

  #knockoutsDone(confederation: Confederation, cup: 0 | 1): number {
    const all = this.#knockoutRounds(confederation, cup);
    return KNOCKOUT_WEEKS.slice(-all).filter((week) => week < this.state.week).length;
  }

  #knockouts(
    confederation: Confederation,
    cup: 0 | 1,
    rounds: number,
  ): { ties: Tie[][]; left: number[] } {
    const seed = this.#continentalSeed(confederation, cup);
    const all = this.#knockoutRounds(confederation, cup);
    const { tables } = this.#groups(confederation, cup, GROUP_WEEKS.length);
    // Winners meet runners-up of another group.
    let left = tables.flatMap((table, group) => {
      const other = tables[(group + 1) % tables.length];
      return [table[0]?.club ?? 0, other?.[1]?.club ?? 0];
    });
    const ties: Tie[][] = [];
    for (let round = 0; round < rounds; round++) {
      const current: Tie[] = [];
      for (let i = 0; i + 1 < left.length; i += 2) {
        const [home = 0, away = 0] = [left[i], left[i + 1]];
        const key = `k${this.#groupKey(confederation, cup, round, home)}`;
        current.push(this.#tie(home, away, mixSeed(seed, 50, round, home), round === all - 1, key));
      }
      ties.push(current);
      left = current.map(({ winner }) => winner);
    }
    return { ties, left };
  }

  /** Clubs for both cups of every confederation, from the last finished seasons. */
  #qualify(): [number[], number[]][] {
    return CONFEDERATIONS.map((confederation) => {
      const countries = this.data.countries
        .map((country, index) => ({ country, index }))
        .filter(({ country }) => country.confederation === confederation)
        .map(({ index }) => {
          const { order, cup } = this.state.finals[index] ?? { order: [], cup: 0 };
          const best = order.slice(0, 5).map((club) => this.strength(club));
          const level = best.reduce((sum, value) => sum + value, 0) / Math.max(1, best.length);
          // The cup winner is treated like the second of the league.
          const list = [...new Set([order[0] ?? cup, cup, ...order])];
          return { level, index, list };
        })
        .sort((a, b) => b.level - a.level || a.index - b.index);
      // Better countries send more clubs: a second one counts as much as six ranks.
      const queue = countries
        .flatMap(({ list }, rank) => list.map((club, place) => ({ club, value: rank + place * 6 })))
        .sort((a, b) => a.value - b.value || a.club - b.club)
        .map(({ club }) => club);
      const size = queue.length >= GROUPS * 8 ? GROUPS * 4 : 8;
      return [queue.slice(0, size), queue.slice(size, 2 * size)];
    });
  }

  // Nations -----------------------------------------------------------------------------

  /** Strength of a national team in the present year. */
  nation(country: number, year = this.state.year): number {
    const rng = Rng.fromSeed(mixSeed(this.state.seed, LUCK.nations, country, Math.floor(year / 3)));
    const { strength } = this.country(country);
    // Differences between nations are smaller than between their leagues.
    return clamp(62 + (strength - 62) * 0.85 + rng.normal(0, 2.5), 25, 95);
  }

  /** Which tournament ends this season: of the world, of the continents, or none. */
  get tournament(): 'world' | 'continents' | null {
    const summer = this.state.year + 1;
    return summer % 4 === 2 ? 'world' : summer % 4 === 0 ? 'continents' : null;
  }

  /** Groups of the qualifying matches, or null when everybody may take part. */
  #qualifyingGroups(confederation: Confederation, places: number): number[][] | null {
    const nations = this.data.countries.flatMap((country, index) =>
      country.confederation === confederation ? [index] : [],
    );
    if (nations.length <= places) return null;
    const groups = Math.max(1, Math.round(nations.length / 5));
    const seeded = [...nations].sort((a, b) => this.nation(b) - this.nation(a) || a - b);
    return Array.from({ length: groups }, (_, group) =>
      seeded.filter((_nation, i) => i % groups === group),
    );
  }

  /** Luck of all matches of nations in one confederation this year. */
  #nationsSeed(part: number): number {
    return mixSeed(this.state.seed, LUCK.nations, part, this.state.year);
  }

  #nationsScore(home: number, away: number, seed: number, neutral: boolean, key: string): Score {
    const played = this.state.played[key];
    if (played) return [played[0], played[1]];
    return quickScore(this.nation(home), this.nation(away), seed, neutral);
  }

  #qualifierKey(day: number, home: number): string {
    return `q${this.state.year}.${day}.${home}`;
  }

  #finalsKey(step: number, home: number): string {
    return `t${this.state.year}.${step}.${home}`;
  }

  /** Nations that take part in a tournament of this size after qualifying matches. */
  #qualifiedNations(confederation: Confederation, places: number): number[] {
    const groups = this.#qualifyingGroups(confederation, places);
    if (!groups) {
      return this.data.countries.flatMap((country, index) =>
        country.confederation === confederation ? [index] : [],
      );
    }
    const luck = this.#nationsSeed(CONFEDERATIONS.indexOf(confederation));
    const ranked = groups.map((nations, group) => {
      const rows = nations.map(emptyRow);
      for (let day = 0; day < Math.min(QUALIFIER_WEEKS.length, roundsOf(rows.length)); day++) {
        for (const [h, a] of pairsOfRound(rows.length, day)) {
          const [home, away] = [rows[h], rows[a]];
          if (!home || !away) continue;
          const seed = mixSeed(luck, group, day, home.club);
          const key = this.#qualifierKey(day, home.club);
          addResult(home, away, this.#nationsScore(home.club, away.club, seed, false, key));
        }
      }
      return sortTable(rows);
    });
    const share = (row: TableRow): number => row.points / Math.max(1, row.played);
    // Winners of the groups first, then the best of the others.
    const winners = ranked.map((table) => table[0]?.club ?? 0);
    const others = ranked
      .flatMap((table) => table.slice(1))
      .sort((a, b) => share(b) - share(a) || a.club - b.club)
      .map(({ club }) => club);
    return [...winners, ...others].slice(0, places);
  }

  /** The matches of a tournament step by step, three group days and then knockout rounds. */
  #tournamentSteps(
    nations: readonly number[],
    luck: number,
    limit = Infinity,
  ): { steps: Tie[][]; left: number[]; groupDays: number } {
    const seeded = [...nations].sort((a, b) => this.nation(b) - this.nation(a) || a - b);
    let size = 2;
    while (size * 2 <= seeded.length) size *= 2;
    // Groups of four, then knockout rounds. Very small tournaments are knockout only.
    let left = seeded.slice(0, size);
    const steps: Tie[][] = [];
    const groupDays = size >= 8 ? 3 : 0;
    if (groupDays > 0) {
      const groups = size / 4;
      const tables = Array.from({ length: groups }, (_, group) =>
        left.filter((_nation, i) => i % groups === group).map(emptyRow),
      );
      for (let day = 0; day < Math.min(groupDays, limit); day++) {
        const matches: Tie[] = [];
        for (const [group, rows] of tables.entries()) {
          for (const [h, a] of pairsOfRound(4, day)) {
            const [home, away] = [rows[h], rows[a]];
            if (!home || !away) continue;
            const seed = mixSeed(luck, 200, group, day, home.club);
            const key = this.#finalsKey(day, home.club);
            const score = this.#nationsScore(home.club, away.club, seed, true, key);
            addResult(home, away, score);
            matches.push({ home: home.club, away: away.club, score, penalties: null, winner: -1 });
          }
        }
        steps.push(matches);
      }
      if (limit <= groupDays) return { steps, left, groupDays };
      const through = tables.map((rows) =>
        sortTable(rows)
          .slice(0, 2)
          .map(({ club }) => club),
      );
      left = through.flatMap((pair, group) => [
        pair[0] ?? 0,
        through[(group + 1) % groups]?.[1] ?? 0,
      ]);
    }
    for (let step = groupDays; left.length > 1 && step < limit; step++) {
      const matches: Tie[] = [];
      for (let i = 0; i + 1 < left.length; i += 2) {
        const [home = 0, away = 0] = [left[i], left[i + 1]];
        const seed = mixSeed(luck, 300, step, home);
        const difference = this.nation(home) - this.nation(away);
        const key = this.#finalsKey(step, home);
        const score = this.#nationsScore(home, away, seed, true, key);
        const tie = decideTie(home, away, score, difference, seed);
        const winner = this.state.played[key]?.[2];
        matches.push(winner === undefined ? tie : withWinner(tie, winner));
      }
      steps.push(matches);
      left = matches.map(({ winner }) => winner);
    }
    return { steps, left, groupDays };
  }

  /** Who plays in the summer. Null stands for the tournament of the world. */
  #finalists(confederation: Confederation | null): number[] {
    return confederation === null
      ? CONFEDERATIONS.flatMap((each) => this.#qualifiedNations(each, WORLD_PLACES[each]))
      : this.#qualifiedNations(confederation, CONTINENT_PLACES);
  }

  #finalsSeed(confederation: Confederation | null): number {
    return this.#nationsSeed(
      confederation === null ? 100 : 101 + CONFEDERATIONS.indexOf(confederation),
    );
  }

  #playNations(): NationsResult[] {
    const kind = this.tournament;
    if (kind === null) return [];
    const wanted: readonly (Confederation | null)[] = kind === 'world' ? [null] : CONFEDERATIONS;
    return wanted.map((confederation) => {
      const nations = this.#finalists(confederation);
      const { steps, left } = this.#tournamentSteps(nations, this.#finalsSeed(confederation));
      const winner = left[0] ?? 0;
      const final = steps.at(-1)?.[0];
      const finalist = final ? (final.home === winner ? final.away : final.home) : winner;
      return { confederation, winner, finalist };
    });
  }

  /** Matches of a national team in this week that have not been played. */
  nationAppointments(nation: number): Appointment[] {
    const { week, played } = this.state;
    const kind = this.tournament;
    if (kind === null) return [];
    const { confederation } = this.country(nation);
    const list: Appointment[] = [];
    const day = QUALIFIER_WEEKS.indexOf(week);
    if (day >= 0) {
      const places = kind === 'world' ? WORLD_PLACES[confederation] : CONTINENT_PLACES;
      const groups = this.#qualifyingGroups(confederation, places) ?? [];
      const group = groups.findIndex((nations) => nations.includes(nation));
      const nations = groups[group] ?? [];
      const pair =
        day < roundsOf(nations.length)
          ? pairsOfRound(nations.length, day).find(
              ([h, a]) => nations[h] === nation || nations[a] === nation,
            )
          : undefined;
      if (pair) {
        const [home = 0, away = 0] = [nations[pair[0]], nations[pair[1]]];
        const luck = this.#nationsSeed(CONFEDERATIONS.indexOf(confederation));
        list.push({
          key: this.#qualifierKey(day, home),
          competition: {
            type: 'nations',
            confederation: kind === 'world' ? null : confederation,
            stage: 'qualifying',
          },
          round: day,
          home,
          away,
          knockout: false,
          neutral: false,
          seed: mixSeed(luck, group, day, home),
        });
      }
    }
    const place = TOURNAMENT_WEEKS.indexOf(week);
    if (place >= 0) {
      const which = kind === 'world' ? null : confederation;
      const nations = this.#finalists(which);
      const luck = this.#finalsSeed(which);
      const all = stepsOf(nations.length);
      for (let step = 0; step < all; step++) {
        if (weekOfStep(step, all) !== place) continue;
        const { steps, groupDays } = this.#tournamentSteps(nations, luck, step + 1);
        const match = steps[step]?.find(({ home, away }) => home === nation || away === nation);
        if (!match) continue;
        list.push({
          key: this.#finalsKey(step, match.home),
          competition: { type: 'nations', confederation: which, stage: 'finals' },
          round: step,
          home: match.home,
          away: match.away,
          knockout: step >= groupDays,
          neutral: true,
          seed: mixSeed(luck, step >= groupDays ? 300 : 200, step, match.home),
        });
        // The next match depends on the result of this one.
        if (!played[this.#finalsKey(step, match.home)]) break;
      }
    }
    return list.filter(({ key }) => !played[key]);
  }

  /** Steps from the start of a tournament to its final, to name the rounds. */
  finalsSteps(confederation: Confederation | null): number {
    return stepsOf(this.#finalists(confederation).length);
  }

  /** How a match of a national team ends when nobody plays it. */
  nationOutcome({ home, away, neutral, seed, knockout, key }: Appointment): Tie {
    const score = this.#nationsScore(home, away, seed, neutral, key);
    const difference = knockout ? this.nation(home) - this.nation(away) : 0;
    return decideTie(home, away, score, difference, seed);
  }

  // The followed club -------------------------------------------------------------------

  /** Matches of the followed club in this week that have not been played. */
  appointments(): Appointment[] {
    const { club, week, year, played, seed } = this.state;
    if (club === null) return [];
    const { country, level } = this.homeOf(club);
    const phase = this.phase(country);
    const season = this.season(country);
    const list: Appointment[] = [];
    const rounds = roundsOf(this.#clubs(country, level).length);
    for (let round = 0; round < rounds; round++) {
      if (phaseOfRound(round, rounds) !== phase) continue;
      const match = this.leagueRound(country, level, round, false).find(
        ({ home, away }) => home === club || away === club,
      );
      if (!match) continue;
      list.push({
        key: this.#leagueKey(country, level, season, round, match.home),
        competition: { type: 'league', country, level },
        round,
        home: match.home,
        away: match.away,
        knockout: false,
        neutral: false,
        seed: mixSeed(seed, LUCK.league, country, level, season, round, match.home),
      });
    }
    const cupRounds = this.cupRounds(country);
    for (let round = 0; round < cupRounds; round++) {
      if (phaseOfCupRound(round, cupRounds) !== phase) continue;
      const tie = this.cup(country, round + 1)[round]?.find(
        ({ home, away }) => home === club || away === club,
      );
      if (!tie) continue;
      const luck = mixSeed(mixSeed(seed, LUCK.cup, country, season), round, tie.home);
      list.push({
        key: `c${country}.${season}.${round}.${tie.home}`,
        competition: { type: 'cup', country },
        round,
        home: tie.home,
        away: tie.away,
        knockout: true,
        neutral: round === cupRounds - 1,
        seed: luck,
      });
    }
    const { confederation } = this.country(country);
    for (const cup of [0, 1] as const) {
      if (!this.#entrants(confederation, cup).includes(club)) continue;
      const competition = { type: 'continental', confederation, cup } as const;
      const day = GROUP_WEEKS.indexOf(week);
      if (day >= 0) {
        const group = this.#drawGroups(confederation, cup).find((clubs) => clubs.includes(club));
        const pair = pairsOfRound(4, day).find(
          ([h, a]) => group?.[h] === club || group?.[a] === club,
        );
        if (group && pair) {
          const [home = 0, away = 0] = [group[pair[0]], group[pair[1]]];
          list.push({
            key: this.#groupKey(confederation, cup, day, home),
            competition,
            round: day,
            home,
            away,
            knockout: false,
            neutral: false,
            seed: mixSeed(this.#continentalSeed(confederation, cup), day, home),
          });
        }
      }
      const all = this.#knockoutRounds(confederation, cup);
      const round = KNOCKOUT_WEEKS.slice(-all).indexOf(week);
      if (round < 0) continue;
      const tie = this.#knockouts(confederation, cup, round + 1).ties[round]?.find(
        ({ home, away }) => home === club || away === club,
      );
      if (!tie) continue;
      list.push({
        key: `k${this.#groupKey(confederation, cup, round, tie.home)}`,
        competition,
        round: GROUP_WEEKS.length + round,
        home: tie.home,
        away: tie.away,
        knockout: true,
        neutral: round === all - 1,
        seed: mixSeed(year, round, tie.home, cup),
      });
    }
    return list.filter(({ key }) => !played[key]);
  }

  /** How a match of the followed club ends when nobody plays it. */
  outcome(appointment: Appointment): Tie {
    const { competition, round, home, away } = appointment;
    if (competition.type === 'nations') return this.nationOutcome(appointment);
    const same = (tie: { readonly home: number }): boolean => tie.home === home;
    const difference = this.strength(home) - this.strength(away);
    if (competition.type === 'cup') {
      const tie = this.cup(competition.country, round + 1)[round]?.find(same);
      if (tie) return tie;
    } else if (competition.type === 'league') {
      const { country, level } = competition;
      const score = this.#leagueScore(country, level, this.season(country), round, home, away);
      return decideTie(home, away, score, difference, 0);
    } else {
      const { confederation, cup } = competition;
      if (round < GROUP_WEEKS.length) {
        const { matches } = this.#groups(confederation, cup, round + 1);
        const match = matches.flat().find((each) => each.home === home && each.away === away);
        if (match?.score) return decideTie(home, away, match.score, difference, 0);
      } else {
        const place = round - GROUP_WEEKS.length;
        const tie = this.#knockouts(confederation, cup, place + 1).ties[place]?.find(same);
        if (tie) return tie;
      }
    }
    throw new Error('this match is not in the calendar');
  }

  /** Writes down the result of a match that was really played. */
  record(appointment: Appointment, score: Score, winner: number | null = null): void {
    this.state.played[appointment.key] =
      winner === null ? [score[0], score[1]] : [score[0], score[1], winner];
    this.#forgetTables();
  }

  #forgetTables(): void {
    this.#tables.clear();
    this.#real = null;
  }

  // Time --------------------------------------------------------------------------------

  /** Fills in what happened before the first week. */
  begin(): void {
    const { state } = this;
    state.finals = this.data.countries.map((country, index) => {
      // Spring leagues are in the middle of a season, so the one before it counts.
      const season = this.season(index) - (country.calendarYear ? 1 : 0);
      return this.#finalsOf(index, season);
    });
    state.continental = this.#qualify();
    state.honours = [this.#emptyHonours(state.year)];
  }

  #emptyHonours(year: number): Honours {
    return {
      year,
      countries: this.data.countries.map(() => null),
      continental: [],
      nations: [],
    };
  }

  #finalsOf(country: number, season: number): { order: number[]; cup: number } {
    const order = this.#finalTable(country, 0, season)
      .slice(0, REMEMBERED)
      .map(({ club }) => club);
    return { order, cup: this.#cup(country, this.cupRounds(country), season).left[0] ?? 0 };
  }

  /** Plays the rest of this week and goes to the next one. */
  advance(): void {
    const { state } = this;
    const honours = state.honours.at(-1);
    if (!honours) throw new Error('the world has not begun');
    for (const country of this.data.countries.keys()) {
      const phase = this.phase(country);
      if (phase === HONOURS_PHASE) {
        const finals = this.#finalsOf(country, this.season(country));
        state.finals[country] = finals;
        honours.countries[country] = [finals.order[0] ?? 0, finals.cup];
      }
      if (phase === ROLLOVER_PHASE) this.#rollOver(country);
    }
    if (state.week === KNOCKOUT_WEEKS.at(-1)) {
      honours.continental = CONFEDERATIONS.map((confederation) => {
        const winner = (cup: 0 | 1): number => {
          const rounds = this.#knockoutRounds(confederation, cup);
          return this.#knockouts(confederation, cup, rounds).left[0] ?? 0;
        };
        return [winner(0), winner(1)] as const;
      });
    }
    if (state.week === TOURNAMENT_WEEKS.at(-1)) honours.nations = this.#playNations();
    state.week++;
    this.#forgetTables();
    if (state.week < WEEKS) return;
    state.week = 0;
    state.year++;
    state.continental = this.#qualify();
    state.honours.push(this.#emptyHonours(state.year));
  }

  /** Clubs change leagues and become stronger or weaker. */
  #rollOver(country: number): void {
    const { state } = this;
    const leagues = state.leagues[country] ?? [];
    const season = this.season(country);
    const places = leagues.map((_, level) =>
      this.#finalTable(country, level).map(({ club }) => club),
    );
    const moves = leagues.slice(1).map((_, upper) => this.movement(country, upper));
    this.#grow(places, season);
    moves.forEach(({ up, down }, upper) => {
      const [above, below] = [leagues[upper], leagues[upper + 1]];
      if (!above || !below) return;
      leagues[upper] = [...above.filter((club) => !down.includes(club)), ...up];
      leagues[upper + 1] = [...below.filter((club) => !up.includes(club)), ...down];
    });
    // Old results are not needed any more.
    for (const key of Object.keys(state.played)) {
      if (key.startsWith(`l${country}.`) || key.startsWith(`c${country}.`)) {
        Reflect.deleteProperty(state.played, key);
      }
    }
    if (country === 0 || Object.keys(state.played).length > 500) this.#forgetCups();
  }

  /** Forgets played matches of continental cups and nations of earlier years. */
  #forgetCups(): void {
    for (const key of Object.keys(this.state.played)) {
      const year = /^(?:k?g\d+\.\d+\.|[qt])(\d+)\./.exec(key)?.[1];
      if (year !== undefined && Number(year) < this.state.year - 1) {
        Reflect.deleteProperty(this.state.played, key);
      }
    }
  }

  /**
   * Strength follows results and money, but is pulled towards the reputation, which moves
   * slowly. The average of a country stays the same, so the world neither rises nor falls.
   */
  #grow(places: readonly (readonly number[])[], season: number): void {
    const { strengths, reputations } = this.state;
    const all = places.flat();
    const sum = (values: readonly number[]): number =>
      all.reduce((total, club) => total + (values[club] ?? 0), 0);
    const before = sum(strengths);
    places.forEach((table, level) => {
      const expected = [...table].sort((a, b) => this.strength(b) - this.strength(a) || a - b);
      table.forEach((club, place) => {
        const rng = Rng.fromSeed(mixSeed(this.state.seed, LUCK.growth, club, season));
        const better = (expected.indexOf(club) - place) / Math.max(1, table.length);
        const now = strengths[club] ?? 50;
        const fame = reputations[club] ?? 50;
        reputations[club] = clamp(fame + (now - fame) * 0.12 + better * 1.2 - level * 0.05, 15, 97);
        strengths[club] = clamp(now + (fame - now) * 0.3 + better * 3 + rng.normal(0, 1.6), 15, 97);
      });
    });
    const shift = (before - sum(strengths)) / Math.max(1, all.length);
    for (const club of all) {
      strengths[club] = Math.round(clamp((strengths[club] ?? 50) + shift, 15, 97) * 10) / 10;
      reputations[club] = Math.round((reputations[club] ?? 50) * 10) / 10;
    }
  }
}
