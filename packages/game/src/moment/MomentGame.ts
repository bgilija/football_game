import type { Command, MomentSetup } from '@pk/core';
import Phaser from 'phaser';
import { pixelScale, type PixelScale } from '../pixel-scale.ts';
import { GestureReader, type TouchContext } from './gestures.ts';
import { MomentScene, type MomentCallbacks } from './MomentScene.ts';
import { Sound } from './sound.ts';

/** The canvas with one playable moment. Texts and menus are drawn above it by the UI. */
export class MomentGame {
  readonly #parent: HTMLElement;
  readonly #game: Phaser.Game;
  readonly #scene: MomentScene;
  readonly #gestures = new GestureReader();
  readonly #stop = new AbortController();
  readonly #resize: ResizeObserver;
  readonly sound = new Sound();
  #waiting: MomentSetup | null = null;
  #ready = false;

  constructor(parent: HTMLElement, callbacks: MomentCallbacks) {
    this.#parent = parent;
    this.#scene = new MomentScene(this.#gestures, this.sound, callbacks);
    const { density, ...size } = this.#size();
    this.#scene.density = density;
    this.#game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      backgroundColor: '#285c35',
      banner: false,
      pixelArt: true,
      audio: { noAudio: true },
      input: { mouse: false, touch: false, keyboard: false, gamepad: false },
      scale: { mode: Phaser.Scale.NONE, ...size },
      scene: this.#scene,
    });
    this.#game.events.once(Phaser.Core.Events.READY, () => {
      this.#scene.events.once(Phaser.Scenes.Events.CREATE, () => this.#begin());
      if (this.#scene.sys.isActive()) this.#begin();
    });
    this.#game.events.on(Phaser.Core.Events.POST_STEP, () => {
      const context = this.#context();
      if (!context) return;
      this.#gestures.update(context);
      this.#publish(context);
    });
    this.#listen();
    this.#resize = new ResizeObserver(() => {
      const next = this.#size();
      this.#scene.density = next.density;
      const { scale } = this.#game;
      if (next.zoom !== scale.zoom) scale.setZoom(next.zoom);
      if (next.width !== scale.width || next.height !== scale.height) {
        scale.resize(next.width, next.height);
      }
    });
    this.#resize.observe(parent);
  }

  play(setup: MomentSetup): void {
    if (this.#ready) this.#scene.start(setup);
    else this.#waiting = setup;
  }

  destroy(): void {
    this.#stop.abort();
    this.#resize.disconnect();
    this.sound.close();
    this.#game.destroy(true);
  }

  #begin(): void {
    if (this.#ready) return;
    this.#ready = true;
    if (this.#waiting) this.#scene.start(this.#waiting);
  }

  #size(): PixelScale {
    return pixelScale(this.#parent.clientWidth, this.#parent.clientHeight, devicePixelRatio);
  }

  /** The scene thinks in logical pixels and fingers in CSS pixels. */
  #context(): TouchContext | null {
    const context = this.#ready ? this.#scene.touchContext() : null;
    if (!context) return null;
    const zoom = this.#zoom;
    const { player, pad } = context;
    return {
      ...context,
      player: { x: player.x * zoom, y: player.y * zoom },
      pad: { x: pad.x * zoom, y: pad.y * zoom, radius: pad.radius * zoom },
    };
  }

  #listen(): void {
    const { signal } = this.#stop;
    const send = (commands: Command[]): void => {
      if (commands.length > 0) this.#scene.send(commands);
    };
    const at = (event: PointerEvent): [number, number, number, number] => {
      const box = this.#parent.getBoundingClientRect();
      return [event.pointerId, event.clientX - box.left, event.clientY - box.top, event.timeStamp];
    };
    this.#parent.addEventListener(
      'pointerdown',
      (event) => {
        this.sound.unlock();
        const context = this.#context();
        if (!context) return;
        event.preventDefault();
        this.#parent.setPointerCapture(event.pointerId);
        send(this.#gestures.down(...at(event), context));
      },
      { signal },
    );
    this.#parent.addEventListener(
      'pointermove',
      (event) => send(this.#gestures.move(...at(event))),
      { signal },
    );
    for (const type of ['pointerup', 'pointercancel'] as const) {
      this.#parent.addEventListener(
        type,
        (event) => send(this.#gestures.up(event.pointerId, event.timeStamp)),
        {
          signal,
        },
      );
    }
  }

  /** CSS pixels per logical pixel. */
  get #zoom(): number {
    return this.#game.scale.zoom * this.#scene.density;
  }

  /** Lets browser tests see where things are, as a player would. */
  #publish(context: TouchContext): void {
    const data = this.#parent.dataset;
    data.phase = context.phase;
    data.ready = String(context.canStrike);
    data.player = `${Math.round(context.player.x)},${Math.round(context.player.y)}`;
    data.pad = `${Math.round(context.pad.x)},${Math.round(context.pad.y)},${Math.round(context.pad.radius)}`;
    const goal = this.#scene.goalInView;
    data.goal = `${Math.round(goal.x * this.#zoom)},${Math.round(goal.y * this.#zoom)}`;
    data.metre = (goal.metre * this.#zoom).toFixed(2);
  }
}
