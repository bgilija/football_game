import { ACTIONS, type Career, type LifeAction } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon, type IconName } from '../Icon.tsx';
import { decimal, format, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onAct: (action: LifeAction) => void;
  readonly onTraining: () => void;
  readonly onSuggest: () => void;
  readonly onBack: () => void;
}

export const ACTION_ICONS: Readonly<Record<LifeAction, IconName>> = {
  training: 'ball',
  rest: 'bolt',
  mates: 'people',
  family: 'house',
  partner: 'heart',
  sponsor: 'megaphone',
  media: 'paper',
  shopping: 'bag',
  business: 'coin',
};

/** What to do with the free hours of the week, plan section 10.1. */
export function WeekPage({ career, names, onAct, onTraining, onSuggest, onBack }: Props) {
  const [asking, setAsking] = useState(false);
  const text = (key: MessageKey): string => translate(names.language, key);
  const { life } = career;
  const { actions, partner, likes } = life.state;
  const single = partner === null;
  const needs = (action: LifeAction): string => {
    if (action === 'training' && career.state.injury) return text('action.need.training');
    if (action === 'partner' || action === 'sponsor' || action === 'business') {
      return text(`action.need.${action}`);
    }
    return '';
  };
  return (
    <Page
      language={names.language}
      name="week"
      title={text('life.week')}
      onBack={onBack}
      footer={
        <>
          <button type="button" data-suggest disabled={actions.left === 0} onClick={onSuggest}>
            {text('life.suggest')}
          </button>
          <button
            type="button"
            class={actions.left === 0 ? 'keep' : ''}
            data-finished
            onClick={onBack}
          >
            {text('life.ready')}
          </button>
        </>
      }
    >
      <p class="empty">
        <b data-actions={actions.left}>
          {format(names.language, 'life.actions', { count: String(actions.left) })}
        </b>
        <br />
        {text('life.about')}
      </p>
      {asking && (
        <section class="next-match" data-asking>
          <h3>{text('likes.question')}</h3>
          <div class="actions">
            {(['women', 'men', 'all'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                data-likes={choice}
                onClick={() => {
                  life.state.likes = choice;
                  setAsking(false);
                  onAct('partner');
                }}
              >
                {text(`likes.${choice}`)}
              </button>
            ))}
          </div>
        </section>
      )}
      <ul class="choices deeds">
        {ACTIONS.map((action) => {
          const done = actions.done.includes(action);
          const training = action === 'training' ? career.state.training.done : null;
          const possible = life.canDo(action);
          const name = action === 'partner' && single ? 'partner.single' : action;
          const blocked = !done && !possible && actions.left > 0;
          return (
            <li key={action}>
              <button
                type="button"
                data-action={action}
                disabled={!possible}
                class={done ? 'done' : ''}
                onClick={() => {
                  if (action === 'training') onTraining();
                  else if (action === 'partner' && single && likes === null) setAsking(true);
                  else onAct(action);
                }}
              >
                <Icon name={ACTION_ICONS[action]} size={27} />
                <span>
                  {text(`action.${name}`)}
                  <small>{blocked ? needs(action) : text(`action.${name}.about`)}</small>
                </span>
                <small>
                  {done && training
                    ? `×${decimal(names.language, training.value, 2)}`
                    : done
                      ? text('life.done')
                      : ''}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
