import { clamp } from '../dmath.ts';
import { createLife, Life } from '../life/life.ts';
import { enter } from '../life/money.ts';
import { remember } from '../life/people.ts';
import { staffLevel } from '../life/things.ts';
import { NO_LIFE, type LifeData, type LifeState } from '../life/types.ts';
import type { Attributes } from '../match/attributes.ts';
import { isMastered, ROUTINE_TRAINING, WORST_TRAINING, type Drill } from '../match/drills.ts';
import type { Match, MatchSetup, SquadPlayer, TeamSide } from '../matchday/index.ts';
import { mixSeed, Rng } from '../rng.ts';
import { HONOURS_PHASE, KNOCKOUT_WEEKS, TOURNAMENT_WEEKS, WEEKS } from '../world/calendar.ts';
import type { Person } from '../world/people.ts';
import { decideTie, quickScore } from '../world/results.ts';
import { CONFEDERATIONS, type Score, type Tie } from '../world/types.ts';
import type { Appointment, World } from '../world/world.ts';
import { standard, topScorers, type MyGoals } from './awards.ts';
import { marketValue, negotiate, usualTerms } from './contract.ts';
import {
  abilityOf,
  ACTIVE_WEEKS,
  ATTRIBUTE_NAMES,
  changeAbility,
  IDLE_QUALITY,
  POSITION_WEIGHTS,
  qualityOf,
  weeklyGrowth,
} from './growth.ts';
import { createOffer, findClub, reputedAbility, type Candidate } from './market.ts';
import { perform, type Performance } from './performance.ts';
import {
  chooseRole,
  MY_NUMBERS,
  statusFor,
  withMe,
  YOUTH_AGE,
  type SquadRole,
} from './selection.ts';
import { nationSquadAt, squadAt, youthSquadAt, youthStrength } from './squads.ts';
import {
  STATUSES,
  type AwardKind,
  type CareerPerson,
  type CareerState,
  type Contract,
  type InjuryKind,
  type News,
  type Offer,
  type SeasonLine,
  type Status,
  type Terms,
} from './types.ts';

export const START_AGE = 16;
export const START_ABILITY = 38;
/** From this age he may end his career. */
export const RETIRE_FROM = 32;
export const RETIRE_AT = 40;
/** Energy that comes back in a week, plan section 10.1. */
const WEEKLY_REST = 45;
/** Share of what is missing that comes back on top, so that nobody runs empty for good. */
const DEEP_REST = 0.25;
const DRILL_COST = 8;
/** The week before the clubs of a country change leagues: contracts and loans end. */
const CLOSING_PHASE = 50;
const WINTER = [21, 22, 23];
const SUMMER = [42, 43, 44, 45, 46, 47, 48, 49];
const MOST_OFFERS = 3;
/** Percent. */
const WET_MATCHES = 22;
const YELLOWS_FOR_BAN = 5;

const INJURIES: readonly (readonly [InjuryKind, weight: number, from: number, to: number])[] = [
  ['bruise', 40, 1, 2],
  ['muscle', 30, 2, 4],
  ['ankle', 18, 3, 6],
  ['fracture', 6, 7, 11],
  ['knee', 6, 9, 22],
];

/** Luck of the career, apart from the luck of the world. */
const LUCK = {
  start: 60,
  role: 61,
  match: 62,
  injury: 63,
  offers: 64,
  season: 65,
  weather: 66,
} as const;

export type TeamKind = 'club' | 'youth' | 'nation';

/** A match that concerns him, with what the coach has in mind. */
export interface Engagement {
  readonly team: TeamKind;
  readonly appointment: Appointment;
  readonly role: SquadRole;
  /** Why he is not in the squad. */
  readonly reason: 'injury' | 'ban' | 'coach' | null;
}

export interface EngagementResult {
  readonly tie: Tie;
  readonly performance: Performance | null;
}

export function emptyLine(season: number, club: number, loan: boolean): SeasonLine {
  return {
    season,
    club,
    loan,
    apps: 0,
    goals: 0,
    assists: 0,
    ratings: 0,
    minutes: 0,
    yellows: 0,
    reds: 0,
    youthApps: 0,
    youthGoals: 0,
    youthRatings: 0,
    caps: 0,
    capGoals: 0,
    ability: 0,
  };
}

