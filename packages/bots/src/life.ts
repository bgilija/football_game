import {
  CATEGORIES,
  COMPANIONS,
  HOBBIES,
  JOURNEY_LIST,
  type Career,
  type ItemData,
  type LifeAction,
  type Rng,
} from '@pk/core';

/** How somebody handles money and people. */
export type LifeStyle = 'moderate' | 'spender' | 'saver' | 'neglect';

/** What a moderate man pays at most, in weeks of his income after tax. */
const HOUSE_WEEKS = 110;
const CAR_WEEKS = 26;
const TREAT_WEEKS = 0.8;
const STAFF_SHARE = 0.12;

export function answerEvent(career: Career, rng: Rng): void {
  const { event } = career.life.state;
  if (!event) return;
  const choices = career.life.event(event.event)?.choices.length ?? 1;
  career.life.answer(rng.int(0, choices - 1));
}

/** What a journey may cost at most, as a share of what he has saved. */
const JOURNEY_SHARE = 0.25;
/** Chance to spend an afternoon of the week with a hobby. */
const HOBBY_CHANCE = 0.4;

/** Everybody needs a holiday, and most people like something besides football. */
export function enjoyLife(career: Career, style: LifeStyle, rng: Rng): void {
  const { life } = career;
  const { state } = life;
  if (style === 'neglect') return;
  if (life.onBreak && rng.chance(0.4)) {
    const journey = rng.pick(JOURNEY_LIST);
    const companion = rng.pick(COMPANIONS);
    const cheap = life.journeyCost(journey, companion) < state.money * JOURNEY_SHARE;
    if (cheap) life.travel(journey.id, companion);
  }
  if (!rng.chance(HOBBY_CHANCE)) return;
  // Most of them have two that they love, and try others from time to time.
  const first = career.world.state.seed % HOBBIES.length;
  const loved = HOBBIES[(first + rng.int(0, 1) * 5) % HOBBIES.length] ?? 'guitar';
  life.practise(rng.chance(0.2) ? rng.pick(HOBBIES) : loved);
}

/** Uses what is left of the week. Whoever neglects people only trains and rests. */
export function useActions(career: Career, style: LifeStyle): void {
  const { life } = career;
  const { state } = life;
  state.likes ??= 'all';
  if (career.state.energy < 65 || state.wear > 15) life.act('rest');
  if (style === 'neglect') return;
  const due = state.deals.some(({ duty }) => duty - career.now <= 2);
  if (due) life.act('sponsor');
  const needy = (['mates', 'family', 'partner', 'media'] as const satisfies readonly LifeAction[])
    .filter((action) => life.canDo(action))
    .sort((a, b) => state.relations[a] - state.relations[b]);
  for (const action of needy) if (state.actions.left > 0) life.act(action);
  if (life.canDo('business')) life.act('business');
}

export function handleMoney(career: Career, style: LifeStyle, rng: Rng): void {
  const { life } = career;
  const { state } = life;
  for (const { sponsor } of [...state.dealOffers]) {
    if (style === 'neglect') life.refuse(sponsor);
    else life.sign(sponsor);
  }
  if (state.money < 0) {
    if (life.canRescue('agent')) life.rescue('agent');
    else if (state.debtWeeks >= 6 && life.canRescue('plan')) life.rescue('plan');
    return;
  }
  if (style === 'spender') spend(career, rng);
  else if (style === 'moderate') liveWell(career, rng);
}

/** The dearest thing that somebody may buy under some limit. */
function best(career: Career, fits: (item: ItemData) => boolean): ItemData | undefined {
  const { life } = career;
  return life.data.items
    .filter((item) => fits(item) && life.problemWith(item) === null)
    .sort((a, b) => b.price - a.price)[0];
}

/**
 * A comfortable life: a home and a car that suit the income, boots that are not worn out, a few
 * people who help, and something nice from time to time. The rest is saved.
 */
function liveWell(career: Career, rng: Rng): void {
  const { life } = career;
  const { state } = life;
  const { income } = life;
  const buy = (item: ItemData | undefined): void => {
    if (item) life.buy(item.id);
  };
  if (!state.worn['boots']) {
    buy(best(career, ({ category, price }) => category === 'boots' && price <= income * 1.5));
  }
  if (rng.chance(0.3)) {
    const nice = ['style', 'home', 'gear', 'pets'];
    const treats = life.data.items.filter(
      (item) =>
        nice.includes(item.category) &&
        item.price <= income * TREAT_WEEKS * 2 &&
        item.price * 4 > income * TREAT_WEEKS &&
        life.problemWith(item) === null,
    );
    if (treats.length > 0) buy(rng.pick(treats));
  }
  if (career.now % 13 !== 0) return;
  const staff = life.data.items.filter(({ category }) => category === 'staff');
  for (const { id } of [...state.owned]) if (life.item(id).category === 'staff') life.sell(id);
  let left = income * STAFF_SHARE;
  for (const kind of new Set(staff.map((item) => item.kind))) {
    const chosen = staff.filter((item) => item.kind === kind && item.price <= left / 2).at(-1);
    if (chosen && life.buy(chosen.id)) left -= chosen.price;
  }
  for (const [category, weeks] of [
    ['property', HOUSE_WEEKS],
    ['vehicles', CAR_WEEKS],
  ] as const) {
    const mine = state.owned.find(({ id }) => life.item(id).category === category);
    const old = mine ? life.item(mine.id).price : 0;
    const wanted = best(
      career,
      (item) =>
        item.category === category &&
        item.kind !== 'boat' &&
        item.kind !== 'aircraft' &&
        item.price <= income * weeks &&
        item.price <= state.money * 0.7,
    );
    if (!wanted || wanted.price < old * 2.5) continue;
    buy(wanted);
    if (mine) life.sell(mine.id);
  }
}

/** Buys everything he can: first on credit, then with every euro that is left. */
function spend(career: Career, rng: Rng): void {
  const { life } = career;
  const byPrice = [...life.data.items].sort((a, b) => b.price - a.price);
  // The best for every job. A cheaper one would only replace him.
  for (const item of byPrice) {
    const hired = life.state.owned.some(({ id }) => {
      const other = life.item(id);
      return other.category === 'staff' && other.kind === item.kind && other.price >= item.price;
    });
    if (item.category === 'staff' && !hired) life.buy(item.id);
  }
  for (const item of byPrice) if (life.problemWith(item, true) === null) life.buy(item.id, true);
  for (const category of rng.shuffle(CATEGORIES)) {
    for (const item of byPrice) {
      if (item.category === category && item.category !== 'staff') life.buy(item.id);
    }
  }
}
