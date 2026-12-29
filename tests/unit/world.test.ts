import { readFileSync } from 'node:fs';
import { CLUBS, SYMBOLS } from '@pk/content';
import { EMPTY_PACK, readPack, writePack } from '@pk/content/pack';
import { PEOPLE, WORLD, WORLD_CLUBS, WORLD_COUNTRIES } from '@pk/content/world';
import {
  CONFEDERATIONS,
  createCareer,
  createWorld,
  hashState,
  pairsOfRound,
  phaseOfCupRound,
  phaseOfRound,
  quickScore,
  readSave,
  SAVE_VERSION,
  roundsOf,
  squadOf,
  World,
  writeSave,
  type SaveGame,
  type TableRow,
  type WorldState,
} from '@pk/core';
import { languages } from '@pk/ui';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Thresholds } from '../../gates/types.ts';
import { NameGuard, normalize, within } from '../../tools/world/names.ts';
import golden from '../golden.json' with { type: 'json' };

const thresholds = JSON.parse(readFileSync('gates/thresholds.json', 'utf8')) as Thresholds;
const least = (id: string): number => thresholds[id]?.min ?? NaN;
const list = (file: string): string[] =>
  readFileSync(`tests/data/${file}`, 'utf8').split('\n').filter(Boolean);
const serbia = WORLD_COUNTRIES.findIndex(({ code }) => code === 'RS');

describe('content', () => {
  it('has the size of plan section 8.1', () => {
    expect(WORLD_COUNTRIES.length).toBeGreaterThanOrEqual(least('world.countries.count'));
    const leagues = WORLD.countries.flatMap((country) => country.leagues);
    expect(leagues.length).toBeGreaterThanOrEqual(least('world.leagues.count'));
    expect(WORLD_CLUBS.length).toBeGreaterThanOrEqual(least('world.clubs.count'));
    expect(new Set(WORLD_COUNTRIES.map((each) => each.confederation)).size).toBe(6);
    const tiers = { A: [4, 18, 24, 12], B: [2, 12, 18, 28], C: [1, 10, 14, 80] } as const;
    for (const [tier, [levels, from, to, countries]] of Object.entries(tiers)) {
      const members = WORLD_COUNTRIES.flatMap((country, i) =>
        country.tier === tier ? [WORLD.countries[i]?.leagues ?? []] : [],
      );
      expect(members.length).toBeGreaterThanOrEqual(countries);
      for (const each of members) {
        expect(each).toHaveLength(levels);
        for (const clubs of each) {
          expect(clubs.length).toBeGreaterThanOrEqual(from);
          expect(clubs.length).toBeLessThanOrEqual(to);
        }
      }
    }
    expect(WORLD_COUNTRIES[serbia]?.tier).toBe('B');
    expect(SYMBOLS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(SYMBOLS.map(({ rows }) => rows.join())).size).toBe(SYMBOLS.length);
  });

  it('gives every club its own name, id and short name', () => {
    expect(new Set(WORLD_CLUBS.map(({ name }) => normalize(name))).size).toBe(WORLD_CLUBS.length);
    expect(new Set(WORLD_CLUBS.map(({ id }) => id)).size).toBe(WORLD_CLUBS.length);
    for (const { leagues } of WORLD.countries) {
      const shorts = leagues.flat().map((club) => WORLD_CLUBS[club]?.short);
      expect(new Set(shorts).size).toBe(shorts.length);
    }
    for (const { short, look } of WORLD_CLUBS) {
      expect(short).toMatch(/^[A-Z]{3}$/);
      expect(look.first).not.toBe(look.second);
    }
  });

  it('uses no name of a real club, competition, brand or famous player', () => {
    const clubs = new NameGuard(list('real-clubs.txt'));
    const others = new NameGuard(list('brands-and-competitions.txt').map(normalize));
    const found = [...WORLD_CLUBS, ...CLUBS].flatMap(({ name }) => {
      const real = clubs.match(name) ?? others.match(name);
      return real ? [`${name} ~ ${real}`] : [];
    });
    expect(found).toEqual([]);

    // The descriptions of competitions, in both languages and with every country.
    const names = (['en', 'sr'] as const).flatMap((language) => {
      const { messages } = languages[language];
      const parts = Object.entries(messages).flatMap(([key, text]) =>
        key.startsWith('competition.') ? [text] : [],
      );
      return parts.flatMap((part) => [
        part,
        ...WORLD_COUNTRIES.map(({ name }) => `${name[language]}, ${part}`),
      ]);
    });
    expect(names.length).toBeGreaterThan(500);
    expect(names.filter((name) => others.match(name))).toEqual([]);

    const famous = new Set(list('famous-players.txt'));
    for (const { first, last } of Object.values(PEOPLE)) {
      for (const surname of last) {
        expect(famous.has(normalize(surname)), surname).toBe(false);
        for (const given of first) {
          expect(famous.has(normalize(`${given} ${surname}`)), `${given} ${surname}`).toBe(false);
        }
      }
    }
  });

  it('finds real names behind accents, spaces and abbreviations', () => {
    const guard = new NameGuard(['partizan', 'realmadrid', 'crvenazvezda'].map(normalize));
    for (const name of [
      'FK Partizan',
      'Pártizan',
      'Real Madrid CF',
      'Crvéna  Zvezda',
      'Partisan',
    ]) {
      expect(guard.match(name), name).not.toBeNull();
    }
    expect(guard.match('Grom Niš')).toBeNull();
    // The quick way out never misses what a full comparison finds.
    const words = list('real-clubs.txt').filter((_, i) => i % 60 === 0);
    const quick = new NameGuard(words);
    for (const word of words) {
      const changed = `${word.slice(0, 2)}x${word.slice(3)}q`;
      expect(quick.match(changed), changed).not.toBeNull();
    }
    expect(within('kitten', 'sitting', 3)).toBe(true);
    expect(within('kitten', 'sitting', 2)).toBe(false);
  });
});

