import {
  HONOURS_PHASE,
  type Career,
  type Engagement,
  type EngagementResult,
  type World,
} from '@pk/core';
import { useState } from 'preact/hooks';
import { money, newsLine, teamsOf } from '../career/words.ts';
import { Picture } from '../Picture.tsx';
import { EVENT_WORDS } from '@pk/content/life';
import { ContactPortrait } from '../life/pictures.tsx';
import { storyLine } from '../life/words.ts';
import { decimal, format, translate, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import { roundName } from './CountryPage.tsx';
import type { Names } from './names.ts';
import { Dialog, LeagueTable, Page, zonesOf } from './parts.tsx';
import { seasonName } from './SlotsPage.tsx';

export interface LastResult extends EngagementResult {
  readonly engagement: Engagement;
  /** Week in which it was played. */
  readonly week: number;
}

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly last: LastResult | null;
  /** A match was interrupted and can go on. */
  readonly interrupted: boolean;
  readonly onPlay: (engagement: Engagement) => void;
  readonly onSkip: (engagement: Engagement) => void;
  readonly onForward: () => void;
  readonly onRecover: (plan: 'calm' | 'early') => void;
  readonly onWeek: () => void;
  readonly onEvent: () => void;
  readonly onLife: () => void;
  readonly onPaper: () => void;
  readonly onMoney: () => void;
  readonly onOffers: () => void;
  readonly onPlayer: () => void;
  readonly onClub: (club: number) => void;
  readonly onCountry: (country: number, level: number) => void;
  readonly onWorld: () => void;
  readonly onBack: () => void;
}

