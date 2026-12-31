import {
  clockOf,
  Match,
  summarise,
  type MatchEvent,
  type MatchState,
  type MomentSetup,
  type Outcome,
  type PlannedMoment,
  type Score,
  type TeamSide,
} from '@pk/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../Icon.tsx';
import { Picture } from '../Picture.tsx';
import { decimal, translate, type Language, type MessageKey } from '../i18n/index.ts';
import { MomentStage, type Play } from '../moment/MomentStage.tsx';
import { MomentPreparer } from '../moment/prepare.ts';
import { MuteButton } from '../screens/MuteButton.tsx';
import { cuesFor, type Cue } from './cues.ts';
import { describe } from './feed.ts';
import type { Fixture } from './fixture.ts';
import { MatchReport } from './MatchReport.tsx';
import { MiniPitch, type Scene } from './MiniPitch.tsx';
import { ANNOUNCE_MS, pauseAfter, RESULT_MS } from './pace.ts';
import { Scoreboard } from './Scoreboard.tsx';

/** Moments with hints in a match. Practice shows them for every kind. */
const HINTED_MOMENTS = 8;
const FEED_LINES = 40;

interface LiveProps {
  readonly language: Language;
  readonly fixture: Fixture;
  /** Text of the button that closes the report. */
  readonly nextLabel: MessageKey;
  /** A match that was interrupted. */
  readonly saved?: MatchState | undefined;
  /** Called when the match can be interrupted: at the start and after every moment. */
  readonly onSave?: (state: MatchState) => void;
  /** Penalties that decide a draw, if this match needs a winner. */
  readonly decide?: (score: Score) => Score | null;
  readonly onBack: () => void;
  /** With the sides of the penalties he took, which keepers will study. */
  readonly onNext: (match: Match, penalties: readonly (-1 | 0 | 1)[]) => void;
}

type Stage = 'feed' | 'announce' | 'moment' | 'report';

