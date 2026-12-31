import { clockOf, type Match, type Score, type TeamSide } from '@pk/core';
import { Picture } from '../Picture.tsx';
import { decimal, translate, type Language, type MessageKey } from '../i18n/index.ts';
import { summary } from './feed.ts';
import type { Fixture } from './fixture.ts';
import { ResultPicture } from './ResultPicture.tsx';
import { Scoreboard } from './Scoreboard.tsx';

interface Props {
  readonly language: Language;
  readonly fixture: Fixture;
  readonly match: Match;
  readonly nextLabel: MessageKey;
  readonly penalties: Score | null;
  readonly onNext: () => void;
  readonly onBack: () => void;
}

/** Events that are worth reading after the match. */
const IMPORTANT = new Set(['goal', 'secondYellow', 'red']);

export function MatchReport({
  language,
  fixture,
  match,
  nextLabel,
  penalties,
  onNext,
  onBack,
}: Props) {
  const text = (key: MessageKey): string => translate(language, key);
  const { score, teams, me, events, stoppage } = match.state;
  const mySide: TeamSide = fixture.setup.me?.side ?? 0;
  const decided = penalties ?? score;
  const lead = decided[mySide] - decided[mySide === 0 ? 1 : 0];
  const verdict = lead > 0 ? 'match.win' : lead < 0 ? 'match.loss' : 'match.draw';
  const total = Math.max(1, teams[0].stats.possession + teams[1].stats.possession);
  const rows: readonly (readonly [MessageKey, (side: TeamSide) => string])[] = [
    ['match.shots', (side) => String(teams[side].stats.shots)],
    ['match.onTarget', (side) => String(teams[side].stats.onTarget)],
    ['match.xg', (side) => decimal(language, teams[side].stats.xg, 1)],
    [
      'match.possession',
      (side) => {
        const home = Math.round((teams[0].stats.possession / total) * 100);
        return `${side === 0 ? home : 100 - home}%`;
      },
    ],
    ['match.fouls', (side) => String(teams[side].stats.fouls)],
    ['match.cards', (side) => String(teams[side].booked.length + teams[side].sentOff.length)],
  ];
  const mine: readonly (readonly [MessageKey, number])[] = me
    ? [
        ['match.goals', me.goals],
        ['match.assists', me.assists],
        ['match.moments', me.moments],
        ['match.minutes', Math.min(90, me.played)],
      ]
    : [];
  return (
    <section class="report" data-result={verdict.slice(6)}>
      <ResultPicture mood={lead > 0 ? 'win' : lead < 0 ? 'loss' : 'draw'} />
      <h2 class={lead > 0 ? 'win' : lead < 0 ? 'loss' : ''}>{text(verdict)}</h2>
      <Scoreboard language={language} fixture={fixture} match={match} />
      {penalties && (
        <p class="penalties">
          {text('match.penalties')} {penalties[0]}:{penalties[1]}
        </p>
      )}
      {me && (
        <div class="my-result">
          <p
            class={`big-rating ${me.rating >= 7 ? 'high' : me.rating < 6 ? 'low' : ''}`}
            data-rating={me.rating}
          >
            <small>{text('match.rating')}</small>
            <b>{decimal(language, me.rating, 1)}</b>
          </p>
          <dl>
            {mine.map(([label, value]) => (
              <div key={label}>
                <dt>{text(label)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div class="details">
        <ol class="feed">
          {events
            .filter(({ type }) => IMPORTANT.has(type))
            .map((event, index) => {
              const { tone, icon, text: words } = summary(event, fixture, language);
              const at = clockOf(event.tick, stoppage);
              return (
                <li key={index} class={tone}>
                  <time>{at.added > 0 ? `${at.minute}+${at.added}` : at.minute}'</time>
                  <i>{icon && <Picture name={icon} />}</i>
                  <span>{words}</span>
                </li>
              );
            })}
        </ol>
        <table>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td>{value(0)}</td>
                <th scope="row">{text(label)}</th>
                <td>{value(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer>
        <button type="button" onClick={onBack}>
          {text('moment.back')}
        </button>
        <button type="button" class="keep" onClick={onNext}>
          {text(nextLabel)}
        </button>
      </footer>
    </section>
  );
}
