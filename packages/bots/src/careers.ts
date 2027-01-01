import {
  ATTRIBUTE_NAMES,
  BEST_TRAINING,
  Career,
  createCareer,
  createWorld,
  DRILLS,
  NO_LIFE,
  PLAYABLE_POSITIONS,
  RELATIONS,
  Rng,
  World,
  WORST_TRAINING,
  type CareerState,
  type LifeData,
  type WorldData,
} from '@pk/core';
import { answerEvent, enjoyLife, handleMoney, useActions, type LifeStyle } from './life.ts';

/** Whoever leads a career without a screen: how well he plays and how he decides. */
export interface CareerBot {
  /** Skill in matches, 1 for a good thumb. */
  readonly hand: number;
  /** Average value of his training. */
  readonly training: number;
  /** Share of the good offers that he takes. */
  readonly ambition: number;
  /** Share of the injuries after which he comes back early. */
  readonly risk: number;
  readonly style: LifeStyle;
}

export const CAREER_BOTS = {
  weak: { hand: 0.55, training: 0.75, ambition: 0.3, risk: 0.5, style: 'neglect' },
  avg: { hand: 0.9, training: 1, ambition: 0.6, risk: 0.2, style: 'moderate' },
  top: { hand: 1.35, training: 1.2, ambition: 0.8, risk: 0, style: 'saver' },
  random: { hand: 0.8, training: 0.9, ambition: 0.5, risk: 0.5, style: 'spender' },
} as const satisfies Record<string, CareerBot>;

export type CareerBotName = keyof typeof CAREER_BOTS;

const FIRST_YEAR = 2026;

export function startCareer(
  data: WorldData,
  seed: number,
  nation: number,
  life: LifeData = NO_LIFE,
): Career {
  const rng = Rng.fromSeed(seed).fork('career');
  const world = createWorld(data, seed, FIRST_YEAR);
  const club = rng.pick((data.countries[nation]?.leagues ?? []).flat());
  world.state.club = club;
  while (world.phase(nation) !== 0) world.advance();
  const position = rng.pick(PLAYABLE_POSITIONS);
  const person = { name: null, nation, position, foot: 'right' } as const;
  return new Career(world, createCareer(world, person, club), life);
}

/** One week as a bot lives it. All its luck comes from the week, so it can be repeated. */
export function liveWeek(career: Career, bot: CareerBot): void {
  const { state, world } = career;
  const rng = Rng.fromSeed(world.state.seed).fork(`bot ${career.now}`);
  if (state.contract === null) {
    const offers = [...state.offers].sort((a, b) => b.terms.wage - a.terms.wage);
    const [offer] = offers;
    if (!offer) throw new Error('nobody wants him');
    career.negotiate(offer.id, { ...offer.terms, wage: Math.round(offer.terms.wage * 1.15) });
    career.accept(offer.id);
  }
  if (state.energy >= 40) {
    const value = bot.training + rng.normal(0, 0.12);
    const rounded = Math.round(Math.min(BEST_TRAINING, Math.max(WORST_TRAINING, value)) * 100);
    career.train(rng.pick(DRILLS), rounded / 100);
  }
  enjoyLife(career, bot.style, rng.fork('free time'));
  useActions(career, bot.style);
  handleMoney(career, bot.style, rng);
  answerEvent(career, rng);
  for (let match = 0; match < 6; match++) {
    const [next] = career.engagements();
    if (!next) break;
    career.simulate(next, bot.hand);
    decide(career, bot, rng);
  }
  for (const offer of [...state.offers]) {
    if (offer.refused || !state.offers.includes(offer)) continue;
    const better = offer.kind === 'renewal' || offer.kind === 'loan' || rng.chance(0.5);
    if (better && rng.chance(bot.ambition)) {
      const { terms } = offer;
      career.negotiate(offer.id, { ...terms, wage: Math.round(terms.wage * rng.range(1, 1.4)) });
      career.accept(offer.id);
      break;
    } else career.decline(offer.id);
  }
  if (state.status === 'reserve' && career.age > 21 && rng.chance(0.01)) career.requestTransfer();
  if (career.age >= 35 && world.phase(career.country) === 45 && rng.chance(0.4)) career.retire();
  if (!state.retired) career.advance();
  decide(career, bot, rng);
  state.news = [];
}

