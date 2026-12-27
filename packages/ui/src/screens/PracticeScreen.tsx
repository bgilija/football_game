import {
  ALL_KINDS,
  evenAttributes,
  GOAL_LINE,
  isSuccess,
  Rng,
  type Cause,
  type Moment,
  type MomentKind,
  type MomentSetup,
  type Outcome,
} from '@pk/core';
import type { MomentGame } from '@pk/game/moment';
import { useEffect, useRef, useState } from 'preact/hooks';
import { translate, type Language, type MessageKey } from '../i18n/index.ts';
import { MomentPreparer } from '../moment/prepare.ts';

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
/** A result cannot be skipped by a touch that was meant for the kick. */
const RESULT_LOCK_MS = 600;

const query = new URLSearchParams(location.search);
const wantedSeed = query.get('seed');
const wantedKind = ALL_KINDS.find((kind) => kind === query.get('moment'));

function kindAt(index: number): MomentKind {
  return wantedKind ?? ORDER[index % ORDER.length] ?? 'oneOnOne';
}

function setupFor(index: number, seed: number, history: readonly (-1 | 0 | 1)[]): MomentSetup {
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
    penaltyHistory: history,
  };
}

/** What to do right now, in a few words. */
function hintFor(moment: Moment): MessageKey | null {
  const { phase, owner, me, pending } = moment.state;
  if (phase === 'aim') return 'hint.aim';
  if (phase === 'contact') return 'hint.contact';
  if (phase === 'meet') return 'hint.meet';
  if (phase !== 'live' || pending) return null;
  return liveHint(moment, owner === 0, GOAL_LINE - me.x);
}

function liveHint(moment: Moment, hasBall: boolean, away: number): MessageKey {
  const { objective, firstTime } = moment.info;
  if (moment.setPiece) return 'hint.setPiece';
  if (moment.meetingPlace) return 'hint.circle';
  if (moment.state.rebounds > 0 && moment.state.owner === null) return 'hint.loose';
  if (firstTime && !hasBall) return 'hint.firstTime';
  const { kind } = moment.setup;
  if (kind === 'track' || kind === 'interception') return 'hint.mark';
  if (moment.defending) return 'hint.defend';
  if (kind === 'getOpen') return 'hint.getOpen';
  if (kind === 'beatOffside') return 'hint.offside';
  if (objective === 'advance') return 'hint.feint';
  if (objective === 'feed' || kind === 'oneTwo') return 'hint.pass';
  return away < 17 ? 'hint.shoot' : 'hint.run';
}

/** Never under the thumb: above the controls, above the big ball, or away from its way. */
function hintPlace(phase: string, setPiece: boolean): string {
  if (phase === 'contact') return 'over-ball';
  if (phase === 'meet') return 'top';
  return setPiece ? '' : 'over-controls';
}

