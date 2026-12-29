import {
  ATTRIBUTE_NAMES,
  bonusOf,
  furnitureOf,
  spaceOf,
  type Career,
  type Category,
} from '@pk/core';
import { decimal, format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { MyPicture, RoomPicture, Thing } from './pictures.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onCategory: (category: Category, mine: boolean) => void;
  readonly onBack: () => void;
}

const signed = (language: Language, value: number): string =>
  `${value < 0 ? '−' : '+'}${decimal(language, Math.abs(value))}`;

/** The place he lives in, with everything that stands there. */
export function HomePage({ career, names, onCategory, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  const { state, items } = life;
  const residence = state.worn['residence'];
  const count = furnitureOf(state, items).length;
  return (
    <Page
      language={names.language}
      name="home"
      title={residence === undefined ? text('home.lodgings') : names.item(residence)}
      onBack={onBack}
      footer={
        <>
          <button
            type="button"
            data-category="property"
            onClick={() => onCategory('property', true)}
          >
            {text('category.property')}
          </button>
          <button type="button" data-category="home" onClick={() => onCategory('home', count > 0)}>
            {text('category.home')}
          </button>
        </>
      }
    >
      <RoomPicture career={career} />
      <dl class="facts">
        <div>
          <dt>
            {format(names.language, 'home.furniture', {
              count: String(count),
              space: String(spaceOf(state, items)),
            })}
          </dt>
          <dd />
        </div>
        <div>
          <dt>{text('home.recovery')}</dt>
          <dd>
            {text('player.energy')} {signed(names.language, life.recovery)}
          </dd>
        </div>
        <div>
          <dt>
            {text('home.wear')}
            <small>{text('home.wearAbout')}</small>
          </dt>
          <dd>
            {text('player.energy')} −{Math.round(state.wear)}
          </dd>
        </div>
      </dl>
      <ul class="placed">
        {furnitureOf(state, items).map((item) => (
          <li key={item.id}>
            <Thing item={item} />
            {names.item(item.id)}
          </li>
        ))}
      </ul>
    </Page>
  );
}

/** What a pair of boots adds differs on a dry and on a wet pitch. */
function bonusRange(names: Names, dry: number, wet: number): string {
  const [low, high] = [Math.min(dry, wet), Math.max(dry, wet)];
  const from = decimal(names.language, low);
  return low === high ? `+${from}` : `+${from}–${decimal(names.language, high)}`;
}

/** What he wears, and what it does for him on the pitch. */
export function WardrobePage({ career, names, onCategory, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  const { state, items } = life;
  const dry = bonusOf(state, items, 'dry');
  const wet = bonusOf(state, items, 'wet');
  const helped = ATTRIBUTE_NAMES.filter((name) => (dry[name] ?? 0) + (wet[name] ?? 0) > 0);
  const boots = state.worn['boots'];
  const worn = Object.values(state.worn).filter((id) => life.item(id).category === 'style');
  return (
    <Page
      language={names.language}
      name="wardrobe"
      title={text('life.wardrobe')}
      onBack={onBack}
      footer={
        <>
          {(['boots', 'gear', 'style'] as const).map((category) => (
            <button
              key={category}
              type="button"
              data-category={category}
              onClick={() => onCategory(category, category === 'style' ? worn.length > 0 : true)}
            >
              {text(`category.${category}`)}
            </button>
          ))}
        </>
      }
    >
      <section class="portrait-card tall">
        <MyPicture career={career} />
        <dl class="facts">
          {(
            [
              ['life.style', String(Math.round(life.comfort.style))],
              ['category.boots', boots === undefined ? text('wardrobe.boots') : names.item(boots)],
              ...helped.map(
                (name) =>
                  [`attribute.${name}`, bonusRange(names, dry[name] ?? 0, wet[name] ?? 0)] as const,
              ),
            ] as readonly (readonly [MessageKey, string])[]
          ).map(([label, value]) => (
            <div key={label}>
              <dt>{text(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <ul class="placed">
        {worn.map((id) => (
          <li key={id}>
            <Thing item={life.item(id)} />
            {names.item(id)}
          </li>
        ))}
      </ul>
      {helped.length === 0 && <p class="empty">{text('wardrobe.noBonus')}</p>}
    </Page>
  );
}
