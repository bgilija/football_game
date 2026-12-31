import { clamp } from '../dmath.ts';
import { mixSeed, Rng } from '../rng.ts';
import type { Attributes } from './attributes.ts';
import type { TargetZone } from './course.ts';
import type { MomentKind, Outcome } from './kinds.ts';
import type { Moment, MomentSetup } from './moment.ts';

/** The five exercises of plan section 9.3. */
export const DRILLS = ['targets', 'slalom', 'wall', 'gates', 'interception'] as const;
export type Drill = (typeof DRILLS)[number];

interface DrillInfo {
  readonly kind: MomentKind;
  /** How often it is played in one training. Together this takes 15 to 25 seconds. */
  readonly rounds: number;
  /** What becomes better first. */
  readonly attributes: readonly (keyof Attributes)[];
}

export const DRILL_INFO: Readonly<Record<Drill, DrillInfo>> = {
  targets: { kind: 'targets', rounds: 3, attributes: ['shooting', 'composure'] },
  slalom: { kind: 'slalom', rounds: 2, attributes: ['dribbling', 'pace'] },
  wall: { kind: 'freeKick', rounds: 3, attributes: ['technique', 'shooting'] },
  gates: { kind: 'gates', rounds: 3, attributes: ['passing', 'vision'] },
  interception: {
    kind: 'interception',
    rounds: 2,
    attributes: ['defending', 'strength', 'stamina'],
  },
};

/** Limits of what a training brings, plan section 9.3. */
export const WORST_TRAINING = 0.6;
export const BEST_TRAINING = 1.3;
/** A mastered exercise may be left to routine. */
export const ROUTINE_TRAINING = 0.9;
const MASTERED = 1.1;

const WORTH: Readonly<Partial<Record<Outcome, number>>> = {
  goal: 1,
  post: 0.8,
  bar: 0.8,
  saved: 0.7,
  over: 0.4,
  wide: 0.35,
  won: 1,
  block: 1,
  cleared: 0.8,
  stopped: 0.6,
  blocked: 0.15,
};

/** First half of the goal, then two different quarters. */
function targetOf(round: number, seed: number): TargetZone {
  const rng = Rng.fromSeed(seed).fork('targets');
  const side = rng.pick([-1, 1] as const);
  if (round === 0) return { side, height: 'all' };
  const quarters = rng.shuffle(
    ([-1, 1] as const).flatMap((at) =>
      (['low', 'high'] as const).map((height) => ({ side: at, height })),
    ),
  );
  return quarters[round % quarters.length] ?? { side, height: 'low' };
}

/** One round of an exercise against people of the own level. */
export function drillSetup(
  drill: Drill,
  round: number,
  seed: number,
  person: { readonly attributes: Attributes; readonly foot: 'left' | 'right' },
  level: number,
): MomentSetup {
  const skill = clamp(Math.round(level), 1, 99);
  const luck = mixSeed(seed, DRILLS.indexOf(drill), round);
  return {
    kind: DRILL_INFO[drill].kind,
    seed: luck,
    luck,
    attributes: person.attributes,
    foot: person.foot,
    energy: 1,
    keeperSkill: skill,
    defenderSkill: skill,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
    ...(drill === 'targets' ? { target: targetOf(round, seed) } : {}),
  };
}

/** How well one round went, 0-1. */
export function drillQuality(moment: Moment): number {
  const { course, outcome } = moment.state;
  if (course) return course.quality;
  return outcome ? (WORTH[outcome] ?? 0) : 0;
}

/** What a training with these rounds is worth, 0.6 to 1.3. */
export function trainingValue(qualities: readonly number[]): number {
  if (qualities.length === 0) return WORST_TRAINING;
  const average = qualities.reduce((sum, value) => sum + value, 0) / qualities.length;
  const value = WORST_TRAINING + (BEST_TRAINING - WORST_TRAINING) * clamp(average, 0, 1);
  return Math.round(value * 100) / 100;
}

export function isMastered(best: number): boolean {
  return best >= MASTERED;
}
