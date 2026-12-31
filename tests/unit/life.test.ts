import { readFile } from 'node:fs/promises';
import {
  CAREER_BOTS,
  copyCareer,
  findFault,
  liveWeek,
  startCareer,
  weeksToDebt,
  type CareerBot,
} from '@pk/bots';
import { EVENT_WORDS, ITEM_INFO, itemsOf, LIFE, SPONSOR_INFO, STORY_WORDS } from '@pk/content/life';
import { EVENT_SCHEMA, ITEM_SCHEMAS, SPONSOR_SCHEMA, STORY_SCHEMA } from '@pk/content/life-schema';
import { EVENT_SOURCES } from '@pk/content/life-events';
import { WORLD, WORLD_COUNTRIES } from '@pk/content/world';
import {
  bonusOf,
  Career,
  CATEGORIES,
  collectionValue,
  createCareer,
  createWorld,
  hashState,
  MEMORIES,
  MOST_BONUS,
  PATIENCE,
  readSave,
  RELATIONS,
  remember,
  taxOn,
  WEEK_ACTIONS,
  WORN,
  World,
  type CareerState,
  type ChoiceData,
  type ItemData,
} from '@pk/core';
import { hasPicture } from '@pk/game/things';
import { languages } from '@pk/ui';
import { hintOf } from '../../packages/ui/src/life/words.ts';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { normalize } from '../../tools/world/names.ts';

const serbia = WORLD_COUNTRIES.findIndex(({ code }) => code === 'RS');

function begin(seed = 5): Career {
  return startCareer(WORLD, seed, serbia, LIFE);
}

/** Somebody with an income, a coach who likes him, and money. */
function grown(seed = 5, money = 0): Career {
  const young = begin(seed);
  const older = { ...young.state, born: young.state.born - 8 * 52 };
  const career = new Career(young.world, older, LIFE);
  const { state } = career;
  if (state.contract) state.contract = { ...state.contract, wage: 10_000 };
  if (money > 0) {
    state.life.money += money;
    state.life.book.gifts = (state.life.book.gifts ?? 0) + money;
  }
  return career;
}

function advance(career: Career): void {
  if (career.life.state.event) career.life.answer(0);
  if (career.decision === 'injury') career.recover('calm');
  if (career.decision === 'contract') career.accept(career.state.offers[0]?.id ?? 0);
  career.advance();
}

const read = async (name: string): Promise<unknown> =>
  JSON.parse(await readFile(`packages/content/src/life/${name}.json`, 'utf8')) as unknown;

