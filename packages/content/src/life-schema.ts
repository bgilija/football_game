import {
  CATEGORIES,
  FIELDS,
  parseCondition,
  parseEffects,
  RELATIONS,
  type Category,
} from '@pk/core';
import * as z from 'zod/mini';

/** Schemas of the files in `life/`. They are used by tests, not by the game. */
const words = z.string().check(z.minLength(1), z.trim());
const price = z.number().check(z.int(), z.nonnegative());
const color = z.enum([
  'black',
  'white',
  'grey',
  'red',
  'orange',
  'yellow',
  'gold',
  'green',
  'cyan',
  'blue',
  'navy',
  'purple',
  'pink',
  'brown',
  'blond',
]);
const bonus = z.string().check(z.regex(/^([a-z]+\+\d(\.\d)?( |$))*$/));
const share = z.number().check(z.gte(0), z.lte(1));
const points = z.number().check(z.gte(0), z.lte(100));
const named = [words, words] as const;

const ROWS: Readonly<Record<Category, z.ZodMiniType>> = {
  boots: z.tuple([
    words,
    words,
    words,
    price,
    z.enum(['dry', 'wet']),
    z.number().check(z.gte(8), z.lte(20)),
    bonus,
    color,
    points,
  ]),
  gear: z.tuple([words, words, ...named, price, bonus, points, color]),
  style: z.tuple([words, words, ...named, price, points, color, points]),
  vehicles: z.tuple([words, words, ...named, price, points, price, share, color]),
  property: z.tuple([words, words, ...named, price, points, price, points, points, price]),
  home: z.tuple([words, words, ...named, price, color, bonus]),
  collectibles: z.tuple([words, words, ...named, price, z.number(), z.number()]),
  pets: z.tuple([words, words, ...named, price, price, points, points, color]),
  staff: z.tuple([words, words, z.number().check(z.gte(1), z.lte(3)), ...named, price]),
  businesses: z.tuple([words, words, ...named, price, points, points]),
};
export const ITEM_SCHEMAS = Object.fromEntries(
  CATEGORIES.map((category) => [category, z.array(ROWS[category])]),
) as unknown as Readonly<Record<Category, z.ZodMiniType>>;

export const SPONSOR_SCHEMA = z.array(
  z.tuple([words, words, z.enum(FIELDS), z.number().check(z.gte(1), z.lte(5)), color, color]),
);

export const STORY_SCHEMA = z.array(
  z.tuple([words, z.enum(['H', 'F']), z.enum(['', 'kind', 'harsh']), ...named]),
);

const reads = (parse: (text: string) => unknown) =>
  z.refine<string>((text) => {
    try {
      text.split(' ').filter(Boolean).forEach(parse);
      return true;
    } catch {
      return false;
    }
  });
const effects = z.string().check(reads(parseEffects));
const pair = z.tuple([words, words]);
const weeks = z.number().check(z.int(), z.positive());

const more = z.strictObject({
  mem: z.optional(z.number().check(z.gte(-3), z.lte(3))),
  chance: z.optional(share),
  on: z.optional(z.enum([...RELATIONS, 'fame', 'calm'])),
  bad: z.optional(effects),
  badText: z.optional(pair),
  next: z.optional(words),
  badNext: z.optional(words),
  in: z.optional(weeks),
  flag: z.optional(words),
  badFlag: z.optional(words),
});

export const EVENT_SCHEMA = z.array(
  z.strictObject({
    id: words,
    who: z.nullable(z.enum(['coach', 'mate', 'partner', 'agent'])),
    needs: z.optional(z.string().check(reads(parseCondition))),
    w: z.optional(z.number().check(z.positive())),
    pause: z.optional(z.number().check(z.gte(30))),
    step: z.optional(z.boolean()),
    t: pair,
    x: pair,
    c: z
      .array(
        z.union([
          z.tuple([words, words, effects, words, words]),
          z.tuple([words, words, effects, words, words, more]),
        ]),
      )
      .check(z.minLength(2), z.maxLength(4)),
  }),
);
