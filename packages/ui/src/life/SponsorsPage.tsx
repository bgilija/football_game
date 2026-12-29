import { SPONSOR_INFO } from '@pk/content/life';
import { DUTY_WEEKS, type Career, type Deal } from '@pk/core';
import { css, inkOn, paintOf } from '@pk/game/people';
import { money } from '../career/words.ts';
import { decimal, format, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onSign: (sponsor: string) => void;
  readonly onRefuse: (sponsor: string) => void;
  readonly onBack: () => void;
}

/** The name of a sponsor in its own colours. */
export function Logo({ id }: { readonly id: string }) {
  const info = SPONSOR_INFO.get(id);
  if (!info) return null;
  const [first, second] = info.colors;
  const [back, line] = [paintOf(first), paintOf(second)];
  return (
    <span
      class="logo"
      style={{ background: css(back), borderColor: css(line), color: css(inkOn(back)) }}
    >
      {info.name}
    </span>
  );
}

/** Contracts with companies and what they ask for, plan section 10.6. */
export function SponsorsPage({ career, names, onSign, onRefuse, onBack }: Props) {
  const text = (key: MessageKey, values: Readonly<Record<string, string | number>> = {}): string =>
    format(
      names.language,
      key,
      Object.fromEntries(Object.entries(values).map(([name, value]) => [name, String(value)])),
    );
  const { deals, dealOffers } = career.life.state;
  const { now } = career;
  const card = (deal: Deal, offer: boolean) => {
    const { term, weekly, bonus } = deal;
    const value = term.kind === 'rating' ? decimal(names.language, term.value, 1) : term.value;
    const price = money(names.language, weekly);
    return (
      <section key={deal.sponsor} class="deal" data-deal={deal.sponsor}>
        <p>
          <Logo id={deal.sponsor} />
          <small>{text(`field.${SPONSOR_INFO.get(deal.sponsor)?.field ?? 'food'}`)}</small>
        </p>
        <p>
          <b>{text('sponsors.weekly', { price })}</b> ·{' '}
          {text('sponsors.weeks', { count: offer ? deal.until : Math.max(1, deal.until - now) })}
        </p>
        <ul>
          <li>{text(`term.${term.kind}`, { value, matches: term.matches })}</li>
          <li>{text('sponsors.bonus', { price: money(names.language, bonus) })}</li>
          <li>
            {offer
              ? text('sponsors.dutyRule', { count: DUTY_WEEKS })
              : text('sponsors.duty', { count: Math.max(0, deal.duty - now) })}
          </li>
        </ul>
        {deal.warnings > 0 && (
          <p class="alert">{text('sponsors.warnings', { count: deal.warnings })}</p>
        )}
        {offer && (
          <div class="actions">
            <button type="button" data-refuse onClick={() => onRefuse(deal.sponsor)}>
              {text('sponsors.refuse')}
            </button>
            <button type="button" class="keep" data-sign onClick={() => onSign(deal.sponsor)}>
              {text('sponsors.sign')}
            </button>
          </div>
        )}
      </section>
    );
  };
  return (
    <Page language={names.language} name="sponsors" title={text('life.sponsors')} onBack={onBack}>
      {dealOffers.length > 0 && <h3>{text('sponsors.offers')}</h3>}
      {dealOffers.map((deal) => card(deal, true))}
      <h3>{text('sponsors.contracts')}</h3>
      {deals.length === 0 && <p class="empty">{text('sponsors.none')}</p>}
      {deals.map((deal) => card(deal, false))}
      <p class="empty">{text('sponsors.about')}</p>
    </Page>
  );
}
