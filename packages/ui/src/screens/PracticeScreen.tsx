import {
  evenAttributes,
  GOAL_LINE,
  Rng,
  type Cause,
  type Moment,
  type MomentKind,
  type MomentSetup,
  type Outcome,
  type Phase,
} from '@pk/core';
import type { MomentGame } from '@pk/game/moment';
import { useEffect, useRef, useState } from 'preact/hooks';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';

interface Props {
  readonly language: Language;
  readonly onBack: () => void;
}

const ORDER: readonly MomentKind[] = ['oneOnOne', 'freeKick', 'oneOnOne', 'penalty'];
/** Hints disappear once the player has seen each kind of chance. */
const HINTED_MOMENTS = 4;
/** A result cannot be skipped by a touch that was meant for the shot. */
const RESULT_LOCK_MS = 600;

const query = new URLSearchParams(location.search);
const wantedSeed = query.get('seed');
const wantedKind = ORDER.find((kind) => kind === query.get('moment'));

function setupFor(index: number, seed: number, history: readonly (-1 | 0 | 1)[]): MomentSetup {
  const kind = wantedKind ?? ORDER[index % ORDER.length] ?? 'oneOnOne';
  return {
    kind,
    seed: Rng.fromSeed(seed).fork(`moment ${index}`).uint32(),
    attributes: evenAttributes(62),
    foot: 'right',
    energy: 1,
    keeperSkill: 50,
    defenderSkill: 50,
    surface: 'dry',
    windX: 0,
    windY: 0,
    penaltyHistory: history,
  };
}

function hintFor(phase: Phase, moment: Moment): MessageKey | null {
  switch (phase) {
    case 'live':
      return moment.setPiece ? 'hint.setPiece' : 'hint.run';
    case 'aim':
      return 'hint.aim';
    case 'contact':
      return 'hint.contact';
    default:
      return null;
  }
}

export function PracticeScreen({ language, onBack }: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const timer = useRef<HTMLDivElement>(null);
  const game = useRef<MomentGame | null>(null);
  const history = useRef<(-1 | 0 | 1)[]>([]);
  const [seed] = useState(() => (wantedSeed === null ? Date.now() >>> 0 : Number(wantedSeed)));
  const [index, setIndex] = useState(0);
  const [goals, setGoals] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [hint, setHint] = useState<MessageKey | null>(null);
  const [result, setResult] = useState<{ outcome: Outcome; cause: Cause | null } | null>(null);
  const [locked, setLocked] = useState(true);
  const [fooled, setFooled] = useState(0);
  const [muted, setMuted] = useState(false);
  const text = (key: MessageKey): string => translate(language, key);
  const { kind } = setupFor(index, seed, []);

  useEffect(() => {
    let gone = false;
    let frame = 0;
    let current: Moment | null = null;
    // Phaser is large, so it loads only when a moment is played.
    void import('@pk/game/moment').then(({ MomentGame }) => {
      if (gone || !canvas.current) return;
      game.current = new MomentGame(canvas.current, {
        onPhase: (next, moment) => {
          current = moment;
          setPhase(next);
          setHint(hintFor(next, moment));
          if (next === 'flight' && moment.setup.kind === 'penalty') {
            const { heading } = moment.state.aim;
            history.current.push(Math.abs(heading) < 0.08 ? 0 : heading > 0 ? 1 : -1);
          }
        },
        onResult: (outcome, cause) => {
          setResult({ outcome, cause });
          setLocked(true);
          if (outcome === 'goal') setGoals((count) => count + 1);
          setTimeout(() => setLocked(false), RESULT_LOCK_MS);
        },
        onFeint: (success) => {
          if (success) setFooled((count) => count + 1);
        },
      });
      game.current.play(setupFor(0, seed, history.current));
      const tick = (): void => {
        const left = current?.secondsLeft;
        if (timer.current) {
          timer.current.style.transform = `scaleX(${typeof left !== 'number' ? 0 : left / 8})`;
        }
        // Running comes first; shooting is taught once the goal is near.
        if (current?.state.phase === 'live' && !current.setPiece) {
          setHint(GOAL_LINE - current.state.me.x < 17 ? 'hint.shoot' : 'hint.run');
        }
        frame = requestAnimationFrame(tick);
      };
      tick();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      game.current?.destroy();
      game.current = null;
    };
  }, [seed]);

  const next = (): void => {
    if (locked) return;
    const following = index + 1;
    setIndex(following);
    setResult(null);
    setFooled(0);
    game.current?.play(setupFor(following, seed, history.current));
  };

  return (
    <main class="moment" data-screen="moment" data-kind={kind} data-index={index}>
      <div class="pitch" ref={canvas} />
      <div class="hud">
        <button type="button" class="icon" aria-label={text('moment.back')} onClick={onBack}>
          ‹
        </button>
        <p class="score" data-goals={goals}>
          {text('moment.goals')}{' '}
          <b>
            {goals}/{index + (result ? 1 : 0)}
          </b>
        </p>
        <button
          type="button"
          class="icon"
          aria-label={text(muted ? 'moment.unmute' : 'moment.mute')}
          aria-pressed={muted}
          onClick={() => {
            game.current?.sound.setMuted(!muted);
            setMuted(!muted);
          }}
        >
          {muted ? '♪̸' : '♪'}
        </button>
      </div>
      <div
        class="timer"
        role="presentation"
        hidden={kind !== 'oneOnOne' || phase === 'flight' || phase === 'over'}
      >
        <div ref={timer} />
      </div>
      {phase === 'intro' && (
        <p class="task" key={index}>
          {text(`task.${kind}`)}
          <small>{text(kind === 'oneOnOne' ? 'hint.run' : 'hint.setPiece')}</small>
        </p>
      )}
      {fooled > 0 && phase === 'live' && (
        <p class="flash" key={fooled}>
          {text('feint.fooled')}
        </p>
      )}
      {hint && index < HINTED_MOMENTS && <p class="hint">{text(hint)}</p>}
      {result && (
        <button
          type="button"
          class={`result ${result.outcome === 'goal' ? 'good' : ''}`}
          data-outcome={result.outcome}
          onClick={next}
        >
          <strong>{text(`outcome.${result.outcome}`)}</strong>
          {result.cause && <span class="cause">{text(`cause.${result.cause}`)}</span>}
          <span class="next">{text('moment.next')} ›</span>
        </button>
      )}
    </main>
  );
}
