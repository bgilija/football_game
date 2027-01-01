import type { CityTheme } from '@pk/content/cities';
import {
  Basketball,
  Bowling,
  Bricks,
  Chess,
  Cooking,
  Drone,
  Drumming,
  Fishing,
  FISH,
  FRAMES,
  FUN_INFO,
  Futsal,
  Golf,
  HOLES,
  Juggling,
  Karting,
  medalOf,
  MEDALS,
  Photos,
  Pool,
  Quiz,
  QUIZ_ROUNDS,
  Rowing,
  type FunName,
} from '@pk/core';
import type { AnyFun, FunStage } from '@pk/game/fun';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../career/words.ts';
import { Icon } from '../Icon.tsx';
import { decimal, format, translate, type Language, type MessageKey } from '../i18n/index.ts';
import { Picture } from '../Picture.tsx';
import { MuteButton } from '../screens/MuteButton.tsx';
import { Dialog } from '../world/parts.tsx';
import { asked, QuizPanel, type Asked } from './QuizPanel.tsx';
import { resultWords } from './words.ts';

export interface FunEnd {
  readonly record: boolean;
  readonly prize: number;
}

interface Props {
  readonly language: Language;
  readonly game: FunName;
  readonly theme: CityTheme;
  readonly seed: number;
  /** The entrance was paid with an action, so leaving loses it. */
  readonly entered: boolean;
  /** The best result so far. */
  readonly best: number | null;
  /** Writes the result down. */
  readonly onOver: (result: number) => FunEnd;
  readonly onDone: () => void;
}

/** What stands at the top while a game goes on. */
function headline(language: Language, game: AnyFun): string {
  if (game instanceof Karting) {
    return `${game.place}/${game.state.rivals.length + 1} · ${decimal(language, game.seconds, 1)} s`;
  }
  if (game instanceof Bowling) {
    const frame = `${game.frame + 1}/${FRAMES}`;
    return `${format(language, 'fun.frame', { frame })} · ${game.score}`;
  }
  if (game instanceof Fishing) return `${decimal(language, game.grams / 1000, 1)} kg`;
  if (game instanceof Pool) {
    return `${format(language, 'fun.shots', { count: String(game.state.shots) })} · ${game.points}`;
  }
  if (game instanceof Golf) {
    const hole = `${game.state.hole + 1}/${HOLES}`;
    const count = String(game.total);
    return `${format(language, 'fun.hole', { hole })} · ${format(language, 'fun.strokes', { count })}`;
  }
  if (game instanceof Drumming) return `${game.percent}`;
  if (game instanceof Rowing) {
    return `${game.place}/${game.state.rivals.length + 1} · ${decimal(language, game.seconds, 1)} s`;
  }
  if (game instanceof Futsal) return `${game.state.goals}:${game.state.conceded} · ${game.points}`;
  if (game instanceof Photos) return `${game.points}`;
  if (game instanceof Quiz) {
    const round = `${game.state.round + 1}/${QUIZ_ROUNDS}`;
    return `${format(language, 'fun.round', { round })} · ${game.state.points}`;
  }
  return `${game.state.points}`;
}

/** Games that end when their time is over. */
const TIMED: ReadonlySet<FunName> = new Set([
  'fishing',
  'juggling',
  'basketball',
  'bricks',
  'cooking',
  'drums',
  'chess',
  'futsal',
  'photos',
  'drone',
  'quiz',
]);

/** What to do now, in a few words. */
function advice(language: Language, game: AnyFun): string {
  if (game instanceof Chess) return game.state.solved === 0 ? translate(language, 'fun.mate') : '';
  if (!(game instanceof Fishing)) return '';
  const { phase, last, caught, holding } = game.state;
  switch (phase) {
    case 'aim':
      return translate(language, 'fun.cast');
    case 'wait':
      return translate(language, 'fun.wait');
    case 'bite':
      return translate(language, 'fun.strike');
    case 'reel':
      return holding ? '' : translate(language, 'fun.reel');
    case 'show': {
      const fish = caught.at(-1);
      if (last !== 'landed' || !fish)
        return translate(language, `fun.${last ?? 'escape'}` as MessageKey);
      const name = translate(language, `fish.${FISH[fish.kind]?.name ?? 'bleak'}` as MessageKey);
      return fish.grams > 0 ? `${name} · ${decimal(language, fish.grams / 1000, 1)} kg` : name;
    }
    default:
      return '';
  }
}

