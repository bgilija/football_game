import { itemsOf } from '@pk/content/life';
import { CATEGORIES, WORN, type Career, type Category, type ItemData } from '@pk/core';
import { useState } from 'preact/hooks';
import { money } from '../career/words.ts';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import type { Names } from '../world/names.ts';
import { Page, Tabs } from '../world/parts.tsx';
import { KindPicture, Thing } from './pictures.tsx';
import { thingWords } from './words.ts';

/** A picture that stands for the whole department. */
const SIGNS: Readonly<Record<Category, readonly [kind: string, color: string]>> = {
  boots: ['boots', 'red'],
  gear: ['gloves', 'blue'],
  style: ['jacket', 'purple'],
  vehicles: ['car', 'orange'],
  property: ['house', 'white'],
  home: ['sofa', 'green'],
  collectibles: ['coins', 'gold'],
  pets: ['dog', 'brown'],
  staff: ['service', 'grey'],
  businesses: ['shop', 'yellow'],
};

interface ShopProps {
  readonly career: Career;
  readonly names: Names;
  readonly onCategory: (category: Category) => void;
  readonly onBack: () => void;
}

/** All departments of the shop, plan section 10.5. */
export function ShopPage({ career, names, onCategory, onBack }: ShopProps) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  const { state } = life;
  return (
    <Page language={names.language} name="shop" title={text('life.shop')} onBack={onBack}>
      <Purse career={career} names={names} />
      <div class="tiles">
        {CATEGORIES.map((category) => {
          const mine = state.owned.filter(({ id }) => life.item(id).category === category).length;
          return (
            <button
              key={category}
              type="button"
              data-category={category}
              onClick={() => onCategory(category)}
            >
              <KindPicture kind={SIGNS[category][0]} color={SIGNS[category][1]} />
              {text(`category.${category}`)}
              <small>{mine > 0 ? `${text('shop.mine')}: ${mine}` : itemsOf(category).length}</small>
            </button>
          );
        })}
      </div>
    </Page>
  );
}

function Purse({ career, names }: Pick<ShopProps, 'career' | 'names'>) {
  const { life } = career;
  return (
    <p class="purse">
      <Picture name="coin" /> <b>{money(names.language, life.state.money)}</b>
      <small>
        {life.state.actions.done.includes('shopping')
          ? translate(names.language, 'shop.bargain')
          : `${translate(names.language, 'life.fame')} ${Math.round(life.state.fame)}`}
      </small>
    </p>
  );
}

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly category: Category;
  /** Starts with the things that he has. */
  readonly mine?: boolean;
  /** After everything that was bought, sold or moved. */
  readonly onChange: () => void;
  readonly onBack: () => void;
}

