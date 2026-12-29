import { clamp } from '../dmath.ts';
import type { Attributes } from '../match/attributes.ts';
import { seedFromText, mixSeed, Rng } from '../rng.ts';
import type { Category, ItemData, LifeState, Owned } from './types.ts';

export type Catalogue = ReadonlyMap<string, ItemData>;

/** Limit of plan section 10.5 for everything that he wears together. */
export const MOST_BONUS = 8;
/** Boots on the wrong ground help only half as much. */
const WRONG_GROUND = 0.5;
/** Where nothing of his own is needed: the lodgings of the club. */
export const LODGINGS_SPACE = 3;
const MOST_COMFORT = 10;

/** What is paid at once, over how many weeks the rest, and what that costs. */
export const INSTALMENTS: Partial<
  Record<Category, { readonly down: number; readonly weeks: number; readonly dearer: number }>
> = {
  vehicles: { down: 0.2, weeks: 104, dearer: 1.08 },
  property: { down: 0.15, weeks: 260, dearer: 1.15 },
  businesses: { down: 0.3, weeks: 104, dearer: 1.1 },
};

/** Things of which only one is used at a time, and those of which one can have many. */
export const WORN: readonly Category[] = ['boots', 'gear', 'style', 'home'];

/** Share of the price that somebody pays for a used thing. */
const RESALE: Readonly<Record<Category, number>> = {
  boots: 0,
  gear: 0.2,
  style: 0.3,
  vehicles: 0.7,
  property: 0.95,
  home: 0.4,
  collectibles: 0.92,
  pets: 0,
  staff: 0,
  businesses: 0.75,
};
const MONTH = 4;
const FIRST_YEAR = 2026;

/** The value of a collection goes its own way, known from the seed and the date. */
export function collectionValue(item: ItemData, seed: number, week: number): number {
  const { price, trend = 3, spread = 10 } = item;
  const mark = seedFromText(item.id);
  let level = 0;
  // Slow waves of three lengths, so that nothing has to be saved from week to week.
  for (const [index, months] of [7, 17, 41].entries()) {
    const at = week / MONTH / months;
    const step = Math.floor(at);
    const swing = (k: number): number =>
      Rng.fromSeed(mixSeed(seed, mark, index, k)).normal(0, spread / 100);
    const share = at - step;
    level += swing(step) * (1 - share) + swing(step + 1) * share;
  }
  const years = Math.max(0, week / 52 - FIRST_YEAR);
  return Math.round(price * clamp(1 + (trend / 100) * years + level, 0.25, 4));
}

/** What he gets for it today. */
export function resaleOf(item: ItemData, owned: Owned, seed: number, now: number): number {
  const years = (now - owned.week) / 52;
  if (item.category === 'collectibles') {
    return Math.round(collectionValue(item, seed, now) * RESALE.collectibles);
  }
  const wear = item.category === 'vehicles' ? clamp(1 - years * 0.12, 0.2, 1) : 1;
  const care = item.category === 'businesses' ? 0.5 + (owned.care ?? 50) / 100 : 1;
  return Math.round(item.price * RESALE[item.category] * wear * Math.min(1.1, care));
}

export function ownedOf(life: LifeState, catalogue: Catalogue, category: Category): Owned[] {
  return life.owned.filter(({ id }) => catalogue.get(id)?.category === category);
}

/** The things he uses, without those that lie in the wardrobe. */
function inUse(life: LifeState, catalogue: Catalogue): ItemData[] {
  const worn = new Set(Object.values(life.worn));
  return life.owned.flatMap(({ id }) => {
    const item = catalogue.get(id);
    if (!item) return [];
    const needsPlace = WORN.includes(item.category) || item.category === 'property';
    return !needsPlace || worn.has(id) ? [item] : [];
  });
}

/** What boots and equipment add to his attributes. */
export function bonusOf(
  life: LifeState,
  catalogue: Catalogue,
  ground: 'dry' | 'wet',
): Partial<Attributes> {
  const sum: Partial<Record<keyof Attributes, number>> = {};
  for (const item of inUse(life, catalogue)) {
    const share = item.ground && item.ground !== ground ? WRONG_GROUND : 1;
    for (const [name, value] of Object.entries(item.attributes ?? {})) {
      const key = name as keyof Attributes;
      sum[key] = Math.min(MOST_BONUS, (sum[key] ?? 0) + value * share);
    }
  }
  return sum;
}

export interface Comfort {
  /** Energy per week. */
  readonly energy: number;
  readonly calm: number;
  readonly family: number;
  /** Share of the strain of a journey that is gone, 0-1. */
  readonly ease: number;
  /** Share of the injuries that do not happen, 0-1. */
  readonly safety: number;
  /** 0-100 */
  readonly style: number;
}

/** Everything that his things do for him together. */
export function comfortOf(life: LifeState, catalogue: Catalogue): Comfort {
  const used = inUse(life, catalogue);
  const sum = (key: 'energy' | 'calm' | 'family' | 'safety'): number =>
    used.reduce((all, item) => all + (item[key] ?? 0), 0);
  const clothes = used
    .filter(({ category }) => category === 'style')
    .reduce((all, item) => all + (item.style ?? 0), 0);
  const best = (category: Category): number =>
    Math.max(0, ...used.filter((item) => item.category === category).map((i) => i.style ?? 0));
  return {
    energy: Math.min(MOST_COMFORT, sum('energy')),
    calm: Math.min(4, sum('calm')),
    family: Math.min(10, sum('family')),
    ease: Math.max(0, ...used.map(({ ease }) => ease ?? 0)),
    safety: Math.min(0.45, sum('safety') / 100),
    style: clamp(clothes * 0.32 + best('vehicles') * 0.3 + best('property') * 0.3, 0, 100),
  };
}

export function spaceOf(life: LifeState, catalogue: Catalogue): number {
  const home = catalogue.get(life.worn['residence'] ?? '');
  return home?.space ?? LODGINGS_SPACE;
}

/** Furniture that stands in the place he lives in. */
export function furnitureOf(life: LifeState, catalogue: Catalogue): ItemData[] {
  return inUse(life, catalogue).filter(({ category }) => category === 'home');
}

/** Level of his employee for a job, 0 without one. */
export function staffLevel(life: LifeState, catalogue: Catalogue, kind: string): number {
  const levels = ownedOf(life, catalogue, 'staff').map(({ id }) => {
    const item = catalogue.get(id);
    return item?.kind === kind ? (item.level ?? 1) : 0;
  });
  return Math.max(0, ...levels);
}
