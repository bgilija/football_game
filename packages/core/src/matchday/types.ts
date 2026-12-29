import type { MomentKind, Outcome } from '../match/index.ts';
import type { Attributes } from '../match/attributes.ts';
import type { SurfaceName } from '../physics/index.ts';
import type { RngState } from '../rng.ts';

/** 0 is the home team, 1 the away team. */
export type TeamSide = 0 | 1;

export type Position = 'keeper' | 'fullBack' | 'centreBack' | 'midfielder' | 'winger' | 'striker';

/** Positions that can be played in version 1. */
export const PLAYABLE_POSITIONS = [
  'striker',
  'winger',
  'midfielder',
  'fullBack',
  'centreBack',
] as const satisfies readonly Position[];

export type PlayablePosition = (typeof PLAYABLE_POSITIONS)[number];

export interface SquadPlayer {
  /** Shirt number, unique within the team. */
  readonly number: number;
  readonly position: Position;
  /** 1-100 */
  readonly skill: number;
}

/** The first eleven players start, the others sit on the bench. */
export type Squad = readonly SquadPlayer[];

export interface PlayedPerson {
  readonly side: TeamSide;
  /** Shirt number of the played person in the squad of his team. */
  readonly number: number;
  readonly position: PlayablePosition;
  readonly attributes: Attributes;
  readonly foot: 'left' | 'right';
  /** 0-1 */
  readonly energy: number;
  /** Recent performances, 0-1. */
  readonly form: number;
  /** What the coach thinks of him, 0-1. */
  readonly trust: number;
  /** How much his teammates like to play with him, 0-1. An average 0.5 when it is missing. */
  readonly mates?: number;
}

export interface MatchSetup {
  readonly seed: number;
  readonly squads: readonly [Squad, Squad];
  /** Null for a match that is only simulated. */
  readonly me: PlayedPerson | null;
  readonly surface: SurfaceName;
  readonly windX: number;
  readonly windY: number;
  readonly penaltyHistory: readonly (-1 | 0 | 1)[];
}

export type Miss = 'saved' | 'wide' | 'blocked' | 'post';

export type MatchEvent = {
  /** Playing time in whole minutes, counted through both stoppage times. */
  readonly tick: number;
} & (
  | { readonly type: 'kickoff' | 'halftime' | 'fulltime' }
  | {
      readonly type: 'goal';
      readonly side: TeamSide;
      readonly scorer: number;
      readonly assist: number | null;
      readonly penalty: boolean;
    }
  | {
      readonly type: 'chance';
      readonly side: TeamSide;
      readonly player: number;
      readonly miss: Miss;
      /** Chance of a goal that it had, 0-1. */
      readonly xg: number;
    }
  | {
      readonly type: 'yellow' | 'secondYellow' | 'red';
      readonly side: TeamSide;
      readonly player: number;
    }
  | {
      readonly type: 'substitution';
      readonly side: TeamSide;
      readonly on: number;
      readonly off: number;
      readonly injury: boolean;
    }
  /** The played person did something in a moment. */
  | { readonly type: 'moment'; readonly kind: MomentKind; readonly outcome: Outcome }
  /** A set piece was won and the played person takes it. */
  | { readonly type: 'setPiece'; readonly kind: 'penalty' | 'freeKick' }
);

export interface TeamStats {
  shots: number;
  onTarget: number;
  xg: number;
  /** Minutes in which this team had more of the ball. */
  possession: number;
  fouls: number;
}

export interface TeamState {
  /** Shirt numbers on the pitch. */
  on: number[];
  bench: number[];
  booked: number[];
  sentOff: number[];
  substitutions: number;
  /** Ticks at which the coach wants to change somebody. */
  changes: number[];
  stats: TeamStats;
}

export interface PlannedMoment {
  readonly tick: number;
  readonly kind: MomentKind;
  readonly seed: number;
}

export interface MyMatch {
  onPitch: boolean;
  /** Tick at which he comes on, null when he starts. */
  entersAt: number | null;
  /** Ticks played. */
  played: number;
  /** 0-1 */
  energy: number;
  /** 1-10 */
  rating: number;
  goals: number;
  assists: number;
  /** Moments still to come, the next one first. */
  plan: PlannedMoment[];
  /** Moments played. */
  moments: number;
  /** Share of the expected goals of his team that is left to him. */
  attackShare: number;
  /** Share of the expected goals of the opponents that he has to prevent. */
  defenceShare: number;
}

/** Plain data: it can be hashed and saved between any two calls. */
export interface MatchState {
  stage: 'before' | 'playing' | 'halftime' | 'over';
  tick: number;
  /** Added minutes of both halves. */
  stoppage: [number, number];
  score: [number, number];
  teams: [TeamState, TeamState];
  me: MyMatch | null;
  /** The moment that has to be played before the match goes on. */
  request: PlannedMoment | null;
  events: MatchEvent[];
  rng: RngState;
}

/** What the match needs to know about a finished moment. */
export interface MomentSummary {
  readonly kind: MomentKind;
  readonly outcome: Outcome;
  /** Where the foul happened, from the attacked goal line and to the left, in metres. */
  readonly foulAt: { readonly distance: number; readonly side: number } | null;
}