/** One department: everything that can be bought, and what he has of it. */
export function CategoryPage({ career, names, category, mine, onChange, onBack }: Props) {
  const [side, setSide] = useState<'buyable' | 'mine'>(mine ? 'mine' : 'buyable');
  const [kind, setKind] = useState('all');
  const [chosen, setChosen] = useState<string | null>(null);
  const text = (key: MessageKey, values: Readonly<Record<string, string>> = {}): string =>
    format(names.language, key, values);
  const euros = (amount: number): string => money(names.language, amount);
  const { life } = career;
  const { state } = life;
  const items = itemsOf(category);
  const kinds = [...new Set(items.map((item) => item.kind))];
  const owned = new Set(state.owned.map(({ id }) => id));
  const list = items
    .filter(({ id }) => (side === 'mine' ? owned.has(id) : !owned.has(id)))
    .filter((item) => kind === 'all' || item.kind === kind)
    .sort((a, b) => a.price - b.price);
  const item = chosen === null ? null : life.item(chosen);
  const close = (): void => setChosen(null);
  const price = (each: ItemData): string =>
    category === 'staff'
      ? text('thing.upkeep', { price: euros(each.price) })
      : each.price === 0
        ? text('shop.free')
        : euros(life.priceOf(each));
  return (
    <Page
      language={names.language}
      name="category"
      title={text(`category.${category}`)}
      onBack={onBack}
      dialog={
        item && (
          <ItemDialog
            key={item.id}
            career={career}
            names={names}
            item={item}
            onChange={() => {
              onChange();
              close();
            }}
            onClose={close}
          />
        )
      }
    >
      <Purse career={career} names={names} />
      <Tabs
        values={['buyable', 'mine'] as const}
        chosen={side}
        label={(value) => text(`shop.${value}`)}
        onChoose={setSide}
      />
      {side === 'buyable' && kinds.length > 1 && (
        <div class="chips" role="group">
          {['all', ...kinds].map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={each === kind}
              onClick={() => setKind(each)}
            >
              {each === 'all' ? text('shop.all') : text(`kind.${each}` as MessageKey)}
            </button>
          ))}
        </div>
      )}
      {list.length === 0 && <p class="empty">{text('shop.empty')}</p>}
      <ul class="choices goods">
        {list.map((each) => {
          const problem = side === 'mine' ? null : life.problemWith(each);
          return (
            <li key={each.id}>
              <button
                type="button"
                data-item={each.id}
                class={problem ? 'far' : ''}
                onClick={() => setChosen(each.id)}
              >
                <Thing item={each} />
                <span>
                  {names.item(each.id)}
                  <small>
                    {side === 'mine' ? stateWords(career, names, each) : thingWords(names, each)}
                  </small>
                </span>
                {side === 'buyable' && <b>{price(each)}</b>}
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}

/** What is special about a thing that he has. */
function stateWords(career: Career, names: Names, item: ItemData): string {
  const { life } = career;
  const mine = life.state.owned.find(({ id }) => id === item.id);
  const say = (key: MessageKey, values: Readonly<Record<string, string>> = {}): string =>
    format(names.language, key, values);
  const parts: string[] = [];
  if (Object.values(life.state.worn).includes(item.id)) parts.push(say('shop.inUse'));
  if (mine?.rented) parts.push(say('shop.rented'));
  if (mine?.matches) parts.push(say('shop.wornOut', { count: String(mine.matches) }));
  if (mine?.care !== undefined) {
    parts.push(say('shop.care', { count: String(Math.round(mine.care)) }));
  }
  const value = life.resale(item.id);
  if (value > 0) parts.push(say('shop.value', { price: money(names.language, value) }));
  return parts.join(' · ') || thingWords(names, item);
}

interface DialogProps {
  readonly career: Career;
  readonly names: Names;
  readonly item: ItemData;
  readonly onChange: () => void;
  readonly onClose: () => void;
}

/** One thing with everything that can be done with it. */
function ItemDialog({ career, names, item, onChange, onClose }: DialogProps) {
  const { life } = career;
  const { state } = life;
  const { id, category } = item;
  const text = (key: MessageKey, values: Readonly<Record<string, string>> = {}): string =>
    format(names.language, key, values);
  const euros = (amount: number): string => money(names.language, amount);
  const mine = state.owned.find((each) => each.id === id);
  const used = Object.values(state.worn).includes(id);
  const problem = mine ? null : life.problemWith(item);
  const plan = mine ? null : life.instalment(item);
  const creditProblem = plan && life.problemWith(item, true);
  const act = (does: () => unknown) => () => {
    does();
    onChange();
  };
  const buttons: { label: string; name: string; disabled?: boolean; onClick: () => void }[] = [];
  if (!mine) {
    const price = euros(life.priceOf(item));
    buttons.push({
      label: text(category === 'staff' ? 'shop.hire' : item.price > 0 ? 'shop.buy' : 'shop.take', {
        price,
      }),
      name: 'buy',
      disabled: problem !== null,
      onClick: act(() => life.buy(id)),
    });
    if (plan && problem !== 'fame' && problem !== 'age') {
      buttons.push({
        label: text('shop.credit', { down: euros(plan.down), weekly: euros(plan.weekly) }),
        name: 'credit',
        disabled: creditProblem !== null,
        onClick: act(() => life.buy(id, true)),
      });
    }
  } else {
    if (WORN.includes(category)) {
      const home = category === 'home';
      const [on, off] = home
        ? (['shop.place', 'shop.store'] as const)
        : (['shop.wear', 'shop.takeOff'] as const);
      const full = home && !used && !state.worn[item.kind] && !life.hasSpace;
      buttons.push({
        label: text(full ? 'shop.full' : used ? off : on),
        name: 'wear',
        disabled: full,
        onClick: act(() => life.wear(id)),
      });
    }
    if (category === 'property') {
      buttons.push({
        label: text(used ? 'shop.lodgings' : 'shop.live'),
        name: 'live',
        onClick: act(() => life.moveTo(used ? null : id)),
      });
      buttons.push({
        label: text(mine.rented ? 'shop.rentEnd' : 'shop.rentOut'),
        name: 'rent',
        onClick: act(() => life.rentOut(id, !mine.rented)),
      });
    }
    const value = life.resale(id);
    const leave: MessageKey =
      category === 'staff'
        ? 'shop.dismiss'
        : category === 'pets'
          ? 'shop.giveAway'
          : value > 0
            ? 'shop.sell'
            : 'shop.drop';
    buttons.push({
      label: text(leave, { price: euros(value) }),
      name: 'sell',
      onClick: act(() => life.sell(id)),
    });
  }
  const reason =
    problem &&
    text(problem === 'money' && category === 'staff' ? 'problem.staff' : `problem.${problem}`, {
      count: String(item.fame ?? 0),
    });
  return (
    <div class="curtain" onClick={onClose}>
      <div
        class="dialog offer"
        role="dialog"
        aria-label={names.item(id)}
        onClick={(event) => event.stopPropagation()}
      >
        <Thing item={item} />
        <p>{names.item(id)}</p>
        <p class="detail">{thingWords(names, item)}</p>
        {reason && <p class="detail alert">{reason}</p>}
        {!reason && creditProblem === 'credit' && <p class="detail">{text('problem.credit')}</p>}
        {buttons.map(({ label, name, disabled, onClick }, index) => (
          <button
            key={name}
            type="button"
            // The first one is what most people came for.
            class={index === 0 && !disabled ? 'keep' : ''}
            data-deal={name}
            disabled={disabled}
            onClick={onClick}
          >
            {label}
          </button>
        ))}
        <button type="button" data-deal="close" onClick={onClose}>
          {text('shop.close')}
        </button>
      </div>
    </div>
  );
}
