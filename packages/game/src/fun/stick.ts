import type { Touch } from './view.ts';

/** CSS pixels from the middle of the stick to full speed. */
const REACH = 46;

/** A stick that appears where the finger lies. */
export class Stick {
  #finger: number | null = null;
  #from = { x: 0, y: 0 };
  #to = { x: 0, y: 0 };
  /** The finger was just lifted. */
  #let = false;

  touch({ kind, id, x, y }: Touch): void {
    if (kind === 'down') {
      if (this.#finger !== null) return;
      this.#finger = id;
      this.#from = { x, y };
      this.#to = { x, y };
      return;
    }
    if (id !== this.#finger) return;
    this.#to = { x, y };
    // The middle follows, so that a turn back is always short.
    const [dx, dy] = [x - this.#from.x, y - this.#from.y];
    const long = Math.hypot(dx, dy);
    if (long > REACH) {
      this.#from = { x: x - (dx / long) * REACH, y: y - (dy / long) * REACH };
    }
    if (kind === 'move') return;
    this.#finger = null;
    this.#let = true;
  }

  /** From -1 to 1 in both directions, y upwards. */
  get way(): { x: number; y: number } {
    if (this.#finger === null) return { x: 0, y: 0 };
    return {
      x: (this.#to.x - this.#from.x) / REACH,
      y: (this.#from.y - this.#to.y) / REACH,
    };
  }

  /** In CSS pixels, to draw it. */
  get place(): { x: number; y: number; toX: number; toY: number } | null {
    if (this.#finger === null) return null;
    return { ...this.#from, toX: this.#to.x, toY: this.#to.y };
  }

  takeLift(): boolean {
    const lifted = this.#let;
    this.#let = false;
    return lifted;
  }
}
