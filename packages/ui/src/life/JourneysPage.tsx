import {
  COMPANIONS,
  JOURNEY_ACTIONS,
  JOURNEY_LIST,
  journeyEffects,
  type Career,
  type Companion,
  type JourneyData,
  type JourneyName,
} from '@pk/core';
import { drawPostcard } from '@pk/game/postcards';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../career/words.ts';
import { Icon } from '../Icon.tsx';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { effectWords, resultsOf } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  /** Returns whether he met somebody, or null when he could not go. */
  readonly onTravel: (
    journey: JourneyName,
    companion: Companion,
  ) => { readonly met: boolean } | null;
  readonly onEvent: () => void;
  readonly onBack: () => void;
}

export function PostcardPicture({ place }: { readonly place: JourneyName }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawPostcard(canvas.current, place);
  }, [place]);
  return <canvas class="postcard" ref={canvas} aria-hidden="true" />;
}

/** All places that one can go to, and the cards from those where he has been. */
export function JourneysPage({ career, names, onTravel, onEvent, onBack }: Props) {
  const { language } = names;
  const text = (key: MessageKey): string => translate(language, key);
  const [chosen, setChosen] = useState<JourneyData | null>(null);
  const [trip, setTrip] = useState<{
    readonly journey: JourneyData;
    readonly companion: Companion;
    readonly met: boolean;
    readonly fresh: boolean;
  } | null>(null);
  const { life } = career;
  const { album, actions } = life.state;
  const been = new Map(album.map((card) => [card.id, card]));
  const year = (week: number): string => String(Math.floor(week / 52));

  if (trip) {
    const { journey, companion, met, fresh } = trip;
    return (
      <Page
        key="journey"
        language={language}
        name="journey"
        title={text(`journey.${journey.id}`)}
        onBack={() => setTrip(null)}
        footer={
          met ? (
            <button type="button" class="keep" data-meeting onClick={onEvent}>
              {text('journey.meeting')}
            </button>
          ) : (
            <button type="button" class="keep" data-continue onClick={() => setTrip(null)}>
              {text('match.continue')}
            </button>
          )
        }
      >
        <figure class="card-large" data-card={journey.id}>
          <PostcardPicture place={journey.id} />
          <figcaption>
            {text('journey.greetings')}
            <small>
              {text(`journey.with.${companion}`)} · {year(career.now)}
            </small>
          </figcaption>
        </figure>
        <section class="scene answer" data-visited={journey.id}>
          {fresh && <p class="chosen">{text('journey.fresh')}</p>}
          <ul class="changes">
            {resultsOf(journeyEffects(journey.kind, companion)).map(({ key, up }) => (
              <li key={key} class={up ? 'up' : 'down'}>
                <Icon name={up ? 'plus' : 'minus'} />
                <span>{text(key)}</span>
              </li>
            ))}
          </ul>
        </section>
      </Page>
    );
  }

  if (chosen) {
    return (
      <Page
        key="companions"
        language={language}
        name="companions"
        title={text(`journey.${chosen.id}`)}
        onBack={() => setChosen(null)}
      >
        <figure class="card-large">
          <PostcardPicture place={chosen.id} />
        </figure>
        <p class="empty">
          <b data-actions={actions.left}>
            {format(language, 'life.actions', { count: String(actions.left) })}
          </b>
          <br />
          {format(language, 'journey.takes', { count: String(JOURNEY_ACTIONS) })}
        </p>
        <ul class="choices visits">
          {COMPANIONS.map((companion) => {
            const problem = life.journeyProblem(chosen, companion);
            return (
              <li key={companion}>
                <button
                  type="button"
                  data-with={companion}
                  disabled={problem !== null}
                  onClick={() => {
                    const fresh = !been.has(chosen.id);
                    const gone = onTravel(chosen.id, companion);
                    if (!gone) return;
                    setTrip({ journey: chosen, companion, met: gone.met, fresh });
                    setChosen(null);
                  }}
                >
                  <Picture name={companion === 'alone' ? 'life' : companion} size="row" />
                  <span>
                    {text(`journey.with.${companion}`)}
                    <small>
                      {problem === null
                        ? effectWords(language, journeyEffects(chosen.kind, companion))
                        : text(
                            problem === 'done'
                              ? 'journey.done'
                              : (`city.problem.${problem}` as MessageKey),
                          )}
                    </small>
                  </span>
                  <b>{money(language, life.journeyCost(chosen, companion))}</b>
                </button>
              </li>
            );
          })}
        </ul>
      </Page>
    );
  }

  return (
    <Page
      key="journeys"
      language={language}
      name="journeys"
      title={text('life.journeys')}
      onBack={onBack}
    >
      <p class="empty" data-break={life.onBreak}>
        <b>
          {format(language, 'journey.album', {
            count: String(been.size),
            all: String(JOURNEY_LIST.length),
          })}
        </b>
        <br />
        {text(life.onBreak ? 'journey.about' : 'journey.later')}
      </p>
      {(['europe', 'africa', 'asia', 'america', 'oceania'] as const).map((part) => (
        <section key={part} class="album">
          <h3>{text(`journey.part.${part}`)}</h3>
          <ul>
            {JOURNEY_LIST.filter((journey) => journey.part === part).map((journey) => {
              const card = been.get(journey.id);
              return (
                <li key={journey.id}>
                  <button
                    type="button"
                    class={card ? 'been' : ''}
                    data-journey={journey.id}
                    onClick={() => setChosen(journey)}
                  >
                    <PostcardPicture place={journey.id} />
                    <span>{text(`journey.${journey.id}`)}</span>
                    <small>
                      {card ? year(card.week) : money(language, life.journeyCost(journey, 'alone'))}
                    </small>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Page>
  );
}
