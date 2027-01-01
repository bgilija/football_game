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
  FixedStepper,
  Futsal,
  Golf,
  Juggling,
  KART_SPEED,
  Karting,
  Photos,
  Pool,
  Quiz,
  Rowing,
  type FunEvent,
  type FunName,
} from '@pk/core';
import { LOOKS } from '../city/themes.ts';
import { vibrate } from '../moment/haptics.ts';
import { pixelScale } from '../pixel-scale.ts';
import { BasketballView } from './basketball-view.ts';
import { BowlingView } from './bowling-view.ts';
import { BricksView } from './bricks-view.ts';
import { ChessView } from './chess-view.ts';
import { CookingView } from './cooking-view.ts';
import { DroneView } from './drone-view.ts';
import { DrumsView } from './drums-view.ts';
import { FishingView } from './fishing-view.ts';
import { FutsalView } from './futsal-view.ts';
import { GolfView } from './golf-view.ts';
import { JugglingView } from './juggling-view.ts';
import { KartView } from './kart-view.ts';
import { PhotosView } from './photos-view.ts';
import { PoolView } from './pool-view.ts';
import { QuizView } from './quiz-view.ts';
import { RowingView } from './rowing-view.ts';
import { FunSound } from './sound.ts';
import type { FunView, Touch } from './view.ts';

export type AnyFun =
  | Karting
  | Bowling
  | Fishing
  | Juggling
  | Basketball
  | Pool
  | Golf
  | Bricks
  | Cooking
  | Drumming
  | Chess
  | Futsal
  | Rowing
  | Photos
  | Drone
  | Quiz;

/** Rules and picture of one game, tied together. */
interface Table {
  readonly game: AnyFun;
  readonly view: FunView<unknown>;
  readonly step: (tell: (event: FunEvent) => void) => void;
}

