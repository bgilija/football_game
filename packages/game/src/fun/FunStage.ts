import type { CityTheme } from '@pk/content/cities';
import {
  Bowling,
  Fishing,
  FixedStepper,
  Juggling,
  KART_SPEED,
  Karting,
  type FunEvent,
  type FunName,
} from '@pk/core';
import { LOOKS } from '../city/themes.ts';
import { vibrate } from '../moment/haptics.ts';
import { pixelScale } from '../pixel-scale.ts';
import { BowlingView } from './bowling-view.ts';
import { FishingView } from './fishing-view.ts';
import { JugglingView } from './juggling-view.ts';
import { KartView } from './kart-view.ts';
import { FunSound } from './sound.ts';
import type { FunView, Touch } from './view.ts';

export type AnyFun = Karting | Bowling | Fishing | Juggling;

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
  }
}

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
      if (event.type === 'bump' || event.type === 'strike' || event.type === 'bite') {
        vibrate(30);
      } else if (event.type === 'kick' || event.type === 'hooked') vibrate(12);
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