/** The beginning: a boy of sixteen with a contract for the youth side of a club. */
export function createCareer(world: World, person: CareerPerson, club: number): CareerState {
  const { seed } = world.state;
  world.state.club = club;
  const rng = Rng.fromSeed(mixSeed(seed, LUCK.start, club, person.nation));
  const shares = POSITION_WEIGHTS[person.position];
  const raw = Object.fromEntries(
    ATTRIBUTE_NAMES.map((name) => [name, (shares[name] - 10) * 0.45 + rng.normal(0, 3)]),
  ) as unknown as Attributes;
  const shift = START_ABILITY - abilityOf(raw, person.position);
  const attributes = Object.fromEntries(
    ATTRIBUTE_NAMES.map((name) => [name, Math.round(clamp(raw[name] + shift, 15, 60))]),
  ) as unknown as Attributes;
  const { country } = world.homeOf(club);
  const season = world.season(country);
  const strength = world.strength(club);
  const now = world.state.year * WEEKS + world.state.week;
  const terms = usualTerms(world.state.reputations[club] ?? strength, 'youth', 38, 60, 16, 3);
  return {
    person,
    born: now - START_AGE * WEEKS,
    attributes,
    potential: Math.round(clamp(84 + rng.normal(0, 2), 79, 89) * 10) / 10,
    energy: 100,
    status: 'youth',
    recent: [],
    week: null,
    contract: { ...terms, club, until: season + terms.years - 1 },
    loan: null,
    injury: null,
    fragile: 0,
    banned: 0,
    yellows: 0,
    training: { done: null, focus: 'targets', best: {} },
    offers: [],
    nextOffer: 1,
    wantsAway: false,
    season: emptyLine(season, club, false),
    history: [],
    awards: [],
    month: [],
    penalties: [],
    news: [],
    life: createLife(world, person.nation, club),
    retired: null,
  };
}

/** What the save of a game from before life contains instead of it. */
interface OldCareer {
  life: LifeState | null;
  trust?: number;
  fans?: number;
  earned?: number;
}

/** Share of the wages of the past that somebody has left. */
const OLD_SAVINGS = 0.2;

function addMissingLife(world: World, state: CareerState): void {
  const old = state as OldCareer;
  if (old.life) return;
  const life = createLife(world, state.person.nation, world.state.club ?? 0);
  life.relations.coach = old.trust ?? 50;
  life.relations.fans = old.fans ?? 50;
  enter(life, 'gifts', (old.earned ?? 0) * OLD_SAVINGS);
  life.open = [];
  old.life = life;
  delete old.trust;
  delete old.fans;
  delete old.earned;
}

/** What a finished match says about the played person. */
export function performanceIn(match: Match): Performance | null {
  const { me, teams } = match.state;
  const person = match.setup.me;
  if (!me || !person || me.played === 0) return null;
  const team = teams[person.side];
  return {
    minutes: Math.min(90, me.played),
    rating: me.rating,
    goals: me.goals,
    assists: me.assists,
    booked: team.booked.includes(person.number),
    sentOff: team.sentOff.includes(person.number),
    energy: me.energy * 100,
  };
}

/** The life of the played person in the world, week by week. */
export class Career {
  readonly world: World;
  readonly state: CareerState;
  readonly life: Life;

  constructor(world: World, state: CareerState, data: LifeData = NO_LIFE) {
    this.world = world;
    this.state = state;
    addMissingLife(world, state);
    this.life = new Life(this, data);
  }

  // Facts -------------------------------------------------------------------------------

  /** Weeks since the beginning of time. */
  get now(): number {
    return this.world.state.year * WEEKS + this.world.state.week;
  }

  get age(): number {
    return Math.floor((this.now - this.state.born) / WEEKS);
  }

  /** Overall ability, 1-100. */
  get ability(): number {
    return abilityOf(this.state.attributes, this.state.person.position);
  }

  /** The club he plays for now. */
  get club(): number {
    return this.world.state.club ?? 0;
  }

  get country(): number {
    return this.world.homeOf(this.club).country;
  }

  /** Recent performances, 0-1. */
  get form(): number {
    const last = this.state.recent.slice(-5);
    if (last.length === 0) return 0.5;
    const average = last.reduce((sum, rating) => sum + rating, 0) / last.length;
    return clamp((average - 5.5) / 2.5, 0, 1);
  }

  get value(): number {
    return marketValue(this.ability, this.age);
  }

  get status(): Status {
    const { person, contract, loan, life } = this.state;
    const trust = life.relations.coach;
    const promised = loan ? 'starter' : (contract?.status ?? 'reserve');
    const squad = squadAt(this.world, this.club);
    return statusFor(squad, person.position, this.ability, trust, promised, this.age);
  }

  /** What has to be decided before time goes on. */
  get decision(): 'injury' | 'contract' | 'event' | null {
    const { injury, contract, life } = this.state;
    if (contract === null) return 'contract';
    if (injury && injury.plan === null) return 'injury';
    return life.event ? 'event' : null;
  }

