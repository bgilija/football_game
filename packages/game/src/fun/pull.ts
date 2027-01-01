import type { Aim } from '@pk/core';
import type { Touch } from './view.ts';

/** CSS pixels below which a pull is taken back. */
const LEAST = 14;

/** CSS pixels of a pull with all his strength. */
export const fullPull = (width: number): number => Math.min(170, width * 0.42);

/**
 * A finger that pulls back anywhere on the screen and lets go, as with a catapult. The longer the
 * way, the finer the direction can be chosen.
 */
export class Pull {
  #finger: number | null = null;
  #from = { x: 0, y: 0 };
  #to = { x: 0, y: 0 };
  #width = 1;
  #wanted: Aim | null = null;

  touch({ kind, id, x, y, width }: Touch, ready: boolean): void {
    if (kind === 'down') {
      if (this.#finger !== null || !ready) return;
      this.#finger = id;
      this.#from = { x, y };
      this.#to = { x, y };
      this.#width = width;
      return;
    }
    if (id !== this.#finger) return;
    this.#to = { x, y };
    if (kind === 'move') return;
    this.#wanted = this.aim;
    this.#finger = null;
  }

  /** What would happen if he let go now. */
  get aim(): Aim | null {
    if (this.#finger === null) return null;
    const [dx, dy] = [this.#from.x - this.#to.x, this.#to.y - this.#from.y];
    const long = Math.hypot(dx, dy);
    if (long < LEAST) return null;
    return { angle: Math.atan2(dy, dx), power: Math.min(1, long / fullPull(this.#width)) };
  }

  /** The stroke that he has let go, once. */
  take(): Aim | null {
    const wanted = this.#wanted;
    this.#wanted = null;
    return wanted;
  }
}