/** The home screen of a career: what happened, the next match, training, and the table. */
export function SeasonPage(props: Props) {
  const { career, names, last, interrupted, onClub, onCountry, onForward } = props;
  const [skipping, setSkipping] = useState(false);
  const text = (key: MessageKey): string => translate(names.language, key);
  const { world, state, club } = career;
  const { year, week } = world.state;
  const { country, level } = world.homeOf(club);
  const { decision } = career;
  const blocked = decision === 'injury' || decision === 'contract';
  const [engagement] = blocked ? [] : career.engagements();
  const { life } = career;
  const { event } = life.state;
  const { left } = life.state.actions;
  const story = life.state.stories.findLast(
    ({ id }) => !life.data.stories.some((each) => each.id === id && each.fan),
  );
  const date = new Date(Date.UTC(year, 6, 4 + week * 7));
  const day = new Intl.DateTimeFormat(names.language === 'sr' ? 'sr-Latn' : 'en', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const offers = state.offers.filter(({ refused }) => !refused).length;
  return (
    <Page
      language={names.language}
      name="season"
      title={`${seasonName(names, world)} · ${day.format(date)}`}
      onBack={props.onBack}
      dialog={
        skipping &&
        engagement && (
          <Dialog
            question={text('season.skipQuestion')}
            detail={text('season.skipDetail')}
            yes={text('dialog.ok')}
            no={text('edit.cancel')}
            onYes={() => {
              setSkipping(false);
              props.onSkip(engagement);
            }}
            onNo={() => setSkipping(false)}
          />
        )
      }
      footer={
        <>
          <button type="button" data-go="week" disabled={blocked} onClick={props.onWeek}>
            <Picture name="week" />
            {text('life.weekShort')}
            {left > 0 && !blocked && <b class="badge">{left}</b>}
          </button>
          <button type="button" data-go="life" onClick={props.onLife}>
            <Picture name="life" />
            {text('life.title')}
          </button>
          <button type="button" data-go="country" onClick={() => onCountry(country, level)}>
            <Picture name="cup" />
            {text('life.league')}
          </button>
          <button type="button" data-go="world" onClick={props.onWorld}>
            <Picture name="world" />
            {text('world.title')}
          </button>
        </>
      }
    >
      <MyStrip career={career} names={names} onClick={props.onPlayer} />
      {state.news.length > 0 && (
        <ul class="news">
          {state.news.map((news, index) => {
            const line = newsLine(names, news, life.state);
            return (
              <li key={index} data-news={news.kind}>
                <Picture name={line.icon} />
                <span>{line.text}</span>
              </li>
            );
          })}
        </ul>
      )}
      {decision === 'injury' && (
        <section class="next-match" data-decision="injury">
          <h3>{text('injury.title')}</h3>
          <p>{text('injury.about')}</p>
          <div class="actions">
            <button type="button" onClick={() => props.onRecover('early')}>
              {format(names.language, 'injury.early', { weeks: String(career.earlyWeeks) })}
            </button>
            <button type="button" class="keep" onClick={() => props.onRecover('calm')}>
              {format(names.language, 'injury.calm', { weeks: String(state.injury?.total ?? 0) })}
            </button>
          </div>
        </section>
      )}
      {decision === 'contract' && (
        <section class="next-match" data-decision="contract">
          <h3>{text('offers.over')}</h3>
          <button type="button" class="play" data-go="offers" onClick={props.onOffers}>
            {text('offers.title')} ({offers})
          </button>
        </section>
      )}
      {event && !blocked && (
        <button type="button" class="wide event-card" data-go="event" onClick={props.onEvent}>
          {life.person ? (
            <ContactPortrait contact={life.person} relation={50} />
          ) : (
            <Picture name="question" size="tile" />
          )}
          <span>
            {names.words(EVENT_WORDS.get(event.event)?.title)}
            <small>{life.person ? names.contact(life.person) : text('event.title')}</small>
          </span>
          <b>{text('event.open')}</b>
        </button>
      )}
      {world.phase(country) === HONOURS_PHASE && <SeasonEnd career={career} names={names} />}
      {engagement ? (
        <NextMatch
          career={career}
          names={names}
          engagement={engagement}
          interrupted={interrupted}
          onClub={onClub}
          onPlay={() => props.onPlay(engagement)}
          onSkip={() => (engagement.role === 'out' ? props.onSkip(engagement) : setSkipping(true))}
        />
      ) : (
        !blocked && (
          <section class="next-match">
            <h3>{text(last && career.now === last.week ? 'season.played' : 'season.noMatch')}</h3>
            {left > 0 && (
              <p class="role">{format(names.language, 'life.actions', { count: String(left) })}</p>
            )}
            {event ? (
              <p>{text('event.first')}</p>
            ) : (
              <button type="button" class="play" data-forward onClick={onForward}>
                {text('life.finish')}
              </button>
            )}
          </section>
        )
      )}
      {!blocked && !interrupted && (
        <div class="actions week">
          <button type="button" data-go="offers" onClick={props.onOffers}>
            <Picture name="offers" size="row" />
            <span>
              {text('offers.title')}
              <small>{offers === 0 ? text('offers.few') : String(offers)}</small>
            </span>
          </button>
          <button type="button" data-go="money" onClick={props.onMoney}>
            <Picture name="money" size="row" />
            <span>
              {text('life.money')}
              <small>{money(names.language, life.state.money)}</small>
            </span>
          </button>
        </div>
      )}
      {story && (
        <button type="button" class="wide paper-strip" data-go="paper" onClick={props.onPaper}>
          <Picture name="paper" size="row" />
          <span>{storyLine(names, career, story)}</span>
        </button>
      )}
      {last && <Last last={last} names={names} />}
      <h3>{names.league(country, level)}</h3>
      <LeagueTable
        names={names}
        rows={world.table(country, level)}
        up={zonesOf(world, country, level).up}
        down={zonesOf(world, country, level).down}
        club={club}
        near
        onClub={onClub}
      />
    </Page>
  );
}

/** The played person in one line: ability, status and energy. */
function MyStrip({
  career,
  names,
  onClick,
}: Pick<Props, 'career' | 'names'> & { readonly onClick: () => void }) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { energy } = career.state;
  return (
    <button
      type="button"
      class="me-strip"
      data-go="player"
      data-status={career.status}
      onClick={onClick}
    >
      <b>{Math.round(career.ability)}</b>
      <span>
        {names.me(career).full}
        <small>
          {text(`status.${career.status}`)} · {career.age} {text('player.years')}
        </small>
      </span>
      <span class="energy">
        <small>
          {text('player.energy')} {Math.round(energy)}
        </small>
        <i aria-hidden="true">
          <i class={energy < 40 ? 'low' : ''} style={{ width: `${energy}%` }} />
        </i>
      </span>
    </button>
  );
}

interface NextProps {
  readonly career: Career;
  readonly names: Names;
  readonly engagement: Engagement;
  readonly interrupted: boolean;
  readonly onClub: (club: number) => void;
  readonly onPlay: () => void;
  readonly onSkip: () => void;
}