  /** The last season of his contract has come. */
  get contractEnds(): boolean {
    const { contract } = this.state;
    if (!contract) return true;
    return this.world.season(this.world.homeOf(contract.club).country) >= contract.until;
  }

  get canRetire(): boolean {
    return this.age >= RETIRE_FROM && this.state.retired === null;
  }

  /** Whether the coach of the national team wants him. */
  get isInternational(): boolean {
    const { recent, status } = this.state;
    if (recent.length < 8 || status === 'youth' || status === 'reserve') return false;
    return this.#nationLead >= -5;
  }

  get #nationLead(): number {
    const { recent, person } = this.state;
    const average = recent.reduce((sum, rating) => sum + rating, 0) / Math.max(1, recent.length);
    return this.ability + (average - 6.7) * 3 - this.world.nation(person.nation);
  }

  /** Writes down something that he, and everybody else, should know. */
  tell(news: News): void {
    this.state.news.push(news);
    this.life.hear(news);
  }

  myGoals(): MyGoals {
    return { club: this.club, goals: this.state.season.goals };
  }

  #rng(...labels: number[]): Rng {
    return Rng.fromSeed(mixSeed(this.world.state.seed, ...labels));
  }

  // Matches -----------------------------------------------------------------------------

  /** Matches of this week that concern him, the next one first. */
  engagements(): Engagement[] {
    const { injury, banned, energy, person } = this.state;
    const { status } = this;
    const list: Engagement[] = [];
    for (const appointment of this.world.appointments()) {
      const cup = appointment.competition.type === 'cup' && appointment.round < 3;
      const rng = this.#rng(LUCK.role, appointment.seed);
      const role = injury || banned > 0 ? 'out' : chooseRole(status, energy, cup, rng);
      if (role !== 'out') list.push({ team: 'club', appointment, role, reason: null });
      else if (injury) list.push({ team: 'club', appointment, role, reason: 'injury' });
      else if (this.age <= YOUTH_AGE) {
        // Whoever is not needed plays for the youth side, also when he is banned above.
        list.push({ team: 'youth', appointment, role: 'start', reason: null });
      } else list.push({ team: 'club', appointment, role, reason: banned > 0 ? 'ban' : 'coach' });
    }
    if (!injury && this.isInternational) {
      const role = this.#nationLead >= -1 ? 'start' : 'bench';
      for (const appointment of this.world.nationAppointments(person.nation)) {
        list.push({ team: 'nation', appointment, role, reason: null });
      }
    }
    return list;
  }

  /** The team he plays for in a match: a club, or a country for the national team. */
  #teamOf(engagement: Engagement): number {
    return engagement.team === 'nation' ? this.state.person.nation : this.club;
  }

  sideIn(engagement: Engagement): TeamSide {
    return engagement.appointment.home === this.#teamOf(engagement) ? 0 : 1;
  }

  peopleOf(engagement: Engagement): readonly [Person[], Person[]] {
    const { home, away } = engagement.appointment;
    const people = (team: number): Person[] => {
      if (engagement.team === 'nation') return nationSquadAt(this.world, team);
      if (engagement.team === 'youth') return youthSquadAt(this.world, team);
      return squadAt(this.world, team);
    };
    return [people(home), people(away)];
  }

  /** Everything the match needs. Only for matches in which he is in the squad. */
  matchSetup(engagement: Engagement): MatchSetup {
    const { role, appointment } = engagement;
    if (role === 'out') throw new Error('he is not in the squad');
    const { person, penalties } = this.state;
    const { position, foot } = person;
    const { relations } = this.state.life;
    const ground = this.groundOf(engagement);
    const side = this.sideIn(engagement);
    const atHome = side === 0 && engagement.team !== 'nation';
    const number = MY_NUMBERS[position];
    const [home, away] = this.peopleOf(engagement);
    const mine = (squad: readonly SquadPlayer[]): SquadPlayer[] =>
      withMe(squad, { number, position, skill: this.ability }, role);
    return {
      seed: appointment.seed,
      squads: side === 0 ? [mine(home), away] : [home, mine(away)],
      me: {
        side,
        number,
        position,
        attributes: this.life.attributes(ground),
        foot,
        energy: this.#energyFor(engagement) / 100,
        form: clamp(this.form + (atHome ? this.life.homeSupport : 0), 0, 1),
        trust: relations.coach / 100,
        mates: relations.mates / 100,
      },
      surface: ground === 'wet' ? 'rain' : 'dry',
      windX: 0,
      windY: 0,
      penaltyHistory: penalties,
    };
  }

  /** Some matches are played in the rain, which other boots are made for. */
  groundOf({ appointment }: Engagement): 'dry' | 'wet' {
    return mixSeed(appointment.seed, LUCK.weather) % 100 < WET_MATCHES ? 'wet' : 'dry';
  }

  /** Energy at the kick-off, after the journey. */
  #energyFor(engagement: Engagement): number {
    const journey = this.life.journey(this.sideIn(engagement) === 0);
    return Math.max(0, this.state.energy - journey);
  }

  #strengths(engagement: Engagement): [number, number] {
    const { home, away } = engagement.appointment;
    const of = (team: number): number => {
      if (engagement.team === 'nation') return this.world.nation(team);
      if (engagement.team === 'youth') return youthStrength(this.world, team);
      return this.world.strength(team);
    };
    return [of(home), of(away)];
  }

  /** Decides a match on penalties, if it needs a winner. */
  tieOf(engagement: Engagement, score: Score): Tie {
    const { home, away, seed } = engagement.appointment;
    const [h, a] = this.#strengths(engagement);
    return decideTie(home, away, score, h - a, seed);
  }

  /** Lets the computer play a match. `hand` is how well it plays his part. */
  simulate(engagement: Engagement, hand: number): EngagementResult {
    const { appointment, team, role } = engagement;
    const [home, away] = this.#strengths(engagement);
    const tie =
      team === 'youth'
        ? this.tieOf(engagement, quickScore(home, away, mixSeed(appointment.seed, 5)))
        : this.world.outcome(appointment);
    if (role === 'out') {
      this.finish(engagement, tie, null);
      return { tie, performance: null };
    }
    const mine = this.sideIn(engagement);
    const own = this.life.attributes(this.groundOf(engagement));
    const pair = <T>(values: readonly [T, T]): readonly [T, T] =>
      mine === 0 ? values : [values[1], values[0]];
    const performance = perform(
      {
        position: this.state.person.position,
        role,
        ability: abilityOf(own, this.state.person.position),
        stamina: own.stamina,
        energy: this.#energyFor(engagement),
        strengths: pair([home, away]),
        score: pair(tie.score),
      },
      hand,
      this.#rng(LUCK.match, appointment.seed, this.now),
    );
    this.finish(engagement, tie, performance);
    return { tie, performance };
  }

  /** Writes a finished match down and everything that follows from it for him. */
  finish(engagement: Engagement, tie: Tie, performance: Performance | null): void {
    const { appointment, team } = engagement;
    const s = this.state;
    const decided = team === 'youth' ? this.world.outcome(appointment) : tie;
    const { knockout } = appointment;
    this.world.record(appointment, decided.score, knockout ? decided.winner : null);
    if (team !== 'nation' && s.banned > 0) s.banned--;
    if (!performance) {
      if (engagement.reason === 'coach' || engagement.reason === 'ban') s.week ??= IDLE_QUALITY;
      this.life.afterMatch(engagement, tie, null);
      return;
    }
    const { rating, minutes, goals, assists, booked, sentOff } = performance;
    const line = s.season;
    const senior = team === 'club';
    if (team === 'youth') {
      line.youthApps++;
      line.youthGoals += goals;
      line.youthRatings += rating;
    } else if (senior) {
      line.apps++;
      line.goals += goals;
      line.assists += assists;
      line.ratings += rating;
      line.minutes += minutes;
      if (booked) line.yellows++;
      if (sentOff) line.reds++;
      if (appointment.competition.type === 'league') s.month.push(rating);
      if (sentOff) s.banned = 1;
      else if (booked && ++s.yellows % YELLOWS_FOR_BAN === 0) s.banned = 1;
      if (s.contract) enter(s.life, 'bonus', goals * s.contract.goalBonus);
    } else {
      line.caps++;
      line.capGoals += goals;
    }
    if (s.banned > 0 && senior) this.tell({ kind: 'banned' });
    s.recent = [...s.recent, rating].slice(-10);
    const part = Math.min(1, minutes / 60);
    s.week = Math.max(s.week ?? 0, qualityOf(rating) * (0.4 + 0.6 * part));
    if (team !== 'nation') {
      const weight = senior ? (minutes > 45 ? 2.2 : 1.5) : 1.6;
      this.life.relate('coach', (rating - 6.5) * weight);
    }
    if (team !== 'youth') {
      this.life.relate('fans', (rating - 6.6) * 1.2 + goals * 0.7);
    }
    s.energy = performance.energy;
    this.life.afterMatch(engagement, tie, performance);
    this.#maybeInjured(appointment.seed, minutes);
  }

  #maybeInjured(seed: number, minutes: number): void {
    const s = this.state;
    const rng = this.#rng(LUCK.injury, seed, this.now);
    const risk =
      0.011 *
      (minutes / 90) *
      (1 + 2 * (1 - s.energy / 100)) *
      (this.age >= 31 ? 1.5 : 1) *
      (s.fragile > 0 ? 5 : 1) *
      (1 - this.life.comfort.safety);
    if (!rng.chance(risk)) return;
    const [kind, , from, to] =
      INJURIES[rng.weighted(INJURIES.map(([, weight]) => weight))] ?? INJURIES[0] ?? [];
    if (!kind) return;
    const weeks = rng.int(from ?? 1, to ?? 2);
    s.injury = { kind, weeks, total: weeks, plan: null };
    s.fragile = 0;
    if (kind === 'knee' || kind === 'fracture') {
      // Something of a bad injury always stays.
      const pace = s.attributes.pace - rng.range(0.5, 2);
      s.attributes = { ...s.attributes, pace: Math.round(Math.max(1, pace) * 1000) / 1000 };
    }
    this.tell({ kind: 'injury', injury: kind, weeks });
  }

  /** Weeks until he plays again when he takes the risk. */
  get earlyWeeks(): number {
    return Math.max(1, Math.ceil((this.state.injury?.total ?? 1) * 0.6));
  }

  /** A calm recovery, or an earlier return after which the injury may come back. */
  recover(plan: 'calm' | 'early'): void {
    const { injury } = this.state;
    if (!injury || injury.plan !== null) return;
    injury.plan = plan;
    if (plan === 'early') injury.weeks = Math.min(injury.weeks, this.earlyWeeks);
  }

  // Training ----------------------------------------------------------------------------

  /** What the training of this week is worth so far. */
  get trainingValue(): number {
    const { done, best, focus } = this.state.training;
    const usual = isMastered(best[focus] ?? 0) ? ROUTINE_TRAINING : WORST_TRAINING;
    const coached = staffLevel(this.state.life, this.life.items, 'trainer') * 0.04;
    return (done?.value ?? usual) + coached;
  }

  get canTrain(): boolean {
    const { training, injury, retired, life } = this.state;
    const free = life.actions.left > 0 && training.done === null;
    return free && injury === null && retired === null;
  }

  /** Writes down an exercise that was played. */
  train(drill: Drill, value: number): void {
    if (!this.life.act('training')) return;
    const { training } = this.state;
    training.done = { drill, value };
    training.focus = drill;
    training.best[drill] = Math.max(training.best[drill] ?? 0, value);
    this.state.energy = Math.max(0, this.state.energy - DRILL_COST);
  }

  /** Leaves a mastered exercise to routine. */
  trainByRoutine(drill: Drill): void {
    const best = this.state.training.best[drill] ?? 0;
    if (!this.canTrain || !isMastered(best)) return;
    this.train(drill, ROUTINE_TRAINING);
  }

  // Contracts ---------------------------------------------------------------------------

  #candidate(): Candidate {
    const { person, contract, loan } = this.state;
    const except = [this.club, contract?.club, loan?.club].filter((club) => club !== undefined);
    return {
      position: person.position,
      ability: this.ability,
      age: this.age,
      form: this.form,
      except,
      country: this.country,
    };
  }

  offer(id: number): Offer | undefined {
    return this.state.offers.find((offer) => offer.id === id);
  }

  negotiate(id: number, wish: Terms): void {
    const offer = this.offer(id);
    if (offer && !offer.refused) negotiate(offer, wish);
  }

  decline(id: number): void {
    const offer = this.offer(id);
    if (!offer) return;
    // Without a club he needs one of them.
    const last = this.state.contract === null && this.state.offers.length <= 1;
    if (last) return;
    this.state.offers = this.state.offers.filter((each) => each !== offer);
  }

  /** The first season that a contract of this club would cover. */
  #firstSeason(club: number): number {
    const { country } = this.world.homeOf(club);
    const season = this.world.season(country);
    return this.world.phase(country) > HONOURS_PHASE ? season + 1 : season;
  }

  accept(id: number): void {
    const offer = this.offer(id);
    const s = this.state;
    if (!offer || offer.refused || s.retired) return;
    if (offer.kind === 'loan') {
      if (!s.contract) return;
      s.loan = { club: s.contract.club, until: this.#firstSeason(offer.club) };
      this.#move(offer.club, true);
      return;
    }
    const until = this.#firstSeason(offer.club) + offer.terms.years - 1;
    const contract: Contract = { ...offer.terms, club: offer.club, until };
    s.contract = contract;
    s.wantsAway = false;
    if (offer.club === this.club && !s.loan) {
      s.offers = [];
      return;
    }
    s.loan = null;
    this.#move(offer.club, false);
  }

  #move(club: number, loan: boolean): void {
    const s = this.state;
    this.#closeLine();
    this.world.state.club = club;
    s.season = emptyLine(this.#firstSeason(club), club, loan);
    s.offers = [];
    s.banned = 0;
    s.yellows = 0;
    s.month = [];
    s.wantsAway = false;
    this.life.move();
    s.status = this.status;
  }

  #closeLine(): void {
    const s = this.state;
    const line = s.season;
    line.ability = Math.round(this.ability);
    line.ratings = Math.round(line.ratings * 10) / 10;
    line.youthRatings = Math.round(line.youthRatings * 10) / 10;
    if (line.apps + line.youthApps + line.caps > 0) s.history.push(line);
  }

  /** Asks to leave. Clubs hear of it, but the coach and the supporters do not like it. */
  requestTransfer(): void {
    const s = this.state;
    if (s.wantsAway || s.loan || !s.contract) return;
    s.wantsAway = true;
    this.life.relate('coach', -12);
    this.life.relate('fans', -18);
    remember(s.life.coach, 'wantedAway', -2, this.now);
  }

  #addOffer(offer: Offer | null, news: News['kind']): void {
    if (!offer) return;
    this.state.offers.push(offer);
    this.tell({ kind: news, club: offer.club });
  }

  #newOffer(kind: Offer['kind'], club: number | null, weeks: number, rng: Rng): Offer | null {
    if (club === null) return null;
    const s = this.state;
    const id = s.nextOffer++;
    const offer = createOffer(this.world, club, this.#candidate(), kind, id, this.now + weeks, rng);
    // A good agent gets more out of the talks.
    const skill = (s.life.relations.agent - 50) * 0.002;
    return { ...offer, limit: Math.max(1.02, offer.limit + skill) };
  }

  /** What clubs do about him in this week. */
  #market(): void {
    const s = this.state;
    if (!s.contract || s.loan) return;
    const { country, world } = this;
    const phase = world.phase(country);
    const rng = this.#rng(LUCK.offers, this.now);
    const season = world.season(country);
    const { status } = this;
    const own = s.contract;
    const renewed = s.offers.some(({ kind }) => kind === 'renewal');
    const grown = STATUSES.indexOf(status) > STATUSES.indexOf(own.status);
    const ending = own.until <= season;
    if (!renewed && s.life.relations.coach >= 35 && !s.wantsAway) {
      if ((ending && (phase === 28 || phase === 43)) || (phase === 42 && grown && !ending)) {
        this.#addOffer(
          this.#newOffer('renewal', own.club, CLOSING_PHASE - phase - 1, rng),
          'renewal',
        );
      }
    }
    if (!SUMMER.includes(phase) && !WINTER.includes(phase)) return;
    const open = s.offers.filter(({ kind }) => kind !== 'renewal').length;
    if (open >= MOST_OFFERS) return;
    const candidate = this.#candidate();
    const last = (SUMMER.includes(phase) ? 49 : 23) - phase;
    const waits = status === 'youth' || status === 'reserve';
    const lent = waits && this.age >= 17 && this.age <= 23 && candidate.ability >= 45;
    if (lent && !s.offers.some(({ kind }) => kind === 'loan') && rng.chance(0.4)) {
      const club = findClub(world, candidate, candidate.ability - 1, 2.5, 5, rng);
      this.#addOffer(this.#newOffer('loan', club, last, rng), 'loan');
      return;
    }
    if (candidate.ability < 47 && !s.wantsAway) return;
    const interest =
      0.1 +
      this.form * 0.22 +
      (s.wantsAway ? 0.45 : 0) +
      (ending ? 0.15 : 0) +
      (s.life.relations.agent - 50) * 0.0015;
    if (!rng.chance(interest)) return;
    const wanted = reputedAbility(candidate) - 1 + rng.normal(0, 3);
    const club = findClub(world, candidate, wanted, 4, this.age < 19 ? 10 : 4, rng);
    const offer = this.#newOffer('transfer', club, last, rng);
    if (!offer) return;
    const price = this.value * (status === 'star' ? 1.5 : status === 'starter' ? 1.15 : 0.8);
    const free = s.wantsAway || ending || offer.fee >= own.releaseClause;
    const refused = !free && offer.fee < price;
    this.#addOffer({ ...offer, refused }, refused ? 'refused' : 'offer');
  }

  /** Without a contract there are always some clubs to choose from. */
  #setFree(): void {
    const s = this.state;
    const rng = this.#rng(LUCK.offers, this.now, 1);
    s.contract = null;
    s.offers = [];
    this.tell({ kind: 'free' });
    const candidate = this.#candidate();
    const chosen: number[] = [];
    for (const [lower, near] of [
      [2, 6],
      [6, 3],
      [11, 8],
    ] as const) {
      const wanted = clamp(reputedAbility(candidate) - lower, 30, 88);
      const club =
        findClub(this.world, { ...candidate, except: chosen }, wanted, 3, near, rng) ??
        findClub(this.world, { ...candidate, except: chosen }, 45, 40, 1, rng);
      if (club === null) continue;
      chosen.push(club);
      const offer = this.#newOffer('free', club, 1000, rng);
      if (offer) s.offers.push(offer);
    }
  }

  // Time --------------------------------------------------------------------------------

  /** Ends the week. All matches have been played or calculated, and nothing waits for him. */
  advance(): void {
    const s = this.state;
    if (s.retired) throw new Error('the career is over');
    if (this.decision) throw new Error(`a decision about the ${this.decision} is missing`);
    for (const engagement of this.engagements()) this.simulate(engagement, 0.85);
    if (this.decision === 'injury') this.recover('calm');
    const { country, world } = this;
    const { week } = world.state;
    const phase = world.phase(country);
    this.#grow();
    if (week % 4 === 3) this.#endMonth();
    if (phase === HONOURS_PHASE) this.#endCompetitions();
    if (phase === CLOSING_PHASE) this.#endSeason();
    if (week === WEEKS - 1) this.#endYear();
    this.life.endWeek();
    world.advance();
    if (week === KNOCKOUT_WEEKS.at(-1)) this.#celebrateContinent();
    if (week === TOURNAMENT_WEEKS.at(-1)) this.#celebrateNation();
    this.#checkContract();
    s.offers = s.offers.filter(({ expires }) => expires >= this.now);
    if (s.contract) this.#market();
    const first = s.season.caps === 0 && s.history.every(({ caps }) => caps === 0);
    if (first && this.isInternational) {
      const called = this.world.nationAppointments(s.person.nation).length > 0;
      if (called) this.tell({ kind: 'called' });
    }
    const { status } = this;
    if (status !== s.status) {
      const up = STATUSES.indexOf(status) > STATUSES.indexOf(s.status);
      this.tell({ kind: up ? 'promoted' : 'demoted', status });
      s.status = status;
    }
    if (!s.retired) this.life.startWeek();
  }

  /** Training, matches, age and rest. */
  #grow(): void {
    const s = this.state;
    const { age } = this;
    const active = (this.now - s.born) % WEEKS < ACTIVE_WEEKS;
    if (active) {
      const recent = s.recent.reduce((sum, rating) => sum + rating, 0) / s.recent.length;
      const usual = s.recent.length === 0 ? 0.4 : qualityOf(recent);
      const training = s.injury ? 0 : this.trainingValue;
      const quality = s.injury ? 0 : (s.week ?? usual);
      const change = weeklyGrowth(this.ability, s.potential, age, training, quality);
      const focus = s.training.done?.drill ?? s.training.focus;
      s.attributes = changeAbility(s.attributes, s.person.position, change, focus);
    }
    const slept = WEEKLY_REST + (100 - s.energy) * DEEP_REST;
    s.energy = Math.round(this.life.sleep(s.energy, slept) * 10) / 10;
    s.training.done = null;
    s.week = null;
    if (s.fragile > 0) s.fragile--;
    if (s.injury && --s.injury.weeks <= 0) {
      if (s.injury.plan === 'early') s.fragile = 6;
      s.injury = null;
      this.tell({ kind: 'healthy' });
    }
  }

  #award(kind: AwardKind, of: number): void {
    const { year, week } = this.world.state;
    // Seasons and years are named after the half in which they are decided.
    this.state.awards.push({ kind, year: week >= 26 ? year + 1 : year, of });
    this.tell({ kind: 'award', award: kind });
    enter(this.state.life, 'prizes', this.life.wage * PRIZES[kind]);
  }

  #endMonth(): void {
    const { month } = this.state;
    if (month.length >= 3) {
      const average = month.reduce((sum, rating) => sum + rating, 0) / month.length;
      if (average >= standard(this.world, 8.1, 0.15, this.world.state.week)) {
        this.#award('playerOfTheMonth', this.club);
      }
    }
    this.state.month = [];
  }

  /** The league and the cup are over. */
  #endCompetitions(): void {
    const { world, club, state } = this;
    const { country, level } = world.homeOf(club);
    const line = state.season;
    if (line.season !== world.season(country) || line.apps === 0) return;
    const table = world.table(country, level);
    if (table[0]?.club === club && line.apps >= 5) this.#award('league', club);
    const rounds = world.cupRounds(country);
    if (world.cup(country, rounds).at(-1)?.[0]?.winner === club) this.#award('cup', club);
    const [best] = topScorers(world, country, level, this.myGoals(), 1);
    if (best?.number === null && line.goals >= 5) this.#award('topScorer', club);
    const average = line.ratings / line.apps;
    const often = line.apps >= table.length;
    if (often && average >= standard(world, 7.35, 0.12, 1)) this.#award('teamOfTheSeason', club);
    if (often && this.age <= 21 && average >= standard(world, 7.05, 0.12, 2)) {
      this.#award('bestYoung', club);
    }
  }

  #celebrateContinent(): void {
    const { club, world, state } = this;
    const { confederation } = world.country(this.country);
    const winners = world.state.honours.at(-1)?.continental[CONFEDERATIONS.indexOf(confederation)];
    if (winners?.includes(club) && state.season.apps >= 3) this.#award('continental', club);
  }

  #celebrateNation(): void {
    const { nation } = this.state.person;
    // The year has just ended, so its honours are the last but one.
    const nations = this.world.state.honours.at(-2)?.nations ?? [];
    const caps = this.state.season.caps + (this.state.history.at(-1)?.caps ?? 0);
    if (caps >= 3 && nations.some(({ winner }) => winner === nation)) {
      this.#award('nations', nation);
    }
  }

  #endYear(): void {
    const { history, season } = this.state;
    const line = season.apps >= 10 ? season : history.at(-1);
    if (!line || line.apps < 20 || this.world.strength(line.club) < 78) return;
    if (this.ability < standard(this.world, 87, 1, 3)) return;
    if (line.ratings / line.apps >= standard(this.world, 7.5, 0.12, 4)) {
      this.#award('worldPlayer', line.club);
    }
  }

  /** Statistics are closed, and the hidden potential follows what he made of the year. */
  #endSeason(): void {
    const s = this.state;
    const { world, country } = this;
    const season = world.season(country);
    if (s.season.season > season) return;
    const line = s.season;
    const apps = line.apps + line.youthApps;
    if (this.age <= 26 && apps > 0) {
      const average = (line.ratings + line.youthRatings) / apps;
      const played = clamp(apps / 30, 0, 1);
      const change = clamp((average - 6.7) * 1.6 + (played - 0.6) * 0.8, -1.2, 1.4);
      s.potential = Math.round(clamp(s.potential + change, 74, 96) * 10) / 10;
    } else if (apps === 0 && this.age <= 26) s.potential = Math.max(74, s.potential - 1);
    this.#closeLine();
    s.yellows = 0;
    s.month = [];
    s.season = emptyLine(season + 1, this.club, s.loan !== null);
    if (s.loan && season >= s.loan.until) {
      const back = s.loan.club;
      s.loan = null;
      this.#move(back, false);
      this.tell({ kind: 'loanEnds', club: back });
    }
    if (this.age >= RETIRE_AT) this.retire();
  }

  #checkContract(): void {
    const s = this.state;
    if (!s.contract || s.loan || s.retired) return;
    const { country } = this.world.homeOf(s.contract.club);
    const season = this.world.season(country);
    const over = season > s.contract.until;
    const now = season === s.contract.until && this.world.phase(country) > CLOSING_PHASE;
    if (over || now) this.#setFree();
  }

  /** The end of the career. */
  retire(): void {
    const s = this.state;
    if (s.retired) return;
    this.#closeLine();
    s.season = emptyLine(s.season.season + 1, this.club, false);
    s.offers = [];
    s.injury = null;
    s.contract = null;
    s.retired = { age: this.age, score: scoreOf(s) };
  }
}

const TITLES: Readonly<Record<AwardKind, number>> = {
  playerOfTheMonth: 5,
  teamOfTheSeason: 25,
  topScorer: 40,
  bestYoung: 20,
  worldPlayer: 200,
  league: 50,
  cup: 30,
  continental: 90,
  nations: 150,
};

/** Money for awards, in weekly wages. */
const PRIZES: Readonly<Record<AwardKind, number>> = {
  playerOfTheMonth: 0.5,
  teamOfTheSeason: 1,
  topScorer: 2,
  bestYoung: 1,
  worldPlayer: 6,
  league: 4,
  cup: 2,
  continental: 6,
  nations: 6,
};

/** One number for a whole career, to compare it with others. */
export function scoreOf({ history, awards }: CareerState): number {
  const seasons = history.reduce(
    (sum, line) =>
      sum + line.apps + line.goals * 2 + line.assists * 1.5 + line.caps * 3 + line.capGoals * 3,
    0,
  );
  const best = history.reduce((most, { ability }) => Math.max(most, ability), 0);
  const titles = awards.reduce((sum, { kind }) => sum + TITLES[kind], 0);
  return Math.round(seasons + titles + Math.max(0, best - 40) * 10);
}
