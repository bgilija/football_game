import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

const seconds = (value: number): number => Math.round(value * STEPS_PER_SECOND);

/** Metres from the pier. */
export const NEAREST = 5;
export const FARTHEST = 30;
const LENGTH = seconds(60);
const FLY_STEPS = seconds(0.7);
const SHOW_STEPS = seconds(1.3);
/** A fish that is this near to the float comes to have a look. */
const NOTICE = 3.6;
const SHADOWS = 6;

export interface FishKind {
  readonly name: string;
  /** Grams, smallest and largest. */
  readonly grams: readonly [least: number, most: number];
  /** Where it lives, 0 at the pier to 1 far out. */
  readonly home: number;
  /** Speed with which the line gets tight. */
  readonly strength: number;
  /** Seconds in which it can be hooked. */
  readonly patience: number;
  readonly weight: number;
}

/** From the smallest to the one that everybody talks about, and something that is no fish. */
export const FISH: readonly FishKind[] = [
  { name: 'bleak', grams: [40, 120], home: 0.05, strength: 0.42, patience: 0.9, weight: 5 },
  { name: 'boot', grams: [0, 0], home: 0.2, strength: 0.38, patience: 1.1, weight: 1.2 },
  { name: 'perch', grams: [250, 700], home: 0.25, strength: 0.52, patience: 0.8, weight: 5 },
  { name: 'trout', grams: [700, 1800], home: 0.45, strength: 0.62, patience: 0.7, weight: 4 },
  { name: 'carp', grams: [2200, 5200], home: 0.7, strength: 0.72, patience: 0.65, weight: 3.4 },
  { name: 'pike', grams: [3500, 7500], home: 0.85, strength: 0.85, patience: 0.55, weight: 2.4 },
  { name: 'catfish', grams: [9000, 16000], home: 1, strength: 1, patience: 0.5, weight: 1.1 },
];

export interface Shadow {
  /** Metres from the pier, and from side to side. */
  away: number;
  side: number;
  /** Metres per second to the side. */
  swim: number;
  readonly kind: number;
  readonly grams: number;
}

export interface FishingState {
  steps: number;
  phase: 'aim' | 'fly' | 'wait' | 'bite' | 'reel' | 'show' | 'over';
  /** Steps in this phase. */
  since: number;
  holding: boolean;
  /** Strength of the cast while the finger is down, 0-1. */
  power: number;
  /** Metres from the pier to the float. */
  float: number;
  /** Steps until the float dips, and moments at which it only trembles. */
  biteAt: number;
  nibbles: number[];
  fish: Shadow | null;
  shadows: Shadow[];
  /** 0 slack to 1 torn. */
  tension: number;
  /** Steps for which the fish pulls or rests. */
  mood: number;
  pulling: boolean;
  slack: number;
  /** Everything that was landed, in grams, with the kind. */
  caught: { readonly kind: number; readonly grams: number }[];
  /** How the last try ended. */
  last: 'landed' | 'escape' | 'snap' | null;
  result: number | null;
}

/** One finger: hold to cast, touch when the float dips, and hold and let go to bring it in. */
export class Fishing implements FunGame {
  readonly name = 'fishing';
  readonly state: FishingState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('fishing');
    this.state = {
      steps: 0,
      phase: 'aim',
      since: 0,
      holding: false,
      power: 0,
      float: 0,
      biteAt: 0,
      nibbles: [],
      fish: null,
      shadows: [],
      tension: 0,
      mood: 0,
      pulling: false,
      slack: 0,
      caught: [],
      last: null,
      result: null,
    };
    for (let i = 0; i < SHADOWS; i++) this.state.shadows.push(this.#shadow());
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  get grams(): number {
    return this.state.caught.reduce((sum, { grams }) => sum + grams, 0);
  }

  /** Where the float would fall now. */
  get target(): number {
    return NEAREST + (FARTHEST - NEAREST) * this.state.power;
  }

  #shadow(): Shadow {
    const rng = this.#rng;
    const kind = rng.weighted(FISH.map(({ weight }) => weight));
    const { grams = [0, 0] as const, home = 0 } = FISH[kind] ?? {};
    const [least, most] = grams;
    const away = NEAREST + (FARTHEST - NEAREST) * clamp(home + rng.normal(0, 0.1), 0.04, 0.98);
    const swim = rng.range(0.5, 1.3) * (rng.chance(0.5) ? 1 : -1);
    return { away, side: rng.range(-7, 7), swim, kind, grams: Math.round(rng.range(least, most)) };
  }

