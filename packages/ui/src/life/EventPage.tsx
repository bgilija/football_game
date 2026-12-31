import { EVENT_WORDS } from '@pk/content/life';
import { strongestMemory, type Career } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { Picture } from '../Picture.tsx';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { ContactPortrait } from './pictures.tsx';
import { fill, hintOf, memoryWords, resultsOf } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  /** After every answer, to save the game. */
  readonly onAnswer: () => void;
  readonly onBack: () => void;
}

/** Something that happened, and what he does about it, plan section 10.3. */
export function EventPage({ career, names, onAnswer, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  /** The event as it was when the page was opened: an answer ends it. */
  const [shown] = useState(() => {
    const { event } = life.state;
    const data = event && life.event(event.event);
    const words = event && EVENT_WORDS.get(event.event);
    const { person } = life;
    const memory = person && strongestMemory(person, career.now);
    return data && words ? { data, words, person, memory } : null;
  });
  const [answer, setAnswer] = useState<{ readonly choice: number; readonly good: boolean } | null>(
    null,
  );
  if (!shown) return null;
  const { data, words, person, memory } = shown;
  const name = person ? names.contact(person) : '';
  const say = (pair: readonly [string, string] | undefined): string =>
    fill(names.words(pair), { name, club: names.club(career.club).name });
  const { relations } = life.state;
  const relation = data.who === 'mate' ? relations.mates : relations[data.who ?? 'family'];
  const chosen = answer && data.choices[answer.choice];
  const outcome = answer && chosen ? (answer.good ? chosen : (chosen.bad ?? chosen)) : null;
  return (
    <Page
      language={names.language}
      name="event"
      title={say(words.title)}
      onBack={onBack}
      footer={
        answer && (
          <button type="button" class="keep" data-continue onClick={onBack}>
            {text('event.continue')}
          </button>
        )
      }
    >
      <section class="scene" data-event={data.id} data-theme={words.theme}>
        {person && (
          <p class="speaker">
            <ContactPortrait contact={person} relation={relation} large />
            <span>
              <b>{name}</b>
              <small>
                {text(data.who === 'mate' ? 'people.mate' : `relation.${data.who ?? 'family'}`)}
              </small>
            </span>
          </p>
        )}
        <p class="tale">{say(words.text)}</p>
        {memory && !answer && (
          <p class="memory">
            <Picture name="question" />
            <span>
              {format(names.language, 'event.remembers', {
                what: memoryWords(names, memory, name),
              })}
            </span>
          </p>
        )}
      </section>
      {answer && outcome ? (
        <section class="scene answer" data-good={answer.good}>
          <p class="chosen">{say(words.choices[answer.choice]?.label)}</p>
          <p class="tale">{say(words.choices[answer.choice]?.[answer.good ? 'result' : 'bad'])}</p>
          <ul class="changes">
            {resultsOf(outcome.effects).map(({ key, up }) => (
              <li key={key} class={up ? 'up' : 'down'}>
                <Icon name={up ? 'plus' : 'minus'} />
                <span>{text(key)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <ul class="choices answers">
          {data.choices.map((choice, index) => (
            <li key={index}>
              <button
                type="button"
                data-choice={index}
                onClick={() => {
                  setAnswer({ choice: index, good: life.answer(index) });
                  onAnswer();
                }}
              >
                <span>
                  {say(words.choices[index]?.label)}
                  <small>{hintOf(names.language, choice)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
