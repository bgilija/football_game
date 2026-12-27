import { WORLD, WORLD_COUNTRIES } from '@pk/content/world';
import { PLAYABLE_POSITIONS, type Confederation, type PlayablePosition } from '@pk/core';
import { useState } from 'preact/hooks';
import { translate, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import { FormationPicture } from '../match/MiniPitch.tsx';
import { ConfederationTabs } from './ContinentPage.tsx';
import { CountryList } from './CountriesPage.tsx';
import type { Names } from './names.ts';
import { Page, Tabs } from './parts.tsx';

interface Props {
  readonly names: Names;
  readonly onStart: (club: number, position: PlayablePosition) => void;
  readonly onBack: () => void;
}

type Step = 'position' | 'country' | 'club';

/** Position, country and club of a new game. */
export function NewGamePage({ names, onStart, onBack }: Props) {
  const [step, setStep] = useState<Step>('position');
  const [position, setPosition] = useState<PlayablePosition>('striker');
  const [confederation, setConfederation] = useState<Confederation>('europe');
  const [country, setCountry] = useState(() =>
    WORLD_COUNTRIES.findIndex(({ code }) => code === (names.language === 'sr' ? 'RS' : 'ENG')),
  );
  const [level, setLevel] = useState(0);
  const text = (key: MessageKey): string => translate(names.language, key);
  const leagues = WORLD.countries[country]?.leagues ?? [];
  if (step === 'position') {
    return (
      <Page
        language={names.language}
        name="new-position"
        title={text('match.position')}
        onBack={onBack}
        footer={
          <button type="button" class="keep" onClick={() => setStep('club')}>
            {text('match.continue')}
          </button>
        }
      >
        <FormationPicture position={position} />
        <div class="setup-choices">
          <Tabs
            values={PLAYABLE_POSITIONS}
            chosen={position}
            label={(value) => text(`position.${value}`)}
            onChoose={setPosition}
          />
        </div>
      </Page>
    );
  }
  if (step === 'country') {
    return (
      <Page
        language={names.language}
        name="new-country"
        title={text('new.country')}
        onBack={() => setStep('club')}
      >
        <ConfederationTabs names={names} chosen={confederation} onChoose={setConfederation} />
        <CountryList
          names={names}
          confederation={confederation}
          onCountry={(index) => {
            setCountry(index);
            setLevel(0);
            setStep('club');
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
      onBack={() => setStep('position')}
    >
      <button type="button" class="wide" data-choose="country" onClick={() => setStep('country')}>
        {names.country(country)} · {text('new.change')}
      </button>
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
            <button type="button" data-club={club} onClick={() => onStart(club, position)}>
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