describe('leagues', () => {
  it('let everybody meet everybody equally often, at home and away', () => {
    for (let clubs = 10; clubs <= 24; clubs++) {
      const rounds = roundsOf(clubs);
      const met = new Map<string, number>();
      const home = Array.from({ length: clubs }, () => 0);
      const games = Array.from({ length: clubs }, () => 0);
      for (let round = 0; round < rounds; round++) {
        const busy = new Set<number>();
        for (const [h, a] of pairsOfRound(clubs, round)) {
          expect(busy.has(h) || busy.has(a) || h === a).toBe(false);
          busy.add(h).add(a);
          home[h] = (home[h] ?? 0) + 1;
          games[h] = (games[h] ?? 0) + 1;
          games[a] = (games[a] ?? 0) + 1;
          const pair = [h, a].sort((x, y) => x - y).join();
          met.set(pair, (met.get(pair) ?? 0) + 1);
        }
      }
      expect(new Set(met.values()).size, `${clubs} clubs`).toBe(1);
      expect(met.size).toBe((clubs * (clubs - 1)) / 2);
      expect(new Set(games).size).toBe(1);
      // At home as often as away, give or take what an odd number of meetings needs.
      const half = (games[0] ?? 0) / 2;
      for (const count of home) expect(Math.abs(count - half)).toBeLessThanOrEqual(clubs / 2);
    }
  });

  it('finish before the cup final, and nothing is played in the winter break', () => {
    for (const rounds of [18, 22, 26, 30, 34, 38, 42, 46]) {
      const phases = Array.from({ length: rounds }, (_, round) => phaseOfRound(round, rounds));
      expect(phases).toEqual([...phases].sort((a, b) => a - b));
      expect(Math.max(...phases)).toBeLessThanOrEqual(40);
      expect(phases.some((phase) => phase >= 21 && phase <= 23)).toBe(false);
      expect(Math.max(...phases.map((p) => phases.filter((q) => q === p).length))).toBeLessThan(3);
    }
    expect(phaseOfCupRound(5, 6)).toBe(39);
    expect(phaseOfCupRound(0, 6)).toBeGreaterThan(0);
  });

  it('quick results follow the formula like whole matches', () => {
    let [goals, draws, homeWins] = [0, 0, 0];
    const matches = 40_000;
    for (let i = 0; i < matches; i++) {
      const [h, a] = quickScore(60 + ((i * 7) % 15), 60 + ((i * 11) % 15), i);
      goals += h + a;
      if (h === a) draws++;
      if (h > a) homeWins++;
    }
    expect(goals / matches).toBeGreaterThan(2.65);
    expect(goals / matches).toBeLessThan(2.85);
    expect(draws / matches).toBeCloseTo(0.24, 1);
    expect(homeWins / matches).toBeCloseTo(0.45, 1);
  });
});

