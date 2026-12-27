/**
 * All countries of the game. Names in both languages come from the language data of Node,
 * except for the parts of the United Kingdom and a few long names.
 */
export type Confederation =
  'europe' | 'southAmerica' | 'northAmerica' | 'africa' | 'asia' | 'oceania';
export type Tier = 'A' | 'B' | 'C';
/** Group of languages from which club and player names are built. */
export type Tongue =
  | 'english'
  | 'spanish'
  | 'portuguese'
  | 'french'
  | 'german'
  | 'italian'
  | 'dutch'
  | 'southSlavic'
  | 'westSlavic'
  | 'eastSlavic'
  | 'turkic'
  | 'nordic'
  | 'hungarian'
  | 'romanian'
  | 'greek'
  | 'baltic'
  | 'albanian'
  | 'arabic'
  | 'persian'
  | 'africanEnglish'
  | 'africanFrench'
  | 'japanese'
  | 'korean'
  | 'chinese'
  | 'southEastAsian'
  | 'southAsian'
  | 'caucasian'
  | 'pacific';

export interface CountryPlan {
  readonly code: string;
  readonly tier: Tier;
  readonly confederation: Confederation;
  readonly tongue: Tongue;
  /** Strength of the best league, 1-100. */
  readonly strength: number;
  /** Clubs in each league from the top. */
  readonly clubs: readonly number[];
  /** Seasons from spring to autumn instead of autumn to spring. */
  readonly calendarYear?: true;
  /** A play-off decides the last place for promotion. */
  readonly playoff?: true;
}

type Row = readonly [code: string, tongue: Tongue, strength: number, clubs: string, flags?: string];