function tableFor(name: FunName, seed: number, theme: CityTheme): Table {
  const look = LOOKS[theme];
  switch (name) {
    case 'karting': {
      const game = new Karting(seed);
      const view = new KartView(game, look);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'bowling': {
      const game = new Bowling(seed);
      const view = new BowlingView(game);
      return {
        game,
        view,
        step: (tell) => {
          const thrown = view.input();
          if (thrown) game.throw(thrown, tell);
          game.step(tell);
        },
      };
    }
    case 'fishing': {
      const game = new Fishing(seed);
      const view = new FishingView(game, look);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'juggling': {
      const game = new Juggling(seed);
      const view = new JugglingView(game, look);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'basketball': {
      const game = new Basketball(seed);
      const view = new BasketballView(game);
      return {
        game,
        view,
        step: (tell) => {
          const aim = view.input();
          if (aim) game.throw(aim, tell);
          game.step(tell);
        },
      };
    }
    case 'pool': {
      const game = new Pool(seed);
      const view = new PoolView(game);
      return {
        game,
        view,
        step: (tell) => {
          const aim = view.input();
          if (aim) game.shoot(aim, tell);
          game.step(tell);
        },
      };
    }
    case 'golf': {
      const game = new Golf(seed);
      const view = new GolfView(game, look);
      return {
        game,
        view,
        step: (tell) => {
          const aim = view.input();
          if (aim) game.hit(aim, tell);
          game.step(tell);
        },
      };
    }
    case 'bricks': {
      const game = new Bricks(seed);
      const view = new BricksView(game);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'cooking': {
      const game = new Cooking(seed);
      const view = new CookingView(game);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'drums': {
      const game = new Drumming(seed);
      const view = new DrumsView(game);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'chess': {
      const game = new Chess(seed);
      const view = new ChessView(game);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'futsal': {
      const game = new Futsal(seed);
      const view = new FutsalView(game);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'rowing': {
      const game = new Rowing(seed);
      const view = new RowingView(game, look);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'photos': {
      const game = new Photos(seed);
      const view = new PhotosView(game, look);
      return {
        game,
        view,
        step: (tell) => {
          const { at, press } = view.input();
          game.step(at, press, tell);
        },
      };
    }
    case 'drone': {
      const game = new Drone(seed);
      const view = new DroneView(game, look);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
    case 'quiz': {
      const game = new Quiz(seed);
      const view = new QuizView(game);
      return { game, view, step: (tell) => game.step(view.input(), tell) };
    }
  }
}

/** What can be felt in the hand. */
const STRONG: ReadonlySet<FunEvent['type']> = new Set([
  'bump',
  'strike',
  'bite',
  'potted',
  'holed',
  'burnt',
]);
const LIGHT: ReadonlySet<FunEvent['type']> = new Set(['kick', 'hooked', 'cue', 'putt', 'drum']);

export interface FunCallbacks {
  /** After every picture, to show points and time. */
  readonly onFrame: (game: AnyFun) => void;
  readonly onEvent: (event: FunEvent) => void;
  readonly onOver: (result: number) => void;
}

/** The screen of a small game: a canvas, the fingers on it, the clock and the sound. */
export class FunStage {
  readonly sound = new FunSound();
  readonly #canvas = document.createElement('canvas');
  readonly #table: Table;
  readonly #closed = new AbortController();
  #frame = 0;
  /** Nothing moves before the player has read what to do. */
  running = false;

  constructor(
    container: HTMLElement,
    name: FunName,
    seed: number,
    theme: CityTheme,
    callbacks: FunCallbacks,
  ) {
    this.#table = tableFor(name, seed, theme);
    const { game, view, step } = this.#table;
    const canvas = this.#canvas;
    container.append(canvas);
    const { signal } = this.#closed;
    const listen = (kind: Touch['kind'], names: readonly string[]): void => {
      for (const each of names) {
        canvas.addEventListener(
          each as 'pointerdown',
          (event) => {
            event.preventDefault();
            if (kind === 'down') {
              this.sound.unlock();
              canvas.setPointerCapture(event.pointerId);
            }
            if (!this.running) return;
            const { left, top, width, height } = canvas.getBoundingClientRect();
            const at = { x: event.clientX - left, y: event.clientY - top, width, height };
            view.touch({ kind, id: event.pointerId, time: event.timeStamp, ...at });
          },
          { signal },
        );
      }
    };
    listen('down', ['pointerdown']);
    listen('move', ['pointermove']);
    listen('up', ['pointerup', 'pointercancel']);
    document.addEventListener(
      'visibilitychange',
      () => {
        this.sound.setHidden(document.hidden);
      },
      { signal },
    );
    const stepper = new FixedStepper();
    const hear = (event: FunEvent): void => {
      this.sound.play(event);
      view.hear(event);
      if (STRONG.has(event.type)) vibrate(30);
      else if (LIGHT.has(event.type)) vibrate(12);
      callbacks.onEvent(event);
    };
    let last = performance.now();
    let told = false;
    const tick = (now: number): void => {
      this.#frame = requestAnimationFrame(tick);
      const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (this.running) {
        stepper.advance(seconds, () => {
          step(hear);
        });
      }
      this.#draw(seconds);
      if (game instanceof Karting) {
        const { phase, v } = game.state;
        this.sound.motor(phase === 'over' || !this.running ? null : v / KART_SPEED);
      }
      callbacks.onFrame(game);
      if (game.result !== null && !told) {
        told = true;
        callbacks.onOver(game.result);
      }
    };
    this.#frame = requestAnimationFrame(tick);
  }

  /** An answer in the quiz, whose buttons belong to the page. */
  answer(place: number): void {
    const { view } = this.#table;
    if (this.running && view instanceof QuizView) view.choose(place);
  }

  #draw(seconds: number): void {
    const canvas = this.#canvas;
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0) return;
    const { width, height, zoom, density } = pixelScale(
      clientWidth,
      clientHeight,
      devicePixelRatio,
    );
    const [wide, tall] = [Math.ceil(width / density), Math.ceil(height / density)];
    if (canvas.width !== wide || canvas.height !== tall) {
      canvas.width = wide;
      canvas.height = tall;
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    this.#table.view.scaled(zoom * density);
    this.#table.view.draw({ g, width: wide, height: tall }, seconds);
  }

  destroy(): void {
    cancelAnimationFrame(this.#frame);
    this.#closed.abort();
    this.sound.close();
    this.#canvas.remove();
  }
}
