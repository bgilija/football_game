import {
  ATTRIBUTE_NAMES,
  POSITION_WEIGHTS,
  type AwardKind,
  type Career,
  type SeasonLine,
} from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { Picture } from '../Picture.tsx';
import { decimal, format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import { NameForm } from '../world/editors.tsx';
import type { Names } from '../world/names.ts';
import { Dialog, Page, Tabs } from '../world/parts.tsx';
import { money } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onName: (name: string) => void;
  readonly onTransfer: () => void;
  readonly onRetire: () => void;
  readonly onBack: () => void;
}

const VIEWS = ['skills', 'contract', 'seasons', 'awards'] as const;
type View = (typeof VIEWS)[number];

/** Everything about the played person. */
export function PlayerPage({ career, names, onName, onTransfer, onRetire, onBack }: Props) {
  const [view, setView] = useState<View>('skills');
  const [renaming, setRenaming] = useState(false);
  const [asking, setAsking] = useState<'transfer' | 'retire' | null>(null);
  const { state } = career;
  const { person } = state;
  const text = (key: MessageKey): string => translate(names.language, key);
  const me = names.me(career);
  return (
    <Page
      language={names.language}
      name="player"
      title={me.full}
      onBack={onBack}
      dialog={
        asking && (
          <Dialog
            question={text(`${asking}.question`)}
            detail={text(`${asking}.detail`)}
            yes={text('dialog.ok')}
            no={text('edit.cancel')}
            onYes={() => {
              setAsking(null);
              if (asking === 'transfer') onTransfer();
              else onRetire();
            }}
            onNo={() => setAsking(null)}
          />
        )
      }
    >
      {renaming ? (
        <NameForm
          language={names.language}
          value={me.full}
          onSave={(name) => {
            if (name) onName(name);
            setRenaming(false);
          }}
          onCancel={() => setRenaming(false)}
        />
      ) : (
        <section class="player-card">
          <p class="ability" data-ability={career.ability.toFixed(1)}>
            <b>{Math.round(career.ability)}</b>
            <small>{text('player.ability')}</small>
          </p>
          <p>
            <span>
              {text(`position.${person.position}`)} · {career.age} {text('player.years')}
            </span>
            <span>{names.country(person.nation)}</span>
            <span>{text(`status.${career.status}`)}</span>
          </p>
          <button
            type="button"
            class="icon"
            aria-label={text('edit.rename')}
            onClick={() => setRenaming(true)}
          >
            <Icon name="pen" size={18} />
          </button>
        </section>
      )}
      <Tabs
        values={VIEWS}
        chosen={view}
        label={(value) => text(`player.${value}`)}
        onChoose={setView}
      />
      {view === 'skills' && <Skills career={career} names={names} />}
      {view === 'contract' && (
        <ContractView
          career={career}
          names={names}
          onTransfer={() => setAsking('transfer')}
          onRetire={() => setAsking('retire')}
        />
      )}
      {view === 'seasons' && <Seasons career={career} names={names} />}
      {view === 'awards' && <Awards career={career} names={names} />}
    </Page>
  );
}

function Skills({ career, names }: Pick<Props, 'career' | 'names'>) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { attributes, person, energy, life } = career.state;
  const weights = POSITION_WEIGHTS[person.position];
  return (
    <>
      <ul class="bars">
        {ATTRIBUTE_NAMES.map((name) => (
          <Bar
            key={name}
            label={text(`attribute.${name}`)}
            value={attributes[name]}
            // What counts most in his position is marked.
            strong={weights[name] >= 12}
          />
        ))}
      </ul>
      <h3>{text('player.mood')}</h3>
      <ul class="bars">
        <Bar label={text('player.energy')} value={energy} />
        <Bar label={text('relation.coach')} value={life.relations.coach} />
        <Bar label={text('relation.fans')} value={life.relations.fans} />
        <Bar label={text('player.form')} value={career.form * 100} />
      </ul>
    </>
  );
}

interface BarProps {
  readonly label: string;
  readonly value: number;
  readonly strong?: boolean;
}

export function Bar({ label, value, strong }: BarProps) {
  return (
    <li class={strong ? 'strong' : ''}>
      <span>{label}</span>
      <i aria-hidden="true">
        <i style={{ width: `${value}%` }} />
      </i>
      <b>{Math.round(value)}</b>
    </li>
  );
}

