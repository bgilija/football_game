import {
  parseCondition,
  parseEffects,
  type Attributes,
  type Category,
  type ChoiceData,
  type ContactRole,
  type EventData,
  type ItemData,
  type LifeData,
  type SponsorField,
  type StoryData,
} from '@pk/core';
import boots from './life/boots.json' with { type: 'json' };
import businesses from './life/businesses.json' with { type: 'json' };
import collectibles from './life/collectibles.json' with { type: 'json' };
import { EVENT_SOURCES, type EventSource } from './life/events.ts';
import gear from './life/gear.json' with { type: 'json' };
import home from './life/home.json' with { type: 'json' };
import pets from './life/pets.json' with { type: 'json' };
import property from './life/property.json' with { type: 'json' };
import sponsors from './life/sponsors.json' with { type: 'json' };
import staff from './life/staff.json' with { type: 'json' };
import stories from './life/stories.json' with { type: 'json' };
import style from './life/style.json' with { type: 'json' };
import vehicles from './life/vehicles.json' with { type: 'json' };
import women from './life/women.json' with { type: 'json' };

/** English and Serbian. */
export type Words = readonly [en: string, sr: string];

export interface ItemInfo {
  readonly name: Words;
  readonly color: string;
}

export interface SponsorInfo {
  readonly name: string;
  readonly field: SponsorField;
  readonly rank: number;
  readonly colors: readonly [string, string];
}

export interface EventWords {
  readonly title: Words;
  readonly text: Words;
  readonly theme: string;
  readonly choices: readonly {
    readonly label: Words;
    readonly result: Words;
    readonly bad: Words;
  }[];
}

const items: ItemData[] = [];
const itemInfo = new Map<string, ItemInfo>();

function add(item: ItemData, en: string, sr: string, color = 'grey'): void {
  if (itemInfo.has(item.id)) throw new Error(`two items ${item.id}`);
  items.push(item);
  itemInfo.set(item.id, { name: [en, sr], color });
}

/** Reads "pace+1 stamina+0.5". */
function numbers(text: string): Record<string, number> {
  return Object.fromEntries(
    text
      .split(' ')
      .filter(Boolean)
      .map((word) => {
        const [name = '', value] = word.split('+');
        return [name, Number(value)];
      }),
  );
}

const attributes = (text: string): Partial<Attributes> => numbers(text);
/** Optional fields are left out when they do nothing. */
const fame = (value: number): { fame?: number } => (value > 0 ? { fame: value } : {});

type Row<T extends readonly unknown[]> = readonly T[];

for (const [
  id,
  name,
  brand,
  price,
  ground,
  matches,
  bonus,
  color,
  known,
] of boots as unknown as Row<
  [string, string, string, number, 'dry' | 'wet', number, string, string, number]
>) {
  const item = { id, category: 'boots', kind: 'boots', brand, price, ground, matches } as const;
  add({ ...item, attributes: attributes(bonus), ...fame(known) }, name, name, color);
}
for (const [id, kind, en, sr, price, bonus, safety, color] of gear as unknown as Row<
  [string, string, string, string, number, string, number, string]
>) {
  add({ id, category: 'gear', kind, price, attributes: attributes(bonus), safety }, en, sr, color);
}
for (const [id, kind, en, sr, price, points, color, known] of style as unknown as Row<
  [string, string, string, string, number, number, string, number]
>) {
  add({ id, category: 'style', kind, price, style: points, ...fame(known) }, en, sr, color);
}
for (const [id, kind, en, sr, price, points, upkeep, ease, color] of vehicles as unknown as Row<
  [string, string, string, string, number, number, number, number, string]
>) {
  add({ id, category: 'vehicles', kind, price, style: points, upkeep, ease }, en, sr, color);
}
for (const [
  id,
  kind,
  en,
  sr,
  price,
  points,
  upkeep,
  energy,
  calm,
  space,
] of property as unknown as Row<
  [string, string, string, string, number, number, number, number, number, number]
>) {
  const item = { id, category: 'property', kind, price, style: points, upkeep } as const;
  add({ ...item, energy, calm, space }, en, sr);
}
for (const [id, kind, en, sr, price, color, effects] of home as unknown as Row<
  [string, string, string, string, number, string, string]
>) {
  add({ id, category: 'home', kind, price, ...numbers(effects) }, en, sr, color);
}
for (const [id, kind, en, sr, price, trend, spread] of collectibles as unknown as Row<
  [string, string, string, string, number, number, number]
>) {
  add({ id, category: 'collectibles', kind, price, trend, spread }, en, sr);
}
for (const [id, kind, en, sr, price, upkeep, family, calm, color] of pets as unknown as Row<
  [string, string, string, string, number, number, number, number, string]
>) {
  add({ id, category: 'pets', kind, price, upkeep, family, calm }, en, sr, color);
}

