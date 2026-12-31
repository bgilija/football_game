import { WORLD } from '@pk/content/world';
import { Career, World, type LoadProblem, type SaveGame } from '@pk/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { giveFile } from '../app/files.ts';
import { translate, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import { Crest } from '../match/Crest.tsx';
import type { Names } from './names.ts';
import { Page } from './parts.tsx';
import {
  deleteGame,
  exportGame,
  importGame,
  loadGame,
  SLOTS,
  type Slot,
  type SlotContent,
} from './storage.ts';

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
  const file = useRef<HTMLInputElement>(null);
  /** The place that a file is loaded into, and what was wrong with the last one. */
  const [target, setTarget] = useState<Slot>(1);
  const [problem, setProblem] = useState<LoadProblem | null>(null);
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
  const give = async (slot: Slot): Promise<void> => {
    const saved = await exportGame(slot);
    if (saved === null) return;
    const today = new Date().toISOString().slice(0, 10);
    await giveFile(`pixel-career-${today}-${slot}.json`, saved);
  };
  const date = new Intl.DateTimeFormat(names.language === 'sr' ? 'sr-Latn' : 'en', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <Page language={names.language} name="slots" title={text('slots.title')} onBack={onBack}>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (event) => {
          const input = event.currentTarget;
          const [chosen] = input.files ?? [];
          if (chosen) {
            setProblem(
              await importGame(target, await chosen.text()).catch(() => 'damaged' as const),
            );
            await look();
          }
          input.value = '';
        }}
      />
      {problem && (
        <p class="message" role="status" data-problem={problem}>
          {text(`slots.${problem}`)}
        </p>
      )}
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
                <button
                  type="button"
                  class="quiet"
                  data-load={slot}
                  onClick={() => {
                    setTarget(slot);
                    file.current?.click();
                  }}
                >
                  {text('slots.load')}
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
                <div class="slot-actions">
                  {content.type === 'game' && (
                    <button type="button" class="quiet" data-store onClick={() => void give(slot)}>
                      {text('slots.store')}
                    </button>
                  )}
                  <button type="button" class="quiet" data-delete onClick={() => setAsked(slot)}>
                    {text('slots.delete')}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" class="wide" data-go="hall" onClick={onHall}>
        <Picture name="cup" /> {text('hall.title')}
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
