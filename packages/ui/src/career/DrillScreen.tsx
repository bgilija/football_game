import {
  DRILL_INFO,
  drillQuality,
  drillSetup,
  trainingValue,
  type Career,
  type Drill,
} from '@pk/core';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { decimal, translate, type Language, type MessageKey } from '../i18n/index.ts';
import { MomentStage, type Play } from '../moment/MomentStage.tsx';
import { MuteButton } from '../screens/MuteButton.tsx';

interface Props {
  readonly language: Language;
  readonly career: Career;
  readonly drill: Drill;
  /** Called once, after the last round. */
  readonly onDone: (value: number) => void;
  readonly onBack: () => void;
}

const NEXT_MS = 1500;

/** The rounds of an exercise one after the other, and what they were worth. */
export function DrillScreen({ language, career, drill, onDone, onBack }: Props) {
  const { rounds } = DRILL_INFO[drill];
  const [qualities, setQualities] = useState<readonly number[]>([]);
  const [finished, setFinished] = useState(false);
  const [muted, setMuted] = useState(false);
  const [round, setRound] = useState(0);
  const setupOf = (index: number): Play => ({
    id: index + 1,
    setup: drillSetup(
      drill,
      index,
      career.world.state.seed + career.now,
      { attributes: career.state.attributes, foot: career.state.person.foot },
      career.ability,
    ),
  });
  const [play, setPlay] = useState<Play | null>(() => setupOf(0));
  const text = (key: MessageKey): string => translate(language, key);
  const value = trainingValue(qualities);
  if (finished) {
    const mood = value >= 1.1 ? 'good' : value >= 0.85 ? 'fair' : 'poor';
    return (
      <main class="page" data-screen="drill-result" data-value={value}>
        <div class="scroll drill-result">
          <h2>{text(`drill.${drill}`)}</h2>
          <p class={`big-value ${mood}`}>×{decimal(language, value, 2)}</p>
          <p>{text(`training.${mood}`)}</p>
          <button type="button" class="play" onClick={() => onDone(value)}>
            {text('match.continue')}
          </button>
        </div>
      </main>
    );
  }
  return (
    <main
      class="moment"
      data-screen="drill"
      data-drill={drill}
      data-round={round}
      data-kind={DRILL_INFO[drill].kind}
    >
      <MomentStage
        language={language}
        play={play}
        hints
        muted={muted}
        nextLabel="match.continue"
        autoNextMs={NEXT_MS}
        resultLabel={(moment) => {
          const quality = drillQuality(moment);
          return quality >= 0.75 ? 'drill.great' : quality >= 0.45 ? 'drill.fair' : 'drill.miss';
        }}
        onFinish={(moment) => setQualities([...qualities, drillQuality(moment)])}
        onNext={() => {
          if (round + 1 >= rounds) {
            setFinished(true);
            return;
          }
          setRound(round + 1);
          setPlay(setupOf(round + 1));
        }}
      >
        <div class="hud">
          <button
            type="button"
            class="icon"
            data-back
            aria-label={text('moment.back')}
            onClick={onBack}
          >
            <Icon name="back" size={22} />
          </button>
          <p class="score">
            {text(`drill.${drill}`)}{' '}
            <b>
              {Math.min(rounds, round + 1)}/{rounds}
            </b>
          </p>
          <MuteButton language={language} muted={muted} onChange={setMuted} />
        </div>
      </MomentStage>
    </main>
  );
}