export function PracticeScreen({ language, onBack }: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const timer = useRef<HTMLDivElement>(null);
  const game = useRef<MomentGame | null>(null);
  const preparer = useRef<MomentPreparer | null>(null);
  const upcoming = useRef<Promise<MomentSetup> | null>(null);
  const history = useRef<(-1 | 0 | 1)[]>([]);
  const [seed] = useState(() => (wantedSeed === null ? Date.now() >>> 0 : Number(wantedSeed)));
  const [index, setIndex] = useState(0);
  const [successes, setSuccesses] = useState(0);
  const [phase, setPhase] = useState<Moment['state']['phase'] | 'loading'>('loading');
  const [hint, setHint] = useState<MessageKey | null>(null);
  const [firstHint, setFirstHint] = useState<MessageKey | null>(null);
  const [result, setResult] = useState<{ outcome: Outcome; cause: Cause | null } | null>(null);
  const [locked, setLocked] = useState(true);
  const [fooled, setFooled] = useState(0);
  const [muted, setMuted] = useState(false);
  const text = (key: MessageKey): string => translate(language, key);
  const kind = kindAt(index);

  /** Starts the prepared moment and already looks for the one after it. */
  const start = (at: number): void => {
    const ready =
      upcoming.current ?? preparer.current?.prepare(setupFor(at, seed, history.current));
    void ready?.then((setup) => {
      game.current?.play({ ...setup, penaltyHistory: history.current });
      upcoming.current = preparer.current?.prepare(setupFor(at + 1, seed, [])) ?? null;
    });
  };

  useEffect(() => {
    let gone = false;
    let frame = 0;
    let current: Moment | null = null;
    preparer.current = new MomentPreparer();
    upcoming.current = preparer.current.prepare(setupFor(0, seed, []));
    // Phaser is large, so it loads only when a moment is played.
    void import('@pk/game/moment').then(({ MomentGame }) => {
      if (gone || !canvas.current) return;
      game.current = new MomentGame(canvas.current, {
        onPhase: (next, moment) => {
          current = moment;
          setPhase(next);
          if (next === 'intro') {
            const { owner, me } = moment.state;
            setFirstHint(liveHint(moment, owner === 0, GOAL_LINE - me.x));
          }
          if (next === 'flight' && moment.setup.kind === 'penalty') {
            const { heading } = moment.state.aim;
            history.current.push(Math.abs(heading) < 0.08 ? 0 : heading > 0 ? 1 : -1);
          }
        },
        onResult: (outcome, cause) => {
          setResult({ outcome, cause });
          setLocked(true);
          if (isSuccess(outcome)) setSuccesses((count) => count + 1);
          setTimeout(() => setLocked(false), RESULT_LOCK_MS);
        },
        onFeint: (success) => {
          if (success) setFooled((count) => count + 1);
        },
      });
      start(0);
      const tick = (): void => {
        const left = current?.secondsLeft;
        if (timer.current && current) {
          const share = typeof left === 'number' ? Math.min(1, left / current.info.seconds) : 0;
          timer.current.style.transform = `scaleX(${share})`;
        }
        if (current) setHint(hintFor(current));
        frame = requestAnimationFrame(tick);
      };
      tick();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      game.current?.destroy();
      game.current = null;
      preparer.current?.close();
      preparer.current = null;
    };
  }, [seed]);

  const next = (): void => {
    if (locked) return;
    const following = index + 1;
    setIndex(following);
    setResult(null);
    setFooled(0);
    setPhase('loading');
    start(following);
  };

  const timed = phase === 'live' || phase === 'aim' || phase === 'contact' || phase === 'meet';
  const setPiece = kind === 'penalty' || kind === 'freeKick' || kind === 'corner';
  return (
    <main class="moment" data-screen="moment" data-kind={kind} data-index={index}>
      <div class="pitch" ref={canvas} />
      <div class="hud">
        <button type="button" class="icon" aria-label={text('moment.back')} onClick={onBack}>
          ‹
        </button>
        <p class="score" data-successes={successes}>
          {text('moment.score')}{' '}
          <b>
            {successes}/{index + (result ? 1 : 0)}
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
      <div class="timer" role="presentation" hidden={setPiece || !timed}>
        <div ref={timer} />
      </div>
      {phase === 'loading' && <p class="hint">{text('moment.loading')}…</p>}
      {phase === 'intro' && (
        <p class="task" key={index}>
          {text(`task.${kind}`)}
          {firstHint && <small>{text(firstHint)}</small>}
        </p>
      )}
      {fooled > 0 && phase === 'live' && (
        <p class="flash" key={fooled}>
          {text('feint.fooled')}
        </p>
      )}
      {hint && timed && index < HINTED_MOMENTS && (
        <p class={`hint ${hintPlace(phase, setPiece)}`}>{text(hint)}</p>
      )}
      {result && (
        <button
          type="button"
          class={`result ${isSuccess(result.outcome) ? 'good' : ''}`}
          data-outcome={result.outcome}
          onClick={next}
        >
          <strong class={result.outcome === 'goal' ? 'huge' : ''}>
            {text(`outcome.${result.outcome}`)}
          </strong>
          {result.cause && <span class="cause">{text(`cause.${result.cause}`)}</span>}
          <span class="next">{text('moment.next')} ›</span>
        </button>
      )}
    </main>
  );
}
