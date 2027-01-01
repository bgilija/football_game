import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

export const PANS = 4;
/** How brown a side is: raw below, golden between, burnt above. */
export const GOLDEN = [0.6, 0.86] as const;
export const BURNT = 1.12;
const LENGTH = 45 * STEPS_PER_SECOND;

export interface Pancake {
  /** Brown of both sides. The second one is in the pan. */
  readonly first: number | null;
  brown: number;
  /** How hot the pan is for this one, brown per second. */
  readonly heat: number;
}

export interface CookingState {
  steps: number;
  phase: 'play' | 'over';
  pans: (Pancake | null)[];
  points: number;
  served: number;
  streak: number;
  /** The last plate, to show what it was worth. */
  last: { readonly pan: number; readonly points: number; readonly at: number } | null;
  result: number | null;
}

const isGolden = (brown: number): boolean => brown >= GOLDEN[0] && brown <= GOLDEN[1];

/** Pancakes in four pans: touch to pour, to turn and to serve, each at the right moment. */
export class Cooking implements FunGame {
  readonly name = 'cooking';
  readonly state: CookingState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('cooking');
    this.state = {
      steps: 0,
      phase: 'play',
      pans: Array.from({ length: PANS }, () => null),
      points: 0,
      served: 0,
      streak: 0,
      last: null,
      result: null,
    };
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  step(pan: number | null, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    if (pan !== null) this.#touch(pan, tell);
    s.pans.forEach((cake, place) => {
      if (!cake) return;
      const before = cake.brown;
      cake.brown += cake.heat * STEP_SECONDS;
      if (before < GOLDEN[0] && cake.brown >= GOLDEN[0]) tell({ type: 'ready' });
      if (cake.brown < BURNT) return;
      s.pans[place] = null;
      s.streak = 0;
      s.last = { pan: place, points: 0, at: s.steps };
      tell({ type: 'burnt' });
    });
    if (s.steps < LENGTH) return;
    s.phase = 'over';
    s.result = s.points;
    tell({ type: 'over' });
  }

  #touch(place: number, tell: Tell): void {
    const s = this.state;
    const cake = s.pans[place];
    if (cake === undefined) return;
    const heat = this.#rng.range(0.2, 0.3) * (1 + (s.steps / LENGTH) * 0.5);
    if (cake === null) {
      s.pans[place] = { first: null, brown: 0, heat };
      tell({ type: 'pour' });
      return;
    }
    // Nobody turns a pancake that is still liquid.
    if (cake.brown < 0.22) return;
    if (cake.first === null) {
      s.pans[place] = { first: cake.brown, brown: 0, heat };
      tell({ type: 'turn' });
      return;
    }
    const good = [cake.first, cake.brown].filter(isGolden).length;
    s.streak = good === 2 ? s.streak + 1 : 0;
    const points = [1, 2, 5][good] ?? 0;
    const more = good === 2 ? Math.min(3, s.streak - 1) : 0;
    s.points += points + more;
    s.served++;
    s.pans[place] = null;
    s.last = { pan: place, points: points + more, at: s.steps };
    tell({ type: good === 2 ? 'served' : 'plate' });
  }
}
