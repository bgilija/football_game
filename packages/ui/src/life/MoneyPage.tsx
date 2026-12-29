import { INCOMES, PATIENCE, type Career, type Entry } from '@pk/core';
import { money } from '../career/words.ts';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page, Tabs } from '../world/parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onSupport: (support: 0 | 1 | 2) => void;
  readonly onRescue: (way: 'plan' | 'agent') => void;
  readonly onSell: () => void;
  readonly onBack: () => void;
}

/** The weekly statement, instalments and the ways out of debt, plan section 10.4. */
export function MoneyPage({ career, names, onSupport, onRescue, onSell, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const euros = (amount: number): string => money(names.language, amount);
  const { life } = career;
  const { state } = life;
  const last = state.statements.at(-1);
  const isIncome = ([kind]: Entry): boolean => (INCOMES as readonly string[]).includes(kind);
  const list = (entries: readonly Entry[]) => (
    <dl class="facts ledger">
      {[...entries]
        .sort(([, a], [, b]) => Math.abs(b) - Math.abs(a))
        .map(([kind, amount]) => (
          <div key={kind} data-entry={kind}>
            <dt>{text(`entry.${kind}`)}</dt>
            <dd class={amount < 0 ? 'minus' : ''}>{euros(amount)}</dd>
          </div>
        ))}
    </dl>
  );
  const entries = last?.entries ?? [];
  const loanName = (of: string): string =>
    of === 'debt'
      ? text('money.debtPlan')
      : of === 'agent'
        ? text('money.agentHelp')
        : names.item(of);
  return (
    <Page language={names.language} name="money" title={text('life.money')} onBack={onBack}>
      <section class={`balance ${state.money < 0 ? 'debt' : ''}`} data-money={state.money}>
        <small>{text(state.money < 0 ? 'money.owe' : 'money.balance')}</small>
        <b>{euros(Math.abs(state.money))}</b>
        <small>
          {euros(life.income)} · {text('money.income')}
        </small>
      </section>
      {state.money < 0 && (
        <section class="next-match" data-debt>
          <p>
            {format(names.language, 'money.debt', {
              count: String(Math.max(1, PATIENCE - state.debtWeeks)),
            })}
          </p>
          {(['plan', 'agent'] as const).map((way) => (
            <button
              key={way}
              type="button"
              class="wide"
              data-rescue={way}
              disabled={!life.canRescue(way)}
              onClick={() => onRescue(way)}
            >
              {text(`money.rescue.${way}`)}
            </button>
          ))}
          <button type="button" class="wide" onClick={onSell}>
            {text('money.rescue.sell')}
          </button>
        </section>
      )}
      <h3>{text('money.last')}</h3>
      {last ? (
        <>
          <h4>{text('money.in')}</h4>
          {list(entries.filter(isIncome))}
          <h4>{text('money.out')}</h4>
          {list(entries.filter((entry) => !isIncome(entry)))}
          <dl class="facts total">
            <div>
              <dt>{text('money.sum')}</dt>
              <dd>{euros(entries.reduce((sum, [, amount]) => sum + amount, 0))}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p class="empty">{text('money.none')}</p>
      )}
      {state.loans.length > 0 && (
        <>
          <h3>{text('money.loans')}</h3>
          <dl class="facts">
            {state.loans.map(({ of, weekly, left, wait }) => (
              <div key={of}>
                <dt>
                  {loanName(of)}
                  <small>
                    {format(names.language, wait ? 'money.waits' : 'money.left', {
                      count: String(wait ? wait : left),
                    })}
                  </small>
                </dt>
                <dd>{euros(weekly)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <h3>{text('money.support')}</h3>
      <Tabs
        values={[0, 1, 2] as const}
        chosen={state.support}
        label={(value) => text(`money.support.${value}`)}
        onChoose={onSupport}
      />
      <h3>{text('money.saved')}</h3>
      {list(Object.entries(state.book) as unknown as Entry[])}
    </Page>
  );
}
