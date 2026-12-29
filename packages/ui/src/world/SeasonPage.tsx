import { HONOURS_PHASE, type Appointment, type Tie, type World } from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Crest } from '../match/Crest.tsx';
import { roundName } from './CountryPage.tsx';
import type { Names } from './names.ts';
import { Dialog, LeagueTable, Page, zonesOf } from './parts.tsx';
import { seasonName } from './SlotsPage.tsx';

export interface LastResult {
  readonly appointment: Appointment;
  readonly tie: Tie;
  readonly rating: number | null;
}

interface Props {
  readonly world: World;
  readonly names: Names;
  readonly last: LastResult | null;
  /** A match was interrupted and can go on. */
  readonly interrupted: boolean;
  readonly ratings: readonly number[];
  readonly onPlay: (appointment: Appointment) => void;
  readonly onSkip: (appointment: Appointment) => void;
  readonly onForward: () => void;
  readonly onClub: (club: number) => void;
  readonly onCountry: (country: number, level: number) => void;
  readonly onWorld: () => void;
  readonly onBack: () => void;
}

/** The home screen of a season: the next match, the last one and the table around the club. */
export function SeasonPage(props: Props) {
  const { world, names, last, interrupted, ratings, onClub, onCountry } = props;
  const [skipping, setSkipping] = useState(false);
  const text = (key: MessageKey): string => translate(names.language, key);
  const { year, week } = world.state;
  const club = world.state.club ?? 0;
  const { country, level } = world.homeOf(club);
  const [appointment] = world.appointments();
  const date = new Date(Date.UTC(year, 6, 4 + week * 7));
  const day = new Intl.DateTimeFormat(names.language === 'sr' ? 'sr-Latn' : 'en', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const average = ratings.length
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
    : null;
  return (
    <Page
      language={names.language}
      name="season"
      title={`${seasonName(world)} · ${day.format(date)}`}
      onBack={props.onBack}
      dialog={
        skipping &&
        appointment && (
          <Dialog
            question={text('season.skipQuestion')}
            detail={text('season.skipDetail')}
            yes={text('dialog.ok')}
            no={text('edit.cancel')}
            onYes={() => {
              setSkipping(false);
              props.onSkip(appointment);
            }}
            onNo={() => setSkipping(false)}
          />
        )
      }
      footer={
        <>
          <button type="button" data-go="country" onClick={() => onCountry(country, level)}>
            {names.country(country)}
          </button>
          <button type="button" data-go="world" onClick={props.onWorld}>
            {text('world.title')}
          </button>
        </>
      }
    >
      {world.phase(country) >= HONOURS_PHASE && <SeasonEnd world={world} names={names} />}
      {appointment ? (
        <section class="next-match" data-competition={appointment.competition.type}>
          <h3>
            {names.competition(appointment.competition)} · {roundOf(world, appointment, text)}
          </h3>
          <div class="versus">
            {[appointment.home, appointment.away].map((each, index) => (
              <button key={index} type="button" class="team" onClick={() => onClub(each)}>
                <Crest look={names.club(each).look} size="large" />
                <span>{names.club(each).name}</span>
                <small>{each === club ? text('match.yourTeam') : text('season.opponent')}</small>
              </button>
            ))}
          </div>
          <button type="button" class="play" onClick={() => props.onPlay(appointment)}>
            {text(interrupted ? 'season.resume' : 'season.play')}
          </button>
          {!interrupted && (
            <button type="button" class="quiet" onClick={() => setSkipping(true)}>
              {text('season.skip')}
            </button>
          )}
        </section>
      ) : (
        <section class="next-match">
          <h3>{text('season.noMatch')}</h3>
          <button type="button" class="play" onClick={props.onForward}>
            {text('season.forward')}
          </button>
        </section>
      )}
      {last && (
        <section class="last-result" data-score={last.tie.score.join(':')}>
          <h3>{text('season.last')}</h3>
          <p>
            <span>{names.club(last.tie.home).name}</span>
            <b>
              {last.tie.score[0]}:{last.tie.score[1]}
              {last.tie.penalties && last.appointment.knockout && (
                <small>
                  ({last.tie.penalties[0]}:{last.tie.penalties[1]})
                </small>
              )}
            </b>
            <span>{names.club(last.tie.away).name}</span>
          </p>
          {last.rating !== null && (
            <p>
              {text('match.rating')} <b>{last.rating.toFixed(1)}</b>
              {average !== null && (
                <small>
                  {text('season.average')} {average.toFixed(1)}
                </small>
              )}
            </p>
          )}
        </section>
      )}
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

function roundOf(
  world: World,
  { competition, round }: Appointment,
  text: (key: MessageKey) => string,
): string {
  if (competition.type === 'cup') {
    return roundName(text, world.cupRounds(competition.country) - 1 - round);
  }
  if (competition.type === 'continental') {
    const days = 6;
    if (round < days) return `${text('continent.group')}, ${text('country.round')} ${round + 1}`;
    const { tables } = world.groups(competition.confederation, competition.cup);
    return roundName(text, Math.log2(tables.length) - (round - days));
  }
  return `${text('country.round')} ${round + 1}`;
}

/** Who won, and what it means for the followed club. */
function SeasonEnd({ world, names }: { readonly world: World; readonly names: Names }) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const club = world.state.club ?? 0;
  const { country, level } = world.homeOf(club);
  const top = world.table(country, 0)[0]?.club ?? 0;
  const cup = world.cup(country).at(-1)?.[0]?.winner ?? 0;
  const place = world.table(country, level).findIndex((row) => row.club === club) + 1;
  const goesUp = level > 0 && world.movement(country, level - 1).up.includes(club);
  const goesDown = world.movement(country, level).down.includes(club);
  return (
    <section class="season-end" data-place={place}>
      <h3>{text('season.end')}</h3>
      <p>
        <Icon name="star" /> {text('season.champion')}: <b>{names.club(top).name}</b>
      </p>
      <p>
        <Icon name="cup" /> {text('competition.cup')}: <b>{names.club(cup).name}</b>
      </p>
      <p>
        {names.club(club).name}:{' '}
        <b>{format(names.language, 'club.place', { place: String(place) })}</b>
        {goesUp && ` · ${text('season.up')}`}
        {goesDown && ` · ${text('season.down')}`}
      </p>
    </section>
  );
}
