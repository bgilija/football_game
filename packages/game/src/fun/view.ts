import type { FunEvent } from '@pk/core';
import type { Screen } from './canvas.ts';

export interface Touch {
  readonly kind: 'down' | 'move' | 'up';
  readonly id: number;
  /** CSS pixels from the upper left corner of the game, and its size. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Milliseconds. */
  readonly time: number;
}

/** One small game on the screen: it turns fingers into input and draws. */
export interface FunView<Input> {
  touch(touch: Touch): void;
  /** What the fingers ask for in the next step. */
  input(): Input;
  hear(event: FunEvent): void;
  /** CSS pixels for every pixel of the picture. */
  scaled(zoom: number): void;
  draw(screen: Screen, seconds: number): void;
}
