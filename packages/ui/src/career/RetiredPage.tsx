import type { Career } from '@pk/core';
import { useState } from 'preact/hooks';
import { format, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page, Tabs } from '../world/parts.tsx';
import type { Legend } from '../world/storage.ts';
import { Awards, Seasons } from './PlayerPage.tsx';

interface HallProps {
  readonly names: Names;
  readonly legends: readonly Legend[];
}

/** Finished careers of all games, the best first. */
export function Hall({ names, legends }: HallProps) {
  const text = (key: MessageKey): string => translate(names.language, key);
  if (legends.length === 0) return <p class="empty">{text('hall.empty')}</p>;
  return (
    <ol class="hall">
      {legends.map((legend, index) => (
        <li key={legend.id}>
          <b>{index + 1}</b>
          <span>
            {legend.name}
            <small>
              {names.country(legend.nation)} · {text(`position.${legend.position}`)} · {legend.apps}{' '}
              {text('hall.apps')}, {legend.goals} {text('hall.goals')}
            </small>
          </span>
          <strong>{legend.score}</strong>
        </li>
      ))}
    </ol>
  );
}

export function HallPage({ names, legends, onBack }: HallProps & { readonly onBack: () => void }) {
  return (
    <Page
      language={names.language}
      name="hall"
      title={translate(names.language, 'hall.title')}
      onBack={onBack}
    >
      <Hall names={names} legends={legends} />
    </Page>
  );
}

interface Props extends HallProps {
  readonly career: Career;
  readonly onBack: () => void;
}

const VIEWS = ['seasons', 'awards', 'hall'] as const;

/** The end: a score for the whole career and its place among the others. */
export function RetiredPage({ career, names, legends, onBack }: Props) {
  const [view, setView] = useState<(typeof VIEWS)[number]>('seasons');
  const { retired } = career.state;
  const text = (key: MessageKey): string => translate(names.language, key);
  return (
    <Page
      language={names.language}
      name="retired"
      title={names.me(career).full}
      onBack={onBack}
      footer={
        <button type="button" onClick={onBack}>
          {text('retire.close')}
        </button>
      }
    >
      <section class="final-score" data-score={retired?.score}>
        <h3>{format(names.language, 'retire.title', { age: String(retired?.age ?? 0) })}</h3>
        <b>{retired?.score}</b>
        <small>{text('retire.score')}</small>
      </section>
      <Tabs
        values={VIEWS}
        chosen={view}
        label={(value) => text(value === 'hall' ? 'hall.title' : `player.${value}`)}
        onChoose={setView}
      />
      {view === 'seasons' && <Seasons career={career} names={names} />}
      {view === 'awards' && <Awards career={career} names={names} />}
      {view === 'hall' && <Hall names={names} legends={legends} />}
    </Page>
  );
}
