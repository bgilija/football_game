import { DRILL_INFO, DRILLS, isMastered, type Career, type Drill } from '@pk/core';
import { translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onDrill: (drill: Drill) => void;
  readonly onRoutine: (drill: Drill) => void;
  readonly onRest: () => void;
  readonly onBack: () => void;
}

/** One exercise a week, or a free day. */
export function TrainingPage({ career, names, onDrill, onRoutine, onRest, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { best } = career.state.training;
  return (
    <Page
      language={names.language}
      name="training"
      title={text('training.title')}
      onBack={onBack}
      footer={
        <button type="button" data-rest onClick={onRest}>
          {text('training.rest')}
        </button>
      }
    >
      <p class="empty">{text('training.about')}</p>
      <ul class="choices drills">
        {DRILLS.map((drill) => (
          <li key={drill}>
            <button type="button" data-drill={drill} onClick={() => onDrill(drill)}>
              <span>
                {text(`drill.${drill}`)}
                <small>
                  {DRILL_INFO[drill].attributes.map((name) => text(`attribute.${name}`)).join(', ')}
                </small>
              </span>
              <small>{best[drill] === undefined ? '' : `×${best[drill].toFixed(2)}`}</small>
            </button>
            {isMastered(best[drill] ?? 0) && (
              <button type="button" class="quiet" onClick={() => onRoutine(drill)}>
                {text('training.routine')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Page>
  );
}
