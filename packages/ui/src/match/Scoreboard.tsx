import type { Match, TeamSide } from '@pk/core';
import { Icon } from '../Icon.tsx';
import { translate, type Language } from '../i18n/index.ts';
import { Crest } from './Crest.tsx';
import type { Fixture } from './fixture.ts';

interface Props {
  readonly language: Language;
  readonly fixture: Fixture;
  readonly match: Match;
}

/** Names, badges, cards and the score. The own club is marked in words as well. */
export function Scoreboard({ language, fixture, match }: Props) {
  const mySide = fixture.setup.me?.side;
  const { score, teams } = match.state;
  const team = (side: TeamSide) => {
    const own = side === mySide;
    const { booked, sentOff } = teams[side];
    const cards = [
      ...booked.filter((number) => !sentOff.includes(number)).map(() => false),
      ...sentOff.map(() => true),
    ];
    return (
      <div class={own ? 'ours' : ''}>
        <Crest name={fixture.clubs[side].name} own={own} />
        <p>
          <span>{fixture.clubs[side].name}</span>
          <small>{own ? translate(language, 'match.yourTeam') : '\u00a0'}</small>
          <i>
            {cards.map((red, index) => (
              <em key={index} class={red ? 'red' : ''}>
                <Icon name="card" size={14} />
              </em>
            ))}
          </i>
        </p>
      </div>
    );
  };
  return (
    <div class="scoreboard" data-score={score.join(':')}>
      {team(0)}
      <b>
        {score[0]}:{score[1]}
      </b>
      {team(1)}
    </div>
  );
}
