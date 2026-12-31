import { FUN_GAMES, medalOf, MEDALS, placeOfGame, type Career, type FunName } from '@pk/core';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';
import { resultWords } from './words.ts';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onGame: (game: FunName) => void;
  readonly onBack: () => void;
}

/** All games that he has found in the city, to be played as often as he likes. */
export function ArcadePage({ career, names, onGame, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { games } = career.life.state.city;
  return (
    <Page language={names.language} name="arcade" title={text('life.arcade')} onBack={onBack}>
      <p class="empty">{text('arcade.about')}</p>
      <ul class="choices visits">
        {FUN_GAMES.map((game) => {
          const record = games[game];
          const medal = record && record.played > 0 ? medalOf(game, record.best) : 0;
          const metal = MEDALS[medal - 1];
          const place = text(`place.${placeOfGame(game)}`);
          return (
            <li key={game}>
              <button
                type="button"
                data-game={game}
                disabled={!record}
                onClick={() => onGame(game)}
              >
                <Picture name={metal ?? (record ? 'gamepad' : 'lock')} size="row" />
                <span>
                  {text(`fun.${game}`)}
                  <small>
                    {!record
                      ? format(names.language, 'arcade.locked', { place })
                      : record.played > 0
                        ? `${text('fun.best')}: ${resultWords(names.language, game, record.best)}`
                        : text('arcade.new')}
                  </small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
