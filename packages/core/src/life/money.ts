import type { Entry, EntryKind, LifeState } from './types.ts';

const STATEMENTS = 26;

/** Weekly income up to a limit and the share that the state takes of it, plan section 10.4. */
export const TAX_BRACKETS: readonly (readonly [until: number, share: number])[] = [
  [1500, 0.15],
  [15_000, 0.3],
  [Infinity, 0.42],
];

/** Tax on what was earned in a week. `relief` is what a good adviser saves, in points. */
export function taxOn(income: number, relief = 0): number {
  let [tax, from] = [0, 0];
  for (const [until, share] of TAX_BRACKETS) {
    if (income <= from) break;
    tax += (Math.min(income, until) - from) * (share - relief);
    from = until;
  }
  return Math.round(tax);
}

/** The only way in which money changes: every euro has a line in the books. */
export function enter(life: LifeState, kind: EntryKind, euros: number): void {
  const amount = Math.round(euros);
  if (amount === 0) return;
  life.money += amount;
  life.book[kind] = (life.book[kind] ?? 0) + amount;
  const place = life.open.findIndex(([each]) => each === kind);
  const before = life.open[place];
  if (before) life.open[place] = [kind, before[1] + amount];
  else life.open.push([kind, amount]);
}

export function closeStatement(life: LifeState, week: number): void {
  const entries = life.open.filter(([, amount]) => amount !== 0);
  life.statements = [...life.statements, { week, entries, balance: life.money }].slice(-STATEMENTS);
  life.open = [];
}

const REGULAR: readonly EntryKind[] = ['wage', 'bonus', 'sponsors', 'shirts', 'rent', 'business'];

export const isRegular = ([kind]: Entry): boolean => REGULAR.includes(kind);

/** Usual income of a week after tax and the agent, from the last statements. */
export function usualIncome(life: LifeState, wage: number): number {
  const last = life.statements.slice(-8);
  if (last.length === 0) return wage * 0.75;
  const sum = last
    .flatMap(({ entries }) => entries)
    .filter(([kind]) => REGULAR.includes(kind) || kind === 'tax' || kind === 'agent')
    .reduce((all, [, amount]) => all + amount, 0);
  return Math.max(wage * 0.5, sum / last.length);
}

/** What he earned before anything was taken away. */
export function earnings(life: LifeState): number {
  return (['wage', 'bonus', 'sponsors', 'shirts', 'prizes'] as const).reduce(
    (sum, kind) => sum + (life.book[kind] ?? 0),
    0,
  );
}
