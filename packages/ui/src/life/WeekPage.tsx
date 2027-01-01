import { ACTIONS, type Career, type HobbyName, type LifeAction, type Proposal } from '@pk/core';
import { useState } from 'preact/hooks';
import { decimal, format, translate, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { HobbyPicture } from './HobbiesPage.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onAct: (action: LifeAction) => void;
  readonly onTraining: () => void;
  readonly onSuggest: () => void;
  readonly onCity: () => void;
  readonly onHobbies: () => void;
  readonly onJourneys: () => void;
  /** Something for this week that he may like. */
  readonly onProposal: (proposal: Proposal) => void;
  readonly onBack: () => void;
}

/** Where an idea leads to. */
const placeKey = ({ kind, id }: Proposal): MessageKey =>
  kind === 'hobby' ? 'life.hobbies' : (`place.${id.split('.')[0]}` as MessageKey);

/** What to do with the free hours of the week, plan section 10.1. */
export function WeekPage(props: Props) {
  const { career, names, onAct, onTraining, onSuggest, onCity, onProposal, onBack } = props;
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
        {text(life.onBreak ? 'life.about.break' : 'life.about')}
      </p>
      <button type="button" class="wide go-out" data-go="city" onClick={onCity}>
        <Picture name="city" size="row" /> {text('city.go')}
      </button>
      <div class="tiles two">
        <button type="button" data-go="hobbies" onClick={props.onHobbies}>
          <Picture name="hobbies" size="row" /> {text('life.hobbies')}
        </button>
        <button type="button" data-go="journeys" onClick={props.onJourneys}>
          <Picture name="journeys" size="row" /> {text('life.journeys')}
          {life.onBreak && <small>{text('journey.now')}</small>}
        </button>
      </div>
      {actions.left > 0 && (
        <section class="ideas">
          <h3>{text('life.ideas')}</h3>
          <ul class="choices visits">
            {life.proposals.map((proposal) => {
              const hobby = proposal.kind === 'hobby' ? proposal.id.slice(6) : null;
              return (
                <li key={proposal.id}>
                  <button
                    type="button"
                    data-idea={proposal.id}
                    onClick={() => onProposal(proposal)}
                  >
                    {hobby ? (
                      <HobbyPicture hobby={hobby as HobbyName} />
                    ) : (
                      <Picture name="city" size="row" />
                    )}
                    <span>
                      {text((hobby ? `hobby.${hobby}` : `visit.${proposal.id}`) as MessageKey)}
                      <small>{text(placeKey(proposal))}</small>
                    </span>
                    {proposal.fresh && <b>{text('life.fresh')}</b>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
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
                <Picture name={action === 'sponsor' ? 'sponsors' : action} size="row" />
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
