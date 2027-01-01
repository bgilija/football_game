import abroad from './events/abroad.json' with { type: 'json' };
import business from './events/business.json' with { type: 'json' };
import charity from './events/charity.json' with { type: 'json' };
import family from './events/family.json' with { type: 'json' };
import friends from './events/friends.json' with { type: 'json' };
import hobbies from './events/hobbies.json' with { type: 'json' };
import home from './events/home.json' with { type: 'json' };
import injury from './events/injury.json' with { type: 'json' };
import journeys from './events/journeys.json' with { type: 'json' };
import locker from './events/locker.json' with { type: 'json' };
import luck from './events/luck.json' with { type: 'json' };
import media from './events/media.json' with { type: 'json' };
import money from './events/money.json' with { type: 'json' };
import moving from './events/moving.json' with { type: 'json' };
import network from './events/network.json' with { type: 'json' };
import partner from './events/partner.json' with { type: 'json' };
import rumours from './events/rumours.json' with { type: 'json' };
import stadium from './events/stadium.json' with { type: 'json' };
import training from './events/training.json' with { type: 'json' };
import young from './events/young.json' with { type: 'json' };

/** An event as it is written, see docs/CONTENT_GUIDE.md. All words are English and Serbian. */
export interface EventSource {
  readonly id: string;
  readonly who: string | null;
  readonly needs?: string;
  readonly w?: number;
  readonly pause?: number;
  readonly step?: boolean;
  /** Title and text. */
  readonly t: readonly [string, string];
  readonly x: readonly [string, string];
  /** Choices: label, effects, result, and everything that is seldom needed. */
  readonly c: readonly (readonly [
    en: string,
    sr: string,
    effects: string,
    resultEn: string,
    resultSr: string,
    more?: {
      readonly mem?: number;
      readonly chance?: number;
      readonly on?: string;
      readonly bad?: string;
      readonly badText?: readonly [string, string];
      readonly next?: string;
      readonly badNext?: string;
      readonly in?: number;
      readonly flag?: string;
      readonly badFlag?: string;
    },
  ])[];
}

const files = {
  abroad,
  business,
  charity,
  family,
  friends,
  hobbies,
  home,
  injury,
  journeys,
  locker,
  luck,
  media,
  money,
  moving,
  network,
  partner,
  rumours,
  stadium,
  training,
  young,
};

export const EVENT_SOURCES = Object.entries(files).map(([theme, list]) => ({
  theme,
  list: list as unknown as readonly EventSource[],
}));
