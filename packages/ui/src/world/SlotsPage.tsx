import { WORLD } from '@pk/content/world';
import { Career, World, type SaveGame } from '@pk/core';
import { useEffect, useState } from 'preact/hooks';
import { translate, type MessageKey } from '../i18n/index.ts';
import { Icon } from '../Icon.tsx';
import { Crest } from '../match/Crest.tsx';
import type { Names } from './names.ts';
import { Page } from './parts.tsx';
import { deleteGame, loadGame, SLOTS, type Slot, type SlotContent } from './storage.ts';

interface Props {
  readonly names: Names;
  readonly onOpen: (slot: Slot, content: Extract<SlotContent, { type: 'game' }>) => void;
  readonly onNew: (slot: Slot) => void;
  readonly onHall: () => void;
  readonly onBack: () => void;
}

/** The three places for games. */
export function SlotsPage({ names, onOpen, onNew, onHall, onBack }: Props) {
  const [slots, setSlots] = useState<ReadonlyMap<Slot, SlotContent>>(new Map());
  const [asked, setAsked] = useState<Slot | null>(null);
  const text = (key: MessageKey): string => translate(names.language, key);
  const look = async (): Promise<void> => {
    const contents = await Promise.all(
      SLOTS.map(async (slot) => [slot, await loadGame(slot)] as const),
    );
    setSlots(new Map(contents));
  };
  useEffect(() => {
    void look();
  }, []);
  const date = new Intl.DateTimeFormat(names.language === 'sr' ? 'sr-Latn' : 'en', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <Page language={names.language} name="slots" title={text('slots.title')} onBack={onBack}>
      <ul class="slots">
        {SLOTS.map((slot) => {
          const content = slots.get(slot);
          if (!content) return <li key={slot} />;
          if (content.type === 'empty') {
            return (
              <li key={slot}>
                <button type="button" class="wide" data-slot={slot} onClick={() => onNew(slot)}>
                  {slot}. {text('slots.new')}
                </button>
              </li>
            );
          }
          const club = content.type === 'game' ? content.game.world.club : null;
          return (
            <li key={slot} data-content={content.type}>
              {content.type === 'game' && club !== null ? (
                <button
                  type="button"
                  class="wide game"
                  data-slot={slot}
                  onClick={() => onOpen(slot, content)}
                >
                  <Crest look={names.club(club).look} />
                  <span>
                    <b>{nameOf(names, content.game)}</b>
                    <small>{names.club(club).name}</small>
                    <small>
                      {seasonName(names, new World(WORLD, content.game.world))} ·{' '}
                      {date.format(content.savedAt)}
                    </small>
                    {content.restored && <small>{text('slots.restored')}</small>}
                  </span>
                </button>
              ) : (
                <p class="message">
                  {slot}.{' '}
                  {text(content.type === 'problem' ? `slots.${content.problem}` : 'slots.damaged')}
                </p>
              )}
              {asked === slot ? (
                <div class="actions">
                  <button
                    type="button"
                    onClick={() => {
                      setAsked(null);
                      void deleteGame(slot).then(look);
                    }}
                  >
                    {text('slots.reallyDelete')}
                  </button>
                  <button type="button" class="keep" onClick={() => setAsked(null)}>
                    {text('match.no')}
                  </button>
                </div>
              ) : (
                <button type="button" class="quiet" onClick={() => setAsked(slot)}>
                  {text('slots.delete')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" class="wide" data-go="hall" onClick={onHall}>
        <Icon name="star" /> {text('hall.title')}
      </button>
    </Page>
  );
}

function nameOf(names: Names, { world, career }: SaveGame): string {
  return names.me(new Career(new World(WORLD, world), career)).full;
}

/** The present season of the followed club, such as 2026/27. */
export function seasonName(names: Names, world: World): string {
  const club = world.state.club ?? 0;
  return names.seasonName(world, club, world.season(world.homeOf(club).country));
}
