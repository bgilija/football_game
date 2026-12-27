import { mkdir, writeFile } from 'node:fs/promises';
import { COLORS, DIVISIONS, PATTERNS, SHAPES, SYMBOLS } from '@pk/content';
import { Rng, seedFromText } from '@pk/core';
import { citiesOf } from './cities.ts';
import { COUNTRIES, countryNames, type CountryPlan } from './countries.ts';
import { famousPlayers, places, realClubs, type Place } from './fetch.ts';
import { NameGuard, normalize } from './names.ts';
import { CLUB_WORDS, PEOPLE, split } from './words.ts';

/** Makes the committed world once: `npm run world`. The same sources give the same world. */
const SEED = 'pixel world 1';
/** Strength lost with every step down, for each level of a country. */
const STEP = 8;
const SPREAD = 13;

/** Letters that the pixel font has. Others lose their accents. */
function writable(name: string): string {
  return [...name.replace(/[‘’ʻʼ`]/g, '’')]
    .map((letter) =>
      /[\x20-\u017f’ȘșȚț]/u.test(letter) ? letter : letter.normalize('NFD').replace(/\p{M}/gu, ''),
    )
    .join('')
    .normalize('NFC');
}

function cityNames(plan: CountryPlan, all: readonly Place[]): string[] {
  const own = citiesOf(plan.code);
  const found =
    own ??
    all
      .filter(({ code }) => code === plan.code)
      .sort((a, b) => b.population - a.population || (a.name < b.name ? -1 : 1))
      .map(({ name }) => name.replace(/\s*\(.*\)/, ''));
  // Short names only: a club has one more word and must fit on a phone.
  return [...new Set(found.map(writable))].filter((name) => name.length <= 17);
}

/** How many clubs come from each city: more from the largest, one from most. */
function shareClubs(cities: number, clubs: number): number[] {
  const share = Array.from({ length: cities }, () => 0);
  const most = (rank: number, round: number): number =>
    (rank === 0 ? Math.min(7, 2 + Math.round(clubs / 14)) : rank < 3 ? 3 : rank < 9 ? 2 : 1) +
    round;
  let left = clubs;
  for (let round = 0; left > 0; round++) {
    for (let rank = 0; rank < cities && left > 0; rank++) {
      while ((share[rank] ?? 0) < most(rank, round) && left > 0) {
        share[rank] = (share[rank] ?? 0) + 1;
        left--;
      }
    }
  }
  return share;
}

function shorten(city: string, word: string, used: Set<string>): string {
  const letters = (text: string): string =>
    normalize(text)
      .replace(/[^a-z]/g, '')
      .toUpperCase();
  const [c, w] = [letters(city), letters(word)];
  const options = [c.slice(0, 3), c.slice(0, 2) + w.slice(0, 1), c.slice(0, 1) + w.slice(0, 2)];
  for (let i = 1; i < c.length; i++) options.push(c.slice(0, 1) + c.charAt(i) + w.slice(0, 1));
  for (let i = 0; i < 26; i++) options.push(c.slice(0, 2) + String.fromCharCode(65 + i));
  const free = options.find((option) => option.length === 3 && !used.has(option)) ?? c.slice(0, 3);
  used.add(free);
  return free;
}

type ClubRow = (string | number)[];

const [allPlaces, clubs, players] = await Promise.all([places(), realClubs(), famousPlayers()]);
const realNames = [...new Set(clubs.map(normalize))].filter((name) => name.length > 3).sort();
const guard = new NameGuard(realNames);
const taken = new Set<string>();
let refused = 0;

const countries = COUNTRIES.map((plan) => {
  const rng = Rng.fromSeed(seedFromText(`${SEED} ${plan.code}`));
  const cities = cityNames(plan, allPlaces);
  const total = plan.clubs.reduce((sum, count) => sum + count, 0);
  const { before, words } = CLUB_WORDS[plan.tongue];
  const dictionary = split(words);
  const shorts = new Set<string>();
  const made: { size: number; row: ClubRow }[] = [];
  let bag: string[] = [];
  shareClubs(cities.length, total).forEach((count, rank) => {
    const city = cities[rank] ?? '';
    for (let i = 0; i < count; i++) {
      let name: string;
      let word: string;
      for (let attempt = 0; ; attempt++) {
        if (attempt > 200) throw new Error(`no free name in ${city}`);
        if (bag.length === 0) bag = rng.shuffle(dictionary);
        word = bag.pop() ?? '';
        name = before ? `${word} ${city}` : `${city} ${word}`;
        if (taken.has(normalize(name)) || guard.match(name)) {
          refused++;
          continue;
        }
        break;
      }
      taken.add(normalize(name));
      const [first, second] = rng.shuffle(
        Array.from({ length: COLORS.length }, (_, color) => color),
      );
      const founded = Math.round(1950 - Math.abs(rng.normal(0, 28)) + rng.range(-5, 45));
      // Larger cities tend to have stronger clubs, with many exceptions.
      const size = -rank / cities.length - i * 0.18 + rng.normal(0, 0.22);
      made.push({
        size,
        row: [
          name,
          shorten(city, word, shorts),
          city,
          first ?? 0,
          second ?? 1,
          rng.int(0, PATTERNS - 1),
          rng.int(0, SHAPES - 1),
          rng.int(0, DIVISIONS - 1),
          rng.int(0, SYMBOLS.length - 1),
          founded,
        ],
      });
    }
  });
  made.sort((a, b) => b.size - a.size);
  let next = 0;
  const leagues = plan.clubs.map((count, level) =>
    made.slice(next, (next += count)).map(({ row }, place) => {
      const average = plan.strength - level * STEP;
      const strength = average + SPREAD * (0.5 - place / (count - 1)) + rng.normal(0, 1.2);
      return [...row, Math.round(Math.max(20, strength) * 10) / 10];
    }),
  );
  const [en, sr] = countryNames(plan.code);
  const { code, tier, confederation, tongue, strength, calendarYear, playoff } = plan;
  return { code, en, sr, tier, confederation, tongue, strength, calendarYear, playoff, leagues };
});

/** Given names and surnames that never make a famous player. */
const famous = new Set(players.map(normalize));
const people = Object.fromEntries(
  Object.entries(PEOPLE).map(([tongue, { first, last }]) => {
    const [given, family] = [split(first), split(last)];
    const safe = family.filter((surname) => {
      if (famous.has(normalize(surname))) return false;
      return !given.some((name) => famous.has(normalize(`${name} ${surname}`)));
    });
    return [tongue, { first: given.map(writable), last: safe.map(writable) }];
  }),
);

await mkdir('tests/data', { recursive: true });
await writeFile('packages/content/src/world.json', `${JSON.stringify({ countries, people })}\n`);
await writeFile('tests/data/real-clubs.txt', `${realNames.join('\n')}\n`);
await writeFile(
  'tests/data/famous-players.txt',
  `${[...famous]
    .filter((name) => name.length > 3)
    .sort()
    .join('\n')}\n`,
);
const count = countries.reduce((sum, { leagues }) => sum + leagues.flat().length, 0);
console.log(`${countries.length} countries, ${count} clubs, ${refused} names refused`);
for (const [tongue, { last }] of Object.entries(people)) {
  const all = split(PEOPLE[tongue as keyof typeof PEOPLE].last).length;
  if (last.length < all) console.log(`${tongue}: ${all - last.length} surnames left out`);
}