function decide(career: Career, bot: CareerBot, rng: Rng): void {
  if (career.decision === 'injury') career.recover(rng.chance(bot.risk) ? 'early' : 'calm');
}

/** Something that must never be true, or null. */
export function findFault(career: Career): string | null {
  const { state, world } = career;
  const within = (value: number, low: number, high: number): boolean =>
    Number.isFinite(value) && value >= low && value <= high;
  if (!within(state.energy, 0, 100)) return `energy ${state.energy}`;
  const { life } = state;
  const bad = RELATIONS.find((relation) => !within(life.relations[relation], 0, 100));
  if (bad) return `${bad} ${life.relations[bad]}`;
  if (!within(life.wear, 0, 30)) return `wear ${life.wear}`;
  if (!within(life.fame, 0, 100) || !within(life.calm, -10, 10)) return 'fame or calm';
  const booked = Object.values(life.book).reduce((sum, amount) => sum + amount, 0);
  if (booked !== life.money) return `money ${life.money}, but the books say ${booked}`;
  if (new Set(life.owned.map(({ id }) => id)).size !== life.owned.length) return 'owned twice';
  const worn = Object.values(life.worn).find((id) => !life.owned.some((own) => own.id === id));
  if (worn) return `wears ${worn}, which he does not own`;
  const wrong = ATTRIBUTE_NAMES.find((name) => !within(state.attributes[name], 1, 99));
  if (wrong) return `${wrong} ${state.attributes[wrong]}`;
  if (!within(career.age, 16, 41)) return `age ${career.age}`;
  if (state.retired) return null;
  const club = state.loan ? state.season.club : (state.contract?.club ?? career.club);
  if (club !== career.club) return `contract with ${club} but plays for ${career.club}`;
  if (state.contract === null && state.offers.length === 0) return 'no contract and no offers';
  if (state.injury && state.injury.weeks <= 0) return 'injury without weeks';
  if (state.offers.some(({ terms }) => !(terms.wage > 0) || terms.years < 1)) return 'bad offer';
  if (new Set(world.state.leagues.flat(2)).size !== world.data.strengths.length) {
    return 'a club is lost';
  }
  const { season } = state;
  if (season.goals < 0 || season.apps > 90) return `season ${JSON.stringify(season)}`;
  return null;
}

export interface CareerSummary {
  /** Overall ability at the end of the years of his life that the plan names. */
  readonly abilities: Readonly<Record<number, number>>;
  readonly state: CareerState;
  readonly weeks: number;
}

/** A whole career from the first contract to the end. `onWeek` may replace it by a copy. */
export function playCareer(
  start: Career,
  bot: CareerBot,
  onWeek: (career: Career, week: number) => Career = (career) => career,
): CareerSummary {
  let career = start;
  const abilities: Record<number, number> = {};
  let weeks = 0;
  for (; !career.state.retired && weeks < 26 * 52; weeks++) {
    abilities[career.age] = career.ability;
    liveWeek(career, bot);
    const fault = findFault(career);
    if (fault) throw new Error(`week ${weeks}: ${fault}`);
    career = onWeek(career, weeks);
  }
  if (!career.state.retired) throw new Error('he never retires');
  return { abilities, state: career.state, weeks };
}

const NET = [
  'wage',
  'bonus',
  'sponsors',
  'shirts',
  'prizes',
  'rent',
  'business',
  'tax',
  'agent',
] as const;

/** Share of everything earned after tax and the agent that is still there, in percent. */
export function savedPercent({ life }: CareerState): number {
  const net = NET.reduce((sum, kind) => sum + (life.book[kind] ?? 0), 0);
  return (100 * life.money) / net;
}

/** Longest spree that is followed. Whoever is not in debt by then never will be. */
const LONGEST_SPREE = 60;

/** Weeks from the first day on which somebody buys everything he can until he owes money. */
export function weeksToDebt(start: Career): number {
  const career = copyCareer(start);
  for (let week = 0; week < LONGEST_SPREE; week++) {
    if (career.state.life.money < 0) return week;
    if (career.state.retired) break;
    liveWeek(career, { ...CAREER_BOTS.avg, style: 'spender' });
  }
  return LONGEST_SPREE;
}

/** A copy that shares nothing with the original. */
export function copyCareer(career: Career): Career {
  return new Career(
    new World(career.world.data, structuredClone(career.world.state)),
    structuredClone(career.state),
    career.life.data,
  );
}
