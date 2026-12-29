import { DRILL_INFO, DRILLS, isMastered, type Career, type Drill } from '@pk/core';
import { decimal, translate, type MessageKey } from '../i18n/index.ts';
import type { Names } from '../world/names.ts';
import { Page } from '../world/parts.tsx';

interface Props {
  readonly career: Career;
  readonly names: Names;
  readonly onDrill: (drill: Drill) => void;
  readonly onRoutine: (drill: Drill) => void;
  readonly onBack: () => void;
}

/** One exercise a week. */
export function TrainingPage({ career, names, onDrill, onRoutine, onBack }: Props) {
  const text = (key: MessageKey): string => translate(names.language, key);
  const { best } = career.state.training;
  return (
    <Page language={names.language} name="training" title={text('training.title')} onBack={onBack}>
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
              <small>
                {best[drill] === undefined ? '' : `×${decimal(names.language, best[drill], 2)}`}
              </small>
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