/** What every kind of employee does at the levels 1 to 3. */
const SKILLS: Readonly<Record<string, readonly Partial<ItemData>[]>> = {
  physio: [
    { energy: 1.5, safety: 6 },
    { energy: 3, safety: 12 },
    { energy: 4.5, safety: 18 },
  ],
  cook: [{ energy: 1.5 }, { energy: 3 }, { energy: 4.5 }],
  trainer: [{}, {}, {}],
  adviser: [{}, {}, {}],
  driver: [{ ease: 0.3 }, { ease: 0.5 }, { ease: 0.7 }],
  psychologist: [{ calm: 0.8 }, { calm: 1.6 }, { calm: 2.6 }],
};

for (const [id, kind, level, en, sr, price] of staff as unknown as Row<
  [string, string, number, string, string, number]
>) {
  add({ id, category: 'staff', kind, level, price, ...SKILLS[kind]?.[level - 1] }, en, sr);
}
for (const [id, kind, en, sr, price, earns, risk] of businesses as unknown as Row<
  [string, string, string, string, number, number, number]
>) {
  add({ id, category: 'businesses', kind, price, yield: earns, risk }, en, sr);
}

const sponsorInfo = new Map<string, SponsorInfo>(
  (sponsors as unknown as Row<[string, string, SponsorField, number, string, string]>).map(
    ([id, name, field, rank, first, second]) => [
      id,
      { name, field, rank, colors: [first, second] },
    ],
  ),
);

const eventWords = new Map<string, EventWords>();

function readChoice([, , effects, , , more = {}]: EventSource['c'][number]): ChoiceData {
  const next = (event: string | undefined): ChoiceData['next'] =>
    event === undefined ? undefined : { event, weeks: more.in ?? 1 };
  const [good, bad] = [next(more.next), next(more.badNext)];
  return {
    effects: parseEffects(effects),
    ...(more.mem === undefined ? {} : { memory: more.mem }),
    ...(more.flag === undefined ? {} : { flag: more.flag }),
    ...(good === undefined ? {} : { next: good }),
    ...(more.chance === undefined
      ? {}
      : {
          chance: more.chance,
          ...(more.on === undefined ? {} : { on: more.on as NonNullable<ChoiceData['on']> }),
          bad: {
            effects: parseEffects(more.bad ?? ''),
            ...(more.badFlag === undefined ? {} : { flag: more.badFlag }),
            ...(bad === undefined ? {} : { next: bad }),
          },
        }),
  };
}

const events: EventData[] = EVENT_SOURCES.flatMap(({ theme, list }) =>
  list.map((source) => {
    const { id, who, needs = '', w = 1, pause = 40, step = false, t, x, c } = source;
    if (eventWords.has(id)) throw new Error(`two events ${id}`);
    eventWords.set(id, {
      title: t,
      text: x,
      theme,
      choices: c.map(([en, sr, , resultEn, resultSr, more]) => ({
        label: [en, sr],
        result: [resultEn, resultSr],
        bad: more?.badText ?? [resultEn, resultSr],
      })),
    });
    return {
      id,
      who: who as ContactRole | null,
      needs: needs.split(' ').filter(Boolean).map(parseCondition),
      weight: w,
      pause,
      step,
      choices: c.map(readChoice),
    };
  }),
);

const storyWords = new Map<string, Words>();
const counts = new Map<string, number>();
const storyData: StoryData[] = (
  stories as unknown as Row<[string, 'H' | 'F', '' | 'kind' | 'harsh', string, string]>
).map(([on, kind, tone, en, sr]) => {
  const number = (counts.get(on) ?? 0) + 1;
  counts.set(on, number);
  const id = `${on} ${number}`;
  storyWords.set(id, [en, sr]);
  return { id, on, fan: kind === 'F', tone: tone === '' ? null : tone };
});

/** Everything of life that the simulation needs. */
export const LIFE: LifeData = {
  events,
  items,
  sponsors: [...sponsorInfo].map(([id, { field, rank }]) => ({ id, field, rank })),
  stories: storyData,
};

/** Given names of women by group of languages. */
export const WOMEN: Readonly<Record<string, readonly string[]>> = women;

export const ITEM_INFO: ReadonlyMap<string, ItemInfo> = itemInfo;
export const SPONSOR_INFO: ReadonlyMap<string, SponsorInfo> = sponsorInfo;
export const EVENT_WORDS: ReadonlyMap<string, EventWords> = eventWords;
export const STORY_WORDS: ReadonlyMap<string, Words> = storyWords;

export const itemsOf = (category: Category): readonly ItemData[] =>
  items.filter((item) => item.category === category);