/** One small game from its rules to its medal. */
export function FunScreen(props: Props) {
  const { language, game, entered } = props;
  const text = (key: MessageKey): string => translate(language, key);
  const stage = useRef<HTMLDivElement>(null);
  const timer = useRef<HTMLDivElement>(null);
  const running = useRef<FunStage | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [round, setRound] = useState(0);
  /** The record before this round. The new one is already written down when the result is shown. */
  const [best, setBest] = useState(props.best);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'play' | 'over'>('loading');
  const [line, setLine] = useState('');
  const [hint, setHint] = useState('');
  const [question, setQuestion] = useState<Asked | null>(null);
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [end, setEnd] = useState<(FunEnd & { readonly result: number }) | null>(null);

  useEffect(() => {
    let gone = false;
    setPhase('loading');
    setEnd(null);
    void import('@pk/game/fun').then(({ FunStage: Stage }) => {
      const container = stage.current;
      if (gone || !container) return;
      const { theme, seed } = latest.current;
      running.current = new Stage(container, game, seed + round, theme, {
        onFrame: (table) => {
          setLine(headline(language, table));
          setHint(advice(language, table));
          if (table instanceof Quiz) {
            setQuestion((before) => asked(table, before));
          }
          if (timer.current) {
            timer.current.style.transform = `scaleX(${table.timeLeft ?? 0})`;
          }
          report(container, table);
        },
        onEvent: () => {},
        onOver: (result) => {
          setEnd({ ...latest.current.onOver(result), result });
          setPhase('over');
        },
      });
      running.current.sound.setMuted(muted);
      setPhase('ready');
    });
    return () => {
      gone = true;
      running.current?.destroy();
      running.current = null;
    };
  }, [game, round]);

  useEffect(() => {
    if (running.current) running.current.running = phase === 'play' && !leaving;
  }, [phase, leaving]);
  useEffect(() => {
    running.current?.sound.setMuted(muted);
  }, [muted, phase]);

  const medal = end ? medalOf(game, end.result) : 0;
  const { medals } = FUN_INFO[game];
  return (
    <main class="fun" data-screen="fun" data-game={game} data-state={phase}>
      <div class="fun-stage" ref={stage} />
      <div class="hud">
        <button
          type="button"
          class="icon"
          data-back
          aria-label={text('moment.back')}
          onClick={() => {
            if (phase === 'play' && entered) setLeaving(true);
            else props.onDone();
          }}
        >
          <Icon name="back" size={22} />
        </button>
        <p class="score">
          <b data-line>{phase === 'ready' || phase === 'loading' ? text(`fun.${game}`) : line}</b>
        </p>
        <MuteButton language={language} muted={muted} onChange={setMuted} />
      </div>
      {phase === 'play' && TIMED.has(game) && (
        <div class="timer">
          <div ref={timer} />
        </div>
      )}
      {phase === 'play' && hint !== '' && <p class="hint fun-hint">{hint}</p>}
      {phase === 'play' && question && (
        <QuizPanel
          language={language}
          asked={question}
          onAnswer={(place) => running.current?.answer(place)}
        />
      )}
      {(phase === 'ready' || phase === 'loading') && (
        <section class="fun-card" data-rules>
          <h2>{text(`fun.${game}`)}</h2>
          <p>{text(`fun.${game}.how`)}</p>
          <ul class="medals">
            {MEDALS.map((metal, i) => (
              <li key={metal}>
                <Picture name={metal} size="row" />
                <span>{resultWords(language, game, medals[i] ?? 0)}</span>
              </li>
            ))}
          </ul>
          {best !== null && (
            <p>
              {text('fun.best')}: <b>{resultWords(language, game, best)}</b>
            </p>
          )}
          <button
            type="button"
            class="play"
            data-start
            disabled={phase === 'loading'}
            onClick={() => {
              running.current?.sound.unlock();
              setPhase('play');
            }}
          >
            {text('fun.start')}
          </button>
        </section>
      )}
      {end && (
        <section class="fun-card" data-result={end.result} data-medal={medal}>
          {medal > 0 && <Picture name={MEDALS[medal - 1] ?? 'bronze'} size="huge" />}
          <h2>{resultWords(language, game, end.result)}</h2>
          <p>
            {medal === 0 ? text('fun.none') : text(`fun.medal.${MEDALS[medal - 1] ?? 'bronze'}`)}
          </p>
          {end.record && best !== null && <p class="good">{text('fun.record')}</p>}
          {end.prize > 0 && (
            <p class="good" data-prize={end.prize}>
              {format(language, 'fun.prize', { money: money(language, end.prize) })}
            </p>
          )}
          {entered && best === null && <p>{text('fun.unlocked')}</p>}
          {!entered && (
            <button
              type="button"
              data-again
              onClick={() => {
                setBest(props.best);
                setRound(round + 1);
              }}
            >
              {text('fun.again')}
            </button>
          )}
          <button type="button" class="play" data-continue onClick={props.onDone}>
            {text('match.continue')}
          </button>
        </section>
      )}
      {leaving && (
        <Dialog
          question={text('fun.leave')}
          detail={text('fun.leave.about')}
          yes={text('dialog.ok')}
          no={text('edit.cancel')}
          onYes={props.onDone}
          onNo={() => setLeaving(false)}
        />
      )}
    </main>
  );
}

