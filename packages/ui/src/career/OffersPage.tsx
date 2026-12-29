import { STATUSES, type Career, type Offer, type Status, type Terms } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { money } from './words.ts';

interface ListProps {
  readonly career: Career;
  readonly names: Names;
  readonly onOffer: (id: number) => void;
  /** Null when he has to take one of them first. */
  readonly onBack: () => void;
}

/** All offers of clubs. */
export function OffersPage({ career, names, onOffer, onBack }: ListProps) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { offers, contract } = career.state;
  return (
    <Page language={names.language} name="offers" title={text('offers.title')} onBack={onBack}>
      {contract === null && <p class="message">{text('offers.over')}</p>}
      {offers.length === 0 && <p class="empty">{text('offers.none')}</p>}
      <ul class="choices offers">
        {offers.map((offer) => {
          const { country, level } = career.world.homeOf(offer.club);
          return (
            <li key={offer.id}>
              <button
                type="button"
                data-offer={offer.kind}
                disabled={offer.refused}
                onClick={() => onOffer(offer.id)}
              >
                <Crest look={names.club(offer.club).look} size="small" />
                <span>
                  {names.club(offer.club).name}
                  <small>
                    {names.country(country)}, {names.league(country, level)}
                  </small>
                  <small>
                    {offer.refused
                      ? text('offers.refused')
                      : `${text(`offers.${offer.kind}`)} · ${text(`status.${offer.terms.status}`)}`}
                  </small>
                </span>
                <small>{money(names.language, offer.terms.wage)}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}

interface TalksProps {
  readonly career: Career;
  readonly names: Names;
  readonly offer: Offer;
  readonly onClub: () => void;
  readonly onPropose: (wish: Terms) => void;
  readonly onAccept: () => void;
  readonly onDecline: () => void;
  readonly onBack: () => void;
}

const step = (value: number, share: number): number => {
  const next = value * share;
  const round = next < 1000 ? 10 : next < 10_000 ? 50 : next < 100_000 ? 500 : 5000;
  return Math.max(round, Math.round(next / round) * round);
};

/** Talks with one club, at most three rounds. */
export function TalksPage(props: TalksProps) {
  const { career, names, offer, onClub, onPropose, onAccept, onDecline, onBack } = props;
  const [wish, setWish] = useState<Terms>(offer.terms);
  const text = (key: MessageKey): string => translate(names.language, key);
  const euros = (value: number): string => money(names.language, value);
  const { country, level } = career.world.homeOf(offer.club);
  const changed = JSON.stringify(wish) !== JSON.stringify(offer.terms);
  const talks = offer.rounds > 0;
  const status = STATUSES.indexOf(wish.status);
  const change = (part: Partial<Terms>): void => setWish({ ...wish, ...part });
  const rows: readonly {
    readonly name: keyof Terms;
    readonly shown: string;
    readonly less: (() => void) | null;
    readonly more: (() => void) | null;
  }[] = [
    {
      name: 'wage',
      shown: euros(wish.wage),
      less: () => change({ wage: step(wish.wage, 0.92) }),
      more: () => change({ wage: step(wish.wage, 1.08) }),
    },
    {
      name: 'goalBonus',
      shown: euros(wish.goalBonus),
      less: () => change({ goalBonus: step(wish.goalBonus, 0.8) }),
      more: () => change({ goalBonus: step(wish.goalBonus, 1.25) }),
    },
    {
      name: 'years',
      shown: String(wish.years),
      less: wish.years > 1 ? () => change({ years: wish.years - 1 }) : null,
      more: wish.years < 5 ? () => change({ years: wish.years + 1 }) : null,
    },
    {
      name: 'status',
      shown: text(`status.${wish.status}`),
      less: status > 0 ? () => change({ status: STATUSES[status - 1] as Status }) : null,
      more:
        status < STATUSES.length - 1
          ? () => change({ status: STATUSES[status + 1] as Status })
          : null,
    },
    {
      name: 'releaseClause',
      shown: euros(wish.releaseClause),
      less: () => change({ releaseClause: step(wish.releaseClause, 0.85) }),
      more: () => change({ releaseClause: step(wish.releaseClause, 1.15) }),
    },
  ];
  return (
    <Page
      language={names.language}
      name="talks"
      title={text(`offers.${offer.kind}`)}
      onBack={onBack}
      footer={
        <>
          <button type="button" data-answer="decline" onClick={onDecline}>
            {text('offers.decline')}
          </button>
          {changed && talks ? (
            <button
              type="button"
              class="keep"
              data-answer="propose"
              onClick={() => onPropose(wish)}
            >
              {text('offers.propose')}
            </button>
          ) : (
            <button type="button" class="keep" data-answer="accept" onClick={onAccept}>
              {text('offers.accept')}
            </button>
          )}
        </>
      }
    >
      <button type="button" class="wide game" onClick={onClub}>
        <Crest look={names.club(offer.club).look} />
        <span>
          <b>{names.club(offer.club).name}</b>
          <small>
            {names.country(country)}, {names.league(country, level)} · {text('club.strength')}{' '}
            {Math.round(career.world.strength(offer.club))}
          </small>
        </span>
      </button>
      {offer.answer && (
        <p class="message" data-talks={offer.answer}>
          {text(`offers.answer.${offer.answer}`)}
        </p>
      )}
      {offer.fee > 0 && (
        <p class="empty">
          {text('offers.fee')} {euros(offer.fee)}
        </p>
      )}
      <ul class="terms">
        {rows.map(({ name, shown, less, more }) => (
          <li key={name} data-term={name}>
            <span>{text(`terms.${name}`)}</span>
            {talks && (
              <button type="button" disabled={!less} onClick={() => less?.()}>
                <Icon name="minus" size={16} />
                <span class="hidden">{text('offers.less')}</span>
              </button>
            )}
            <b>{shown}</b>
            {talks && (
              <button type="button" disabled={!more} onClick={() => more?.()}>
                <Icon name="plus" size={16} />
                <span class="hidden">{text('offers.more')}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <p class="empty">
        {offer.kind === 'loan'
          ? text('offers.loanNote')
          : format(names.language, 'offers.rounds', { count: String(offer.rounds) })}
      </p>
    </Page>
  );
}
