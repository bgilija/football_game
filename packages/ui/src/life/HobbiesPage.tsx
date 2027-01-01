import {
  BEST_LEVEL,
  HOBBIES,
  HOBBY_DATA,
  HOBBY_MARKS,
  progressOf,
  rankOf,
  type Career,
  type HobbyName,
} from '@pk/core';
import { drawHobby } from '@pk/game/postcards';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money, rankWords } from '../career/words.ts';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { effectWords } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onPractise: (hobby: HobbyName) => void;
  readonly onBack: () => void;
}

export function HobbyPicture({ hobby }: { readonly hobby: HobbyName }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawHobby(canvas.current, hobby);
  }, [hobby]);
  return <canvas class="picture row" ref={canvas} aria-hidden="true" />;
}

/** Everything that he learns in his free time, plan section 10.8. */
export function HobbiesPage({ career, names, onPractise, onBack }: Props) {
  const { language } = names;
  const text = (key: MessageKey): string => translate(language, key);
  const [last, setLast] = useState<{ hobby: HobbyName; before: number } | null>(null);
  const { life } = career;
  const { left } = life.state.actions;
  return (
    <Page language={language} name="hobbies" title={text('life.hobbies')} onBack={onBack}>
      <p class="empty">
        <b data-actions={left}>{format(language, 'life.actions', { count: String(left) })}</b>
        <br />
        {text('hobby.about')}
      </p>
      <ul class="choices visits hobbies">
        {HOBBIES.map((hobby) => {
          const level = life.hobbyLevel(hobby);
          const points = life.state.hobbies[hobby];
          const problem = life.hobbyProblem(hobby);
          const cost = life.hobbyCost(hobby);
          const { effects, perk } = HOBBY_DATA[hobby];
          const risen = last?.hobby === hobby && level > last.before;
          const marked = risen && rankOf(level) > rankOf(last.before);
          const next = HOBBY_MARKS.find((mark) => mark > level);
          return (
            <li key={hobby}>
              <button
                type="button"
                class={problem === 'done' ? 'done' : ''}
                data-hobby={hobby}
                data-level={level}
                disabled={problem !== null}
                onClick={() => {
                  setLast({ hobby, before: level });
                  onPractise(hobby);
                }}
              >
                <HobbyPicture hobby={hobby} />
                <span>
                  {text(`hobby.${hobby}`)}
                  <small>
                    {marked
                      ? format(language, 'hobby.new', { rank: rankWords(language, level) })
                      : level === 0
                        ? text('hobby.first')
                        : `${rankWords(language, level)} · ${effectWords(language, effects)}`}
                  </small>
                  {points !== undefined && (
                    <i class="way">
                      <i style={{ width: `${Math.round(progressOf(points) * 100)}%` }} />
                    </i>
                  )}
                  <small class="perk">
                    {text(`hobby.perk.${perk.of}` as MessageKey)}
                    {next !== undefined && level > 0
                      ? ` · ${format(language, 'hobby.next', { level: String(next) })}`
                      : ''}
                  </small>
                </span>
                <b>
                  {level > 0 && <span class="level">{`${level}/${BEST_LEVEL}`}</span>}
                  {problem === 'done'
                    ? text('life.done')
                    : problem === 'money'
                      ? text('city.problem.money')
                      : cost === 0
                        ? text('city.free')
                        : money(language, cost)}
                </b>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
