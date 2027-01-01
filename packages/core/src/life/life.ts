import type { Career, Engagement } from '../career/career.ts';
import type { Performance } from '../career/performance.ts';
import { squadAt } from '../career/squads.ts';
import type { News } from '../career/types.ts';
import { clamp, log } from '../dmath.ts';
import { isBetter, medalOf } from '../fun/medals.ts';
import type { FunName } from '../fun/types.ts';
import type { Attributes } from '../match/attributes.ts';
import { isMastered } from '../match/drills.ts';
import { mixSeed, Rng, seedFromText } from '../rng.ts';
import type { Tie } from '../world/types.ts';
import { WEEKS } from '../world/calendar.ts';
import type { World } from '../world/world.ts';
import {
  newCity,
  placeData,
  PRIZES,
  PROPOSALS,
  VISITS,
  type Lock,
  type PlaceName,
  type Proposal,
  type VisitData,
  type VisitProblem,
} from './city.ts';
import { holds, type Facts } from './effects.ts';
import {
  HOBBIES,
  HOBBY_DATA,
  levelOf,
  rankOf,
  BEST_LEVEL,
  SESSION,
  type HobbyName,
  type PerkKind,
} from './hobbies.ts';
import {
  JOURNEY_ACTIONS,
  JOURNEY_LIST,
  JOURNEY_REST,
  journeyEffects,
  MEETING_CHANCE,
  NEW_CARD,
  priceWith,
  type Companion,
  type JourneyData,
  type JourneyName,
} from './journeys.ts';
import { closeStatement, enter, isRegular, taxOn, usualIncome } from './money.ts';
import { befriend, coachId, fadeOf, feel, meet, moodOf, remember } from './people.ts';
import {
  countMatch,
  DUTY_WEEKS,
  findSponsor,
  shirtSales,
  type MatchForSponsors,
} from './sponsors.ts';
import { print } from './stories.ts';
import {
  bonusOf,
  comfortOf,
  INSTALMENTS,
  ownedOf,
  resaleOf,
  spaceOf,
  staffLevel,
  WORN,
  type Catalogue,
  type Comfort,
} from './things.ts';
import { RELATIONS } from './types.ts';
import type {
  ChoiceData,
  Contact,
  Deal,
  EventData,
  ItemData,
  LifeAction,
  LifeData,
  LifeState,
  ChoiceOutcome,
  Effects,
  Relation,
} from './types.ts';

const LUCK = {
  event: 70,
  answer: 71,
  week: 72,
  match: 73,
  love: 74,
  meeting: 75,
  ideas: 76,
} as const;

/** Actions of a usual week, and of one with two matches, plan section 10.1. */
export const WEEK_ACTIONS = 3;
export const BUSY_ACTIONS = 2;
/** Between two seasons there is time for life, plan section 10.8. */
export const BREAK_ACTIONS = 5;
/** Phases of a season without a club, six weeks long. After them he prepares for the next one. */
const BREAK_PHASES = [42, 47] as const;
/** Chance that something happens in a week without a chain that goes on. */
const EVENT_CHANCE = 0.55;
export const REST_ENERGY = 15;
/** What a whole match adds to the tiredness of the season, and what takes it away. */
const MATCH_WEAR = 2.4;
const WEEKLY_CARE = 1;
const REST_WEAR = 5;
export const MOST_WEAR = 30;
export const ADULT = 18;
/** Prices for somebody who takes the time to look around. */
export const BARGAIN = 0.88;
/** Weeks below zero after which the bank does not wait any longer. */
export const PATIENCE = 10;
const AGENT_PAUSE = 52;
/** Energy that a journey to an away match costs. */
const JOURNEY = 5;
/** Share of the usual income that instalments may take. */
const MOST_RATES = 0.5;
/** Weeks before the first instalment. */
export const FIRST_RATE = 4;
/** And how much of it people who work for him. */
const MOST_WAGES = 0.45;
/** Where a relation ends up that nobody looks after. */
const NEGLECTED = 28;
const MATES = 3;
/** How much fame, calm and good relations change the chance of a risky answer. */
const LEAN = 0.2;
/** Flags that belong to a partner and end with him or her. */
const PROMISES = ['together', 'engaged'];
/** Share of the income that everyday life costs somebody who lives like his friends. */
const LIVING = 0.23;
/** Share of the income that the family gets when he gives nothing, a little or a lot. */
const SUPPORT = [0, 0.04, 0.1];

const REACTIONS: Readonly<Partial<Record<Relation, 'coach' | 'partner' | 'agent'>>> = {
  coach: 'coach',
  partner: 'partner',
  agent: 'agent',
};

export type BuyProblem = 'money' | 'fame' | 'owned' | 'credit' | 'age';
export type Rescue = 'plan' | 'agent';

export function createLife(world: World, nation: number, club: number): LifeState {
  const { seed } = world.state;
  const { country } = world.homeOf(club);
  const now = world.state.year * WEEKS + world.state.week;
  const coach = coachId(seed, club, world.season(country));
  const agentIsWoman = mixSeed(seed, 82) % 3 === 0;
  return {
    money: 0,
    book: {},
    open: [],
    statements: [],
    fame: 1,
    calm: 0,
    wear: 0,
    strain: 100,
    relations: {
      coach: 50,
      mates: 45,
      fans: 50,
      partner: 0,
      family: 75,
      agent: 50,
      sponsors: 40,
      media: 45,
    },
    coach: meet(seed, coach, country, false),
    agent: meet(seed, 'agent', nation, agentIsWoman),
    partner: null,
    mates: chooseMates(world, club, []),
    likes: null,
    support: 1,
    actions: { left: WEEK_ACTIONS, done: [] },
    event: null,
    queue: [],
    seen: {},
    flags: [],
    owned: [],
    worn: {},
    loans: [],
    debtWeeks: 0,
    helped: 0,
    deals: [],
    dealOffers: [],
    stories: [],
    topics: [],
    drought: 0,
    joined: now,
    city: newCity(),
    hobbies: {},
    album: [],
  };
}

/** Three men of the squad who matter to him. Those who are still there stay. */
function chooseMates(world: World, club: number, old: readonly Contact[]): Contact[] {
  const { country } = world.homeOf(club);
  const squad = squadAt(world, club);
  const { seed } = world.state;
  const ids = new Set(squad.map(({ id }) => `${club}/${id}`));
  const mates = old.filter(({ id }) => ids.has(id));
  const order = Rng.fromSeed(mixSeed(seed, 83, club)).shuffle(squad.map((_, place) => place));
  for (const place of order) {
    const person = squad[place];
    if (mates.length >= MATES || !person) break;
    if (mates.some(({ id }) => id === `${club}/${person.id}`)) continue;
    mates.push(befriend(seed, club, country, person));
  }
  return mates;
}

