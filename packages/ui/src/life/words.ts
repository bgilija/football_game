import { EVENT_WORDS, ITEM_INFO, STORY_WORDS } from '@pk/content/life';
import {
  RELATIONS,
  type Career,
  type ChoiceData,
  type Contact,
  type Effects,
  type ItemData,
  type Memory,
  type Story,
} from '@pk/core';
import { faceOf, MY_FACE, paintOf, type Face, type HairShape, type Outfit } from '@pk/game/people';
import { money } from '../career/words.ts';
import { decimal, format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';

/** How much an effect matters to somebody who reads a hint. */
const WEIGHT: Partial<Record<keyof Effects, number>> = {
  money: 12,
  fame: 5,
  energy: 0.7,
  calm: 1.5,
};

export interface Change {
  readonly key: MessageKey;
  readonly up: boolean;
}

/** What a choice does, in words and never in numbers. The strongest effects come first. */
export function changesOf(effects: Effects, most = 9): Change[] {
  return (Object.entries(effects) as [keyof Effects, number][])
    .map(([name, value]) => ({ name, value, size: Math.abs(value) * (WEIGHT[name] ?? 1) }))
    .filter(({ size }) => size >= 1)
    .sort((a, b) => b.size - a.size)
    .slice(0, most)
    .map(({ name, value }) => ({
      key: `effect.${name}.${value > 0 ? 'up' : 'down'}`,
      up: value > 0,
    }));
}

const RESULTS: Readonly<Record<'energy' | 'fame' | 'calm' | 'money', MessageKey>> = {
  energy: 'player.energy',
  fame: 'life.fame',
  calm: 'life.mood',
  money: 'life.money',
};

/** What a choice has changed, once it is made. */
export function resultsOf(effects: Effects): Change[] {
  return changesOf(effects).map(({ key, up }) => {
    const name = key.split('.')[1] ?? '';
    const own = Object.hasOwn(RESULTS, name) ? RESULTS[name as keyof typeof RESULTS] : null;
    return { key: own ?? (`relation.${name}` as MessageKey), up };
  });
}

/** What something in the city does. There is nothing to guess about it. */
export const effectWords = (language: Language, effects: Effects): string =>
  changesOf(effects, 3)
    .map(({ key }) => translate(language, key))
    .join(' · ');

/** The order of the words says nothing about good or bad. */
const CONCERNS = [...RELATIONS, 'fame', 'calm', 'energy', 'money'] as const;

/**
 * Whom and what a choice is about, but not whether they will like it. Only the price is told
 * beforehand, and that nobody knows how a risky choice ends.
 */
export function hintOf(language: Language, { effects, chance, bad }: ChoiceData): string {
  const size = (name: keyof Effects, value = 0): number => Math.abs(value) * (WEIGHT[name] ?? 1);
  const words = CONCERNS.filter(
    (name) =>
      name !== 'money' && Math.max(size(name, effects[name]), size(name, bad?.effects[name])) >= 1,
  ).map((name) => translate(language, concernKey(name)).toLocaleLowerCase(language));
  if (Math.min(effects.money ?? 0, bad?.effects.money ?? 0) < 0) {
    words.push(translate(language, 'effect.money.down'));
  } else if (effects.money) words.push(translate(language, 'effect.money.up'));
  if (words.length === 0) words.push(translate(language, 'effect.none'));
  if (chance !== undefined) words.push(translate(language, 'effect.risky'));
  return words.join(' · ');
}

const concernKey = (name: (typeof CONCERNS)[number]): MessageKey =>
  Object.hasOwn(RESULTS, name)
    ? RESULTS[name as keyof typeof RESULTS]
    : (`relation.${name}` as MessageKey);

/** Puts names into a text of the content. */
export function fill(text: string, values: Readonly<Record<string, string>>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
}

/** What somebody remembers: an answer to an event, or something from the pitch. */
export function memoryWords(names: Names, { id }: Memory, who: string): string {
  const [event = '', choice] = id.split(':');
  const words = EVENT_WORDS.get(event);
  if (!words) {
    const known = ['greatMatch', 'redCard', 'wantedAway', 'helped'] as const;
    const key = known.find((each) => each === event) ?? 'greatMatch';
    return translate(names.language, `memory.${key}`);
  }
  const label = names.words(words.choices[Number(choice)]?.label);
  // Some answers are quotations already.
  const plain = fill(label, { name: who }).replace(/^["„]|["“]$/g, '');
  return `${names.words(words.title)}: „${plain}“`;
}

export function storyLine(names: Names, career: Career, story: Story): string {
  const { values } = story;
  return fill(names.words(STORY_WORDS.get(story.id)), {
    me: names.me(career).last,
    club: names.club(career.club).name,
    rival: values.rival === undefined ? '' : names.club(values.rival).name,
    other: values.club === undefined ? '' : names.club(values.club).name,
    goals: String(values.goals ?? ''),
    count: String(values.count ?? ''),
    score: values.score ?? '',
    item: names.item(values.item ?? ''),
    sponsor: names.sponsor(values.sponsor ?? ''),
  });
}

/** Everything that a thing does, in short pieces. */
export function thingWords(names: Names, item: ItemData): string {
  const { language } = names;
  const say = (key: MessageKey, count: number | string): string =>
    format(language, key, { count: typeof count === 'number' ? decimal(language, count) : count });
  const parts: string[] = [];
  for (const [name, value] of Object.entries(item.attributes ?? {})) {
    const label = translate(language, `attribute.${name}` as MessageKey);
    parts.push(`${label} +${decimal(language, value)}`);
  }
  if (item.brand) parts.unshift(names.sponsor(item.brand));
  if (item.ground) parts.push(translate(language, `ground.${item.ground}`));
  if (item.matches) parts.push(say('thing.matches', item.matches));
  if (item.energy) parts.push(say('thing.energy', item.energy));
  if (item.calm) parts.push(say('thing.calm', item.calm));
  if (item.family) parts.push(say('thing.family', item.family));
  if (item.ease) parts.push(say('thing.ease', Math.round(item.ease * 100)));
  if (item.safety) parts.push(say('thing.safety', item.safety));
  if (item.space) parts.push(say('thing.space', item.space));
  if (item.style) parts.push(say('thing.style', item.style));
  if (item.kind === 'trainer')
    parts.push(say('thing.trainer', decimal(language, 1 + (item.level ?? 1) * 0.04, 2)));
  if (item.kind === 'adviser') parts.push(translate(language, 'thing.adviser'));
  if (item.yield) {
    const weekly = Math.round((item.price * item.yield) / 100);
    parts.push(format(language, 'thing.yield', { price: money(language, weekly) }));
    const risk = item.risk ?? 0;
    parts.push(
      translate(language, `thing.risk.${risk < 0.55 ? 'low' : risk < 1 ? 'mid' : 'high'}`),
    );
  }
  if (item.spread) {
    const way = item.spread >= 24 ? 'wild' : (item.trend ?? 0) > 0 ? 'up' : 'down';
    parts.push(translate(language, `thing.trend.${way}`));
  }
  if (item.upkeep) {
    parts.push(format(language, 'thing.upkeep', { price: money(language, item.upkeep) }));
  }
  // A number stays on the line of the word that belongs to it.
  return parts.map((part) => part.replaceAll(' ', '\u00a0')).join(' · ');
}

// Looks -----------------------------------------------------------------------------------

export const contactFace = (contact: Contact): Face =>
  faceOf(contact.first ^ (contact.last >>> 3), contact.woman, contact.id.startsWith('coach'));

export const moodFace = (relation: number): number => (relation >= 58 ? 1 : relation < 38 ? -1 : 0);

const HAIR: Readonly<Record<string, HairShape>> = {
  s001: 'short',
  s002: 'side',
  s003: 'curtains',
  s004: 'buzz',
  s005: 'side',
  s006: 'curly',
  s007: 'ponytail',
  s008: 'mullet',
  s009: 'waves',
  s010: 'mohawk',
  s011: 'curly',
  s012: 'side',
  s013: 'short',
  s014: 'waves',
  s015: 'tall',
  s016: 'mohawk',
};

const colorOf = (id: string | undefined): number | undefined =>
  id === undefined ? undefined : paintOf(ITEM_INFO.get(id)?.color ?? 'grey');

export function myFace({ life }: Career): Face {
  const { worn } = life.state;
  const { hair, glasses, hat, earring } = worn;
  return {
    ...MY_FACE,
    ...(hair === undefined
      ? {}
      : { shape: HAIR[hair] ?? 'short', hair: colorOf(hair) ?? MY_FACE.hair }),
    ...(glasses === undefined ? {} : { glasses: colorOf(glasses) ?? 0 }),
    ...(hat === undefined ? {} : { hat: colorOf(hat) ?? 0 }),
    ...(earring === undefined ? {} : { earring: colorOf(earring) ?? 0 }),
  };
}

export function myOutfit({ life }: Career): Outfit {
  const { worn } = life.state;
  return {
    jacket: colorOf(worn['jacket']),
    shirt: colorOf(worn['shirt']) ?? 0xf4f1de,
    trousers: colorOf(worn['trousers']) ?? 0x4d5a5e,
    shoes: colorOf(worn['shoes']) ?? 0x8a96a3,
    tie: colorOf(worn['tie']),
    chain: colorOf(worn['chain']),
    watch: colorOf(worn['watch']),
    bag: colorOf(worn['bag']),
    tattoo: colorOf(worn['tattoo']),
  };
}

export const averageRelation = ({ life }: Career): number =>
  RELATIONS.reduce((sum, name) => sum + life.state.relations[name], 0) / RELATIONS.length;
