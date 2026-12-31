import { visitsOf, type Career, type PlaceName, type VisitData } from '@pk/core';
import { drawPlace } from '@pk/game/city';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../career/words.ts';
import { Icon } from '../Icon.tsx';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { hintOf, resultsOf } from '../life/words.ts';
import { Picture } from '../Picture.tsx';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { themeOf } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly place: PlaceName;
  /** Something without a game was done. */
  readonly onVisit: (visit: VisitData) => void;
  readonly onGame: (visit: VisitData) => void;
  readonly onBack: () => void;
}

/** One place of the city and everything that can be done there. */
export function PlacePage({ career, names, place, onVisit, onGame, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const picture = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState<VisitData | null>(null);
  const theme = themeOf(career);
  useEffect(() => {
    if (picture.current) drawPlace(picture.current, place, theme);
  }, [place, theme]);
  const { life } = career;
  const lock = life.lockOf(place);
  const value =
    lock?.kind === 'savings' ? money(names.language, lock.value) : String(lock?.value ?? '');
  return (
    <Page
      language={names.language}
      name="place"
      title={text(`place.${place}`)}
      onBack={onBack}
      footer={
        <button type="button" class={done ? 'keep' : ''} data-leave onClick={onBack}>
          {text(done ? 'match.continue' : 'moment.back')}
        </button>
      }
    >
      <div class="place-picture" data-theme={theme}>
        <canvas ref={picture} aria-hidden="true" />
      </div>
      {lock ? (
        <p class="empty" data-lock={lock.kind}>
          <Picture name="lock" /> {format(names.language, `city.lock.${lock.kind}`, { value })}
        </p>
      ) : (
        <p class="empty">
          <b data-actions={life.state.actions.left}>
            {format(names.language, 'life.actions', { count: String(life.state.actions.left) })}
          </b>
        </p>
      )}
      {done && (
        <section class="scene answer" data-visited={done.id}>
          <p class="chosen">{text(`visit.${done.id}` as MessageKey)}</p>
          <ul class="changes">
            {resultsOf(done.effects).map(({ key, up }) => (
              <li key={key} class={up ? 'up' : 'down'}>
                <Icon name={up ? 'plus' : 'minus'} />
                <span>{text(key)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul class="choices visits">
        {visitsOf(place).map((visit) => {
          const problem = life.problemOf(visit);
          const cost = life.costOf(visit);
          return (
            <li key={visit.id}>
              <button
                type="button"
                class={problem === 'done' ? 'done' : ''}
                data-visit={visit.id}
                disabled={problem !== null}
                onClick={() => {
                  if (visit.game) onGame(visit);
                  else {
                    onVisit(visit);
                    setDone(visit);
                  }
                }}
              >
                {visit.game && <Picture name="gamepad" size="row" />}
                <span>
                  {text(`visit.${visit.id}` as MessageKey)}
                  <small>
                    {problem === null || problem === 'done'
                      ? hintOf(names.language, { effects: visit.effects })
                      : text(`city.problem.${problem}`)}
                  </small>
                </span>
                <b>
                  {problem === 'done'
                    ? text('life.done')
                    : cost === 0
                      ? text('city.free')
                      : money(names.language, cost)}
                </b>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