  #enter(phase: FishingState['phase']): void {
    this.state.phase = phase;
    this.state.since = 0;
  }

  step(hold: boolean, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    s.since++;
    const pressed = hold && !s.holding;
    const released = !hold && s.holding;
    s.holding = hold;
    for (const shadow of s.shadows) {
      shadow.side += shadow.swim * STEP_SECONDS;
      if (Math.abs(shadow.side) > 8) shadow.swim = -Math.abs(shadow.swim) * Math.sign(shadow.side);
    }
    switch (s.phase) {
      case 'aim':
        if (pressed) s.since = 0;
        // The strength goes up and down until the finger is lifted.
        if (hold) {
          const t = (s.since * STEP_SECONDS) / 1.1;
          s.power = t % 2 <= 1 ? t % 1 : 1 - (t % 1);
        }
        if (released && s.since > 6) {
          s.float = this.target;
          this.#enter('fly');
          tell({ type: 'cast' });
        }
        break;
      case 'fly':
        if (s.since < FLY_STEPS) break;
        this.#attract();
        this.#enter('wait');
        tell({ type: 'splash' });
        break;
      case 'wait':
        this.#wait(pressed, tell);
        break;
      case 'bite': {
        const patience = FISH[s.fish?.kind ?? 0]?.patience ?? 0.7;
        if (pressed) {
          s.tension = 0.35;
          s.mood = 0;
          s.pulling = false;
          s.slack = 0;
          this.#enter('reel');
          tell({ type: 'hooked' });
        } else if (s.since > seconds(patience)) this.#lose('escape', tell);
        break;
      }
      case 'reel':
        this.#reel(hold, tell);
        break;
      case 'show':
        if (s.since < SHOW_STEPS) break;
        s.fish = null;
        s.power = 0;
        s.tension = 0;
        if (this.#timeIsUp(tell)) return;
        // A finger that is still down must be lifted before the next cast.
        if (!hold) this.#enter('aim');
        break;
    }
    // Whoever has a fish on the line may bring it in.
    if (s.phase === 'aim' || s.phase === 'wait') this.#timeIsUp(tell);
  }

  #timeIsUp(tell: Tell): boolean {
    const s = this.state;
    if (s.steps < LENGTH) return false;
    this.#enter('over');
    s.result = this.grams;
    tell({ type: 'over' });
    return true;
  }

  /** The nearest shadow turns to the float. Without one near, something small comes after a while. */
  #attract(): void {
    const s = this.state;
    const rng = this.#rng;
    const near = s.shadows
      .map((shadow) => ({
        shadow,
        away: Math.abs(shadow.away - s.float) + Math.abs(shadow.side) * 0.25,
      }))
      .sort((a, b) => a.away - b.away)[0];
    const found = near !== undefined && near.away < NOTICE;
    if (found) {
      s.fish = near.shadow;
      s.shadows = s.shadows.filter((each) => each !== near.shadow);
      s.shadows.push(this.#shadow());
    } else {
      const [least, most] = FISH[0]?.grams ?? [0, 0];
      s.fish = {
        away: s.float,
        side: 3,
        swim: 0,
        kind: 0,
        grams: Math.round(rng.range(least, most)),
      };
    }
    s.biteAt = seconds((found ? rng.range(1, 2.4) : rng.range(2.6, 4)) + 0.2);
    s.nibbles = Array.from({ length: rng.int(0, 2) }, () =>
      Math.round(rng.range(0.25, 0.8) * s.biteAt),
    ).sort((a, b) => a - b);
  }

  #wait(pressed: boolean, tell: Tell): void {
    const s = this.state;
    const { fish } = s;
    if (!fish) return;
    // It comes nearer while the float stands still.
    const part = clamp(s.since / Math.max(1, s.biteAt), 0, 1);
    fish.side += (0 - fish.side) * part * 0.03;
    fish.away += (s.float - fish.away) * part * 0.03;
    if (s.nibbles[0] === s.since) {
      s.nibbles.shift();
      tell({ type: 'nibble' });
    }
    if (pressed && s.since > 12) this.#lose('escape', tell);
    else if (s.since >= s.biteAt) {
      this.#enter('bite');
      tell({ type: 'bite' });
    }
  }

  #reel(hold: boolean, tell: Tell): void {
    const s = this.state;
    const { fish } = s;
    if (!fish) return;
    const kind = FISH[fish.kind] ?? FISH[0];
    const strength = kind?.strength ?? 0.5;
    if (--s.mood <= 0) {
      s.pulling = !s.pulling;
      s.mood = seconds(s.pulling ? this.#rng.range(0.5, 1.1) : this.#rng.range(0.8, 1.7));
    }
    const pull = s.pulling ? strength : strength * 0.25;
    s.tension += (hold ? 0.32 + pull * 0.85 : pull * 0.28 - 0.95) * STEP_SECONDS;
    s.tension = Math.max(0, s.tension);
    const speed = hold ? 7.5 - pull * 4 : -pull * 1.6;
    s.float = Math.min(FARTHEST, s.float - speed * STEP_SECONDS);
    fish.away = s.float;
    fish.side = s.pulling ? fish.side + (this.#rng.chance(0.5) ? 0.02 : -0.02) : fish.side * 0.99;
    s.slack = s.tension === 0 ? s.slack + 1 : 0;
    if (s.tension >= 1) this.#lose('snap', tell);
    else if (s.slack > seconds(0.8)) this.#lose('escape', tell);
    else if (s.float <= NEAREST - 3) {
      s.caught.push({ kind: fish.kind, grams: fish.grams });
      s.last = 'landed';
      this.#enter('show');
      tell({ type: 'landed', fish: kind?.name ?? '', grams: fish.grams });
    }
  }

  #lose(how: 'escape' | 'snap', tell: Tell): void {
    this.state.last = how;
    this.#enter('show');
    tell({ type: how });
  }
}