const without = (worn: Readonly<Record<string, string>>, kind: string): Record<string, string> =>
  Object.fromEntries(Object.entries(worn).filter(([each]) => each !== kind));

const tidy = (value: number): number => Math.round(value * 10) / 10;

/** Everything about the person that happens away from the pitch. */
export class Life {
  readonly #career: Career;
  readonly data: LifeData;
  readonly items: Catalogue;
  readonly #events: ReadonlyMap<string, EventData>;
  readonly #ready: readonly EventData[];

  constructor(career: Career, data: LifeData) {
    this.#career = career;
    this.data = data;
    this.items = catalogueOf(data);
    this.#events = eventsOf(data);
    this.#ready = data.events.filter(({ step }) => !step);
  }

  get state(): LifeState {
    return this.#career.state.life;
  }

  get #now(): number {
    return this.#career.now;
  }

  #rng(...labels: number[]): Rng {
    return Rng.fromSeed(mixSeed(this.#career.world.state.seed, ...labels, this.#now));
  }

  /** What his home, his things and his hobbies do for him. */
  get comfort(): Comfort {
    const things = comfortOf(this.state, this.items);
    return {
      ...things,
      energy: things.energy + this.#perk('energy'),
      calm: things.calm + this.#perk('calm'),
      safety: Math.min(0.5, things.safety + this.#perk('safety') / 100),
    };
  }

  /** What all his hobbies together do for one thing. It grows with their levels. */
  #perk(of: PerkKind): number {
    return HOBBIES.reduce((sum, hobby) => {
      const { perk } = HOBBY_DATA[hobby];
      return perk.of === of ? sum + (perk.most * this.hobbyLevel(hobby)) / BEST_LEVEL : sum;
    }, 0);
  }

  get wage(): number {
    return this.#career.state.contract?.wage ?? 200;
  }

  /** Usual weekly income after tax and the agent. */
  get income(): number {
    return Math.round(usualIncome(this.state, this.wage));
  }

  item(id: string): ItemData {
    const item = this.items.get(id);
    if (!item) throw new Error(`no item ${id}`);
    return item;
  }

  // Feelings ----------------------------------------------------------------------------

  /** Changes a relation. People react in their own way. */
  relate(relation: Relation, change: number): void {
    const { state } = this;
    const role = REACTIONS[relation];
    const contact = role && state[role];
    if (relation === 'partner' && !state.partner) return;
    const felt = contact ? feel(contact, change) : change;
    state.relations[relation] = tidy(clamp(state.relations[relation] + felt, 0, 100));
  }

  /** Time spent with somebody. The better they already know each other, the less it adds. */
  #care(relation: Relation, change: number): void {
    this.relate(relation, change * clamp((112 - this.state.relations[relation]) / 60, 0.2, 1.3));
  }

  #fame(change: number): void {
    this.state.fame = Math.round(clamp(this.state.fame + change, 0, 100) * 100) / 100;
  }

  /** How calm he is, in points of composure. */
  get mood(): number {
    const { calm, relations, partner, fame } = this.state;
    const home = (relations.family - 50) * 0.04 + (partner ? (relations.partner - 45) * 0.05 : 0);
    // The better known he is, the more the papers weigh on him.
    const pressure = (fame / 100) * clamp((60 - relations.media) / 12, 0, 4);
    return tidy(clamp(calm * 0.6 + home + this.comfort.calm - pressure, -10, 10));
  }

  /** Energy that comes back in a week on top of sleep. */
  get recovery(): number {
    const { relations, partner } = this.state;
    const home = (relations.family - 50) * 0.04 + (partner ? (relations.partner - 45) * 0.05 : 0);
    return tidy(clamp(this.comfort.energy + home, -5, 18));
  }

  // The match ---------------------------------------------------------------------------

  /** His attributes with boots, equipment, the trainer and his mood. */
  attributes(ground: 'dry' | 'wet'): Attributes {
    const { attributes } = this.#career.state;
    const bonus = bonusOf(this.state, this.items, ground);
    const better = Object.fromEntries(
      Object.entries(attributes).map(([name, value]) => {
        const mood = name === 'composure' ? this.mood : 0;
        const own = bonus[name as keyof Attributes] ?? 0;
        return [name, clamp((value as number) + own + mood, 1, 99)];
      }),
    );
    return better as unknown as Attributes;
  }

  /** What the supporters do for him at home, as form. */
  get homeSupport(): number {
    return (this.state.relations.fans - 50) * 0.002;
  }

  journey(home: boolean): number {
    return home ? 0 : JOURNEY * (1 - this.comfort.ease);
  }

  /** Everything that follows from a match away from the pitch. */
  afterMatch(engagement: Engagement, tie: Tie, performance: Performance | null): void {
    const { state } = this;
    const career = this.#career;
    if (engagement.team === 'youth' && !performance) return;
    const side = career.sideIn(engagement);
    const { home, away } = engagement.appointment;
    const [own, theirs] = [tie.score[side], tie.score[1 - side] ?? 0];
    const values = {
      ...(engagement.team === 'nation' ? {} : { rival: side === 0 ? away : home }),
      score: `${own}:${theirs}`,
    };
    const say = (on: string, count = 0): void => {
      this.state.topics.push({ on, values: { ...values, count, goals: performance?.goals ?? 0 } });
    };
    if (!performance) {
      if (engagement.reason === 'coach') say('left out');
      return;
    }
    const { goals, assists, rating, sentOff } = performance;
    const senior = engagement.team !== 'youth';
    if (goals >= 3) say('hat-trick', goals);
    else if (goals === 2) say('brace');
    else if (goals === 1) say('goal');
    if (senior) state.drought = goals > 0 ? 0 : state.drought + 1;
    if (sentOff) say('red card');
    if (assists >= 1) say('assist', assists);
    if (rating >= 8.2) say('great match');
    else if (rating <= 5.6) say('poor match');
    if (own > theirs) say('win');
    else if (own < theirs) say('defeat');
    else say('draw');
    if (senior && state.drought >= 6 && career.state.person.position === 'striker') {
      say('drought', state.drought);
    }
    if (rating >= 8.6) remember(state.coach, 'greatMatch', 2, this.#now);
    if (sentOff) remember(state.coach, 'redCard', -2, this.#now);
    this.relate('mates', (rating - 6.5) * 0.8 + assists * 0.8 - (sentOff ? 4 : 0));
    if (senior) {
      const { reputations, strengths } = career.world.state;
      const known = (reputations[career.club] ?? strengths[career.club] ?? 50) / 100;
      const voice = 0.6 + state.relations.media / 125;
      const shine = Math.max(0, rating - 6.2) * 0.26 + goals * 0.2 + assists * 0.08;
      this.#fame(shine * known * known * voice * (1 - state.fame / 110));
      this.#countForSponsors({
        goals,
        rating,
        sentOff,
        brand: this.items.get(state.worn['boots'] ?? '')?.brand ?? null,
        style: this.comfort.style,
      });
    }
    this.#tire((performance.minutes / 90) * MATCH_WEAR);
    this.#wearBoots();
  }

  #tire(wear: number): void {
    this.state.wear = tidy(clamp(this.state.wear + wear, 0, MOST_WEAR));
  }

  #wearBoots(): void {
    const { state } = this;
    const boots = state.owned.find(({ id }) => id === state.worn['boots']);
    if (boots?.matches === undefined || --boots.matches > 0) return;
    state.owned = state.owned.filter((each) => each !== boots);
    state.worn = without(state.worn, 'boots');
    this.#career.tell({ kind: 'bootsWorn', item: boots.id });
  }

  #countForSponsors(match: MatchForSponsors): void {
    const { state } = this;
    for (const deal of [...state.deals]) {
      const kept = countMatch(deal, match, state.fame);
      if (kept === true) enter(state, 'sponsors', deal.bonus);
      else if (kept === false) this.#breach(deal);
    }
  }

  /** A warning, then a fine, then the end, plan section 10.6. */
  #breach(deal: Deal): void {
    const { state } = this;
    deal.warnings++;
    this.relate('sponsors', -4);
    if (deal.warnings === 2) enter(state, 'fines', -deal.weekly * 3);
    if (deal.warnings >= 3) {
      state.deals = state.deals.filter((each) => each !== deal);
      this.relate('sponsors', -8);
    }
    const kind =
      deal.warnings === 1 ? 'dealWarning' : deal.warnings === 2 ? 'dealFine' : 'dealOver';
    this.#career.tell({ kind, sponsor: deal.sponsor });
  }

  /** The career tells what has happened, so that papers can write about it. */
  hear(news: News): void {
    const values = {
      ...(news.club === undefined ? {} : { club: news.club }),
      ...(news.sponsor === undefined ? {} : { sponsor: news.sponsor }),
      count: news.weeks ?? 0,
    };
    this.state.topics.unshift({ on: news.award ?? news.kind, values });
  }

  // Actions -----------------------------------------------------------------------------

  canDo(action: LifeAction): boolean {
    const { state } = this;
    const { left, done } = state.actions;
    const career = this.#career;
    if (left <= 0 || done.includes(action) || career.state.retired) return false;
    switch (action) {
      case 'training':
        return career.canTrain;
      case 'partner':
        return state.partner !== null || career.age >= ADULT;
      case 'sponsor':
        return state.deals.length > 0;
      case 'business':
        return ownedOf(state, this.items, 'businesses').length > 0;
      default:
        return true;
    }
  }

  /** Uses one of the actions of this week. Training is counted by the career. */
  act(action: LifeAction): boolean {
    if (!this.canDo(action)) return false;
    const { state } = this;
    const { state: career } = this.#career;
    state.actions.left--;
    state.actions.done.push(action);
    const tire = (energy: number): void => {
      career.energy = clamp(career.energy + energy, 0, 100);
    };
    const treat = (share: number): void => enter(state, 'spent', -Math.max(5, this.income * share));
    switch (action) {
      case 'training':
      case 'shopping':
        break;
      case 'rest':
        tire(REST_ENERGY);
        this.#tire(-REST_WEAR);
        this.#calm(1);
        break;
      case 'mates':
        this.#care('mates', 6);
        tire(-3);
        treat(0.02);
        break;
      case 'family':
        this.#care('family', 7);
        this.#calm(1);
        break;
      case 'partner':
        treat(0.03);
        if (state.partner) {
          this.#care('partner', 8);
          this.#calm(1);
        } else this.#goOut();
        break;
      case 'media':
        this.#care('media', 6);
        this.#fame(0.2 * (1 - state.fame / 110));
        this.#calm(-1);
        break;
      case 'sponsor': {
        // One appearance is enough for the two that have waited the longest.
        const waiting = [...state.deals].sort((a, b) => a.duty - b.duty).slice(0, 2);
        for (const deal of waiting) deal.duty = this.#now + DUTY_WEEKS;
        this.#care('sponsors', 5);
        tire(-3);
        break;
      }
      case 'business':
        for (const owned of ownedOf(state, this.items, 'businesses')) {
          owned.care = Math.min(100, (owned.care ?? 50) + 40);
        }
        break;
    }
    return true;
  }

  /**
   * Fills the week for somebody who only cares about football. Returns what was done. An exercise
   * that is not mastered yet keeps its place, because nobody can play it for him.
   */
  suggest(): LifeAction[] {
    const { state } = this;
    const career = this.#career;
    const { best, focus } = career.state.training;
    const before = state.actions.done.length;
    if (career.canTrain && isMastered(best[focus] ?? 0)) career.trainByRoutine(focus);
    const kept = career.canTrain ? 1 : 0;
    const wishes: LifeAction[] = [];
    if (career.state.energy < 60) wishes.push('rest');
    if (state.deals.some(({ duty }) => duty - this.#now <= 3)) wishes.push('sponsor');
    const people = (['mates', 'family', 'media'] as const satisfies readonly LifeAction[]).map(
      (action) => [action, state.relations[action]] as const,
    );
    if (state.partner) wishes.push(...(state.relations.partner < 45 ? ['partner' as const] : []));
    wishes.push(...[...people].sort(([, a], [, b]) => a - b).map(([action]) => action), 'rest');
    for (const action of wishes) if (state.actions.left > kept) this.act(action);
    return state.actions.done.slice(before);
  }

  #calm(change: number): void {
    this.state.calm = tidy(clamp(this.state.calm + change, -10, 10));
  }

  /** An evening out may bring somebody into his life. */
  #goOut(): void {
    const { state } = this;
    const { seed } = this.#career.world.state;
    const rng = this.#rng(LUCK.love);
    this.#calm(1);
    if (!rng.chance(0.4)) return;
    const woman = state.likes === 'all' ? rng.chance(0.5) : state.likes !== 'men';
    const { country } = this.#career;
    state.partner = meet(seed, `partner ${this.#now}`, country, woman);
    state.relations.partner = 55;
    this.#career.tell({ kind: 'love' });
  }

  // Events ------------------------------------------------------------------------------

  event(id: string): EventData | undefined {
    return this.#events.get(id);
  }

  /** What conditions of events may ask for. */
  get facts(): Facts {
    const { state } = this;
    const career = this.#career;
    const { state: person, world } = career;
    const { country } = career;
    const phase = world.phase(country);
    const last = person.recent.at(-1) ?? 6.5;
    const has = (kind: string): number =>
      state.owned.some(({ id }) => {
        const item = this.items.get(id);
        return item?.category === kind || item?.kind === kind;
      })
        ? 1
        : 0;
    const flags = Object.fromEntries(state.flags.map((flag) => [`flag:${flag}`, 1]));
    const hobbies = Object.fromEntries(
      HOBBIES.map((hobby) => [`hobby:${hobby}`, this.hobbyLevel(hobby)]),
    );
    return {
      ...state.relations,
      ...flags,
      ...hobbies,
      journey: this.#journeyDone ? 1 : 0,
      journeys: state.album.length,
      age: career.age,
      fame: state.fame,
      energy: state.strain,
      calm: state.calm,
      form: career.form * 100,
      rating: last,
      savings: state.money / Math.max(100, this.wage),
      debt: state.money < 0 ? 1 : 0,
      injured: person.injury ? 1 : 0,
      banned: person.banned > 0 ? 1 : 0,
      single: state.partner ? 0 : 1,
      abroad: country === person.person.nation ? 0 : 1,
      weeks: this.#now - state.joined,
      youth: person.status === 'youth' ? 1 : 0,
      bench: person.status === 'reserve' || person.status === 'rotation' ? 1 : 0,
      starter: person.status === 'starter' || person.status === 'star' ? 1 : 0,
      star: person.status === 'star' ? 1 : 0,
      loan: person.loan ? 1 : 0,
      international: person.season.caps > 0 ? 1 : 0,
      scorer: person.season.goals,
      drought: state.drought,
      ending: career.contractEnds ? 1 : 0,
      offered: person.offers.length > 0 ? 1 : 0,
      season: phase <= 41 ? 1 : 0,
      summer: phase >= 42 ? 1 : 0,
      winter: phase >= 21 && phase <= 23 ? 1 : 0,
      late: phase >= 32 && phase <= 41 ? 1 : 0,
      sponsor: state.deals.length > 0 ? 1 : 0,
      car: has('vehicles'),
      house: has('property'),
      pet: has('pets'),
      staff: has('staff'),
      business: has('businesses'),
      collection: has('collectibles'),
      titles: person.awards.length,
      seasons: person.history.length,
    };
  }

  #contactOf(who: EventData['who'], mate: number): Contact | null {
    const { state } = this;
    switch (who) {
      case 'coach':
        return state.coach;
      case 'agent':
        return state.agent;
      case 'partner':
        return state.partner;
      case 'mate':
        return state.mates[mate] ?? null;
      case null:
        return null;
    }
  }

  /** The person whom the present event is about. */
  get person(): Contact | null {
    const { event } = this.state;
    return event && this.#contactOf(this.event(event.event)?.who ?? null, event.mate);
  }

  #chooseEvent(): void {
    const { state } = this;
    const rng = this.#rng(LUCK.event);
    const now = this.#now;
    const present = ({ who }: EventData, mate: number): boolean =>
      who === null || this.#contactOf(who, mate) !== null;
    const start = (event: EventData, mate: number): void => {
      state.event = { event: event.id, mate };
      state.seen[event.id] = now;
    };
    // Chains go on first. A step whose person is gone is dropped.
    while (true) {
      const next = state.queue.find(({ week }) => week <= now);
      if (!next) break;
      state.queue = state.queue.filter((each) => each !== next);
      const event = this.event(next.event);
      if (event && present(event, next.mate)) return start(event, next.mate);
    }
    if (!rng.chance(EVENT_CHANCE)) return;
    const { facts } = this;
    const mate = rng.int(0, MATES - 1);
    const fitting = this.#ready.filter((event) => {
      const seen = state.seen[event.id];
      // What happens once with a partner may happen again with somebody else.
      const met = event.who === 'partner' ? Number(state.partner?.id.split(' ')[1]) : 0;
      const again = seen !== undefined && seen < met && now - seen >= 60;
      const rested = seen === undefined || now - seen >= event.pause || again;
      return rested && present(event, mate) && event.needs.every((need) => holds(need, facts));
    });
    if (fitting.length === 0) return;
    // What has never come is preferred, and then what is long ago.
    const weights = fitting.map(({ id, weight, needs }) => {
      const seen = state.seen[id];
      const fresh = seen === undefined ? 3 : Math.min(2, (now - seen) / 150);
      return weight * fresh * (1 + needs.length * 0.3);
    });
    const event = fitting[rng.weighted(weights)];
    if (event) start(event, mate);
  }

  /** How likely a choice goes well for him now. */
  chanceOf({ chance = 1, on }: ChoiceData): number {
    if (chance === 1 || on === undefined) return chance;
    const { fame, calm, relations } = this.state;
    const lean =
      on === 'fame' ? (fame - 25) / 75 : on === 'calm' ? calm / 8 : (relations[on] - 50) / 40;
    return clamp(chance + clamp(lean, -1, 1) * LEAN, 0.1, 0.95);
  }

  /** Answers the event of this week. Returns whether it went well. */
  answer(choice: number): boolean {
    const { state } = this;
    const { event: pending } = state;
    const event = pending && this.event(pending.event);
    const chosen = event?.choices[choice];
    if (!pending || !event || !chosen) throw new Error('there is nothing to answer');
    const { person } = this;
    const good =
      chosen.chance === undefined || this.#rng(LUCK.answer).chance(this.chanceOf(chosen));
    const outcome: ChoiceOutcome = good ? chosen : (chosen.bad ?? chosen);
    state.event = null;
    this.#feel(outcome.effects);
    const { flag, next } = outcome;
    if (flag && !state.flags.includes(flag)) state.flags.push(flag);
    if (next) {
      const week = this.#now + next.weeks;
      state.queue.push({ event: next.event, mate: pending.mate, week });
    }
    if (chosen.memory && person) {
      const mood = good ? chosen.memory : -Math.abs(chosen.memory);
      remember(person, `${event.id}:${choice}`, mood, this.#now);
    }
    return good;
  }

  #feel(effects: Effects): void {
    const { state } = this;
    for (const [name, value] of Object.entries(effects)) {
      if (name === 'money') {
        enter(state, value > 0 ? 'gifts' : 'spent', value * Math.max(100, this.wage));
      } else if (name === 'energy') {
        const { state: career } = this.#career;
        career.energy = clamp(career.energy + value, 0, 100);
      } else if (name === 'calm') this.#calm(value);
      else if (name === 'fame') this.#fame(value);
      else if (value > 0) this.#care(name as Relation, value);
      else this.relate(name as Relation, value);
    }
  }

  // The city ----------------------------------------------------------------------------

  /** 1 for a small town to 3 for a big city, and how dear life there is. */
  get town(): { readonly size: 1 | 2 | 3; readonly prices: number } {
    const { world, club, country } = this.#career;
    const strength = world.state.strengths[club] ?? 50;
    const size = strength >= 72 ? 3 : strength >= 58 ? 2 : 1;
    return { size, prices: 0.6 + world.country(country).strength / 125 };
  }

  /** What keeps a place closed for him, or null. */
  lockOf(place: PlaceName): Lock | null {
    const { fame = 0, town = 1, savings = 0 } = placeData(place);
    if (this.town.size < town) return { kind: 'town', value: town };
    if (this.state.fame < fame) return { kind: 'fame', value: fame };
    const needed = Math.round(savings * Math.max(100, this.wage));
    return this.state.money < needed ? { kind: 'savings', value: needed } : null;
  }

  /** The first game of every kind is free, because nobody has money in his first week. */
  costOf({ share, least, game }: VisitData): number {
    if (game && !this.state.city.games[game]) return 0;
    return Math.round(Math.max(least, this.income * share) * this.town.prices);
  }

  /** Why he cannot do this now, or null. */
  problemOf(visit: VisitData): VisitProblem | null {
    const { state } = this;
    if (this.lockOf(visit.place)) return 'locked';
    if (visit.summer && !this.onBreak) return 'season';
    if (visit.couple && !state.partner) return 'single';
    if (state.fame < visit.fame) return 'fame';
    if (state.city.done.includes(visit.id)) return 'done';
    if (state.actions.left <= 0) return 'time';
    const cost = this.costOf(visit);
    return cost > 0 && state.money < cost ? 'money' : null;
  }

  /** Uses an action for something in the city. A game is played after it. */
  visit(id: string): boolean {
    const visit = VISITS.find((each) => each.id === id);
    if (!visit || this.problemOf(visit) !== null) return false;
    const { state } = this;
    const { city, actions } = state;
    actions.left--;
    city.done.push(id);
    this.#try(id);
    city.visits[visit.place] = (city.visits[visit.place] ?? 0) + 1;
    enter(state, 'spent', -this.costOf(visit));
    this.#feel(visit.effects);
    // From now on it can also be played at home.
    if (visit.game) city.games[visit.game] ??= { best: 0, prize: 0, played: 0 };
    return true;
  }

  /**
   * Writes down what he reached in a small game. Prizes are only for games in the city, and for
   * every medal only once.
   */
  finishGame(
    game: FunName,
    result: number,
    entered: boolean,
  ): { readonly record: boolean; readonly prize: number } {
    const { state } = this;
    const record = state.city.games[game];
    if (!record) return { record: false, prize: 0 };
    const better = isBetter(game, result, record.played === 0 ? undefined : record.best);
    if (better) record.best = result;
    record.played++;
    const medal = medalOf(game, result);
    if (!entered || medal <= record.prize) return { record: better, prize: 0 };
    let prize = 0;
    for (const [share, least] of PRIZES.slice(record.prize, medal)) {
      prize += Math.round(Math.max(least, this.income * share));
    }
    record.prize = medal;
    enter(state, 'gifts', prize);
    this.#calm(1);
    return { record: better, prize };
  }

  #try(id: string): void {
    const { tried } = this.state.city;
    if (!tried.includes(id)) tried.push(id);
  }

  /**
   * A few ideas for the week. Places where he often goes come more often, but one of the three is
   * always something that he has never done, as long as there is such a thing.
   */
  get proposals(): Proposal[] {
    const { state } = this;
    const { tried, visits } = state.city;
    const seed = mixSeed(this.#career.world.state.seed, LUCK.ideas, this.#now);
    const all = [
      ...VISITS.filter((visit) => this.problemOf(visit) === null).map(({ id, place }) => ({
        kind: 'visit' as const,
        id,
        liked: visits[place] ?? 0,
      })),
      ...HOBBIES.filter((hobby) => this.hobbyProblem(hobby) === null).map((hobby) => ({
        kind: 'hobby' as const,
        id: `hobby.${hobby}`,
        liked: this.hobbyLevel(hobby) / 2,
      })),
    ].map(({ kind, id, liked }) => {
      // The same idea has the same luck all week, so that the list does not jump.
      const luck = Rng.fromSeed(mixSeed(seed, seedFromText(id))).range(0.001, 1);
      const fresh = !tried.includes(id);
      return { kind, id, fresh, order: -log(luck) / (1 + Math.min(8, liked)) };
    });
    const sorted = all.sort((a, b) => a.order - b.order);
    const first = sorted.find(({ fresh }) => fresh);
    const known = sorted.filter((each) => each !== first);
    const rest = [...known.filter(({ fresh }) => !fresh), ...known.filter(({ fresh }) => fresh)];
    return [...(first ? [first] : []), ...rest]
      .slice(0, PROPOSALS)
      .map(({ kind, id, fresh }) => ({ kind, id, fresh }));
  }

  // Hobbies -----------------------------------------------------------------------------

  /** 0 for something that he has never tried, 50 for a legend. */
  hobbyLevel(hobby: HobbyName): number {
    return levelOf(this.state.hobbies[hobby]);
  }

  hobbyCost(hobby: HobbyName): number {
    const { share, least } = HOBBY_DATA[hobby];
    if (this.state.hobbies[hobby] === undefined) return 0;
    return Math.round(Math.max(least, this.income * share) * this.town.prices);
  }

  hobbyProblem(hobby: HobbyName): VisitProblem | null {
    const { state } = this;
    if (state.city.done.includes(`hobby.${hobby}`)) return 'done';
    if (state.actions.left <= 0) return 'time';
    const cost = this.hobbyCost(hobby);
    return cost > 0 && state.money < cost ? 'money' : null;
  }

  /** An afternoon with a hobby. Returns the level after it, or null when it cannot be. */
  practise(hobby: HobbyName): number | null {
    if (this.hobbyProblem(hobby) !== null) return null;
    const { state } = this;
    const before = this.hobbyLevel(hobby);
    enter(state, 'spent', -this.hobbyCost(hobby));
    state.actions.left--;
    state.city.done.push(`hobby.${hobby}`);
    this.#try(`hobby.${hobby}`);
    state.hobbies[hobby] = (state.hobbies[hobby] ?? 0) + SESSION;
    this.#feel(HOBBY_DATA[hobby].effects);
    const level = this.hobbyLevel(hobby);
    if (rankOf(level) > rankOf(before)) {
      this.#calm(2);
      this.#career.tell({ kind: 'hobby', item: hobby, weeks: level });
    }
    return level;
  }

  // Journeys ----------------------------------------------------------------------------

  /** The six weeks between two seasons. */
  get onBreak(): boolean {
    const phase = this.#career.world.phase(this.#career.country);
    return phase >= BREAK_PHASES[0] && phase <= BREAK_PHASES[1];
  }

  get #journeyDone(): boolean {
    return this.state.city.done.includes('journey');
  }

  journeyCost({ share, least }: JourneyData, companion: Companion): number {
    const price = Math.max(least, this.income * share) * priceWith(companion);
    // As in a catalogue: no odd euros.
    const step = price < 1000 ? 5 : price < 10_000 ? 50 : 500;
    return Math.round(price / step) * step;
  }

  journeyProblem(journey: JourneyData, companion: Companion): VisitProblem | null {
    const { state } = this;
    if (!this.onBreak) return 'season';
    if (this.#journeyDone) return 'done';
    if (companion === 'partner' && !state.partner) return 'single';
    if (state.actions.left < JOURNEY_ACTIONS) return 'time';
    return state.money < this.journeyCost(journey, companion) ? 'money' : null;
  }

  /** Goes away for some days. Returns whether he met somebody there, or null. */
  travel(id: JourneyName, companion: Companion): { readonly met: boolean } | null {
    const journey = JOURNEY_LIST.find((each) => each.id === id);
    if (!journey || this.journeyProblem(journey, companion) !== null) return null;
    const { state } = this;
    enter(state, 'spent', -this.journeyCost(journey, companion));
    state.actions.left -= JOURNEY_ACTIONS;
    state.city.done.push('journey');
    this.#feel(journeyEffects(journey.kind, companion));
    this.#tire(-JOURNEY_REST);
    if (!state.album.some((card) => card.id === id)) this.#calm(NEW_CARD);
    state.album.push({ id, week: this.#now, with: companion });
    return { met: this.#meetSomebody() };
  }

  /** Events that need a journey happen only on one. */
  #meetSomebody(): boolean {
    const { state } = this;
    const rng = this.#rng(LUCK.meeting);
    // Whatever waits for an answer at home comes first.
    if (state.event || !rng.chance(MEETING_CHANCE)) return false;
    const now = this.#now;
    const fitting = this.#ready.filter(({ id, needs, pause }) => {
      const seen = state.seen[id];
      const rested = seen === undefined || now - seen >= pause;
      return rested && needs.some(({ fact }) => fact === 'journey');
    });
    if (fitting.length === 0) return false;
    const event = rng.pick(fitting);
    state.event = { event: event.id, mate: 0 };
    state.seen[event.id] = now;
    return true;
  }

  // Shopping ----------------------------------------------------------------------------

  /** What he has to pay today. */
  priceOf(item: ItemData): number {
    const bargains = item.category !== 'staff' && this.state.actions.done.includes('shopping');
    return bargains ? Math.round(item.price * BARGAIN) : item.price;
  }

  /** Weekly instalments that he still has to pay. */
  get rates(): number {
    return this.state.loans.reduce((sum, { weekly }) => sum + weekly, 0);
  }

  instalment(item: ItemData): { down: number; weekly: number; weeks: number } | null {
    const plan = INSTALMENTS[item.category];
    if (!plan) return null;
    const price = this.priceOf(item);
    const down = Math.round(price * plan.down);
    const weekly = Math.ceil(((price - down) * plan.dearer) / plan.weeks);
    return { down, weekly, weeks: plan.weeks };
  }

  /** Why he cannot buy something, or null. */
  problemWith(item: ItemData, credit = false): BuyProblem | null {
    const { state } = this;
    if (item.fame !== undefined && state.fame < item.fame) return 'fame';
    if (state.owned.some(({ id }) => id === item.id)) return 'owned';
    // Everybody may ride a bicycle.
    const motor = item.category === 'vehicles' && item.kind !== 'bicycle';
    if ((motor || item.category === 'businesses') && this.#career.age < ADULT) return 'age';
    if (item.category === 'staff') {
      // Good people do not work for somebody who will not be able to pay them.
      const others = ownedOf(state, this.items, 'staff')
        .map((each) => this.item(each.id))
        .filter(({ kind }) => kind !== item.kind)
        .reduce((sum, { price }) => sum + price, 0);
      return state.money < 0 || others + item.price > this.income * MOST_WAGES ? 'money' : null;
    }
    if (!credit) return state.money < this.priceOf(item) ? 'money' : null;
    const plan = this.instalment(item);
    const trouble = state.loans.some(({ of }) => of === 'debt' || of === 'agent');
    if (!plan || trouble || this.rates + plan.weekly > this.income * MOST_RATES) return 'credit';
    return state.money < plan.down ? 'money' : null;
  }

  buy(id: string, credit = false): boolean {
    const item = this.item(id);
    if (this.problemWith(item, credit) !== null) return false;
    const { state } = this;
    const price = this.priceOf(item);
    if (item.category === 'staff') {
      // Somebody new for the same job replaces the old one.
      state.owned = state.owned.filter((each) => this.items.get(each.id)?.kind !== item.kind);
    } else if (credit) {
      const plan = this.instalment(item);
      if (!plan) return false;
      enter(state, 'shopping', -plan.down);
      state.loans.push({ of: id, weekly: plan.weekly, left: plan.weeks, wait: FIRST_RATE });
    } else enter(state, 'shopping', -price);
    state.owned.push({
      id,
      week: this.#now,
      paid: item.category === 'staff' ? 0 : price,
      ...(item.matches === undefined ? {} : { matches: item.matches }),
      ...(item.category === 'businesses' ? { care: 70 } : {}),
    });
    if (item.category === 'property' && !state.worn['residence']) this.moveTo(id);
    const crowded = item.category === 'home' && !state.worn[item.kind] && !this.hasSpace;
    if (WORN.includes(item.category) && !crowded) state.worn = { ...state.worn, [item.kind]: id };
    const loud = item.category === 'vehicles' || item.category === 'property';
    if (item.price > this.income * 40 && loud) {
      this.state.topics.push({ on: item.category, values: { item: id } });
    }
    if (item.category === 'pets') this.state.topics.push({ on: 'pets', values: { item: id } });
    return true;
  }

  /** Whether another kind of furniture fits into his home. */
  get hasSpace(): boolean {
    const placed = Object.values(this.state.worn).filter(
      (id) => this.items.get(id)?.category === 'home',
    ).length;
    return placed < spaceOf(this.state, this.items);
  }

  /** Puts something on or away. */
  wear(id: string): boolean {
    const { state } = this;
    const item = this.item(id);
    if (!WORN.includes(item.category) || !state.owned.some((each) => each.id === id)) return false;
    const { [item.kind]: old, ...rest } = state.worn;
    if (old === id) state.worn = rest;
    else {
      if (item.category === 'home' && !old && !this.hasSpace) return false;
      state.worn = { ...rest, [item.kind]: id };
    }
    return true;
  }

  /** Moves into one of his houses, or back to the lodgings of the club. */
  moveTo(id: string | null): void {
    const { state } = this;
    const rest = without(state.worn, 'residence');
    const home = state.owned.find((each) => each.id === id);
    if (id !== null && !home) return;
    if (home) home.rented = false;
    state.worn = id === null ? rest : { ...rest, residence: id };
    // Furniture without a place goes into storage.
    const kinds = Object.keys(state.worn).filter(
      (kind) => this.items.get(state.worn[kind] ?? '')?.category === 'home',
    );
    const stored = new Set(kinds.slice(spaceOf(state, this.items)));
    state.worn = Object.fromEntries(
      Object.entries(state.worn).filter(([kind]) => !stored.has(kind)),
    );
  }

  rentOut(id: string, rented: boolean): void {
    const { state } = this;
    const home = state.owned.find((each) => each.id === id);
    if (!home || this.item(id).category !== 'property') return;
    if (rented && state.worn['residence'] === id) this.moveTo(null);
    home.rented = rented;
  }

  resale(id: string): number {
    const owned = this.state.owned.find((each) => each.id === id);
    if (!owned) return 0;
    return resaleOf(this.item(id), owned, this.#career.world.state.seed, this.#now);
  }

  /** Sells something, or lets somebody go. What is still owed for it is paid from the price. */
  sell(id: string): number {
    const { state } = this;
    const owned = state.owned.find((each) => each.id === id);
    if (!owned) return 0;
    const price = this.resale(id);
    enter(state, 'sales', price);
    const loan = state.loans.find(({ of }) => of === id);
    if (loan) {
      enter(state, 'rates', -loan.weekly * loan.left);
      state.loans = state.loans.filter((each) => each !== loan);
    }
    const homeless = state.worn['residence'] === id;
    state.owned = state.owned.filter((each) => each !== owned);
    if (homeless) {
      // He moves into the best of his other houses, if there is one.
      const others = ownedOf(state, this.items, 'property').filter(({ rented }) => !rented);
      const best = others.sort((a, b) => this.item(b.id).price - this.item(a.id).price)[0];
      this.moveTo(best?.id ?? null);
    }
    state.worn = Object.fromEntries(Object.entries(state.worn).filter(([, each]) => each !== id));
    return price;
  }

  // Debts -------------------------------------------------------------------------------

  canRescue(way: Rescue): boolean {
    const { state } = this;
    if (state.money >= 0) return false;
    if (way === 'plan') return !state.loans.some(({ of }) => of === 'debt');
    const rested = state.helped === 0 || this.#now - state.helped >= AGENT_PAUSE;
    return rested && state.relations.agent >= 40;
  }

  /** Turns what he owes into instalments: slowly with the bank, for free with the agent. */
  rescue(way: Rescue): void {
    if (!this.canRescue(way)) return;
    const { state } = this;
    const owed = -state.money;
    if (way === 'plan') {
      enter(state, 'credit', owed);
      state.loans.push({ of: 'debt', weekly: Math.ceil((owed * 1.12) / 78), left: 78 });
      return;
    }
    const help = Math.min(owed, this.income * 12);
    enter(state, 'credit', help);
    state.loans.push({ of: 'agent', weekly: Math.ceil(help / 40), left: 40 });
    state.helped = this.#now;
    this.relate('agent', -10);
    remember(state.agent, 'helped', 1, this.#now);
  }

  /** The bank sells what it can. A debt never ends a career, plan section 10.4. */
  #foreclose(): void {
    const { state } = this;
    const worth = (id: string): number =>
      this.resale(id) - this.#owedFor(id) + (this.items.get(id)?.upkeep ?? 0) * 10;
    for (const { id } of ownedOf(state, this.items, 'staff')) this.sell(id);
    while (state.money < 0) {
      const [best] = [...state.owned].sort((a, b) => worth(b.id) - worth(a.id));
      if (!best || worth(best.id) <= 0) break;
      this.sell(best.id);
    }
    // Whatever only costs money goes as well.
    if (state.money < 0) {
      for (const { of } of [...state.loans]) if (this.items.has(of)) this.sell(of);
    }
    if (state.money < 0) {
      state.loans = state.loans.filter(({ of }) => of !== 'debt');
      this.rescue('plan');
    }
    state.debtWeeks = 0;
    this.relate('family', -5);
    this.relate('sponsors', -8);
    this.#career.tell({ kind: 'bank' });
  }

  #owedFor(id: string): number {
    const loan = this.state.loans.find(({ of }) => of === id);
    return loan ? loan.weekly * loan.left : 0;
  }

  // Sponsors ----------------------------------------------------------------------------

  sign(sponsor: string): void {
    const { state } = this;
    const deal = state.dealOffers.find((each) => each.sponsor === sponsor);
    if (!deal) return;
    state.dealOffers = state.dealOffers.filter((each) => each !== deal);
    state.deals.push({ ...deal, until: this.#now + deal.until, duty: this.#now + DUTY_WEEKS });
    this.relate('sponsors', 4);
    this.relate('agent', 2);
    this.state.topics.push({ on: 'signed', values: { sponsor } });
    // A maker of boots sends a pair at once.
    const { field } = this.data.sponsors.find(({ id }) => id === sponsor) ?? {};
    if (field === 'boots') this.#sendBoots(sponsor);
  }

  #sendBoots(brand: string): void {
    const { state } = this;
    const pair = this.data.items
      .filter((item) => item.category === 'boots' && item.brand === brand)
      .filter(({ id, fame = 0 }) => fame <= state.fame && !state.owned.some((o) => o.id === id))
      .sort((a, b) => b.price - a.price)[0];
    if (!pair) return;
    const { id, matches = 10 } = pair;
    state.owned.push({ id, week: this.#now, paid: 0, matches });
    state.worn = { ...state.worn, boots: id };
  }

  refuse(sponsor: string): void {
    this.state.dealOffers = this.state.dealOffers.filter((each) => each.sponsor !== sponsor);
  }

  // Time --------------------------------------------------------------------------------

  /**
   * A night's sleep brings back what the week has cost, but not the tiredness of a long season.
   * That goes with days of rest, a good home and people who look after him.
   */
  sleep(energy: number, hours: number): number {
    const { state } = this;
    state.strain = energy;
    this.#tire(-(WEEKLY_CARE + Math.max(0, this.recovery) * 0.08));
    return clamp(energy + hours + this.recovery, 0, 100 - state.wear);
  }

  /** Money, moods and duties at the end of a week, before the date changes. */
  endWeek(): void {
    const { state } = this;
    const career = this.#career;
    const rng = this.#rng(LUCK.week);
    const { comfort } = this;
    this.#settle(rng);
    const { relations } = state;
    // Whoever is not looked after moves away, everybody towards what he remembers.
    const now = this.#now;
    const drift = (relation: Relation, contact: Contact | null, speed: number): void => {
      const goal = NEGLECTED + (contact ? moodOf(contact, now) : 0);
      const fade = contact ? fadeOf(contact) : 1;
      this.#shift(relation, (goal - relations[relation]) * speed * fade);
    };
    const coachGoal = 50 + moodOf(state.coach, now) * 0.6;
    this.#shift('coach', (coachGoal - relations.coach) * 0.012);
    this.#shift('fans', (50 - relations.fans) * 0.008);
    drift('mates', state.mates[0] ?? null, 0.036);
    drift('family', null, 0.03 - state.support * 0.004);
    drift('agent', state.agent, 0.014);
    drift('sponsors', null, 0.024);
    drift('media', null, 0.034);
    for (const relation of RELATIONS) {
      if (relation !== 'partner' || state.partner) this.#shift(relation, this.#perk(relation));
    }
    this.#shift('family', comfort.family * 0.05 + (state.support - 1) * 0.25);
    if (state.partner) {
      drift('partner', state.partner, 0.045);
      this.#shift('partner', comfort.family * 0.03);
      if (relations.partner < 14) {
        state.partner = null;
        state.flags = state.flags.filter((flag) => !PROMISES.includes(flag));
        relations.partner = 0;
        this.#calm(-5);
        career.tell({ kind: 'alone' });
      }
    }
    state.calm = tidy(state.calm * 0.78);
    this.#fame(-state.fame * 0.0036);
    for (const deal of [...state.deals]) {
      if (deal.duty < now) {
        deal.duty = now + DUTY_WEEKS;
        this.#breach(deal);
      }
      if (deal.until <= now && state.deals.includes(deal)) {
        state.deals = state.deals.filter((each) => each !== deal);
        career.tell({ kind: 'dealEnds', sponsor: deal.sponsor });
      }
    }
    if (this.state.topics.length < 2) this.state.topics.push({ on: 'quiet' });
    if (career.state.contract) print(state, this.data.stories, this.state.topics, now, rng);
    state.topics = [];
  }

  #shift(relation: Relation, change: number): void {
    const { relations } = this.state;
    relations[relation] = Math.round(clamp(relations[relation] + change, 0, 100) * 100) / 100;
  }

  /** The weekly statement, plan section 10.4. */
  #settle(rng: Rng): void {
    const { state } = this;
    const career = this.#career;
    const { contract } = career.state;
    const { world, club } = career;
    const pay = (kind: Parameters<typeof enter>[1], euros: number): void => {
      enter(state, kind, euros);
    };
    if (contract) pay('wage', contract.wage);
    for (const { weekly } of state.deals) pay('sponsors', weekly);
    const reputation = world.state.reputations[club] ?? 50;
    if (contract) pay('shirts', shirtSales(state.fame, state.relations.fans, reputation));
    const adviser = staffLevel(state, this.items, 'adviser');
    for (const owned of state.owned) {
      const item = this.item(owned.id);
      const { upkeep = 0, price } = item;
      if (item.category === 'property') {
        if (owned.rented) pay('rent', price * 0.0016);
        pay('home', -upkeep);
      } else if (item.category === 'vehicles') pay('vehicles', -upkeep);
      else if (item.category === 'pets') pay('pets', -upkeep);
      else if (item.category === 'staff') pay('staff', -price);
      else if (item.category === 'businesses') {
        const care = owned.care ?? 50;
        const luck = rng.normal(0, item.risk ?? 0.5);
        pay('business', price * ((item.yield ?? 0.4) / 100) * (care / 60 - 0.2 + luck));
        owned.care = Math.max(0, tidy(care - 4 + adviser));
      } else if (upkeep > 0) pay('home', -upkeep);
    }
    const income = state.open
      .filter((entry) => isRegular(entry) || entry[0] === 'prizes')
      .reduce((sum, [, amount]) => sum + Math.max(0, amount), 0);
    const paid = state.open
      .filter(([kind]) => ['wage', 'bonus', 'sponsors', 'prizes'].includes(kind))
      .reduce((sum, [, amount]) => sum + amount, 0);
    const tax = taxOn(income, adviser * 0.01);
    // Between five and ten percent, whatever kind of person the agent is.
    const share = state.agent.traits.includes('generous')
      ? 0.05
      : state.agent.traits.includes('ambitious')
        ? 0.1
        : 0.07;
    pay('tax', -tax);
    pay('agent', -paid * share);
    const net = Math.max(0, income - tax - paid * share);
    pay('living', -(30 + net * LIVING));
    pay('family', -net * (SUPPORT[state.support] ?? 0));
    for (const loan of state.loans) {
      if (loan.wait) {
        loan.wait--;
        continue;
      }
      pay('rates', -loan.weekly);
      loan.left--;
    }
    state.loans = state.loans.filter(({ left }) => left > 0);
    if (state.money < 0) {
      pay('interest', state.money * 0.003);
      state.debtWeeks++;
      this.#calm(-0.5);
      if (state.debtWeeks === 1) career.tell({ kind: 'debt' });
      if (state.debtWeeks >= PATIENCE) this.#foreclose();
    } else state.debtWeeks = 0;
    closeStatement(state, this.#now);
  }

  /** What the new week brings. */
  startWeek(): void {
    const { state } = this;
    const career = this.#career;
    const { world, club } = career;
    const matches = career.engagements().length;
    const left = matches >= 2 ? BUSY_ACTIONS : this.onBreak ? BREAK_ACTIONS : WEEK_ACTIONS;
    state.actions = { left, done: [] };
    state.city.done = [];
    const coach = coachId(world.state.seed, club, world.season(career.country));
    if (coach !== state.coach.id) {
      state.coach = meet(world.state.seed, coach, career.country, false);
      state.relations.coach = tidy(state.relations.coach * 0.4 + 30);
      career.tell({ kind: 'newCoach' });
    }
    if (world.state.week % 13 === 0) state.mates = chooseMates(world, club, state.mates);
    if (career.state.contract && !state.event) this.#chooseEvent();
    const rng = this.#rng(LUCK.week, 1);
    if (career.age >= 17 && rng.chance(0.06 + state.relations.sponsors / 900)) {
      const { position } = career.state.person;
      const scorer = position === 'striker' || position === 'winger';
      const offer = findSponsor(state, this.data.sponsors, scorer, rng);
      if (offer) {
        state.dealOffers.push(offer);
        career.tell({ kind: 'dealOffer', sponsor: offer.sponsor });
      }
    }
  }

  /** A new club: other people, and nobody there remembers anything. */
  move(): void {
    const { state } = this;
    const { world, club, country } = this.#career;
    const coach = coachId(world.state.seed, club, world.season(country));
    state.coach = meet(world.state.seed, coach, country, false);
    state.mates = chooseMates(world, club, []);
    state.relations.coach = 52;
    state.relations.fans = 50;
    state.relations.mates = 45;
    state.joined = this.#now;
    state.event = null;
    // Stories with people of the old club end here.
    state.queue = state.queue.filter(({ event }) => {
      const who = this.event(event)?.who;
      return who !== 'coach' && who !== 'mate';
    });
    this.relate('agent', 6);
  }
}

const catalogues = new WeakMap<LifeData, Catalogue>();
function catalogueOf(data: LifeData): Catalogue {
  const known = catalogues.get(data);
  if (known) return known;
  const made = new Map(data.items.map((item) => [item.id, item]));
  catalogues.set(data, made);
  return made;
}

const eventLists = new WeakMap<LifeData, ReadonlyMap<string, EventData>>();
function eventsOf(data: LifeData): ReadonlyMap<string, EventData> {
  const known = eventLists.get(data);
  if (known) return known;
  const made = new Map(data.events.map((event) => [event.id, event]));
  eventLists.set(data, made);
  return made;
}