function checkTable(rows: readonly TableRow[]): void {
  const sum = (value: (row: TableRow) => number): number =>
    rows.reduce((total, row) => total + value(row), 0);
  expect(sum((row) => row.won)).toBe(sum((row) => row.lost));
  expect(sum((row) => row.scored)).toBe(sum((row) => row.conceded));
  expect(sum((row) => row.drawn) % 2).toBe(0);
  for (const row of rows) {
    expect(row.points).toBe(row.won * 3 + row.drawn);
    expect(row.played).toBe(row.won + row.drawn + row.lost);
  }
}

describe('the world', () => {
  it('plays many seasons without a fault', () => {
    const world = createWorld(WORLD, 11, 2026);
    const sizes = WORLD.countries.map(({ leagues }) => leagues.map((clubs) => clubs.length));
    const seasons = least('world.seasonsWithoutError.count');
    for (let year = 0; year < seasons; year++) {
      for (let week = 0; week < 52; week++) {
        if (week === 46) {
          // The end of the autumn seasons.
          for (const country of [0, serbia, 60, 100]) {
            const spring = world.country(country).calendarYear;
            world.state.leagues[country]?.forEach((clubs, level) => {
              const table = world.table(country, level);
              checkTable(table);
              if (!spring) {
                const { done, rounds } = world.progress(country, level);
                expect(done).toBe(rounds);
                const games = new Set(table.map(({ played }) => played));
                expect(games.size).toBe(1);
              }
              expect(table).toHaveLength(clubs.length);
            });
          }
        }
        world.advance();
      }
      const { leagues, strengths, honours } = world.state;
      expect(leagues.map((levels) => levels.map((clubs) => clubs.length))).toEqual(sizes);
      const all = leagues.flat(2);
      expect(new Set(all).size).toBe(WORLD_CLUBS.length);
      expect(all).toHaveLength(WORLD_CLUBS.length);
      expect(strengths.every((value) => value >= 14 && value <= 98)).toBe(true);
      const finished = honours.at(-2);
      expect(finished?.countries.every((each) => each !== null)).toBe(true);
      expect(finished?.continental).toHaveLength(6);
      const summer = (finished?.year ?? 0) + 1;
      expect(finished?.nations).toHaveLength(summer % 4 === 2 ? 1 : summer % 4 === 0 ? 6 : 0);
    }
    // Countries stay as strong as they are, and nobody wins all the time.
    const champions = WORLD.countries.map(({ leagues }, country) => {
      const clubs = leagues.flat();
      const mean = (values: readonly number[]): number =>
        clubs.reduce((sum, club) => sum + (values[club] ?? 0), 0) / clubs.length;
      expect(Math.abs(mean(world.state.strengths) - mean(WORLD.strengths))).toBeLessThan(2);
      const winners = world.state.honours.flatMap(({ countries }) => countries[country]?.[0] ?? []);
      return new Set(winners).size;
    });
    // One club may rule a small league for long, but not everywhere.
    expect(Math.min(...champions)).toBeGreaterThan(1);
    expect(champions.reduce((sum, count) => sum + count, 0) / champions.length).toBeGreaterThan(6);
    expect(JSON.stringify(world.state).length).toBeLessThan(400_000);
    expect(hashState(world.state)).toBe(golden.world);
  }, 60_000);

  it('moves the right clubs up and down', () => {
    const world = createWorld(WORLD, 3, 2026);
    while (world.state.week < 46) world.advance();
    const england = WORLD_COUNTRIES.findIndex(({ code }) => code === 'ENG');
    const { up, down, playoff } = world.movement(england, 0);
    const second = world.table(england, 1).map(({ club }) => club);
    const first = world.table(england, 0).map(({ club }) => club);
    expect(down).toEqual(first.slice(-3));
    expect(up.slice(0, 2)).toEqual(second.slice(0, 2));
    expect(second.slice(2, 6)).toContain(up[2]);
    expect(playoff).toHaveLength(3);
    expect(playoff[2]?.winner).toBe(up[2]);
    while (world.state.week !== 5) world.advance();
    for (const club of up) expect(world.homeOf(club)).toEqual({ country: england, level: 0 });
    for (const club of down) expect(world.homeOf(club)).toEqual({ country: england, level: 1 });
  });

  it('has cups and groups that fit together', () => {
    const world = createWorld(WORLD, 5, 2026);
    while (world.state.week < 47) world.advance();
    for (const country of [0, serbia, 110]) {
      const rounds = world.cup(country);
      if (!world.country(country).calendarYear) {
        expect(rounds).toHaveLength(world.cupRounds(country));
        expect(rounds.at(-1)).toHaveLength(1);
      }
      rounds.slice(1).forEach((ties, i) => {
        const before = new Set(rounds[i]?.map(({ winner }) => winner));
        const lost = new Set(
          rounds[i]?.flatMap(({ home, away, winner }) => (winner === home ? away : home)),
        );
        const playing = ties.flatMap(({ home, away }) => [home, away]);
        for (const club of playing) expect(lost.has(club)).toBe(false);
        if (i > 0) for (const club of playing) expect(before.has(club)).toBe(true);
      });
      for (const { score, penalties, home, winner } of rounds.flat()) {
        expect(penalties === null).toBe(score[0] !== score[1]);
        const [h, a] = penalties ?? score;
        expect(h).not.toBe(a);
        expect(winner === home).toBe(h > a);
      }
    }
    for (const confederation of CONFEDERATIONS) {
      const entrants = ([0, 1] as const).map((cup) => {
        const { tables, matches } = world.groups(confederation, cup);
        tables.forEach(checkTable);
        expect(matches.every((group) => group.length === 12)).toBe(true);
        expect(tables.every((table) => table.every(({ played }) => played === 6))).toBe(true);
        expect(world.knockouts(confederation, cup).at(-1)).toHaveLength(1);
        return tables.flat().map(({ club }) => club);
      });
      const all = entrants.flat();
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('gives the followed club all its matches and keeps the results that were played', () => {
    const world = createWorld(WORLD, 21, 2026);
    const club = world.state.leagues[serbia]?.[0]?.[0] ?? 0;
    world.state.club = club;
    const seen = new Map<string, number>();
    for (let week = 0; week < 46; week++) {
      for (const appointment of world.appointments()) {
        expect([appointment.home, appointment.away]).toContain(club);
        const { type } = appointment.competition;
        seen.set(type, (seen.get(type) ?? 0) + 1);
        // Always wins 7:0, which the calculation would never give.
        const home = appointment.home === club;
        world.record(appointment, home ? [7, 0] : [0, 7], appointment.knockout ? club : null);
        expect(world.appointments().some(({ key }) => key === appointment.key)).toBe(false);
      }
      world.advance();
    }
    const table = world.table(serbia, 0);
    checkTable(table);
    expect(table[0]).toMatchObject({ club, won: 30, scored: 210, conceded: 0 });
    expect(seen.get('league')).toBe(30);
    expect(seen.get('cup')).toBe(world.cupRounds(serbia));
    expect(world.cup(serbia).at(-1)?.[0]?.winner).toBe(club);
    // The champion plays in a continental cup in the next season.
    while (world.state.week !== 10) world.advance();
    expect(world.appointments().some(({ competition }) => competition.type === 'continental')).toBe(
      true,
    );
  });

  it('keeps its table when the person follows another club', () => {
    const world = createWorld(WORLD, 22, 2026);
    const [first = 0, second = 0] = world.state.leagues[serbia]?.[0] ?? [];
    world.state.club = first;
    while (world.state.week < 9) {
      for (const appointment of world.appointments()) world.record(appointment, [9, 9], null);
      world.advance();
    }
    const before = world.table(serbia, 0);
    world.state.club = second;
    expect(new World(WORLD, world.state).table(serbia, 0)).toEqual(before);
  });

  it('has squads that age and change slowly', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3000 }),
        fc.integer({ min: 2026, max: 2080 }),
        (club, year) => {
          const squad = squadOf(5, club, year, 66);
          const next = new Map(squadOf(5, club, year + 1, 66).map((person) => [person.id, person]));
          expect(squad).toHaveLength(18);
          expect(new Set(squad.map(({ number }) => number)).size).toBe(18);
          const eleven = squad.slice(0, 11).reduce((sum, { skill }) => sum + skill, 0) / 11;
          expect(eleven).toBeCloseTo(66, 0);
          let stayed = 0;
          for (const { id, age, first, last } of squad) {
            expect(age).toBeGreaterThanOrEqual(17);
            expect(age).toBeLessThanOrEqual(38);
            const later = next.get(id);
            if (!later) continue;
            stayed++;
            expect(later).toMatchObject({ age: age + 1, first, last });
          }
          expect(stayed).toBeGreaterThan(8);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('saves', () => {
  const save = (): SaveGame => {
    const world = createWorld(WORLD, 8, 2026);
    const person = { name: null, nation: 0, position: 'winger', foot: 'left' } as const;
    const career = createCareer(world, person, 12);
    for (let week = 0; week < 20; week++) world.advance();
    return { world: world.state, career, match: null };
  };

  it('continue with the same world as without saving', () => {
    const game = save();
    const loaded = readSave(writeSave(game, 1000));
    if (!loaded.ok) throw new Error(loaded.problem);
    expect(loaded.savedAt).toBe(1000);
    const [a, b] = [game.world, loaded.game.world].map(
      (state: WorldState) => new World(WORLD, state),
    );
    for (let week = 0; week < 60; week++) {
      a?.advance();
      b?.advance();
    }
    expect(hashState(b?.state)).toBe(hashState(a?.state));
  });

  it('answers damaged and newer files instead of failing', () => {
    const text = writeSave(save(), 1000);
    expect(readSave(text.slice(0, -40))).toEqual({ ok: false, problem: 'damaged' });
    expect(readSave(text.replace('"week":20', '"week":21'))).toEqual({
      ok: false,
      problem: 'damaged',
    });
    expect(readSave('')).toEqual({ ok: false, problem: 'damaged' });
    expect(readSave('null')).toEqual({ ok: false, problem: 'damaged' });
    expect(readSave(text.replace(`"saveVersion":${SAVE_VERSION}`, '"saveVersion":9'))).toEqual({
      ok: false,
      problem: 'newer',
    });
    fc.assert(fc.property(fc.string(), (junk) => !readSave(junk).ok));
  });

  it('brings old files up to date step by step', () => {
    const text = writeSave(save(), 5);
    const add = (name: string) => (game: unknown) => ({ ...(game as object), [name]: true });
    const now = SAVE_VERSION;
    const loaded = readSave(text, { [now]: add('one'), [now + 1]: add('two') }, now + 2);
    expect(loaded.ok && loaded.game).toMatchObject({ one: true, two: true, match: null });
    expect(readSave(text, {}, now + 1)).toEqual({ ok: false, problem: 'damaged' });
  });
});

describe('name packs', () => {
  const look = { first: 1, second: 2, pattern: 0, shape: 0, division: 0, symbol: 5 };

  it('come back as they were written', () => {
    const pack = {
      ...EMPTY_PACK,
      clubs: { 'RS-3': { name: 'Moj Klub', short: 'MOJ', look } },
      leagues: { 'RS/1': 'Moja liga' },
      players: { 'RS-3/10.144': 'Pera Ždralović' },
    };
    expect(readPack(writePack(pack))).toEqual({ ok: true, pack });
  });

  it('are refused completely when anything in them is wrong', () => {
    const problem = (change: object): string => {
      const result = readPack(JSON.stringify({ ...EMPTY_PACK, ...change }));
      return result.ok ? 'accepted' : result.problem;
    };
    expect(problem({})).toBe('accepted');
    expect(problem({ clubs: { 'RS-3': { name: '' } } })).toBe('wrongFormat');
    expect(problem({ clubs: { 'RS-3': { name: 'x'.repeat(41) } } })).toBe('wrongFormat');
    expect(problem({ clubs: { 'RS-3': { name: 'a\u0000b' } } })).toBe('wrongFormat');
    expect(problem({ clubs: { 'RS-3': { name: '<b>x</b>' } } })).toBe('wrongFormat');
    expect(problem({ clubs: { 'RS-3': { look: { ...look, symbol: 500 } } } })).toBe('wrongFormat');
    expect(problem({ clubs: { 'RS-3': { strength: 99 } } })).toBe('wrongFormat');
    expect(problem({ clubs: { 'XX-3': { name: 'X' } } })).toBe('unknownIds');
    expect(problem({ leagues: { 'RS/9': 'X' } })).toBe('unknownIds');
    expect(problem({ players: { 'RS-3/hack': 'X' } })).toBe('unknownIds');
    expect(problem({ version: 2 })).toBe('wrongFormat');
    expect(readPack('{')).toEqual({ ok: false, problem: 'notJson' });
    expect(readPack(' '.repeat(5_000_001))).toEqual({ ok: false, problem: 'tooLarge' });
    fc.assert(fc.property(fc.json(), (text) => !readPack(text).ok));
  });

  it('cannot smuggle in properties of every object', () => {
    const text = JSON.stringify(EMPTY_PACK).replace(
      '"clubs":{}',
      '"clubs":{"__proto__":{"name":"X"}}',
    );
    readPack(text);
    expect(({} as { name?: string }).name).toBeUndefined();
  });
});
