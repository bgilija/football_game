import type { Career } from '@pk/core';
import { money } from '../career/words.ts';
import { Icon, type IconName } from '../Icon.tsx';
import { translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { MyPicture } from './pictures.tsx';

export const LIFE_PAGES = [
  'people',
  'money',
  'shop',
  'home',
  'wardrobe',
  'sponsors',
  'paper',
] as const;
export type LifePlace = (typeof LIFE_PAGES)[number];

const ICONS: Readonly<Record<LifePlace, IconName>> = {
  people: 'people',
  money: 'coin',
  shop: 'bag',
  home: 'house',
  wardrobe: 'shirt',
  sponsors: 'megaphone',
  paper: 'paper',
};

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onOpen: (place: LifePlace) => void;
  readonly onBack: () => void;
}

export function moodKey(mood: number): MessageKey {
  if (mood >= 5) return 'mood.great';
  if (mood >= 1.5) return 'mood.good';
  if (mood > -1.5) return 'mood.even';
  return mood > -5 ? 'mood.low' : 'mood.bad';
}

/** The way to everything away from the pitch. */
export function LifePage({ career, names, onOpen, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  const { state } = life;
  const notes: Partial<Record<LifePlace, string>> = {
    people: text(moodKey(life.mood)),
    money: money(names.language, state.money),
    sponsors: String(state.deals.length + state.dealOffers.length),
    wardrobe: `${text('life.style')} ${Math.round(life.comfort.style)}`,
  };
  const facts: [MessageKey, string][] = [
    ['money.balance', money(names.language, state.money)],
    ['life.fame', String(Math.round(state.fame))],
    ['life.style', String(Math.round(life.comfort.style))],
    ['life.mood', text(moodKey(life.mood))],
  ];
  return (
    <Page language={names.language} name="life" title={text('life.title')} onBack={onBack}>
      <section class="portrait-card">
        <MyPicture career={career} />
        <dl class="facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{text(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div class="tiles">
        {LIFE_PAGES.map((place) => (
          <button key={place} type="button" data-go={place} onClick={() => onOpen(place)}>
            <Icon name={ICONS[place]} size={36} />
            {text(`life.${place}`)}
            {notes[place] && <small>{notes[place]}</small>}
          </button>
        ))}
      </div>
    </Page>
  );
}