function NextMatch(props: NextProps) {
  const { career, names, engagement, interrupted, onClub, onPlay, onSkip } = props;
  const { appointment, team, role, reason } = engagement;
  const text = (key: MessageKey): string => translate(names.language, key);
  const mine = career.sideIn(engagement);
  const teams = teamsOf(names, engagement);
  const out = role === 'out';
  const title =
    team === 'youth'
      ? text('season.youth')
      : `${names.competition(appointment.competition)} · ${roundOf(career.world, engagement, text)}`;
  return (
    <section class="next-match" data-competition={appointment.competition.type} data-team={team}>
      <h3>{title}</h3>
      <div class="versus">
        {teams.map((each, index) => (
          <button
            key={index}
            type="button"
            class="team"
            disabled={team === 'nation'}
            onClick={() => onClub(index === 0 ? appointment.home : appointment.away)}
          >
            <Crest look={each.look} size="large" />
            <span>{each.name}</span>
            <small>{index === mine ? text('match.yourTeam') : text('season.opponent')}</small>
          </button>
        ))}
      </div>
      {career.groundOf(engagement) === 'wet' && !out && (
        <p class="weather">
          <Picture name="rain" /> {text('ground.rain')}
        </p>
      )}
      <p class="role" data-role={role}>
        {text(out ? `role.${reason ?? 'coach'}` : `role.${role}`)}
      </p>
      {out ? (
        <button type="button" class="play" data-forward onClick={onSkip}>
          {text('season.forward')}
        </button>
      ) : (
        <button type="button" class="play" onClick={onPlay}>
          {text(interrupted ? 'season.resume' : 'season.play')}
        </button>
      )}
      {!interrupted && !out && (
        <button type="button" class="quiet" onClick={onSkip}>
          {text('season.skip')}
        </button>
      )}
    </section>
  );
}

function Last({ last, names }: { readonly last: LastResult; readonly names: Names }) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { engagement, tie, performance } = last;
  const [home, away] = teamsOf(names, engagement);
  const { knockout } = engagement.appointment;
  return (
    <section class="last-result" data-score={tie.score.join(':')}>
      <h3>{text('season.last')}</h3>
      <p>
        <span>{home.name}</span>
        <b>
          {tie.score[0]}:{tie.score[1]}
          {tie.penalties && knockout && (
            <small>
              ({tie.penalties[0]}:{tie.penalties[1]})
            </small>
          )}
        </b>
        <span>{away.name}</span>
      </p>
      {performance && (
        <p>
          <span>
            {text('match.rating')} <b>{decimal(names.language, performance.rating, 1)}</b>
          </span>
          {performance.goals > 0 && (
            <small>
              {text('match.goals')} {performance.goals}
            </small>
          )}
          {performance.assists > 0 && (
            <small>
              {text('match.assists')} {performance.assists}
            </small>
          )}
        </p>
      )}
    </section>
  );
}

function roundOf(
  world: World,
  { appointment: { competition, round } }: Engagement,
  text: (key: MessageKey) => string,
): string {
  if (competition.type === 'cup') {
    return roundName(text, world.cupRounds(competition.country) - 1 - round);
  }
  if (competition.type === 'nations') {
    if (competition.stage === 'qualifying') return text('nations.qualifying');
    const steps = world.finalsSteps(competition.confederation);
    if (steps > 3 && round < 3) return `${text('continent.group')}, ${round + 1}.`;
    return roundName(text, steps - 1 - round);
  }
  if (competition.type === 'continental') {
    const days = 6;
    if (round < days) return `${text('continent.group')}, ${text('country.round')} ${round + 1}`;
    const { tables } = world.groups(competition.confederation, competition.cup);
    return roundName(text, Math.log2(tables.length) - (round - days));
  }
  return `${text('country.round')} ${round + 1}`;
}

/** Who won, what it means for the club, and what he did himself. */
function SeasonEnd({ career, names }: Pick<Props, 'career' | 'names'>) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { world, club, state } = career;
  const { country, level } = world.homeOf(club);
  const top = world.table(country, 0)[0]?.club ?? 0;
  const cup = world.cup(country).at(-1)?.[0]?.winner ?? 0;
  const place = world.table(country, level).findIndex((row) => row.club === club) + 1;
  const goesUp = level > 0 && world.movement(country, level - 1).up.includes(club);
  const goesDown = world.movement(country, level).down.includes(club);
  const season = world.season(country);
  const line = [state.season, ...state.history].find(
    (each) => each.season === season && each.club === club,
  );
  return (
    <section class="season-end" data-place={place}>
      <h3>{text('season.end')}</h3>
      <p>
        <Picture name="star" /> {text('season.champion')}: <b>{names.club(top).name}</b>
      </p>
      <p>
        <Picture name="cup" /> {text('competition.cup')}: <b>{names.club(cup).name}</b>
      </p>
      <p>
        {names.club(club).name}:{' '}
        <b>{format(names.language, 'club.place', { place: String(place) })}</b>
        {goesUp && ` · ${text('season.up')}`}
        {goesDown && ` · ${text('season.down')}`}
      </p>
      {line && line.apps > 0 && (
        <p>
          {text('seasons.apps')} <b>{line.apps}</b> · {text('match.goals')} <b>{line.goals}</b> ·{' '}
          {text('match.rating')} <b>{decimal(names.language, line.ratings / line.apps, 1)}</b>
        </p>
      )}
      <p>
        {text('player.value')}: <b>{money(names.language, career.value)}</b>
      </p>
    </section>
  );
}
