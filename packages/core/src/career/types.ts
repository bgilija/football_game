import type { Attributes } from '../match/attributes.ts';
import type { Drill } from '../match/drills.ts';
import type { LifeState } from '../life/types.ts';
import type { PlayablePosition } from '../matchday/index.ts';

/** Place in the team, from the youth side to the star, plan section 9.4. */
export const STATUSES = ['youth', 'reserve', 'rotation', 'starter', 'star'] as const;
export type Status = (typeof STATUSES)[number];

export interface CareerPerson {
  /** Null for a game from before careers. The app then finds a name. */
  readonly name: { readonly first: string; readonly last: string } | null;
  /** Country he plays for, by its place in the list. */
  readonly nation: number;
  readonly position: PlayablePosition;
  readonly foot: 'left' | 'right';
}

/** What can be negotiated. */
export interface Terms {
  /** Euros per week. */
  readonly wage: number;
  /** Euros per goal. */
  readonly goalBonus: number;
  /** Seasons, counting the present one. */
  readonly years: number;
  /** Status that the coach promises. */
  readonly status: Status;
  /** Any club that pays this may talk to him. */
  readonly releaseClause: number;
}

export interface Contract extends Terms {
  readonly club: number;
  /** Last season, in the calendar of the country of the club. */
  readonly until: number;
}

export type OfferKind = 'transfer' | 'loan' | 'renewal' | 'free';

export interface Offer {
  readonly id: number;
  readonly kind: OfferKind;
  readonly club: number;
  terms: Terms;
  /** What the buying club pays, 0 without a transfer. */
  readonly fee: number;
  /** Week, counted from the beginning of time, after which it is gone. */
  readonly expires: number;
  /** Rounds of talks that are left. */
  rounds: number;
  /** How much more than the first offer the club would pay, 1 or higher. Hidden. */
  readonly limit: number;
  /** His own club does not let him go. */
  readonly refused: boolean;
  /** The answer to the last wish. */
  answer: 'accepted' | 'counter' | 'final' | null;
}

export type InjuryKind = 'bruise' | 'muscle' | 'ankle' | 'knee' | 'fracture';

export interface Injury {
  readonly kind: InjuryKind;
  /** Weeks until he can play. */
  weeks: number;
  /** Weeks that a calm recovery takes. */
  readonly total: number;
  /** Null until he has decided. */
  plan: 'calm' | 'early' | null;
}

export type AwardKind =
  | 'playerOfTheMonth'
  | 'teamOfTheSeason'
  | 'topScorer'
  | 'bestYoung'
  | 'worldPlayer'
  | 'league'
  | 'cup'
  | 'continental'
  | 'nations';

export interface Award {
  readonly kind: AwardKind;
  /** The year in which it was won. */
  readonly year: number;
  /** Club, or country for the title of nations. */
  readonly of: number;
}

/** Numbers of one season at one club. Matches of the youth side are counted apart. */
export interface SeasonLine {
  readonly season: number;
  readonly club: number;
  readonly loan: boolean;
  apps: number;
  goals: number;
  assists: number;
  /** Sum of the ratings, to calculate the average. */
  ratings: number;
  minutes: number;
  yellows: number;
  reds: number;
  youthApps: number;
  youthGoals: number;
  youthRatings: number;
  caps: number;
  capGoals: number;
  /** Overall ability at the end. */
  ability: number;
}

export type NewsKind =
  | 'offer'
  | 'refused'
  | 'renewal'
  | 'loan'
  | 'loanEnds'
  | 'free'
  | 'injury'
  | 'healthy'
  | 'promoted'
  | 'demoted'
  | 'called'
  | 'banned'
  | 'award'
  | 'debt'
  | 'bank'
  | 'bootsWorn'
  | 'love'
  | 'alone'
  | 'newCoach'
  | 'hobby'
  | 'dealOffer'
  | 'dealWarning'
  | 'dealFine'
  | 'dealOver'
  | 'dealEnds';

/** Something that happened between two matches. The app turns it into words. */
export interface News {
  readonly kind: NewsKind;
  readonly club?: number;
  readonly weeks?: number;
  readonly injury?: InjuryKind;
  readonly status?: Status;
  readonly award?: AwardKind;
  readonly sponsor?: string;
  readonly item?: string;
}

/** Everything about the person, as plain data for the save file. */
export interface CareerState {
  person: CareerPerson;
  /** Week, counted from the beginning of time, in which he was born. */
  readonly born: number;
  attributes: Attributes;
  /** The ability he could reach. Hidden from the player. */
  potential: number;
  /** 0-100 */
  energy: number;
  /** Status at the last change of the week, to tell him about a change. */
  status: Status;
  /** Ratings of the last ten matches, the newest last. */
  recent: number[];
  /** Quality of the matches of this week, 0-1. Null without a match. */
  week: number | null;
  /** Null when he has no club. */
  contract: Contract | null;
  /** The club that he returns to, and until which season he is away. */
  loan: { readonly club: number; readonly until: number } | null;
  injury: Injury | null;
  /** Weeks in which an injury that healed too quickly can come back. */
  fragile: number;
  /** Matches of the club that he has to miss. */
  banned: number;
  yellows: number;
  training: {
    /** The exercise of this week with its value, or nothing yet. */
    done: { readonly drill: Drill; readonly value: number } | null;
    /** The last exercise. It decides what grows while nothing else is chosen. */
    focus: Drill;
    /** The best value of every exercise. */
    best: Partial<Record<Drill, number>>;
  };
  offers: Offer[];
  nextOffer: number;
  /** He has asked his club to let him go. */
  wantsAway: boolean;
  season: SeasonLine;
  history: SeasonLine[];
  awards: Award[];
  /** Ratings of league matches of this month. */
  month: number[];
  penalties: (-1 | 0 | 1)[];
  news: News[];
  /** Money, people and everything else away from the pitch. */
  life: LifeState;
  /** The final score, once the career is over. */
  retired: { readonly age: number; readonly score: number } | null;
}
