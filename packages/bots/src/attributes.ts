import {
  evenAttributes,
  matchEnergy,
  worthOf,
  type Attributes,
  type MomentKind,
  type MomentSetup,
} from '@pk/core';
import { momentSetup, playMoment } from './player.ts';

/** Moments in which each attribute has to help, plan section 9.1. */
export const RELATED_KINDS: Readonly<Record<keyof Attributes, readonly MomentKind[]>> = {
  pace: ['beatOffside', 'wingRun', 'clearance'],
  stamina: ['edgeShot', 'oneOnOne', 'finalPass', 'counter'],
  strength: ['wingRun', 'oneOnOne', 'counter', 'clearance'],
  technique: ['volley', 'header', 'rebound', 'oneTwo'],
  dribbling: ['wingRun', 'oneOnOne', 'counter'],
  passing: ['finalPass', 'cross', 'switchPlay', 'oneTwo'],
  shooting: ['edgeShot', 'oneOnOne', 'volley'],
  vision: ['finalPass', 'edgeShot', 'cross', 'wingRun'],
  composure: ['counter', 'rebound', 'header', 'volley', 'cross'],
  defending: ['interception', 'slideTackle', 'block', 'track'],
};

export const ATTRIBUTES = Object.keys(RELATED_KINDS) as (keyof Attributes)[];

const BASE = 50;
const RISE = 30;
/** The minute in which stamina is judged, after this many moments. */
const LATE = { minute: 80, moments: 5 };

export interface AttributeEffect {
  readonly runs: number;
  /** Average worth of a moment, in goals, before and after. */
  readonly before: number;
  readonly after: number;
  /** Sum and sum of squares of the differences, to join parts that ran apart. */
  readonly sum: number;
  readonly squares: number;
}

/** The same moments with the same luck, with one attribute at 50 and at 80. */
export function measureAttribute(
  attribute: keyof Attributes,
  firstSeed: number,
  runs: number,
): AttributeEffect {
  const kinds = RELATED_KINDS[attribute];
  let [before, after, sum, squares] = [0, 0, 0, 0];
  for (let i = 0; i < runs; i++) {
    const kind = kinds[i % kinds.length] ?? 'edgeShot';
    const base = momentSetup(kind, 'avg', firstSeed + i);
    const play = (value: number): number => {
      const attributes: Attributes = { ...evenAttributes(BASE), [attribute]: value };
      const energy = matchEnergy(1, attributes.stamina, LATE.minute, LATE.moments);
      const setup: MomentSetup = {
        ...base,
        attributes,
        energy,
        keeperSkill: 55,
        defenderSkill: 55,
      };
      const { outcome } = playMoment(setup, 'avg').state;
      return outcome ? worthOf(outcome) : 0;
    };
    const [low, high] = [play(BASE), play(BASE + RISE)];
    before += low / runs;
    after += high / runs;
    sum += high - low;
    squares += (high - low) * (high - low);
  }
  return { runs, before, after, sum, squares };
}

/** How many standard errors the effect is away from nothing. Above 3 it is no accident. */
export function significance(parts: readonly AttributeEffect[]): number {
  const total = (key: 'runs' | 'sum' | 'squares'): number =>
    parts.reduce((all, part) => all + part[key], 0);
  const runs = total('runs');
  const mean = total('sum') / runs;
  const variance = total('squares') / runs - mean * mean;
  return variance <= 0 ? 0 : mean / Math.sqrt(variance / runs);
}
