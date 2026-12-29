import { PEOPLE, WORLD, WORLD_COUNTRIES } from '@pk/content/world';
import { PLAYABLE_POSITIONS, type CareerPerson, type Confederation } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { translate, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import { FormationPicture } from '../match/MiniPitch.tsx';
import { ConfederationTabs } from './ContinentPage.tsx';
import { CountryList } from './CountriesPage.tsx';
import type { Names } from './names.ts';
import { Page, Tabs } from './parts.tsx';

interface Props {
  readonly names: Names;
  readonly onStart: (club: number, person: CareerPerson) => void;
  readonly onBack: () => void;
}

type Step = 'person' | 'nation' | 'country' | 'club';

const LONGEST = 20;

function randomName(nation: number): { first: string; last: string } {
  const people = PEOPLE[WORLD_COUNTRIES[nation]?.tongue ?? ''];
  const one = (list: readonly string[]): string =>
    list[Math.floor(Math.random() * list.length)] ?? '';
  return { first: one(people?.first ?? []), last: one(people?.last ?? []) };
}

/** Who he is, and the club in whose youth side he begins. */
export function NewGamePage({ names, onStart, onBack }: Props) {
  const home = WORLD_COUNTRIES.findIndex(
    ({ code }) => code === (names.language === 'sr' ? 'RS' : 'ENG'),
  );
  const [step, setStep] = useState<Step>('person');
  const [nation, setNation] = useState(home);
  const [name, setName] = useState(() => randomName(home));
  const [position, setPosition] = useState<CareerPerson['position']>('striker');
  const [foot, setFoot] = useState<CareerPerson['foot']>('right');
  const [confederation, setConfederation] = useState<Confederation>('europe');
  const [country, setCountry] = useState(home);
  const [level, setLevel] = useState(0);
  const text = (key: MessageKey): string => translate(names.language, key);
  const leagues = WORLD.countries[country]?.leagues ?? [];
  const valid = name.last.trim().length > 0;
  if (step === 'person') {
    return (
      <Page
        language={names.language}
        name="new-person"
        title={text('new.person')}
        onBack={onBack}
        footer={
          <button type="button" class="keep" disabled={!valid} onClick={() => setStep('club')}>
            {text('match.continue')}
          </button>
        }
      >
        <div class="names">
          <input
            type="text"
            name="first"
            value={name.first}
            maxLength={LONGEST}
            aria-label={text('new.first')}
            onInput={(event) => setName({ ...name, first: event.currentTarget.value })}
          />
          <input
            type="text"
            name="last"
            value={name.last}
            maxLength={LONGEST}
            aria-label={text('new.last')}
            onInput={(event) => setName({ ...name, last: event.currentTarget.value })}
          />
          <button
            type="button"
            class="icon"
            aria-label={text('new.random')}
            onClick={() => setName(randomName(nation))}
          >
            <Icon name="change" size={22} />
          </button>
        </div>
        <button type="button" class="wide" data-choose="nation" onClick={() => setStep('nation')}>
          {names.country(nation)} · {text('new.change')}
        </button>
        <FormationPicture position={position} />
        <Tabs
          values={PLAYABLE_POSITIONS}
          chosen={position}
          label={(value) => text(`position.${value}`)}
          onChoose={setPosition}
        />
        <Tabs
          values={['left', 'right'] as const}
          chosen={foot}
          label={(value) => text(`foot.${value}`)}
          onChoose={setFoot}
        />
      </Page>
    );
  }
  if (step === 'nation' || step === 'country') {
    const back = step === 'nation' ? 'person' : 'club';
    return (
      <Page
        language={names.language}
        name="new-country"
        title={text(step === 'nation' ? 'new.nation' : 'new.country')}
        onBack={() => setStep(back)}
      >
        <ConfederationTabs names={names} chosen={confederation} onChoose={setConfederation} />
        <CountryList
          names={names}
          confederation={confederation}
          onCountry={(index) => {
            setCountry(index);
            setLevel(0);
            if (step === 'nation') {
              setNation(index);
              setName(randomName(index));
            }
            setStep(back);
          }}
        />
      </Page>
    );
  }
  return (
    <Page
      language={names.language}
      name="new-club"
      title={text('new.club')}
      onBack={() => setStep('person')}
    >
      <button type="button" class="wide" data-choose="country" onClick={() => setStep('country')}>
        {names.country(country)} · {text('new.change')}
      </button>
      <p class="empty">{text('new.about')}</p>
      {leagues.length > 1 && (
        <Tabs
          values={leagues.map((_, index) => index)}
          chosen={level}
          label={(value) => `${value + 1}.`}
          onChoose={setLevel}
        />
      )}
      <h3>{names.league(country, level)}</h3>
      <ul class="choices">
        {(leagues[level] ?? []).map((club) => (
          <li key={club}>
            <button
              type="button"
              data-club={club}
              onClick={() =>
                onStart(club, {
                  name: { first: name.first.trim(), last: name.last.trim() },
                  nation,
                  position,
                  foot,
                })
              }
            >
              <Crest look={names.club(club).look} size="small" />
              <span>{names.club(club).name}</span>
              <small>{Math.round(WORLD.strengths[club] ?? 0)}</small>
            </button>
          </li>
        ))}
      </ul>
    </Page>
  );
}