describe('content', () => {
  it.each(CATEGORIES)('%s has the right form', async (category) => {
    const result = ITEM_SCHEMAS[category].safeParse(await read(category));
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it('has sponsors, news and events of the right form', async () => {
    expect(SPONSOR_SCHEMA.safeParse(await read('sponsors')).error?.issues ?? []).toEqual([]);
    expect(STORY_SCHEMA.safeParse(await read('stories')).error?.issues ?? []).toEqual([]);
    for (const { theme, list } of EVENT_SOURCES) {
      const { error } = EVENT_SCHEMA.safeParse(list);
      expect(error?.issues ?? [], theme).toEqual([]);
    }
  });

  it('has a different kind for everything that is worn in different places', () => {
    const owner = new Map<string, string>();
    for (const category of WORN) {
      for (const { kind } of itemsOf(category)) {
        expect(owner.get(kind) ?? category).toBe(category);
        owner.set(kind, category);
      }
    }
  });

  it('names every kind of thing in both languages', () => {
    for (const { kind, category } of LIFE.items) {
      if (category === 'boots' || category === 'pets') continue;
      for (const { messages } of Object.values(languages)) {
        expect(Object.keys(messages)).toContain(`kind.${kind}`);
      }
    }
  });

  it('asks only for facts that the game knows', () => {
    const career = grown();
    const known = new Set(Object.keys(career.life.facts));
    const flags = new Set(
      LIFE.events.flatMap(({ choices }) =>
        choices.flatMap(({ flag, bad }) => [flag, bad?.flag].filter(Boolean)),
      ),
    );
    for (const { id, needs } of LIFE.events) {
      for (const { fact } of needs) {
        const flag = fact.startsWith('flag:') ? fact.slice(5) : null;
        expect(flag === null ? known.has(fact) : flags.has(flag), `${id}: ${fact}`).toBe(true);
      }
    }
  });

  it('continues every chain and reaches every step', () => {
    const steps = new Set(LIFE.events.filter(({ step }) => step).map(({ id }) => id));
    const reached = LIFE.events.flatMap(({ choices }) =>
      choices.flatMap(({ next, bad }) => [next?.event, bad?.next?.event].filter((id) => id)),
    );
    expect(new Set(reached)).toEqual(steps);
    const words = [...EVENT_WORDS.values()].flatMap(({ title, text, choices }) => [
      title,
      text,
      ...choices.flatMap(({ label, result, bad }) => [label, result, bad]),
    ]);
    const others = [...STORY_WORDS.values(), ...[...ITEM_INFO.values()].map(({ name }) => name)];
    for (const pair of [...words, ...others]) {
      const [en, sr] = pair.map((text) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name));
      for (const name of [...(en ?? []), ...(sr ?? [])]) {
        expect([
          'name',
          'club',
          'me',
          'rival',
          'other',
          'goals',
          'count',
          'score',
          'item',
          'sponsor',
        ]).toContain(name);
      }
    }
  });

  it('names no real brand or competition', async () => {
    const list = await readFile('tests/data/brands-and-competitions.txt', 'utf8');
    const real = new Set(list.split('\n').filter(Boolean).map(normalize));
    const names = [
      ...[...SPONSOR_INFO.values()].map(({ name }) => name),
      ...itemsOf('boots').map(({ id }) => ITEM_INFO.get(id)?.name[0] ?? ''),
    ];
    expect(names.filter((name) => real.has(normalize(name)))).toEqual([]);
  });

  describe('decisions', () => {
    /** What a choice brings on average, with every kind of effect in points of a relation. */
    const WEIGHTS: Partial<Record<string, number>> = { fame: 5, money: 6, energy: 0.35, calm: 1.5 };
    const average = ({ effects, chance = 1, bad }: ChoiceData): Map<string, number> => {
      const sum = new Map<string, number>();
      for (const [part, share] of [
        [effects, chance],
        [bad?.effects ?? {}, 1 - chance],
      ] as const) {
        for (const [name, value] of Object.entries(part)) {
          sum.set(name, (sum.get(name) ?? 0) + value * share * (WEIGHTS[name] ?? 1));
        }
      }
      return sum;
    };
    const worth = (sum: Map<string, number>): number =>
      [...sum.values()].reduce((total, value) => total + value, 0);

    it('never have an answer that is better in everything', () => {
      for (const { id, choices } of LIFE.events) {
        const all = choices.map(average);
        for (const one of all) {
          for (const other of all) {
            if (one === other) continue;
            const names = [...new Set([...one.keys(), ...other.keys()])];
            const beats = names.every(
              (name) => (one.get(name) ?? 0) >= (other.get(name) ?? 0) - 1e-9,
            );
            expect(beats, `${id}: one answer beats another`).toBe(false);
          }
        }
        const [best = 0, second = 0] = all.map(worth).sort((a, b) => b - a);
        expect(best - second, `${id}: one answer is far better`).toBeLessThan(3);
      }
    });

    it('have a price or a risk almost always, and often nobody knows how they end', () => {
      const choices = LIFE.events.flatMap((event) => event.choices);
      const free = choices.filter(
        ({ effects, chance }) =>
          chance === undefined && Object.values(effects).every((value) => value >= 0),
      );
      expect(free.length / choices.length).toBeLessThan(0.03);
      const risky = choices.filter(({ chance }) => chance !== undefined);
      expect(risky.length / choices.length).toBeGreaterThan(0.2);
    });

    it('go better for somebody who is known, calm or liked', () => {
      const { life } = grown();
      const risky = LIFE.events
        .flatMap(({ choices }) => choices)
        .filter(({ on }) => on !== undefined);
      expect(risky.length).toBeGreaterThan(50);
      const set = (value: number): void => {
        life.state.fame = value;
        life.state.calm = (value - 50) / 5;
        for (const name of RELATIONS) life.state.relations[name] = value;
      };
      for (const choice of risky) {
        set(0);
        const low = life.chanceOf(choice);
        set(100);
        expect(life.chanceOf(choice)).toBeGreaterThan(low + 0.2);
        expect(low).toBeGreaterThanOrEqual(0.1);
      }
    });

    it('do not tell beforehand who will like them', () => {
      for (const { choices } of LIFE.events) {
        for (const choice of choices) {
          for (const language of ['en', 'sr'] as const) {
            const hint = hintOf(language, choice);
            expect(hint).not.toMatch(/[+\d−-]\d/);
            const { messages } = languages[language];
            for (const name of RELATIONS) {
              expect(hint).not.toContain(messages[`effect.${name}.up`]);
              expect(hint).not.toContain(messages[`effect.${name}.down`]);
            }
          }
        }
      }
    });
  });

  it('lets every event happen to somebody, and only persons remember', () => {
    for (const { id, who, choices } of LIFE.events) {
      if (who === null)
        expect(
          choices.every(({ memory }) => !memory),
          id,
        ).toBe(true);
    }
  });
});

describe('money', () => {
  it('takes more from those who earn more', () => {
    expect(taxOn(1000)).toBe(150);
    expect(taxOn(10_000)).toBe(225 + 2550);
    expect(taxOn(100_000) / 100_000).toBeGreaterThan(0.35);
    expect(taxOn(0)).toBe(0);
  });

  it('writes a line for every euro, whatever he does', () => {
    const items = fc.constantFrom(...LIFE.items.map(({ id }) => id));
    const deed = fc.oneof(
      fc.record({ do: fc.constant('buy' as const), id: items, credit: fc.boolean() }),
      fc.record({ do: fc.constant('sell' as const), place: fc.nat(30) }),
      fc.record({ do: fc.constant('rescue' as const), way: fc.constantFrom('plan', 'agent') }),
      fc.record({ do: fc.constant('week' as const) }),
      fc.record({ do: fc.constant('move' as const), place: fc.nat(30) }),
    );
    fc.assert(
      fc.property(
        fc.nat(40),
        fc.nat(2_000_000),
        fc.array(deed, { maxLength: 40 }),
        (seed, money, deeds) => {
          const career = grown(seed, money);
          const { life } = career;
          for (const each of deeds) {
            if (each.do === 'buy') life.buy(each.id, each.credit);
            else if (each.do === 'rescue') life.rescue(each.way as 'plan' | 'agent');
            else if (each.do === 'week') advance(career);
            else {
              const { id } =
                life.state.owned[each.place % Math.max(1, life.state.owned.length)] ?? {};
              if (id && each.do === 'sell') life.sell(id);
              else if (id) life.moveTo(id);
            }
            expect(findFault(career)).toBeNull();
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('never sells what he cannot pay, and lets him pay slowly', () => {
    const career = grown(5, 50_000);
    const { life } = career;
    const house = life.item('p05');
    expect(life.buy(house.id)).toBe(false);
    expect(life.problemWith(house)).toBe('money');
    expect(life.buy(house.id, true)).toBe(true);
    expect(life.state.money).toBe(50_000 - Math.round(house.price * 0.15));
    expect(life.state.worn['residence']).toBe(house.id);
    const [loan] = life.state.loans;
    const { left } = loan ?? { left: 0 };
    // The first instalment comes after a month.
    for (let week = 0; week < 4; week++) advance(career);
    expect(life.state.book.rates ?? 0).toBe(0);
    advance(career);
    expect(life.state.book.rates).toBe(-(loan?.weekly ?? 0));
    expect(loan?.left).toBe(left - 1);
    // Selling pays the rest.
    life.sell(house.id);
    expect(life.state.loans).toEqual([]);
    expect(life.state.worn['residence']).toBeUndefined();
  });

  it('leads out of every debt without ending the career', () => {
    const career = grown(6, 400_000);
    const spender: CareerBot = { ...CAREER_BOTS.avg, style: 'spender' };
    let week = 0;
    for (; week < 80 && career.life.state.money >= 0; week++) liveWeek(career, spender);
    expect(week).toBeLessThan(80);
    const helped = copyCareer(career);
    // Nobody does anything: the bank waits, then sells, and he goes on.
    let sold = false;
    for (let i = 0; i < PATIENCE + 2; i++) {
      advance(career);
      sold ||= career.state.news.some(({ kind }) => kind === 'bank');
      career.state.news = [];
    }
    expect(sold).toBe(true);
    for (let i = 0; i < 100; i++) advance(career);
    expect(career.state.retired).toBeNull();
    expect(career.life.state.money).toBeGreaterThan(-20 * career.life.income);
    // Or he agrees on a plan at once.
    const { life } = helped;
    life.rescue('plan');
    expect(life.state.money).toBeGreaterThanOrEqual(0);
    expect(life.canRescue('plan')).toBe(false);
    expect(life.problemWith(life.item('p01'), true)).not.toBeNull();
  });

  it('lets somebody who buys everything run out of money', () => {
    const career = grown(7, 200_000);
    expect(weeksToDebt(career)).toBeLessThan(40);
  });

  it('keeps the value of collections within limits', () => {
    for (const item of itemsOf('collectibles')) {
      for (let week = 0; week < 520; week += 26) {
        const value = collectionValue(item, 4, 2026 * 52 + week);
        expect(value).toBeGreaterThanOrEqual(item.price * 0.25 - 1);
        expect(value).toBeLessThanOrEqual(item.price * 4 + 1);
      }
    }
  });
});

describe('things', () => {
  it('never help more than eight points on an attribute', () => {
    const career = grown(5, 5_000_000);
    const { life } = career;
    life.state.fame = 100;
    const heavy = itemsOf('gear');
    for (const { id } of [...itemsOf('boots').slice(-1), ...heavy]) life.buy(id);
    for (const ground of ['dry', 'wet'] as const) {
      for (const value of Object.values(bonusOf(life.state, life.items, ground))) {
        expect(value).toBeLessThanOrEqual(MOST_BONUS);
      }
    }
    // All of it together, as if every kind could be worn at once.
    const all: ItemData[] = heavy.map((item) => ({ ...item, attributes: { stamina: 3 } }));
    const catalogue = new Map(all.map((item) => [item.id, item]));
    expect(bonusOf(life.state, catalogue, 'dry').stamina).toBe(MOST_BONUS);
  });

  it('lets boots wear out, and wrong ones help less', () => {
    const career = grown(5, 10_000);
    const { life } = career;
    life.buy('b07');
    expect(bonusOf(life.state, life.items, 'wet')).toEqual({ defending: 1, strength: 2 });
    expect(bonusOf(life.state, life.items, 'dry')).toEqual({ defending: 0.5, strength: 1 });
    expect(life.attributes('wet').strength).toBeCloseTo(career.state.attributes.strength + 2, 5);
    for (let match = 0; match < 60 && life.state.worn['boots']; match++) {
      for (const next of career.engagements()) if (next.role !== 'out') career.simulate(next, 1);
      advance(career);
    }
    expect(life.state.owned.some(({ id }) => id === 'b07')).toBe(false);
  });

  it('stores furniture for which there is no room', () => {
    const career = grown(5, 100_000);
    const { life } = career;
    for (const id of ['h01', 'h07', 'h12', 'h17', 'h22']) life.buy(id);
    const placed = (): number =>
      Object.values(life.state.worn).filter((id) => life.item(id).category === 'home').length;
    expect(placed()).toBe(3);
    expect(life.wear('h22')).toBe(false);
    life.buy('p04');
    expect(life.wear('h22')).toBe(true);
    expect(placed()).toBe(4);
    life.moveTo(null);
    expect(placed()).toBe(3);
  });
});

describe('a week', () => {
  it('has a few actions, each of them once', () => {
    const career = grown();
    const { life } = career;
    while (career.engagements().length >= 2) advance(career);
    expect(life.state.actions.left).toBe(WEEK_ACTIONS);
    expect(life.canDo('sponsor')).toBe(false);
    const before = life.state.relations.family;
    expect(life.act('family')).toBe(true);
    expect(life.act('family')).toBe(false);
    expect(life.state.relations.family).toBeGreaterThan(before);
    career.train('targets', 1.2);
    expect(life.state.actions.left).toBe(WEEK_ACTIONS - 2);
    life.act('media');
    expect(life.act('rest')).toBe(false);
  });

  it('can be filled at once, but leaves the exercise to him', () => {
    const career = grown();
    career.life.suggest();
    expect(career.canTrain).toBe(true);
    expect(career.life.state.actions.left).toBe(1);
    career.state.training.best.targets = 1.2;
    career.life.suggest();
    expect(career.life.state.actions.left).toBe(0);
  });

  it('lets relations fade when nobody looks after them', () => {
    const career = grown();
    const { relations } = career.life.state;
    relations.family = 80;
    relations.mates = 80;
    for (let week = 0; week < 25; week++) career.life.endWeek();
    expect(relations.family).toBeLessThan(65);
    expect(relations.mates).toBeLessThan(60);
  });
});

describe('people', () => {
  it('remember at least ten things, and first of all what mattered', () => {
    const { coach } = begin().life.state;
    remember(coach, 'worst', -3, 0);
    for (let i = 0; i < 30; i++) remember(coach, `small ${i}`, 0.5, i);
    expect(coach.memories).toHaveLength(MEMORIES);
    expect(MEMORIES).toBeGreaterThanOrEqual(10);
    expect(coach.memories.some(({ id }) => id === 'worst')).toBe(true);
    expect(coach.memories.at(-1)?.id).toBe('small 29');
  });

  it('react to what happened before', () => {
    const [kind, angry] = [grown(), grown()];
    for (let i = 0; i < 6; i++) remember(kind.life.state.coach, `good ${i}`, 3, kind.now);
    for (let i = 0; i < 6; i++) remember(angry.life.state.coach, `bad ${i}`, -3, angry.now);
    for (const career of [kind, angry]) {
      career.life.state.relations.coach = 50;
      for (let week = 0; week < 40; week++) career.life.endWeek();
    }
    expect(kind.life.state.relations.coach).toBeGreaterThan(angry.life.state.relations.coach + 3);
  });

  it('have three traits each', () => {
    const { coach, agent, mates } = begin().life.state;
    for (const { traits } of [coach, agent, ...mates]) expect(new Set(traits).size).toBe(3);
    expect(mates).toHaveLength(3);
  });
});

describe('sponsors', () => {
  it('never sign two rivals, and punish broken promises step by step', () => {
    const career = grown();
    const { life } = career;
    life.state.fame = 60;
    const fields = new Map(LIFE.sponsors.map(({ id, field }) => [id, field]));
    let [warned, fined, over] = [0, 0, 0];
    for (let week = 0; week < 260; week++) {
      for (const { sponsor } of [...life.state.dealOffers]) life.sign(sponsor);
      life.state.fame = 60;
      const own = life.state.deals.map(({ sponsor }) => fields.get(sponsor));
      expect(new Set(own).size).toBe(own.length);
      advance(career);
      const { news } = career.state;
      warned += news.filter(({ kind }) => kind === 'dealWarning').length;
      fined += news.filter(({ kind }) => kind === 'dealFine').length;
      over += news.filter(({ kind }) => kind === 'dealOver').length;
      career.state.news = [];
      if (career.state.retired) break;
    }
    expect(warned).toBeGreaterThan(fined - 1);
    expect(fined).toBeGreaterThan(0);
    expect(over).toBeGreaterThan(0);
  });
});

describe('events', () => {
  it('never come again within thirty weeks, and all can be answered', () => {
    const career = begin(9);
    const last = new Map<string, number>();
    let count = 0;
    for (let week = 0; week < 420 && !career.state.retired; week++) {
      const { event } = career.life.state;
      if (event) {
        count++;
        expect(week - (last.get(event.event) ?? -100)).toBeGreaterThanOrEqual(30);
        last.set(event.event, week);
      }
      liveWeek(career, CAREER_BOTS.avg);
      expect(findFault(career)).toBeNull();
    }
    expect(count).toBeGreaterThan(150);
  });

  it('make him decide before the week ends', () => {
    const career = begin();
    while (!career.life.state.event) advance(career);
    expect(career.decision).toBe('event');
    expect(() => career.advance()).toThrow();
    career.life.answer(0);
    expect(career.decision).toBeNull();
    expect(() => career.life.answer(0)).toThrow();
  });
});

describe('news', () => {
  it('tell what really happened', () => {
    const career = grown();
    const { life } = career;
    const [next] = career.engagements();
    if (!next) throw new Error('no match');
    const performance = {
      minutes: 90,
      rating: 9.4,
      goals: 3,
      assists: 0,
      booked: false,
      sentOff: false,
      energy: 60,
    };
    career.finish(next, career.tieOf(next, [4, 1]), performance);
    advance(career);
    const printed = life.state.stories.map(({ id }) => id.replace(/ \d+$/, ''));
    expect(printed).toContain('hat-trick');
    expect(life.state.stories[0]?.values.goals).toBe(3);
  });
});

describe('old saves', () => {
  it('get a life with the opinions and some of the money they had', () => {
    const world = createWorld(WORLD, 8, 2026);
    const club = WORLD.countries[serbia]?.leagues[0]?.[2] ?? 0;
    const person = { name: null, nation: serbia, position: 'winger', foot: 'left' } as const;
    const career: Partial<CareerState> = createCareer(world, person, club);
    delete career.life;
    const old = {
      world: world.state,
      career: {
        ...career,
        trust: 71,
        fans: 33,
        earned: 100_000,
        training: { done: { drill: 'rest', value: 0.5 }, focus: 'wall', best: {} },
      },
      match: null,
    };
    const game = JSON.parse(JSON.stringify(old)) as object;
    const text = JSON.stringify({ saveVersion: 2, savedAt: 5, hash: hashState(game), game });
    const loaded = readSave(text);
    if (!loaded.ok) throw new Error(loaded.problem);
    const again = new Career(new World(WORLD, loaded.game.world), loaded.game.career, LIFE);
    expect(again.life.state.relations).toMatchObject({ coach: 71, fans: 33 });
    expect(again.life.state.money).toBe(20_000);
    expect(again.canTrain).toBe(true);
    for (let week = 0; week < 20; week++) advance(again);
    expect(findFault(again)).toBeNull();
    expect(RELATIONS.every((name) => again.life.state.relations[name] >= 0)).toBe(true);
  });
});

describe('vehicles', () => {
  it('lets a boy of sixteen buy a bicycle, but nothing with a motor', () => {
    const career = startCareer(WORLD, 5, 60, LIFE);
    const { life } = career;
    expect(career.age).toBe(16);
    life.state.money = 100_000;
    const vehicles = LIFE.items.filter(({ category }) => category === 'vehicles');
    for (const item of vehicles) {
      if (item.kind === 'bicycle') expect(life.problemWith(item), item.id).toBeNull();
      else expect(life.problemWith(item), item.id).toBe('age');
    }
  });
});

describe('pictures', () => {
  it('exist for every kind of thing', () => {
    const missing = LIFE.items
      .filter(({ category, kind }) => category !== 'staff' && !hasPicture(kind))
      .map(({ kind }) => kind);
    expect(missing).toEqual([]);
  });
});
