import { WORLD_COUNTRIES } from '@pk/content/world';
import { squadAt, topScorers, type Career } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { Picture } from '../Picture.tsx';
import { translate, type MessageKey } from '../i18n/index.ts';
import { NameForm } from './editors.tsx';
import type { Names } from './names.ts';
import { LeagueTable, Page, Results, Tabs, zonesOf } from './parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly country: number;
  readonly level: number;
  readonly onClub: (club: number) => void;
  readonly onLeagueName: (country: number, level: number, name: string | null) => void;
  readonly onBack: () => void;
}

const VIEWS = ['table', 'results', 'scorers', 'cup', 'winners'] as const;
type View = (typeof VIEWS)[number];

/** Leagues, results, the cup and the winners of one country. */
export function CountryPage(props: Props) {
  const { career, names, country, onClub, onLeagueName, onBack } = props;
  const { world } = career;
  const [level, setLevel] = useState(props.level);
  const [view, setView] = useState<View>('table');
  const [renaming, setRenaming] = useState(false);
  const { club } = world.state;
  const text = (key: MessageKey): string => translate(names.language, key);
  const levels = world.state.leagues[country] ?? [];
  const { done, rounds } = world.progress(country, level);
  const [shownRound, setShownRound] = useState<number | null>(null);
  const round = Math.min(rounds - 1, shownRound ?? Math.max(0, done - 1));
  const zones = zonesOf(world, country, level);
  const cup = world.cup(country);
  const info = WORLD_COUNTRIES[country];
  return (
    <Page
      language={names.language}
      name="country"
      title={info?.name[names.language] ?? ''}
      onBack={onBack}
    >
      <Tabs
        values={VIEWS}
        chosen={view}
        label={(value) => text(`country.${value}`)}
        onChoose={setView}
      />
      {(view === 'table' || view === 'results' || view === 'scorers') && (
        <>
          {levels.length > 1 && (
            <Tabs
              values={levels.map((_, index) => index)}
              chosen={level}
              label={(value) => `${value + 1}.`}
              onChoose={(value) => {
                setLevel(value);
                setShownRound(null);
              }}
            />
          )}
          <h3>
            {names.league(country, level)}
            <button
              type="button"
              class="icon"
              aria-label={text('edit.rename')}
              onClick={() => setRenaming(true)}
            >
              <Icon name="pen" size={18} />
            </button>
          </h3>
        </>
      )}
      {renaming && (
        <NameForm
          language={names.language}
          value={names.league(country, level)}
          onSave={(name) => {
            onLeagueName(country, level, name);
            setRenaming(false);
          }}
          onCancel={() => setRenaming(false)}
        />
      )}
      {view === 'table' && (
        <LeagueTable
          names={names}
          rows={world.table(country, level)}
          up={zones.up}
          down={zones.down}
          club={club}
          onClub={onClub}
        />
      )}
      {view === 'results' && (
        <>
          <div class="stepper">
            <button type="button" disabled={round === 0} onClick={() => setShownRound(round - 1)}>
              <Icon name="back" size={18} />
              <span class="hidden">{text('country.before')}</span>
            </button>
            <b>
              {text('country.round')} {round + 1}/{rounds}
            </b>
            <button
              type="button"
              disabled={round === rounds - 1}
              onClick={() => setShownRound(round + 1)}
            >
              <Icon name="forward" size={18} />
              <span class="hidden">{text('country.after')}</span>
            </button>
          </div>
          <Results
            names={names}
            matches={world.leagueRound(country, level, round, round < done)}
            club={club}
          />
        </>
      )}
      {view === 'scorers' && (
        <Scorers career={career} names={names} country={country} level={level} />
      )}
      {view === 'cup' &&
        (cup.length === 0 ? (
          <p class="empty">{text('country.noCup')}</p>
        ) : (
          [...cup].reverse().map((ties, index) => (
            <section key={index}>
              <h3>{roundName(text, world.cupRounds(country) - cup.length + index)}</h3>
              <Results names={names} matches={ties} club={club} />
            </section>
          ))
        ))}
      {view === 'winners' && <Winners world={world} names={names} country={country} />}
    </Page>
  );
}

/** Name of a knockout round, counted back from the final. */
export function roundName(text: (key: MessageKey) => string, before: number): string {
  if (before === 0) return text('round.final');
  if (before === 1) return text('round.semi');
  if (before === 2) return text('round.quarter');
  return `1/${2 ** before} ${text('round.final').toLowerCase()}`;
}

function Scorers({
  career,
  names,
  country,
  level,
}: Pick<Props, 'career' | 'names' | 'country' | 'level'>) {
  const { world, club } = career;
  const home = world.homeOf(club);
  const plays = home.country === country && home.level === level;
  const list = topScorers(world, country, level, plays ? career.myGoals() : null, 15);
  if (!list.some(({ goals }) => goals > 0)) {
    return <p class="empty">{translate(names.language, 'country.noScorers')}</p>;
  }
  return (
    <ol class="hall">
      {list.map((scorer, index) => {
        const person = squadAt(world, scorer.club).find(({ number }) => number === scorer.number);
        const name = person
          ? names.person(scorer.club, person, country).full
          : names.me(career).full;
        return (
          <li key={index} class={scorer.number === null ? 'own' : ''}>
            <b>{index + 1}</b>
            <span>
              {name}
              <small>{names.club(scorer.club).name}</small>
            </span>
            <strong>{scorer.goals}</strong>
          </li>
        );
      })}
    </ol>
  );
}

function Winners({
  world,
  names,
  country,
}: {
  readonly world: Career['world'];
  readonly names: Names;
  readonly country: number;
}) {
  const years = world.state.honours.filter(({ countries }) => countries[country]).reverse();
  if (years.length === 0) {
    return <p class="empty">{translate(names.language, 'country.noWinners')}</p>;
  }
  return (
    <ul class="winners">
      {years.map(({ year, countries }) => {
        const [champion = 0, cup = 0] = countries[country] ?? [];
        return (
          <li key={year}>
            <time>{year + 1}</time>
            <span>
              <Picture name="star" /> {names.club(champion).name}
            </span>
            <span>
              <Picture name="cup" /> {names.club(cup).name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