const TABLE: Readonly<Record<Tier, Readonly<Partial<Record<Confederation, readonly Row[]>>>>> = {
  A: {
    europe: [
      ['ENG', 'english', 84, '20 24 24 24', 'p'],
      ['ES', 'spanish', 82, '20 22 20 18', 'p'],
      ['IT', 'italian', 81, '20 20 20 18', 'p'],
      ['DE', 'german', 81, '18 18 20 18', 'p'],
      ['FR', 'french', 78, '18 18 18 18', 'p'],
      ['PT', 'portuguese', 75, '18 18 18 18'],
      ['NL', 'dutch', 74, '18 20 18 18', 'p'],
      ['TR', 'turkic', 71, '19 20 18 18', 'p'],
    ],
    southAmerica: [
      ['BR', 'portuguese', 76, '20 20 20 20', 'c'],
      ['AR', 'spanish', 74, '24 22 20 18', 'cp'],
    ],
    northAmerica: [
      ['MX', 'spanish', 70, '18 18 18 18', 'p'],
      ['US', 'english', 68, '24 24 20 18', 'cp'],
    ],
  },
  B: {
    europe: [
      ['BE', 'french', 71, '16 16', 'p'],
      ['SCO', 'english', 67, '12 12', 'p'],
      ['RS', 'southSlavic', 65, '16 16'],
      ['HR', 'southSlavic', 66, '12 12'],
      ['CH', 'german', 67, '12 12', 'p'],
      ['AT', 'german', 67, '12 16'],
      ['DK', 'nordic', 67, '12 12'],
      ['SE', 'nordic', 64, '16 16', 'cp'],
      ['NO', 'nordic', 64, '16 16', 'cp'],
      ['PL', 'westSlavic', 66, '18 18', 'p'],
      ['CZ', 'westSlavic', 66, '16 16', 'p'],
      ['GR', 'greek', 67, '14 16'],
      ['UA', 'eastSlavic', 66, '16 16', 'p'],
      ['RU', 'eastSlavic', 68, '16 18', 'p'],
      ['RO', 'romanian', 63, '16 18', 'p'],
    ],
    southAmerica: [
      ['CO', 'spanish', 67, '18 16', 'c'],
      ['CL', 'spanish', 65, '16 16', 'cp'],
      ['UY', 'spanish', 66, '16 14', 'cp'],
      ['EC', 'spanish', 65, '16 12', 'c'],
    ],
    asia: [
      ['JP', 'japanese', 67, '18 18', 'cp'],
      ['KR', 'korean', 66, '12 14', 'cp'],
      ['SA', 'arabic', 69, '18 18', 'p'],
      ['CN', 'chinese', 60, '16 16', 'c'],
      ['AU', 'english', 61, '12 12', 'p'],
    ],
    africa: [
      ['EG', 'arabic', 64, '18 16'],
      ['MA', 'arabic', 64, '16 16'],
      ['ZA', 'africanEnglish', 61, '16 16', 'p'],
      ['NG', 'africanEnglish', 59, '18 16'],
    ],
  },
  C: {
    europe: [
      ['HU', 'hungarian', 62, '12'],
      ['BG', 'southSlavic', 61, '14'],
      ['SK', 'westSlavic', 61, '12'],
      ['SI', 'southSlavic', 60, '10'],
      ['BA', 'southSlavic', 59, '12'],
      ['ME', 'southSlavic', 55, '10'],
      ['MK', 'southSlavic', 55, '12'],
      ['AL', 'albanian', 56, '10'],
      ['CY', 'greek', 61, '14'],
      ['IL', 'arabic', 62, '14'],
      ['IE', 'english', 57, '10', 'c'],
      ['WAL', 'english', 50, '12'],
      ['NIR', 'english', 51, '12'],
      ['IS', 'nordic', 55, '12', 'c'],
      ['FI', 'nordic', 57, '12', 'c'],
      ['EE', 'baltic', 51, '10', 'c'],
      ['LV', 'baltic', 52, '10', 'c'],
      ['LT', 'baltic', 51, '10', 'c'],
      ['BY', 'eastSlavic', 56, '14', 'c'],
      ['MD', 'romanian', 54, '10'],
      ['GE', 'caucasian', 57, '10', 'c'],
      ['AM', 'caucasian', 55, '10'],
      ['AZ', 'turkic', 59, '10'],
      ['KZ', 'turkic', 57, '14', 'c'],
      ['LU', 'french', 52, '14'],
      ['MT', 'english', 49, '12'],
    ],
    southAmerica: [
      ['PY', 'spanish', 65, '12', 'c'],
      ['PE', 'spanish', 62, '14', 'c'],
      ['BO', 'spanish', 58, '14', 'c'],
      ['VE', 'spanish', 60, '14', 'c'],
    ],
    northAmerica: [
      ['CR', 'spanish', 61, '12'],
      ['HN', 'spanish', 57, '10'],
      ['GT', 'spanish', 56, '12'],
      ['SV', 'spanish', 54, '12'],
      ['PA', 'spanish', 56, '12', 'c'],
      ['NI', 'spanish', 48, '10'],
      ['CA', 'english', 58, '10', 'c'],
      ['JM', 'english', 53, '12'],
      ['TT', 'english', 50, '12'],
      ['HT', 'french', 50, '10'],
      ['DO', 'spanish', 47, '10'],
      ['CU', 'spanish', 46, '10', 'c'],
    ],
    asia: [
      ['IR', 'persian', 63, '14'],
      ['QA', 'arabic', 62, '12'],
      ['AE', 'arabic', 62, '14'],
      ['IQ', 'arabic', 58, '14'],
      ['UZ', 'turkic', 60, '14', 'c'],
      ['JO', 'arabic', 56, '12'],
      ['BH', 'arabic', 54, '12'],
      ['KW', 'arabic', 54, '10'],
      ['OM', 'arabic', 54, '14'],
      ['LB', 'arabic', 52, '12'],
      ['SY', 'arabic', 53, '12'],
      ['TH', 'southEastAsian', 58, '14'],
      ['VN', 'southEastAsian', 56, '14'],
      ['MY', 'southEastAsian', 56, '13'],
      ['ID', 'southEastAsian', 55, '14'],
      ['PH', 'southEastAsian', 47, '10'],
      ['SG', 'southEastAsian', 48, '10'],
      ['IN', 'southAsian', 53, '13'],
      ['BD', 'southAsian', 46, '10'],
      ['TJ', 'persian', 52, '10', 'c'],
      ['KG', 'turkic', 49, '10', 'c'],
      ['TM', 'turkic', 48, '10', 'c'],
      ['HK', 'chinese', 49, '10'],
      ['KH', 'southEastAsian', 46, '10'],
    ],
    africa: [
      ['TN', 'arabic', 62, '14'],
      ['DZ', 'arabic', 62, '14'],
      ['LY', 'arabic', 53, '14'],
      ['SD', 'arabic', 53, '12'],
      ['GH', 'africanEnglish', 57, '14'],
      ['CI', 'africanFrench', 58, '14'],
      ['SN', 'africanFrench', 57, '14'],
      ['CM', 'africanFrench', 57, '14'],
      ['CD', 'africanFrench', 57, '14'],
      ['ML', 'africanFrench', 55, '14'],
      ['BF', 'africanFrench', 53, '14'],
      ['GN', 'africanFrench', 53, '12'],
      ['BJ', 'africanFrench', 50, '12'],
      ['TG', 'africanFrench', 49, '12'],
      ['GA', 'africanFrench', 50, '12'],
      ['CG', 'africanFrench', 51, '12'],
      ['AO', 'portuguese', 56, '14'],
      ['MZ', 'portuguese', 51, '12', 'c'],
      ['CV', 'portuguese', 48, '10'],
      ['ZM', 'africanEnglish', 56, '14'],
      ['ZW', 'africanEnglish', 52, '14', 'c'],
      ['TZ', 'africanEnglish', 56, '14'],
      ['KE', 'africanEnglish', 52, '14'],
      ['UG', 'africanEnglish', 52, '14'],
      ['ET', 'africanEnglish', 50, '14'],
      ['RW', 'africanFrench', 49, '12'],
      ['BW', 'africanEnglish', 49, '12'],
      ['NA', 'africanEnglish', 47, '12'],
      ['MW', 'africanEnglish', 47, '12', 'c'],
      ['MG', 'africanFrench', 47, '12'],
    ],
    oceania: [
      ['NZ', 'english', 52, '10', 'c'],
      ['FJ', 'pacific', 42, '10', 'c'],
      ['PG', 'pacific', 41, '10', 'c'],
      ['SB', 'pacific', 40, '10', 'c'],
      ['VU', 'pacific', 38, '10', 'c'],
      ['NC', 'french', 41, '10', 'c'],
      ['PF', 'french', 40, '10'],
    ],
  },
};

