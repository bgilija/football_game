import { isSuccess, type Cause, type Moment, type MomentSetup, type Outcome } from '@pk/core';
import type { Board, MomentCallbacks, MomentGame, SoundName } from '@pk/game/moment';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { hintFor, hintPlace, liveHint } from './hints.ts';

export interface Play {
  /** Another number for every moment, so that equal setups are played again. */
  readonly id: number;
  readonly setup: MomentSetup;
}

interface Props {
  readonly language: Language;
  /** Null while the next moment is being prepared. */
  readonly play: Play | null;
  /** False while another screen covers the pitch. */
  readonly active?: boolean;
  readonly hints: boolean;
  readonly muted: boolean;
  /** Advertisements around the pitch, read once. */
  readonly boards?: readonly Board[] | undefined;
  readonly nextLabel: MessageKey;
  /** Words for the result, instead of those for a match. */
  readonly resultLabel?: (moment: Moment) => MessageKey;
  /** Goes on without a touch after this time. */
  readonly autoNextMs?: number;
  readonly onPhase?: (phase: Moment['state']['phase'], moment: Moment) => void;
  /** Gives a way to play sounds while other screens cover the pitch. */
  readonly onSound?: (play: (name: SoundName) => void) => void;
  readonly onFinish: (moment: Moment) => void;
  readonly onNext: () => void;
  readonly children?: ComponentChildren;
}

/** A result cannot be skipped by a touch that was meant for the kick. */
const RESULT_LOCK_MS = 600;

/** The pitch with one playable moment, its hints and its result. */
export function MomentStage(props: Props) {
  const { language, play, active = true, hints, muted, nextLabel, autoNextMs, children } = props;
  const canvas = useRef<HTMLDivElement>(null);
  const timer = useRef<HTMLDivElement>(null);
  const game = useRef<MomentGame | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<Moment['state']['phase'] | 'loading'>('loading');
  const [hint, setHint] = useState<MessageKey | null>(null);
  const [firstHint, setFirstHint] = useState<MessageKey | null>(null);
  const [result, setResult] = useState<{
    outcome: Outcome;
    cause: Cause | null;
    label: MessageKey;
  } | null>(null);
  const [locked, setLocked] = useState(true);
  const [fooled, setFooled] = useState(0);
  const text = (key: MessageKey): string => translate(language, key);

  useEffect(() => {
    let gone = false;
    const closed = new AbortController();
    let frame = 0;
    let current: Moment | null = null;
    // Phaser is large, so it loads only when a moment is played.
    void import('@pk/game/moment').then(({ MomentGame }) => {
      if (gone || !canvas.current) return;
      const callbacks: MomentCallbacks = {
        onPhase: (next, moment) => {
          current = moment;
          setPhase(next);
          if (next === 'intro') setFirstHint(liveHint(moment));
          latest.current.onPhase?.(next, moment);
        },
        onResult: (outcome, cause) => {
          const own = current && latest.current.resultLabel?.(current);
          setResult({ outcome, cause, label: own ?? `outcome.${outcome}` });
          setLocked(true);
          if (current) latest.current.onFinish(current);
        },
        onFeint: (success) => {
          if (success) setFooled((count) => count + 1);
        },
      };
      game.current = new MomentGame(canvas.current, callbacks, latest.current.boards);
      const { sound } = game.current;
      // The tap that opened this screen already allows sound in most browsers. In the others
      // the next one does, wherever it lands.
      sound.unlock();
      window.addEventListener('pointerdown', () => sound.unlock(), { signal: closed.signal });
      latest.current.onSound?.((name) => sound.play(name));
      setReady(true);
      const tick = (): void => {
        if (timer.current && current) {
          const left = current.secondsLeft;
          const share = left === null ? 0 : Math.min(1, left / current.info.seconds);
          timer.current.style.transform = `scaleX(${share})`;
        }
        if (current) setHint(hintFor(current));
        frame = requestAnimationFrame(tick);
      };
      tick();
    });
    return () => {
      gone = true;
      closed.abort();
      cancelAnimationFrame(frame);
      game.current?.destroy();
      game.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !play) return;
    setResult(null);
    setFooled(0);
    game.current?.play(play.setup);
  }, [ready, play?.id]);

  useEffect(() => {
    if (ready) game.current?.setActive(active);
  }, [ready, active]);

  useEffect(() => {
    game.current?.sound.setMuted(muted);
  }, [ready, muted]);

  useEffect(() => {
    if (!result) return;
    const unlock = setTimeout(() => setLocked(false), RESULT_LOCK_MS);
    const next = autoNextMs ? setTimeout(() => latest.current.onNext(), autoNextMs) : undefined;
    return () => {
      clearTimeout(unlock);
      clearTimeout(next);
    };
  }, [result]);

  const shown = play && ready ? phase : 'loading';
  const timed = ['live', 'aim', 'contact', 'meet'].includes(shown);
  const kind = play?.setup.kind;
  const setPiece =
    kind === 'penalty' || kind === 'freeKick' || kind === 'corner' || kind === 'targets';
  return (
    <div class="stage">
      <div class="pitch" ref={canvas} />
      {children}
      <div class="timer" role="presentation" hidden={setPiece || !timed}>
        <div ref={timer} />
      </div>
      {shown === 'loading' && !result && <p class="hint">{text('moment.loading')}…</p>}
      {shown === 'intro' && kind && (
        <p class="task" key={play?.id}>
          {text(`task.${kind}`)}
          {firstHint && <small>{text(firstHint)}</small>}
        </p>
      )}
      {fooled > 0 && shown === 'live' && (
        <p class="flash" key={fooled}>
          {text('feint.fooled')}
        </p>
      )}
      {hint && timed && hints && <p class={`hint ${hintPlace(shown, setPiece)}`}>{text(hint)}</p>}
      {result && play && (
        <button
          type="button"
          class={`result ${isSuccess(result.outcome) ? 'good' : ''}`}
          data-outcome={result.outcome}
          onClick={() => {
            if (!locked) props.onNext();
          }}
        >
          <strong class={result.outcome === 'goal' ? 'huge' : ''}>{text(result.label)}</strong>
          {result.cause && <span class="cause">{text(`cause.${result.cause}`)}</span>}
          <span class="next">{text(nextLabel)} ›</span>
        </button>
      )}
    </div>
  );
}
