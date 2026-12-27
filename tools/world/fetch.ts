import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

/**
 * Downloads the public domain sources into `artifacts/sources`, which is not committed:
 * cities from Natural Earth, names of real clubs from openfootball, and famous players from
 * Wikidata. The last two are only used to keep real names out of the game.
 */
const FOLDER = 'artifacts/sources';
const RAW = 'https://raw.githubusercontent.com';
const AGENT = { 'user-agent': 'pixel-career-build/0.1' };

async function cached(
  name: string,
  url: string,
  headers: Record<string, string> = AGENT,
): Promise<string> {
  const file = `${FOLDER}/${name}`;
  if (existsSync(file)) return readFile(file, 'utf8');
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const text = await response.text();
  await writeFile(file, text);
  return text;
}

export interface Place {
  readonly name: string;
  readonly code: string;
  readonly population: number;
}

export async function places(): Promise<Place[]> {
  await mkdir(FOLDER, { recursive: true });
  const text = await cached(
    'places.geojson',
    `${RAW}/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson`,
  );
  const { features } = JSON.parse(text) as {
    features: { properties: { name: string; iso_a2: string; adm0_a3: string; pop_max: number } }[];
  };
  // Natural Earth marks a few countries only with three letters.
  const codes: Readonly<Record<string, string>> = { FRA: 'FR', NOR: 'NO' };
  return features.map(
    ({ properties: { name, iso_a2: code, adm0_a3: long, pop_max: population } }) => ({
      name,
      code: code.length === 2 && code !== '-9' ? code : (codes[long] ?? long),
      population,
    }),
  );
}

/** Names of real clubs with all their other spellings. */
export async function realClubs(): Promise<string[]> {
  await mkdir(FOLDER, { recursive: true });
  const tree = JSON.parse(
    await cached(
      'clubs-tree.json',
      'https://api.github.com/repos/openfootball/clubs/git/trees/master?recursive=1',
    ),
  ) as { tree: { path: string }[] };
  const files = tree.tree.map(({ path }) => path).filter((path) => /clubs.*\.txt$/.test(path));
  const names = new Set<string>();
  const queue = [...files];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let path = queue.shift(); path; path = queue.shift()) {
        const text = await cached(
          `club-${path.replaceAll('/', '_')}`,
          `${RAW}/openfootball/clubs/master/${encodeURI(path)}`,
        );
        for (const line of text.split('\n')) {
          const clean = line.replace(/#.*$/, '').trim();
          if (!clean || /^[=_]/.test(clean)) continue;
          for (const part of clean.split('|')) {
            const name = part
              .split(',')[0]
              ?.replace(/[‹›()[\]{}]/g, ' ')
              .trim();
            if (name && /\p{L}{2}/u.test(name)) names.add(name);
          }
        }
      }
    }),
  );
  return [...names].sort();
}

export async function famousPlayers(): Promise<string[]> {
  await mkdir(FOLDER, { recursive: true });
  const query = `SELECT ?p ?l ?s WHERE { ?p wdt:P106 wd:Q937857 ; wikibase:sitelinks ?s . FILTER(?s > 48)
    ?p rdfs:label ?l . FILTER(LANG(?l)="en") }`;
  const text = await cached(
    'players.csv',
    `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`,
    {
      ...AGENT,
      accept: 'text/csv',
    },
  );
  const names = text
    .split('\n')
    .slice(1)
    .map((line) => /^[^,]+,(.*),\d+\s*$/.exec(line)?.[1]?.replaceAll('"', ''));
  return [...new Set(names.filter((name): name is string => Boolean(name)))].sort();
}