/** A whole match on the screen: the report minute by minute, the moments, and the summary. */
export function LiveMatch(props: LiveProps) {
  const { language, fixture, nextLabel, saved, onSave, decide, onBack, onNext } = props;
  const [match] = useState(() =>
    saved ? new Match(fixture.setup, structuredClone(saved)) : new Match(fixture.setup),
  );
  const preparer = useRef<MomentPreparer | null>(null);
  /** The next moment is prepared while the one before it is played or reported. */
  const prepared = useRef<{ planned: PlannedMoment; setup: Promise<MomentSetup> } | null>(null);
  const history = useRef<(-1 | 0 | 1)[]>([...fixture.setup.penaltyHistory]);
  const [stage, setStage] = useState<Stage>('feed');
  const [events, setEvents] = useState<readonly MatchEvent[]>(match.state.events);
  const [scene, setScene] = useState<Scene>({ x: 0.5, y: 0.5 });
  const [play, setPlay] = useState<Play | null>(null);
  /** The latest events, which decide how long the report waits. */
  const [fresh, setFresh] = useState<readonly MatchEvent[]>([]);
  const [turn, setTurn] = useState(0);
  const [fast, setFast] = useState(false);
  const playSound = useRef<(cue: Cue) => void>(() => {});
  const [lastCue, setLastCue] = useState<Cue | null>(null);
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const text = (key: MessageKey): string => translate(language, key);
  const { state } = match;
  const { me } = state;
  const mySide: TeamSide = fixture.setup.me?.side ?? 0;

  const prepare = (planned: PlannedMoment): Promise<MomentSetup> => {
    if (prepared.current?.planned !== planned) {
      const setup = preparer.current?.prepare(match.momentSetup(planned));
      if (!setup) throw new Error('nothing prepares moments');
      prepared.current = { planned, setup };
    }
    return prepared.current.setup;
  };
  const prepareNext = (): void => {
    if (match.upcoming) void prepare(match.upcoming);
  };

  useEffect(() => {
    preparer.current = new MomentPreparer();
    prepareNext();
    onSave?.(match.state);
    return () => {
      preparer.current?.close();
      preparer.current = null;
    };
  }, []);

  /** Shows what happened and goes on after a pause. */
  const show = (happened: readonly MatchEvent[], moment: Outcome | null = null): void => {
    for (const [index, cue] of cuesFor(happened, mySide, moment).entries()) {
      // A whistle right after a goal waits until the supporters have been heard.
      setTimeout(() => playSound.current(cue), index * 1500);
      setLastCue(cue);
    }
    setEvents([...state.events]);
    setFresh(happened);
    setScene((last) => sceneAfter(match, happened, last));
    setTurn((count) => count + 1);
  };

  useEffect(() => {
    if (stage !== 'feed' || leaving) return;
    const wait = setTimeout(
      () => {
        if (state.request) setStage('announce');
        else if (state.stage === 'over') setStage('report');
        else show(match.advance());
      },
      turn === 0 ? 300 : pauseAfter(fresh, fast),
    );
    return () => clearTimeout(wait);
  }, [stage, turn, fast, leaving]);

  useEffect(() => {
    if (stage !== 'announce' || !state.request) return;
    const ready = prepare(state.request);
    let gone = false;
    const wait = new Promise((resolve) => setTimeout(resolve, ANNOUNCE_MS));
    void Promise.all([ready, wait]).then(([setup]) => {
      if (gone) return;
      setPlay({ id: turn, setup: { ...setup, penaltyHistory: [...history.current] } });
      setStage('moment');
    });
    return () => {
      gone = true;
    };
  }, [stage]);

  const lastMoment = events.findLast((event) => event.type === 'moment');
  const lastOutcome = lastMoment?.type === 'moment' ? lastMoment.outcome : undefined;
  const { minute, added } = clockOf(state.tick, state.stoppage);
  const clock = added > 0 ? `${minute}+${added}'` : `${minute}'`;
  const board = (
    <p class="board" data-score={state.score.join(':')}>
      <span class={mySide === 0 ? 'ours' : ''}>{fixture.clubs[0].short}</span>
      <b>
        {state.score[0]}:{state.score[1]}
      </b>
      <span class={mySide === 1 ? 'ours' : ''}>{fixture.clubs[1].short}</span>
      <time>{clock}</time>
    </p>
  );

  return (
    <main
      class="match"
      data-screen="match"
      data-stage={stage}
      data-tick={state.tick}
      data-moments={me?.moments ?? 0}
      data-kind={play?.setup.kind}
      data-outcome={lastOutcome}
      data-cue={lastCue}
    >
      <div class="moment" aria-hidden={stage !== 'moment'}>
        <MomentStage
          language={language}
          play={play}
          active={stage === 'moment'}
          hints={(me?.moments ?? 0) < HINTED_MOMENTS}
          muted={muted}
          boards={fixture.boards}
          nextLabel="match.continue"
          autoNextMs={RESULT_MS}
          onSound={(play) => {
            playSound.current = play;
          }}
          onPhase={(phase, moment) => {
            if (phase !== 'flight' || moment.setup.kind !== 'penalty') return;
            const { heading } = moment.state.aim;
            history.current.push(Math.abs(heading) < 0.08 ? 0 : heading > 0 ? 1 : -1);
          }}
          onFinish={(moment) => {
            const happened = match.resolve(summarise(moment));
            setEvents([...state.events]);
            setFresh(happened);
            prepareNext();
            onSave?.(match.state);
          }}
          onNext={() => {
            setPlay(null);
            show(fresh, lastOutcome ?? null);
            setStage('feed');
          }}
        >
          <div class="hud">
            {board}
            <MuteButton language={language} muted={muted} onChange={setMuted} />
          </div>
        </MomentStage>
      </div>
      {stage === 'report' ? (
        <MatchReport
          language={language}
          fixture={fixture}
          match={match}
          nextLabel={nextLabel}
          penalties={decide?.(state.score) ?? null}
          onNext={() => onNext(match, history.current)}
          onBack={onBack}
        />
      ) : (
        stage !== 'moment' && (
          <section class="live">
            <header>
              <button
                type="button"
                class="icon"
                data-back
                aria-label={text('moment.back')}
                onClick={() => setLeaving(true)}
              >
                <Icon name="back" size={22} />
              </button>
              <time>{state.stage === 'before' ? "0'" : clock}</time>
              <MuteButton language={language} muted={muted} onChange={setMuted} />
            </header>
            <Scoreboard language={language} fixture={fixture} match={match} />
            <MiniPitch match={match} scene={scene} />
            {me && <MyLine language={language} match={match} />}
            <p class="feed-title">
              <span>
                {me?.onPitch && me.plan.length > 0
                  ? `${text('match.waiting')}…`
                  : text('feed.title')}
              </span>
              <small>
                {text('feed.newest')} <Icon name="up" size={13} />
              </small>
            </p>
            <ol class="feed">
              {events
                .slice(-FEED_LINES)
                .reverse()
                .map((event, index) => {
                  const { tone, icon, text: words } = describe(event, fixture, language);
                  const at = clockOf(event.tick, state.stoppage);
                  return (
                    <li key={events.length - index} class={tone}>
                      <time>{at.added > 0 ? `${at.minute}+${at.added}` : at.minute}'</time>
                      <i>{icon && <Picture name={icon} />}</i>
                      <span>{words}</span>
                    </li>
                  );
                })}
            </ol>
            <LiveStats language={language} match={match} />
            <footer>
              {[false, true].map((quick) => (
                <button
                  key={String(quick)}
                  type="button"
                  aria-pressed={fast === quick}
                  onClick={() => setFast(quick)}
                >
                  {text(quick ? 'match.fast' : 'match.normal')}
                </button>
              ))}
            </footer>
            {stage === 'announce' && state.request && (
              <div class="curtain">
                <div class="announce" role="status">
                  <strong>{text('match.chance')}</strong>
                  <span>{text(`task.${state.request.kind}`)}</span>
                </div>
              </div>
            )}
            {leaving && (
              <div class="curtain">
                <div class="dialog" role="dialog" aria-label={text('match.leave')}>
                  <p>{text('match.leave')}</p>
                  <button type="button" onClick={onBack}>
                    {text('match.yes')}
                  </button>
                  <button type="button" class="keep" onClick={() => setLeaving(false)}>
                    {text('match.no')}
                  </button>
                </div>
              </div>
            )}
          </section>
        )
      )}
    </main>
  );
}