export const COUNTRIES: readonly CountryPlan[] = (['A', 'B', 'C'] as const).flatMap((tier) =>
  Object.entries(TABLE[tier]).flatMap(([confederation, rows]) =>
    rows.map(([code, tongue, strength, clubs, flags = '']) => ({
      code,
      tier,
      confederation: confederation as Confederation,
      tongue,
      strength,
      clubs: clubs.split(' ').map(Number),
      ...(flags.includes('c') ? { calendarYear: true as const } : {}),
      ...(flags.includes('p') ? { playoff: true as const } : {}),
    })),
  ),
);

const PARTS: Readonly<Record<string, readonly [string, string]>> = {
  ENG: ['England', 'Engleska'],
  SCO: ['Scotland', 'Škotska'],
  WAL: ['Wales', 'Vels'],
  NIR: ['Northern Ireland', 'Severna Irska'],
  HK: ['Hong Kong', 'Hongkong'],
  CI: ['Ivory Coast', 'Obala Slonovače'],
  CD: ['DR Congo', 'DR Kongo'],
  CG: ['Congo', 'Kongo'],
  US: ['United States', 'Sjedinjene Države'],
  AE: ['Emirates', 'Emirati'],
  TR: ['Turkey', 'Turska'],
};

const english = new Intl.DisplayNames('en', { type: 'region' });
const serbian = new Intl.DisplayNames('sr-Latn', { type: 'region' });

export function countryNames(code: string): readonly [en: string, sr: string] {
  return PARTS[code] ?? [english.of(code) ?? code, serbian.of(code) ?? code];
}
