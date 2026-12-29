import { clamp, pow } from '../dmath.ts';
import type { Attributes } from '../match/attributes.ts';
import { DRILL_INFO, type Drill } from '../match/drills.ts';
import type { PlayablePosition } from '../matchday/index.ts';

export type AttributeName = keyof Attributes;

/** How much each attribute counts for the overall ability of a position. */
export const POSITION_WEIGHTS: Readonly<Record<PlayablePosition, Attributes>> = {
  striker: weights(14, 5, 9, 12, 12, 7, 24, 5, 10, 2),
  winger: weights(17, 8, 4, 13, 18, 14, 12, 8, 4, 2),
  midfielder: weights(7, 11, 6, 13, 9, 20, 9, 14, 6, 5),
  fullBack: weights(14, 12, 9, 7, 7, 12, 3, 7, 5, 24),
  centreBack: weights(9, 7, 18, 6, 3, 9, 2, 7, 9, 30),
};

function weights(...values: readonly number[]): Attributes {
  const [pace, stamina, strength, technique, dribbling, passing, shooting, vision] = values;
  const [composure, defending] = values.slice(8);
  const all = { pace, stamina, strength, technique, dribbling, passing, shooting, vision };
  return { ...all, composure, defending } as Attributes;
}

export const ATTRIBUTE_NAMES = Object.keys(POSITION_WEIGHTS.striker) as AttributeName[];

/** Overall ability in a position, 1-100. */
export function abilityOf(attributes: Attributes, position: PlayablePosition): number {
  const shares = POSITION_WEIGHTS[position];
  const sum = (value: (name: AttributeName) => number): number =>
    ATTRIBUTE_NAMES.reduce((total, name) => total + value(name), 0);
  return sum((name) => attributes[name] * shares[name]) / sum((name) => shares[name]);
}

/** Weeks of a year in which he trains and plays. The others are holidays. */
export const ACTIVE_WEEKS = 46;
/** Quality of a week in which he did not play. */
export const IDLE_QUALITY = 0.1;

/** Weekly change of the overall ability, plan section 9.2. */
export function weeklyGrowth(
  ability: number,
  potential: number,
  age: number,
  training: number,
  matchQuality: number,
): number {
  const youth = age <= 20 ? 1 : age <= 29 ? 1 - 0.11 * (age - 20) : 0;
  const room = Math.max(0, 1 - pow(ability / potential, 3));
  const better = 0.22 * youth * (0.5 * training + 0.5 * matchQuality) * room;
  return better - (age >= 31 ? 0.018 * (age - 30) : 0);
}

/** 0.25 for a poor match, 0.6 for an average one and 1 for an excellent one. */
export function qualityOf(rating: number): number {
  if (rating <= 5.8) return clamp(0.25 - (5.8 - rating) * 0.12, 0.05, 0.25);
  if (rating <= 6.7) return 0.25 + ((rating - 5.8) / 0.9) * 0.35;
  return clamp(0.6 + ((rating - 6.7) / 1) * 0.4, 0.6, 1);
}

const PHYSICAL: readonly AttributeName[] = ['pace', 'stamina', 'strength'];

/** Spreads a change of the overall ability over the attributes. */
export function changeAbility(
  attributes: Attributes,
  position: PlayablePosition,
  change: number,
  focus: Drill | null,
): Attributes {
  const shares = POSITION_WEIGHTS[position];
  const favoured = focus ? DRILL_INFO[focus].attributes : [];
  const pull = (name: AttributeName): number => {
    if (change < 0) return PHYSICAL.includes(name) ? 3 : 0.45;
    // What he needs in his position grows faster, and what he trains fastest.
    const need = 0.5 + shares[name] / 12;
    const room = clamp((99 - attributes[name]) / 25, 0, 1);
    return need * (favoured.includes(name) ? 3 : 1) * room;
  };
  const sum = ATTRIBUTE_NAMES.reduce((total, name) => total + shares[name], 0);
  const effect =
    ATTRIBUTE_NAMES.reduce((total, name) => total + pull(name) * shares[name], 0) / sum;
  if (effect <= 0) return attributes;
  return Object.fromEntries(
    ATTRIBUTE_NAMES.map((name) => {
      const value = clamp(attributes[name] + (pull(name) * change) / effect, 1, 99);
      return [name, Math.round(value * 1000) / 1000];
    }),
  ) as unknown as Attributes;
}