/** Tells tests where things are, so that they can play with real touches. */
function report(container: HTMLElement, game: AnyFun): void {
  const { dataset } = container;
  dataset['phase'] = game.state.phase;
  if (game instanceof Fishing) {
    dataset['tension'] = game.state.tension.toFixed(2);
    dataset['target'] = game.target.toFixed(1);
  }
  if (game instanceof Juggling) {
    const { ball } = game.state;
    dataset['ball'] = `${ball.x.toFixed(2)},${ball.y.toFixed(2)},${ball.vy.toFixed(2)}`;
  }
  if (game instanceof Karting) {
    const curve = game.curveAt(game.state.z + 6);
    dataset['road'] = `${game.state.x.toFixed(2)},${curve.toFixed(2)}`;
  }
  const spot = ({ x, y }: { x: number; y: number }): string => `${x.toFixed(3)},${y.toFixed(3)}`;
  if (game instanceof Basketball) dataset['distance'] = game.state.distance.toFixed(3);
  if (game instanceof Pool) {
    const live = game.state.balls.filter(({ sunk, number }) => !sunk && number > 0);
    dataset['balls'] = [game.white, ...live].map(spot).join(';');
  }
  if (game instanceof Golf) {
    const [x, y] = game.course.cup;
    dataset['balls'] = [game.state.ball, { x, y }].map(spot).join(';');
  }
  if (game instanceof Bricks) {
    const low = [...game.state.balls].sort((a, b) => a.y - b.y)[0];
    dataset['ball'] = low ? spot(low) : '';
  }
  if (game instanceof Cooking) {
    dataset['pans'] = game.state.pans.map((cake) => cake?.brown.toFixed(2) ?? '').join(';');
  }
  if (game instanceof Chess) {
    const move = game.answer;
    dataset['answer'] = move ? `${move.from},${move.to},${game.state.chosen ?? ''}` : '';
  }
  if (game instanceof Futsal) {
    const { me, him, ball, owner } = game.state;
    dataset['balls'] = [me, him, ball].map(spot).join(';');
    dataset['owner'] = owner ?? '';
  }
  if (game instanceof Rowing) {
    const { x, z, turn, rocks, side, since } = game.state;
    const rock = rocks.find((each) => !each.hit && each.z > z - 0.5);
    dataset['boat'] = [x, turn, rock?.x ?? 0, (rock?.z ?? 999) - z, side, since].join(',');
  }
  if (game instanceof Photos) {
    dataset['balls'] = [game.state, ...game.state.animals].map(spot).join(';');
    dataset['look'] = String(game.look().points);
  }
  if (game instanceof Drone) {
    const ring = game.state.rings.find(({ passed }) => passed === null);
    dataset['balls'] = [game.state, ring ?? game.state].map(spot).join(';');
  }
  if (game instanceof Drumming) {
    const { notes, steps } = game.state;
    dataset['notes'] = notes
      .filter(({ hit, at }) => hit === null && at - steps < 60)
      .map(({ at, drum }) => `${at - steps},${drum}`)
      .join(';');
  }
}
