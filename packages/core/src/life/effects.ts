import type { Condition, Effects } from './types.ts';

const EFFECTS = [
  'coach',
  'mates',
  'fans',
  'partner',
  'family',
  'agent',
  'sponsors',
  'media',
  'energy',
  'fame',
  'calm',
  'money',
] as const;

/** Reads "mates+4 money-0.5". */
export function parseEffects(text: string): Effects {
  const effects: Effects = {};
  for (const word of text.split(' ').filter(Boolean)) {
    const match = /^([a-z]+)([+-]\d+(?:\.\d+)?)$/.exec(word);
    const name = EFFECTS.find((each) => each === match?.[1]);
    if (!name || !match) throw new Error(`unknown effect "${word}"`);
    effects[name] = Number(match[2]);
  }
  return effects;
}

/** Reads "injured", "!partner", "age>=18" or "fame<30". */
export function parseCondition(text: string): Condition {
  const compared = /^([\w:]+)(>=|<)(-?\d+(?:\.\d+)?)$/.exec(text);
  if (compared) {
    const [, fact = '', sign, value] = compared;
    return { fact, test: sign === '<' ? 'below' : 'least', value: Number(value) };
  }
  const plain = /^(!?)([\w:]+)$/.exec(text);
  if (!plain) throw new Error(`unknown condition "${text}"`);
  return { fact: plain[2] ?? '', test: plain[1] ? 'not' : 'is', value: 0 };
}

export type Facts = Readonly<Record<string, number>>;

/** A fact that is not known counts as zero. */
export function holds({ fact, test, value }: Condition, facts: Facts): boolean {
  const known = facts[fact] ?? 0;
  switch (test) {
    case 'is':
      return known !== 0;
    case 'not':
      return known === 0;
    case 'least':
      return known >= value;
    case 'below':
      return known < value;
  }
}
