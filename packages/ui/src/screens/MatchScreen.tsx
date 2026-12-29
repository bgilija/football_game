import { PLAYABLE_POSITIONS } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { createFixture, RIVALS, type Choices, type Fixture, type Rival } from '../match/fixture.ts';
import { LiveMatch } from '../match/LiveMatch.tsx';
import { FormationPicture } from '../match/MiniPitch.tsx';

interface Props {
  readonly language: Language;
  readonly onBack: () => void;
}

const wantedSeed = new URLSearchParams(location.search).get('seed');

/** Choice of a match, then the match itself. */
export function MatchScreen({ language, onBack }: Props) {
  const [choices, setChoices] = useState<Choices>({
    position: 'striker',
    rival: 'equal',
    starts: true,
  });
  const [fixture, setFixture] = useState<Fixture | null>(null);
  const [played, setPlayed] = useState(0);
  const start = (): void => {
    const seed = wantedSeed === null ? Date.now() >>> 0 : Number(wantedSeed) + played;
    setPlayed(played + 1);
    setFixture(createFixture(seed, choices));
  };
  if (fixture) {
    return (
      <LiveMatch
        key={played}
        language={language}
        fixture={fixture}
        nextLabel="match.again"
        onBack={onBack}
        onNext={() => setFixture(null)}
      />
    );
  }
  const text = (key: MessageKey): string => translate(language, key);
  const options = <T extends string>(
    label: MessageKey,
    values: readonly T[],
    chosen: T,
    name: (value: T) => MessageKey,
    choose: (value: T) => void,
  ) => (
    <fieldset data-count={values.length}>
      <legend>{text(label)}</legend>
      <div>
        {values.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === chosen}
            onClick={() => choose(value)}
          >
            {text(name(value))}
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <main class="setup" data-screen="setup">
      <header>
        <button
          type="button"
          class="icon"
          data-back
          aria-label={text('moment.back')}
          onClick={onBack}
        >
          <Icon name="back" size={22} />
        </button>
        <h2>{text('match.setup')}</h2>
      </header>
      <FormationPicture position={choices.position} />
      {options(
        'match.position',
        PLAYABLE_POSITIONS,
        choices.position,
        (value) => `position.${value}`,
        (position) => setChoices({ ...choices, position }),
      )}
      {options(
        'match.rival',
        Object.keys(RIVALS) as Rival[],
        choices.rival,
        (value) => `match.rival.${value}`,
        (rival) => setChoices({ ...choices, rival }),
      )}
      {options(
        'match.role',
        ['starts', 'bench'] as const,
        choices.starts ? 'starts' : 'bench',
        (value) => `match.role.${value}`,
        (role) => setChoices({ ...choices, starts: role === 'starts' }),
      )}
      <button type="button" class="play" onClick={start}>
        {text('match.start')}
      </button>
    </main>
  );
}
