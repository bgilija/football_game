import { clamp } from '../dmath.ts';
import type { MomentKind, Outcome } from '../match/index.ts';

/**
 * Worth of an end of a moment in goals. A pass that a teammate wastes is still worth
 * something, and so is a shot that only the goalkeeper stops.
 */
const WORTH: Readonly<Partial<Record<Outcome, number>>> = {
  goal: 1,
  assist: 0.85,
  chance: 0.35,
  through: 0.35,
  received: 0.3,
  completed: 0.3,
  fouled: 0.25,
  won: 0.35,
  block: 0.35,
  cleared: 0.3,
  stopped: 0.12,
  post: 0.12,
  bar: 0.12,
  saved: 0.1,
  blocked: 0.03,
  conceded: -0.5,
  escaped: -0.15,
  foul: -0.2,
  offside: -0.05,
};

export function worthOf(outcome: Outcome): number {
  return WORTH[outcome] ?? 0;
}

interface KindValue {
  /** Goals and assists that an average player gets out of it. */
  readonly goals: number;
  /** Goals that the opponents get out of it, although an average player defends. */
  readonly conceded: number;
  /** Worth that is expected, a little less than the average. More raises the rating. */
  readonly expected: number;
}

/** Measured with the `avg` bot, see docs/BALANCE.md. */
export const KIND_VALUE: Readonly<Record<MomentKind, KindValue>> = {
  oneOnOne: { goals: 0.75, conceded: 0, expected: 0.61 },
  edgeShot: { goals: 0.26, conceded: 0, expected: 0.26 },
  volley: { goals: 0.51, conceded: 0, expected: 0.42 },
  header: { goals: 0.54, conceded: 0, expected: 0.45 },
  rebound: { goals: 0.76, conceded: 0, expected: 0.61 },
  finalPass: { goals: 0.11, conceded: 0, expected: 0.31 },
  cross: { goals: 0.37, conceded: 0, expected: 0.34 },
  switchPlay: { goals: 0.09, conceded: 0, expected: 0.22 },
  oneTwo: { goals: 0.12, conceded: 0, expected: 0.18 },
  counter: { goals: 0.44, conceded: 0, expected: 0.36 },
  penalty: { goals: 0.82, conceded: 0, expected: 0.66 },
  freeKick: { goals: 0.13, conceded: 0, expected: 0.13 },
  corner: { goals: 0.31, conceded: 0, expected: 0.31 },
  interception: { goals: 0, conceded: 0.02, expected: 0.25 },
  slideTackle: { goals: 0, conceded: 0.09, expected: 0.17 },
  block: { goals: 0, conceded: 0.12, expected: 0.15 },
  track: { goals: 0, conceded: 0.02, expected: 0.24 },
  clearance: { goals: 0, conceded: 0.03, expected: 0.19 },
  getOpen: { goals: 0.16, conceded: 0, expected: 0.24 },
  beatOffside: { goals: 0.09, conceded: 0, expected: 0.13 },
  wingRun: { goals: 0.17, conceded: 0, expected: 0.23 },
  // Exercises never happen in a match.
  targets: { goals: 0, conceded: 0, expected: 0 },
  slalom: { goals: 0, conceded: 0, expected: 0 },
  gates: { goals: 0, conceded: 0, expected: 0 },
};

const RATING_PER_GOAL = 1.5;
/** A poor moment costs less than a good one brings, because he tried. */
const MERCY = 0.6;

/** Change of the rating after a moment. */
export function ratingChange(kind: MomentKind, outcome: Outcome): number {
  const better = worthOf(outcome) - KIND_VALUE[kind].expected;
  return RATING_PER_GOAL * better * (better < 0 ? MERCY : 1);
}

export function clampRating(rating: number): number {
  return clamp(rating, 1, 10);
}
