import {
  ALL_KINDS,
  evenAttributes,
  isSuccess,
  Rng,
  type MomentKind,
  type MomentSetup,
} from '@pk/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { MomentStage, type Play } from '../moment/MomentStage.tsx';
import { MomentPreparer } from '../moment/prepare.ts';
import { MuteButton } from './MuteButton.tsx';

interface Props {
  readonly language: Language;
  readonly onBack: () => void;
}

/** Every kind once, mixed so that neighbours differ. */
const ORDER: readonly MomentKind[] = [
  'oneOnOne',
  'finalPass',
  'volley',
  'interception',
  'freeKick',
  'getOpen',
  'header',
  'slideTackle',
  'cross',
  'counter',
  'penalty',
  'block',
  'oneTwo',
  'beatOffside',
  'edgeShot',
  'clearance',
  'corner',
  'wingRun',
  'rebound',
  'track',
  'switchPlay',
];
/** Hints disappear once the player has seen every kind of chance. */
const HINTED_MOMENTS = ORDER.length;

const query = new URLSearchParams(location.search);
const wantedSeed = query.get('seed');
const wantedKind = ALL_KINDS.find((kind) => kind === query.get('moment'));

function kindAt(index: number): MomentKind {
  return wantedKind ?? ORDER[index % ORDER.length] ?? 'oneOnOne';
}

function setupFor(index: number, seed: number): MomentSetup {
  const start = Rng.fromSeed(seed).fork(`moment ${index}`).uint32();
  return {
    kind: kindAt(index),
    seed: start,
    luck: start,
    attributes: evenAttributes(62),
    foot: 'right',
    energy: 1,
    keeperSkill: 50,
    defenderSkill: 50,
    teamSkill: 60,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: [],
  };
}

/** An endless series of chances without a match around them. */
export function PracticeScreen({ language, onBack }: Props) {
  const preparer = useRef<MomentPreparer | null>(null);
  const upcoming = useRef<Promise<MomentSetup> | null>(null);
  const history = useRef<(-1 | 0 | 1)[]>([]);
  const [seed] = useState(() => (wantedSeed === null ? Date.now() >>> 0 : Number(wantedSeed)));
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState<Play | null>(null);
  const [finished, setFinished] = useState(0);
  const [successes, setSuccesses] = useState(0);
  const [muted, setMuted] = useState(false);
  const text = (key: MessageKey): string => translate(language, key);

  /** Starts the prepared moment and already looks for the one after it. */
  const start = (at: number): void => {
    const ready = upcoming.current ?? preparer.current?.prepare(setupFor(at, seed));
    void ready?.then((setup) => {
      if (!preparer.current) return;
      setPlay({ id: at, setup: { ...setup, penaltyHistory: [...history.current] } });
      upcoming.current = preparer.current.prepare(setupFor(at + 1, seed));
    });
  };

  useEffect(() => {
    preparer.current = new MomentPreparer();
    start(0);
    return () => {
      preparer.current?.close();
      preparer.current = null;
    };
  }, []);

  return (
    <main class="moment" data-screen="moment" data-kind={kindAt(index)} data-index={index}>
      <MomentStage
        language={language}
        play={play}
        hints={index < HINTED_MOMENTS}
        muted={muted}
        nextLabel="moment.next"
        onPhase={(phase, moment) => {
          if (phase !== 'flight' || moment.setup.kind !== 'penalty') return;
          const { heading } = moment.state.aim;
          history.current.push(Math.abs(heading) < 0.08 ? 0 : heading > 0 ? 1 : -1);
        }}
        onFinish={({ state }) => {
          setFinished((count) => count + 1);
          if (state.outcome && isSuccess(state.outcome)) setSuccesses((count) => count + 1);
        }}
        onNext={() => {
          setIndex(index + 1);
          setPlay(null);
          start(index + 1);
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
          <p class="score" data-successes={successes}>
            {finished === 0 ? (
              text('title.practice')
            ) : (
              <>
                {text('moment.score')}{' '}
                <b>
                  {successes}/{finished}
                </b>
              </>
            )}
          </p>
          <MuteButton language={language} muted={muted} onChange={setMuted} />
        </div>
      </MomentStage>
    </main>
  );
}
