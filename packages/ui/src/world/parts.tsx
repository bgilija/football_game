import type { Fixture, TableRow, Tie, World } from '@pk/core';
import type { ComponentChildren } from 'preact';
import { Icon } from '../Icon.tsx';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import type { Names } from './names.ts';

interface PageProps {
  readonly language: Language;
  readonly name: string;
  readonly title: string;
  readonly onBack: () => void;
  readonly children: ComponentChildren;
  readonly footer?: ComponentChildren;
  /** A question that covers the page. */
  readonly dialog?: ComponentChildren;
}

/** A menu page: a bar with the way back, a part that scrolls, and buttons that stay. */
export function Page({ language, name, title, onBack, children, footer, dialog }: PageProps) {
  return (
    <main class="page" data-screen={name}>
      <header>
        <button
          type="button"
          class="icon"
          data-back
          aria-label={translate(language, 'moment.back')}
          onClick={onBack}
        >
          <Icon name="back" size={22} />
        </button>
        <h2>{title}</h2>
      </header>
      <div class="scroll">{children}</div>
      {footer && <footer>{footer}</footer>}
      {dialog}
    </main>
  );
}

interface DialogProps {
  readonly question: string;
  readonly detail?: string;
  readonly yes: string;
  readonly no: string;
  readonly onYes: () => void;
  readonly onNo: () => void;
}

/** A question over the whole page, for everything that a stray tap must not do. */
export function Dialog({ question, detail, yes, no, onYes, onNo }: DialogProps) {
  return (
    <div class="curtain">
      <div class="dialog" role="dialog" aria-label={question}>
        <p>{question}</p>
        {detail && <p class="detail">{detail}</p>}
        <button type="button" data-answer="yes" onClick={onYes}>
          {yes}
        </button>
        <button type="button" class="keep" data-answer="no" onClick={onNo}>
          {no}
        </button>
      </div>
    </div>
  );
}

interface TabsProps<T extends string | number> {
  readonly values: readonly T[];
  readonly chosen: T;
  readonly label: (value: T) => string;
  readonly onChoose: (value: T) => void;
}

export function Tabs<T extends string | number>({ values, chosen, label, onChoose }: TabsProps<T>) {
  return (
    <div class="tabs" role="group" data-count={values.length}>
      {values.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === chosen}
          onClick={() => onChoose(value)}
        >
          {label(value)}
        </button>
      ))}
    </div>
  );
}

interface TableProps {
  readonly names: Names;
  readonly rows: readonly TableRow[];
  /** Places from the top and the bottom that change leagues or go through. */
  readonly up?: number;
  readonly down?: number;
  readonly club: number | null;
  /** Shows only the rows around the followed club. */
  readonly near?: boolean;
  readonly onClub: (club: number) => void;
}

const NEAR = 5;

export function LeagueTable({ names, rows, up = 0, down = 0, club, near, onClub }: TableProps) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const place = rows.findIndex((row) => row.club === club);
  const from = near ? Math.max(0, Math.min(rows.length - NEAR, place - 2)) : 0;
  const shown = near ? rows.slice(from, from + NEAR) : rows;
  return (
    <table class="league-table">
      <thead>
        <tr>
          <th scope="col" colSpan={2}>
            {text('table.club')}
          </th>
          <th scope="col">{text('table.played')}</th>
          <th scope="col">{text('table.difference')}</th>
          <th scope="col">{text('table.points')}</th>
        </tr>
      </thead>
      <tbody>
        {shown.map((row, index) => {
          const position = from + index;
          const difference = row.scored - row.conceded;
          const zone = position < up ? 'up' : position >= rows.length - down ? 'down' : '';
          return (
            <tr
              key={row.club}
              class={`${zone} ${row.club === club ? 'own' : ''}`}
              data-club={row.club}
              onClick={() => onClub(row.club)}
            >
              <td>{position + 1}</td>
              <th scope="row">
                <span class="club">
                  <Crest look={names.club(row.club).look} size="small" />
                  <span>{names.club(row.club).name}</span>
                </span>
              </th>
              <td>{row.played}</td>
              <td>{difference > 0 ? `+${difference}` : difference}</td>
              <td>
                <b>{row.points}</b>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface ResultsProps {
  readonly names: Names;
  readonly matches: readonly (Fixture | Tie)[];
  readonly club: number | null;
}

/** Matches with their scores. A dash stands for one that is still to come. */
export function Results({ names, matches, club }: ResultsProps) {
  return (
    <ul class="results">
      {matches.map((match) => {
        const { home, away, score } = match;
        const penalties = 'penalties' in match ? match.penalties : null;
        return (
          <li key={home} class={home === club || away === club ? 'own' : ''}>
            <span>{names.club(home).name}</span>
            <b>
              {score ? `${score[0]}:${score[1]}` : '–'}
              {penalties && (
                <small>
                  ({penalties[0]}:{penalties[1]})
                </small>
              )}
            </b>
            <span>{names.club(away).name}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** How many clubs of a league go up and down. */
export function zonesOf(
  world: World,
  country: number,
  level: number,
): { up: number; down: number } {
  return {
    up: level > 0 ? world.exchanged(country, level - 1) : 1,
    down: world.exchanged(country, level),
  };
}
