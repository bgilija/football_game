import { DRUM_FALL, DRUMS, type Drumming, type FunEvent } from '@pk/core';
import { INK } from '../art/brush.ts';
import { darker } from '../art/people.ts';
import { box, figures, oval, type Screen } from './canvas.ts';
import type { FunView, Touch } from './view.ts';

const COLORS = [INK.red, INK.cyan, INK.leaf, INK.gold];
/** Where the notes have to be struck, as a share of the height. */
export const DRUM_LINE = 0.76;

/** Notes come down four lanes towards the drums. */
export class DrumsView implements FunView<readonly number[]> {
  readonly #game: Drumming;
  #taps: number[] = [];
  #struck: number[] = Array.from({ length: DRUMS }, () => 0);
  #beat = 0;

  constructor(game: Drumming) {
    this.#game = game;
  }

  scaled(): void {}

  touch({ kind, x, width }: Touch): void {
    if (kind !== 'down') return;
    this.#taps.push(Math.min(DRUMS - 1, Math.max(0, Math.floor((x / width) * DRUMS))));
  }

  input(): readonly number[] {
    const taps = this.#taps;
    this.#taps = [];
    return taps;
  }

  hear(event: FunEvent): void {
    if (event.type === 'drum') this.#struck[event.drum] = 1;
    if (event.type === 'beat') this.#beat = 1;
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state } = this.#game;
    const lane = width / DRUMS;
    const line = height * DRUM_LINE;
    this.#beat = Math.max(0, this.#beat - seconds * 4);
    box(screen, 0x1c1733, 0, 0, width, height);
    // Lights of the stage that go with the beat.
    for (let i = 0; i < 5; i++) {
      const color = [INK.pink, INK.cyan, INK.gold, INK.purple, INK.red][i] ?? INK.pink;
      const x = width * (0.1 + i * 0.2);
      for (let k = 0; k < 7; k++) {
        box(screen, color, x - 6 - k * 5, 60 + k * 26, 12 + k * 10, 26, 0.05 + this.#beat * 0.07);
      }
      oval(screen, INK.black, x, 54, 11);
      oval(screen, color, x, 56, 8);
    }
    for (let drum = 0; drum < DRUMS; drum++) {
      const color = COLORS[drum] ?? INK.red;
      const x = (drum + 0.5) * lane;
      const lit = this.#struck[drum] ?? 0;
      this.#struck[drum] = Math.max(0, lit - seconds * 5);
      box(screen, 0x2a2348, drum * lane + 4, height * 0.1, lane - 8, line - height * 0.1);
      box(screen, color, drum * lane + 4, height * 0.1, lane - 8, line - height * 0.1, lit * 0.3);
      box(screen, color, x - 1, height * 0.1, 2, line - height * 0.1, 0.35);
      oval(screen, INK.black, x, line, lane * 0.38 + 2, lane * 0.38 + 2);
      oval(screen, color, x, line, lane * 0.38);
      oval(screen, 0x2a2348, x, line, lane * 0.38 - 4);
      this.#drum(screen, drum, x, height * 0.9, lane * 0.4, lit);
    }
    const way = line - height * 0.1;
    for (const note of state.notes) {
      const left = note.at - state.steps;
      if (note.hit === 'perfect' || note.hit === 'good' || left > DRUM_FALL || left < -40) continue;
      const x = (note.drum + 0.5) * lane;
      const y = line - (left / DRUM_FALL) * way;
      const color = note.hit === 'missed' ? INK.grey : (COLORS[note.drum] ?? INK.red);
      const fade = note.hit === 'missed' ? 0.4 : 1;
      oval(screen, INK.black, x, y, lane * 0.33 + 2, lane * 0.33 + 2, fade);
      oval(screen, color, x, y, lane * 0.33, lane * 0.33, fade);
      oval(screen, darker(color), x + 2, y + 4, lane * 0.26, lane * 0.22, fade);
      oval(screen, color, x, y, lane * 0.25, lane * 0.25, fade);
      oval(screen, INK.white, x - lane * 0.1, y - lane * 0.13, lane * 0.07, lane * 0.05, fade);
    }
    const { last } = state;
    const age = last ? (state.steps - last.at) / 40 : 1;
    if (last && age < 1) {
      const color = last.how === 'perfect' ? INK.gold : last.how === 'good' ? INK.white : INK.red;
      const x = (last.drum + 0.5) * lane;
      const away = lane * (0.38 + age * 0.3);
      for (let i = 0; i < 18; i++) {
        const angle = (i * Math.PI) / 9;
        const [dx, dy] = [Math.cos(angle) * away, Math.sin(angle) * away];
        box(screen, color, x + dx - 2, line + dy - 2, 4, 4, 1 - age);
      }
      if (last.how === 'missed') figures(screen, 'x', x, line - 12, 5, INK.red, 1 - age);
    }
    if (state.combo > 2) {
      const size = 6 + this.#beat * 2;
      figures(screen, String(state.combo), width / 2, height * 0.3, size, INK.white, 0.85);
    }
  }

  /** Bass drum, snare, hi-hat and cymbal. */
  #drum(screen: Screen, drum: number, x: number, y: number, size: number, lit: number): void {
    const push = lit * 4;
    if (drum < 2) {
      const color = drum === 0 ? INK.red : 0x4a74b8;
      oval(screen, INK.black, x, y + size * 0.4, size + 2, size * 0.5 + 2);
      box(screen, INK.black, x - size - 2, y - size * 0.15, size * 2 + 4, size * 0.58);
      oval(screen, color, x, y + size * 0.4, size, size * 0.5);
      box(screen, color, x - size, y - size * 0.15, size * 2, size * 0.55);
      for (const side of [-0.7, 0, 0.7]) {
        box(screen, INK.steel, x + side * size - 2, y, 4, size * 0.7);
      }
      oval(screen, INK.black, x, y - size * 0.15 + push, size + 2, size * 0.42 + 2);
      oval(screen, INK.steel, x, y - size * 0.15 + push, size, size * 0.42);
      oval(screen, INK.white, x, y - size * 0.15 + push, size * 0.86, size * 0.34);
      return;
    }
    box(screen, INK.black, x - 3, y, 6, size);
    box(screen, INK.steel, x - 2, y, 3, size);
    const tilt = lit * 5;
    const plates = drum === 2 ? [6, 0] : [0];
    for (const down of plates) {
      for (const [color, grow] of [
        [INK.black, 2],
        [0xd9a63c, 0],
        [0xf4d378, -size * 0.35],
      ] as const) {
        const at = y + down - (down === 0 ? tilt : 0);
        oval(screen, color, x, at, size + grow, size * 0.24 + grow * 0.4);
      }
    }
    oval(screen, INK.black, x, y - tilt - 4, 5, 4);
  }
}
