import { STEPS_PER_SECOND } from '../clock.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Bass drum, snare, hi-hat and cymbal. */
export const DRUMS = 4;
/** Steps that a note is on its way to the line. */
export const DRUM_FALL = Math.round(1.7 * STEPS_PER_SECOND);
const PERFECT = Math.round(0.055 * STEPS_PER_SECOND);
const GOOD = Math.round(0.13 * STEPS_PER_SECOND);
const BARS = 16;
const LEAD = 2.4 * STEPS_PER_SECOND;

export interface Note {
  readonly at: number;
  readonly drum: number;
  hit: 'perfect' | 'good' | 'missed' | null;
}

export interface DrumsState {
  steps: number;
  phase: 'play' | 'over';
  notes: Note[];
  combo: number;
  best: number;
  /** The last answer, to show it. */
  last: {
    readonly drum: number;
    readonly how: 'perfect' | 'good' | 'missed';
    readonly at: number;
  } | null;
  result: number | null;
}

/** Rhythms of one bar in eighths: for every drum the places on which it sounds. */
const RHYTHMS: readonly (readonly (readonly number[])[])[] = [
  [[0, 4], [2, 6], [], []],
  [[0, 3, 4], [2, 6], [], []],
  [[0, 4], [2, 6], [1, 5], []],
  [[0, 5], [2, 6], [1, 3, 7], []],
  [[0, 3, 5], [2, 6], [4], [7]],
  [[0], [2, 3, 6], [1, 5], [4]],
  [[0, 2, 4], [1, 5, 7], [3], [6]],
];

/** Notes fall in four lanes. They have to be struck on the line. */
export class Drumming implements FunGame {
  readonly name = 'drums';
  readonly state: DrumsState;
  /** Steps of an eighth. */
  readonly eighth: number;
  readonly #end: number;

  constructor(seed: number) {
    const rng = Rng.fromSeed(seed).fork('drums');
    const beats = rng.range(100, 116);
    this.eighth = Math.round((30 / beats) * STEPS_PER_SECOND);
    const notes: Note[] = [];
    let rhythm = 0;
    for (let bar = 0; bar < BARS; bar++) {
      // Two bars each. Later ones are harder.
      if (bar % 2 === 0) rhythm = Math.min(RHYTHMS.length - 1, Math.floor(bar / 3) + rng.int(0, 1));
      RHYTHMS[rhythm]?.forEach((places, drum) => {
        for (const place of places) {
          notes.push({ at: Math.round(LEAD + (bar * 8 + place) * this.eighth), drum, hit: null });
        }
      });
    }
    notes.sort((a, b) => a.at - b.at);
    this.#end = (notes.at(-1)?.at ?? 0) + STEPS_PER_SECOND;
    this.state = {
      steps: 0,
      phase: 'play',
      notes,
      combo: 0,
      best: 0,
      last: null,
      result: null,
    };
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / this.#end);
  }

  /** 0-100: how much of the song was right so far, of everything in it. */
  get percent(): number {
    const { notes } = this.state;
    const worth = notes.reduce(
      (sum, { hit }) => sum + (hit === 'perfect' ? 1 : hit === 'good' ? 0.6 : 0),
      0,
    );
    return Math.round((100 * worth) / notes.length);
  }

  step(struck: readonly number[], tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    const beat = s.steps - LEAD;
    if (beat > 0 && beat % (this.eighth * 2) === 0) tell({ type: 'beat' });
    for (const drum of struck) this.#strike(drum, tell);
    for (const note of s.notes) {
      if (note.hit === null && s.steps - note.at > GOOD) {
        note.hit = 'missed';
        s.combo = 0;
        s.last = { drum: note.drum, how: 'missed', at: s.steps };
      }
    }
    if (s.steps < this.#end) return;
    s.phase = 'over';
    s.result = this.percent;
    tell({ type: 'over' });
  }

  #strike(drum: number, tell: Tell): void {
    const s = this.state;
    tell({ type: 'drum', drum });
    const note = s.notes.find(
      (each) => each.hit === null && each.drum === drum && Math.abs(each.at - s.steps) <= GOOD,
    );
    if (!note) {
      s.combo = 0;
      return;
    }
    const how = Math.abs(note.at - s.steps) <= PERFECT ? 'perfect' : 'good';
    note.hit = how;
    s.combo++;
    s.best = Math.max(s.best, s.combo);
    s.last = { drum, how, at: s.steps };
  }
}