function ContractView({
  career,
  names,
  onTransfer,
  onRetire,
}: Pick<Props, 'career' | 'names' | 'onTransfer' | 'onRetire'>) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { contract, loan, wantsAway } = career.state;
  const rows: [MessageKey, string][] = [];
  if (contract) {
    rows.push(
      ['terms.club', names.club(contract.club).name],
      ['terms.wage', money(names.language, contract.wage)],
      ['terms.goalBonus', money(names.language, contract.goalBonus)],
      ['terms.until', names.seasonName(career.world, contract.club, contract.until)],
      ['terms.status', text(`status.${contract.status}`)],
      ['terms.releaseClause', money(names.language, contract.releaseClause)],
    );
  }
  if (loan) rows.push(['terms.loan', names.club(career.club).name]);
  rows.push(
    ['player.value', money(names.language, career.value)],
    ['money.balance', money(names.language, career.life.state.money)],
  );
  return (
    <>
      <dl class="facts">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{text(label)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {wantsAway ? (
        <p class="empty">{text('transfer.asked')}</p>
      ) : (
        contract &&
        !loan && (
          <button type="button" class="wide" data-ask="transfer" onClick={onTransfer}>
            {text('transfer.ask')}
          </button>
        )
      )}
      {career.canRetire && (
        <button type="button" class="wide" data-ask="retire" onClick={onRetire}>
          {text('retire.ask')}
        </button>
      )}
    </>
  );
}

const averageIn = (language: Language, ratings: number, apps: number): string =>
  apps === 0 ? '–' : decimal(language, ratings / apps, 1);

export function Seasons({ career, names }: Pick<Props, 'career' | 'names'>) {
  const average = (ratings: number, apps: number): string =>
    averageIn(names.language, ratings, apps);
  const text = (key: MessageKey): string => translate(names.language, key);
  const { history, season, retired } = career.state;
  const lines = [...history, ...(retired ? [] : [season])].reverse();
  const sum = (value: (line: SeasonLine) => number): number =>
    lines.reduce((total, line) => total + value(line), 0);
  const caps = sum((line) => line.caps);
  const youth = sum((line) => line.youthApps);
  return (
    <>
      <table class="seasons">
        <thead>
          <tr>
            <th scope="col">{text('seasons.season')}</th>
            <th scope="col">{text('table.club')}</th>
            <th scope="col">{text('seasons.apps')}</th>
            <th scope="col">{text('seasons.goals')}</th>
            <th scope="col">{text('seasons.assists')}</th>
            <th scope="col">{text('seasons.rating')}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => {
            // Before his first real match the numbers of the youth side are shown, in grey.
            const young = line.apps === 0 && line.youthApps > 0;
            return (
              <tr key={index} class={young ? 'young' : ''}>
                <td>{names.seasonName(career.world, line.club, line.season)}</td>
                <th scope="row">
                  <span class="club">
                    <Crest look={names.club(line.club).look} size="small" />
                    <span>{names.club(line.club).short}</span>
                  </span>
                </th>
                <td>{young ? line.youthApps : line.apps}</td>
                <td>{young ? line.youthGoals : line.goals}</td>
                <td>{young ? '–' : line.assists}</td>
                <td>
                  {young
                    ? average(line.youthRatings, line.youthApps)
                    : average(line.ratings, line.apps)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              {text('seasons.total')}
            </th>
            <td>{sum((line) => line.apps)}</td>
            <td>{sum((line) => line.goals)}</td>
            <td>{sum((line) => line.assists)}</td>
            <td>
              {average(
                sum((line) => line.ratings),
                sum((line) => line.apps),
              )}
            </td>
          </tr>
        </tfoot>
      </table>
      <p class="empty">
        {format(names.language, 'seasons.youth', { count: String(youth) })} ·{' '}
        {format(names.language, 'seasons.caps', { count: String(caps) })}
      </p>
    </>
  );
}

export function Awards({ career, names }: Pick<Props, 'career' | 'names'>) {
  const { awards } = career.state;
  if (awards.length === 0) {
    return <p class="empty">{translate(names.language, 'player.noAwards')}</p>;
  }
  const kinds = [...new Set(awards.map(({ kind }) => kind))];
  const icon = (kind: AwardKind): 'cup' | 'star' =>
    ['league', 'cup', 'continental', 'nations'].includes(kind) ? 'cup' : 'star';
  return (
    <ul class="awards">
      {kinds.map((kind) => {
        const years = awards.filter((award) => award.kind === kind).map(({ year }) => year);
        return (
          <li key={kind}>
            <Picture name={icon(kind)} />
            <span>
              {translate(names.language, `award.${kind}`)}
              <small>{[...new Set(years)].join(', ')}</small>
            </span>
            <b>{years.length}</b>
          </li>
        );
      })}
    </ul>
  );
}
