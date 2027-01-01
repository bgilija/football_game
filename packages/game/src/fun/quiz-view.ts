import type { FunEvent, Quiz } from '@pk/core';
import { INK } from '../art/brush.ts';
import { box, oval, show, sprite, type Screen } from './canvas.ts';
import { man } from './man.ts';
import type { FunView } from './view.ts';

/** The stage of the quiz. Questions and answers are buttons of the page on top of it. */
export class QuizView implements FunView<number | null> {
  readonly #game: Quiz;
  readonly #host = sprite(42, 74, (b) => {
    man(b, 'stand', INK.purple);
  });
  readonly #glad = sprite(42, 74, (b) => {
    man(b, 'throw', INK.purple);
  });
  #answer: number | null = null;
  #mood: { color: number; left: number } | null = null;
  #time = 0;

  constructor(game: Quiz) {
    this.#game = game;
  }

  /** One of the four buttons was touched. */
  choose(place: number): void {
    this.#answer = place;
  }

  scaled(): void {}
  touch(): void {}

  input(): number | null {
    const answer = this.#answer;
    this.#answer = null;
    return answer;
  }

  hear(event: FunEvent): void {
    if (event.type === 'star') this.#mood = { color: INK.leaf, left: 1.4 };
    if (event.type === 'foul') this.#mood = { color: INK.red, left: 1.4 };
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    this.#time += seconds;
    if (this.#mood) {
      this.#mood.left -= seconds;
      if (this.#mood.left <= 0) this.#mood = null;
    }
    const color = this.#mood?.color ?? INK.purple;
    box(screen, 0x221a44, 0, 0, width, height);
    for (let i = 0; i < 12; i++) {
      const wide = width / 12;
      box(screen, i % 2 ? 0x2d2358 : 0x35296a, i * wide, 0, wide + 1, height * 0.3);
    }
    // Bulbs around the curtain.
    for (let i = 0; i < 17; i++) {
      const lit = (i + Math.floor(this.#time * 4)) % 3 === 0;
      oval(screen, lit ? INK.gold : 0x7a6230, (i + 0.5) * (width / 17), height * 0.3, 4);
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k < 9; k++) {
        const x = width / 2 + side * (width * 0.4 - k * width * 0.035);
        box(
          screen,
          color,
          x - 6 - k * 2,
          height * (0.1 + k * 0.022),
          12 + k * 4,
          height * 0.022,
          0.16,
        );
      }
    }
    const floor = height * 0.3;
    box(screen, 0x3f2f78, 0, floor + 4, width, height - floor);
    for (let i = 0; i < 8; i++) {
      box(screen, 0x483788, 0, floor + 10 + i * i * 9, width, 3);
    }
    const host = this.#mood?.color === INK.leaf ? this.#glad : this.#host;
    const zoom = (height * 0.17) / 76;
    oval(screen, INK.black, width / 2, height * 0.305, width * 0.12, 6, 0.4);
    show(screen, host, width / 2, height * 0.31, zoom);
    // Lamps at the bottom: gold for right, red for wrong.
    const { round, phase } = this.#game.state;
    for (let i = 0; i < 10; i++) {
      const x = width / 2 + (i - 4.5) * 24;
      const now = i === round && phase !== 'over';
      oval(screen, INK.black, x, height - 26, 9);
      oval(screen, i < round ? INK.gold : now ? INK.cyan : 0x4a3a86, x, height - 26, 7);
    }
  }
}
