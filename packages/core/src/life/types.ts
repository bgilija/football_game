import type { Attributes } from '../match/attributes.ts';
import type { CityState } from './city.ts';
import type { HobbyName } from './hobbies.ts';
import type { Postcard } from './journeys.ts';

/** Everybody whose opinion of him counts, plan section 10.2. All values are 0-100. */
export const RELATIONS = [
  'coach',
  'mates',
  'fans',
  'partner',
  'family',
  'agent',
  'sponsors',
  'media',
] as const;
export type Relation = (typeof RELATIONS)[number];
export type Relations = Record<Relation, number>;

/** Three of these describe a person who stays around him. */
export const TRAITS = [
  'warm',
  'strict',
  'loyal',
  'proud',
  'funny',
  'ambitious',
  'patient',
  'jealous',
  'thrifty',
  'generous',
  'nervous',
  'forgiving',
] as const;
export type Trait = (typeof TRAITS)[number];

/** Something that a person remembers. The app knows the words for the id. */
export interface Memory {
  /** `event:choice`, or something that happened on the pitch. */
  readonly id: string;
  readonly week: number;
  /** -3 for a deep disappointment to 3 for something wonderful. */
  readonly mood: number;
}

export interface Contact {
  /** Changes when somebody else takes the place. */
  readonly id: string;
  /** Country whose names are used, and the numbers of the names. */
  readonly country: number;
  readonly first: number;
  readonly last: number;
  readonly woman: boolean;
  readonly traits: readonly Trait[];
  /** The newest last. */
  memories: Memory[];
}

export const ACTIONS = [
  'training',
  'rest',
  'mates',
  'family',
  'partner',
  'sponsor',
  'media',
  'shopping',
  'business',
] as const;
export type LifeAction = (typeof ACTIONS)[number];

/** Lines of the books. The first group brings money, the second costs it. */
export const INCOMES = [
  'wage',
  'bonus',
  'sponsors',
  'shirts',
  'prizes',
  'business',
  'rent',
  'sales',
  'gifts',
  'credit',
] as const;
export const COSTS = [
  'tax',
  'agent',
  'living',
  'home',
  'vehicles',
  'staff',
  'pets',
  'rates',
  'family',
  'fines',
  'shopping',
  'spent',
  'interest',
] as const;
export type EntryKind = (typeof INCOMES)[number] | (typeof COSTS)[number];
export type Entry = readonly [kind: EntryKind, euros: number];

export interface Statement {
  readonly week: number;
  readonly entries: readonly Entry[];
  /** Money after it. */
  readonly balance: number;
}

/** What a choice does. Money is counted in weekly wages. */
export type Effects = Partial<Record<Relation | 'energy' | 'fame' | 'calm' | 'money', number>>;

export const CONTACT_ROLES = ['coach', 'mate', 'partner', 'agent'] as const;
export type ContactRole = (typeof CONTACT_ROLES)[number];

export interface ChoiceOutcome {
  readonly effects: Effects;
  /** Something that decides what can happen later. */
  readonly flag?: string;
  /** The next event of the chain and how many weeks later it comes. */
  readonly next?: { readonly event: string; readonly weeks: number };
}

export interface ChoiceData extends ChoiceOutcome {
  /** Mood with which the person of the event remembers it. */
  readonly memory?: number;
  /** Chance that it goes well. Otherwise `bad` happens. */
  readonly chance?: number;
  /** What the chance depends on: a relation, fame or calm. In the middle it stays as written. */
  readonly on?: Relation | 'fame' | 'calm';
  readonly bad?: ChoiceOutcome;
}

export interface Condition {
  readonly fact: string;
  readonly test: 'is' | 'not' | 'least' | 'below';
  readonly value: number;
}

export interface EventData {
  readonly id: string;
  /** The person it is about. The event needs him or her. */
  readonly who: ContactRole | null;
  readonly needs: readonly Condition[];
  readonly weight: number;
  /** Weeks before it can come again. */
  readonly pause: number;
  /** A later step of a chain, which never comes by itself. */
  readonly step: boolean;
  readonly choices: readonly ChoiceData[];
}

export interface PendingEvent {
  readonly event: string;
  /** Which of the three teammates it is about. */
  readonly mate: number;
}

// Things ----------------------------------------------------------------------------------

