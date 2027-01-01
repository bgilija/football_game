import { parseEffects } from './effects.ts';
import type { Effects } from './types.ts';

/** Where he can go between two seasons, plan section 10.8. Each place has its own postcard. */
export const JOURNEYS = [
  ['paris', 'europe', 'city', 0.9, 160],
  ['rome', 'europe', 'city', 0.9, 150],
  ['london', 'europe', 'city', 1, 180],
  ['lisbon', 'europe', 'city', 0.8, 130],
  ['prague', 'europe', 'city', 0.6, 90],
  ['istanbul', 'europe', 'city', 0.6, 100],
  ['santorini', 'europe', 'sea', 1, 190],
  ['kotor', 'europe', 'sea', 0.4, 60],
  ['alps', 'europe', 'mountain', 0.7, 120],
  ['lapland', 'europe', 'nature', 1, 200],
  ['iceland', 'europe', 'nature', 1.1, 220],
  ['giza', 'africa', 'wonder', 1, 190],
  ['marrakesh', 'africa', 'city', 0.8, 140],
  ['serengeti', 'africa', 'nature', 1.8, 420],
  ['zanzibar', 'africa', 'sea', 1.4, 320],
  ['capetown', 'africa', 'city', 1.5, 340],
  ['petra', 'asia', 'wonder', 1.1, 230],
  ['dubai', 'asia', 'city', 1.6, 360],
  ['himalaya', 'asia', 'mountain', 1.6, 380],
  ['greatwall', 'asia', 'wonder', 1.5, 350],
  ['tokyo', 'asia', 'city', 1.8, 420],
  ['bali', 'asia', 'sea', 1.5, 350],
  ['maldives', 'asia', 'sea', 2.2, 600],
  ['newyork', 'america', 'city', 1.6, 380],
  ['canyon', 'america', 'nature', 1.6, 380],
  ['havana', 'america', 'city', 1.3, 300],
  ['rio', 'america', 'sea', 1.6, 380],
  ['machupicchu', 'america', 'wonder', 1.8, 430],
  ['patagonia', 'america', 'nature', 1.9, 460],
  ['sydney', 'oceania', 'city', 2, 520],
  ['newzealand', 'oceania', 'mountain', 2.1, 560],
] as const satisfies readonly (readonly [
  id: string,
  part: string,
  kind: string,
  share: number,
  least: number,
])[];
export type JourneyName = (typeof JOURNEYS)[number][0];
export type JourneyKind = (typeof JOURNEYS)[number][2];
export type WorldPart = (typeof JOURNEYS)[number][1];

export const COMPANIONS = ['alone', 'partner', 'family', 'mates'] as const;
export type Companion = (typeof COMPANIONS)[number];

export interface JourneyData {
  readonly id: JourneyName;
  readonly part: WorldPart;
  readonly kind: JourneyKind;
  /** Price for one, as a share of the weekly income, and the least in euros. */
  readonly share: number;
  readonly least: number;
}

export const JOURNEY_LIST: readonly JourneyData[] = JOURNEYS.map(
  ([id, part, kind, share, least]) => ({ id, part, kind, share, least }),
);

/** A card in the album. */
export interface Postcard {
  readonly id: JourneyName;
  /** Week, counted from the beginning of time. */
  readonly week: number;
  readonly with: Companion;
}

/** Actions of the week that a journey takes. */
export const JOURNEY_ACTIONS = 3;
/** Tiredness of a long season that stays there. */
export const JOURNEY_REST = 8;
/** Chance to meet somebody whom one does not meet every day. */
export const MEETING_CHANCE = 0.5;
/** Calm for the first card from a place. */
export const NEW_CARD = 1;

const KINDS: Readonly<Record<JourneyKind, string>> = {
  sea: 'energy+20 calm+3',
  mountain: 'energy+12 calm+4',
  nature: 'energy+10 calm+5',
  city: 'energy+6 calm+3 media+2',
  wonder: 'energy+5 calm+5 fans+1',
};

const WITH: Readonly<Record<Companion, { readonly effects: string; readonly price: number }>> = {
  alone: { effects: 'calm+2', price: 1 },
  partner: { effects: 'partner+10', price: 1.6 },
  family: { effects: 'family+10', price: 2.2 },
  mates: { effects: 'mates+9 energy-4', price: 1.3 },
};

export const priceWith = (companion: Companion): number => WITH[companion].price;

/** Everything that a journey does, both parts together. */
export function journeyEffects(kind: JourneyKind, companion: Companion): Effects {
  const sum: Effects = {};
  for (const part of [parseEffects(KINDS[kind]), parseEffects(WITH[companion].effects)]) {
    for (const [name, value] of Object.entries(part)) {
      const key = name as keyof Effects;
      sum[key] = (sum[key] ?? 0) + value;
    }
  }
  return sum;
}