/** Shots and possession so far, as two bars. */
function LiveStats({ language, match }: { readonly language: Language; readonly match: Match }) {
  const { teams } = match.state;
  const mySide = match.setup.me?.side ?? 0;
  const rows = [
    ['match.shots', teams[0].stats.shots, teams[1].stats.shots, ''],
    ...((): (readonly [MessageKey, number, number, string])[] => {
      const total = teams[0].stats.possession + teams[1].stats.possession;
      const home = total === 0 ? 50 : Math.round((teams[0].stats.possession / total) * 100);
      return [['match.possession', home, 100 - home, '%']];
    })(),
  ] as const;
  return (
    <div class={`live-stats ${mySide === 0 ? '' : 'mirrored'}`}>
      {rows.map(([label, home, away, unit]) => (
        <div key={label}>
          <b>
            {home}
            {unit}
          </b>
          <p>
            {translate(language, label)}
            <span aria-hidden="true">
              <span
                style={{ width: `${home + away === 0 ? 50 : (home / (home + away)) * 100}%` }}
              />
            </span>
          </p>
          <b>
            {away}
            {unit}
          </b>
        </div>
      ))}
    </div>
  );
}

/** How the played person is doing. */
function MyLine({ language, match }: { readonly language: Language; readonly match: Match }) {
  const { me } = match.state;
  if (!me) return null;
  const text = (key: MessageKey): string => translate(language, key);
  if (!me.onPitch && me.played === 0) return <p class="my-line idle">{text('match.onBench')}</p>;
  const energy = Math.round(me.energy * 100);
  return (
    <div class={`my-line ${me.onPitch ? '' : 'idle'}`}>
      <p>
        {text('match.rating')} <b>{decimal(language, me.rating, 1)}</b>
      </p>
      {me.onPitch ? (
        <p class="energy">
          {text('match.energy')}
          <span
            role="meter"
            aria-label={text('match.energy')}
            aria-valuenow={energy}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${energy}%` }} />
          </span>
        </p>
      ) : (
        <p>{text('match.isOff')}</p>
      )}
    </div>
  );
}

/** Where the ball is after these events: near the goal for a chance, otherwise in midfield. */
function sceneAfter(match: Match, events: readonly MatchEvent[], last: Scene): Scene {
  const { tick } = match.state;
  // A little order in the randomness: the ball wanders instead of jumping.
  const noise = (salt: number): number => {
    const value = Math.sin(tick * 12.9898 + salt * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };
  const event = events.findLast(({ type }) => type === 'goal' || type === 'chance');
  if (event && 'side' in event) {
    const near = event.type === 'goal' ? 1.01 : 0.93;
    const across = event.type === 'goal' ? 0.5 : 0.35 + noise(1) * 0.3;
    return { x: event.side === 0 ? near : 1 - near, y: across };
  }
  if (events.some(({ type }) => type === 'kickoff' || type === 'halftime'))
    return { x: 0.5, y: 0.5 };
  if (match.state.request) return last;
  return {
    x: Math.min(0.82, Math.max(0.18, last.x + (noise(2) - 0.5) * 0.5 + (0.5 - last.x) * 0.3)),
    y: 0.12 + noise(3) * 0.76,
  };
}