export const CATEGORIES = [
  'boots',
  'gear',
  'style',
  'vehicles',
  'property',
  'home',
  'collectibles',
  'pets',
  'staff',
  'businesses',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Everything that a thing can do. What it does not do is left out. */
export interface ItemData {
  readonly id: string;
  readonly category: Category;
  /** Euros. The weekly wage for staff. */
  readonly price: number;
  /** What it is: a watch, a car, a sofa. Things of one kind replace each other. */
  readonly kind: string;
  readonly brand?: string;
  readonly attributes?: Partial<Attributes>;
  /** Matches that boots last, and the ground they are made for. */
  readonly matches?: number;
  readonly ground?: 'dry' | 'wet';
  /** Percent of injuries that it prevents. */
  readonly safety?: number;
  /** Points of style, 0-100. */
  readonly style?: number;
  /** Euros per week to keep it. */
  readonly upkeep?: number;
  /** Energy per week. */
  readonly energy?: number;
  /** Points of composure and of the relation with the family per year. */
  readonly calm?: number;
  readonly family?: number;
  /** Share of the strain of journeys that it takes away, 0-1. */
  readonly ease?: number;
  /** Places for furniture. */
  readonly space?: number;
  /** Change of the value of a collection in percent: usual per year, and its spread. */
  readonly trend?: number;
  readonly spread?: number;
  /** Percent of the price that a business earns in a week, and how much that varies. */
  readonly yield?: number;
  readonly risk?: number;
  /** Quality of staff, 1-3. */
  readonly level?: number;
  /** Fame that is needed to buy it. */
  readonly fame?: number;
}

export interface Owned {
  readonly id: string;
  readonly week: number;
  readonly paid: number;
  /** Matches that boots still last. */
  matches?: number;
  /** Property that somebody else lives in. */
  rented?: boolean;
  /** Attention that a business gets, 0-100. */
  care?: number;
}

export interface Loan {
  /** The thing that was bought, or a plan for debts, or help from the agent. */
  readonly of: string;
  readonly weekly: number;
  left: number;
  /** Weeks until the first instalment. */
  wait?: number;
}

// Sponsors --------------------------------------------------------------------------------

export const FIELDS = [
  'boots',
  'clothes',
  'food',
  'tech',
  'cars',
  'travel',
  'games',
  'finance',
] as const;
export type SponsorField = (typeof FIELDS)[number];

export interface SponsorData {
  readonly id: string;
  readonly field: SponsorField;
  /** 1 for a local shop to 5 for a company that the whole world knows. */
  readonly rank: number;
}

export const TERMS = ['goals', 'rating', 'discipline', 'boots', 'style', 'fame'] as const;

/** What a sponsor asks for besides his time. */
export interface DealTerm {
  readonly kind: (typeof TERMS)[number];
  /** Goals, a rating, points of style or of fame. */
  readonly value: number;
  /** Matches in which it is counted. */
  readonly matches: number;
}

export interface Deal {
  readonly sponsor: string;
  readonly weekly: number;
  /** Paid every time that the term was kept. */
  readonly bonus: number;
  readonly term: DealTerm;
  /** Last week of the contract. For an offer, its length in weeks. */
  until: number;
  /** Week in which he has to appear for the sponsor at the latest. */
  duty: number;
  warnings: number;
  /** Matches, and what was reached in them. */
  played: number;
  reached: number;
}

// News ------------------------------------------------------------------------------------

export interface StoryData {
  readonly id: string;
  /** What has to happen. */
  readonly on: string;
  /** A comment of a supporter instead of a headline. */
  readonly fan: boolean;
  /** Only for papers that like him, or that do not. */
  readonly tone: 'kind' | 'harsh' | null;
}

export interface StoryValues {
  readonly rival?: number;
  readonly club?: number;
  readonly goals?: number;
  readonly score?: string;
  readonly item?: string;
  readonly sponsor?: string;
  readonly count?: number;
}

export interface Story {
  readonly id: string;
  readonly week: number;
  readonly values: StoryValues;
}

/** Something that papers and supporters may talk about. */
export interface Topic {
  readonly on: string;
  readonly values?: StoryValues;
}

/** Content without words. */
export interface LifeData {
  readonly events: readonly EventData[];
  readonly items: readonly ItemData[];
  readonly sponsors: readonly SponsorData[];
  readonly stories: readonly StoryData[];
}

export const NO_LIFE: LifeData = { events: [], items: [], sponsors: [], stories: [] };

export interface LifeState {
  /** Euros. Below zero he owes them to the bank. */
  money: number;
  /** All entries since the beginning, added up by kind. Together they are the money. */
  book: Partial<Record<EntryKind, number>>;
  /** Entries since the last statement. */
  open: Entry[];
  /** The newest last. */
  statements: Statement[];
  /** 0-100 */
  fame: number;
  /** Mood that passes, -10 to 10. */
  calm: number;
  /** Tiredness of a long season, 0-30. Sleep does not bring this energy back. */
  wear: number;
  /** Energy at the end of the last week, before he slept. */
  strain: number;
  relations: Relations;
  coach: Contact;
  agent: Contact;
  partner: Contact | null;
  mates: Contact[];
  /** Whom he wants to meet. Asked once. */
  likes: 'women' | 'men' | 'all' | null;
  /** How much of his money goes to the family. */
  support: 0 | 1 | 2;
  actions: { left: number; done: LifeAction[] };
  event: PendingEvent | null;
  queue: { readonly event: string; readonly mate: number; readonly week: number }[];
  /** Last week of every event that has come. */
  seen: Record<string, number>;
  flags: string[];
  owned: Owned[];
  /** What he wears, by kind, and the place he lives in under `residence`. */
  worn: Record<string, string>;
  loans: Loan[];
  /** Weeks below zero, and the week in which the agent helped him. */
  debtWeeks: number;
  helped: number;
  deals: Deal[];
  dealOffers: Deal[];
  stories: Story[];
  /** What the papers will write about at the end of the week. */
  topics: Topic[];
  /** Matches without a goal, to tell the papers about it. */
  drought: number;
  /** Week in which he came to the club. */
  joined: number;
  city: CityState;
  /** Points in everything that he learns in his free time. */
  hobbies: Partial<Record<HobbyName, number>>;
  /** Cards from his journeys, the newest last. */
  album: Postcard[];
}
