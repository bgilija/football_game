import { STEP_SECONDS, STEPS_PER_SECOND } from '../clock.ts';
import { clamp, length, sin } from '../dmath.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** The meadow at the lake, in its own units. y goes upwards. */
export const SCENE = { width: 10, height: 15 } as const;
export const FRAME = { width: 3.4, height: 2.7 } as const;
export const FILM = 10;
const LENGTH = 50 * STEPS_PER_SECOND;
const RELOAD = Math.round(0.7 * STEPS_PER_SECOND);

export const ANIMALS = ['duck', 'heron', 'butterfly', 'deer', 'squirrel', 'fox'] as const;
export type AnimalName = (typeof ANIMALS)[number];

interface AnimalData {
  /** Units each second, the heights where it lives, and points on top for a rare one. */
  readonly speed: number;
  readonly low: number;
  readonly high: number;
  readonly bonus: number;
  /** Steps of one turn of its movement, and the share of it in which it looks best. */
  readonly beat: number;
  readonly best: number;
  /** It stops on its way. */
  readonly stops: boolean;
}

export const ANIMAL_DATA: Readonly<Record<AnimalName, AnimalData>> = {
  duck: { speed: 2.2, low: 9.5, high: 12.5, bonus: 0, beat: 90, best: 0.45, stops: false },
  heron: { speed: 1.5, low: 10, high: 12.5, bonus: 2, beat: 150, best: 0.4, stops: false },
  butterfly: { speed: 1.3, low: 4, high: 8.5, bonus: 1, beat: 70, best: 0.5, stops: false },
  deer: { speed: 1.1, low: 5.2, high: 6.6, bonus: 2, beat: 260, best: 0.4, stops: true },
  squirrel: { speed: 2.6, low: 3, high: 4.5, bonus: 1, beat: 150, best: 0.4, stops: true },
  fox: { speed: 2, low: 3.4, high: 5, bonus: 4, beat: 200, best: 0.35, stops: true },
};

export interface Animal {
  readonly kind: AnimalName;
  readonly way: -1 | 1;
  /** Height around which it moves. */
  readonly base: number;
  x: number;
  y: number;
  age: number;
}

export interface Photo {
  readonly kind: AnimalName | null;
  readonly points: number;
}

export interface PhotosState {
  steps: number;
  phase: 'play' | 'over';
  /** Middle of what the camera sees. */
  x: number;
  y: number;
  reload: number;
  animals: Animal[];
  next: number;
  photos: Photo[];
  result: number | null;
}

export const looksGood = ({ kind, age }: Animal): boolean => {
  const { beat, best } = ANIMAL_DATA[kind];
  return (age % beat) / beat < best;
};

/** Ten pictures of animals: in the middle of the frame, and in the right moment. */
export class Photos implements FunGame {
  readonly name = 'photos';
  readonly state: PhotosState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('photos');
    this.state = {
      steps: 0,
      phase: 'play',
      x: SCENE.width / 2,
      y: 7,
      reload: 0,
      animals: [],
      next: 60,
      photos: [],
      result: null,
    };
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  get points(): number {
    return this.state.photos.reduce((sum, { points }) => sum + points, 0);
  }

  /** What a picture would be worth now. */
  look(): Photo {
    const { x, y, animals } = this.state;
    let best: Photo = { kind: null, points: 0 };
    for (const animal of animals) {
      const [dx, dy] = [(animal.x - x) / (FRAME.width / 2), (animal.y - y) / (FRAME.height / 2)];
      const aside = length(dx, dy);
      if (aside > 1) continue;
      const points =
        2 +
        Math.round((1 - aside) * 5) +
        (looksGood(animal) ? 3 : 0) +
        ANIMAL_DATA[animal.kind].bonus;
      if (points > best.points) best = { kind: animal.kind, points };
    }
    return best;
  }

  /** `at` is where the camera should look, and `press` takes the picture. */
  step(at: { x: number; y: number } | null, press: boolean, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    if (s.reload > 0) s.reload--;
    if (at) {
      const pull = Math.min(1, 14 * STEP_SECONDS);
      s.x += (clamp(at.x, 0, SCENE.width) - s.x) * pull;
      s.y += (clamp(at.y, 1, SCENE.height - 1) - s.y) * pull;
    }
    this.#live();
    if (press && s.reload === 0 && s.photos.length < FILM) {
      const photo = this.look();
      s.photos.push(photo);
      s.reload = RELOAD;
      tell({ type: 'photo', points: photo.points });
    }
    if (s.steps < LENGTH && (s.photos.length < FILM || s.reload > 0)) return;
    s.phase = 'over';
    s.result = this.points;
    tell({ type: 'over' });
  }

  #live(): void {
    const s = this.state;
    if (--s.next <= 0) {
      const kind = this.#rng.pick([
        'duck',
        'duck',
        'heron',
        'butterfly',
        'butterfly',
        'deer',
        'squirrel',
        'squirrel',
        'fox',
      ] as const);
      const { low, high } = ANIMAL_DATA[kind];
      const way = this.#rng.chance(0.5) ? 1 : -1;
      const base = this.#rng.range(low, high);
      const x = way > 0 ? -1.2 : SCENE.width + 1.2;
      s.animals.push({ kind, way, base, x, y: base, age: this.#rng.int(0, 60) });
      s.next = this.#rng.int(130, 250);
    }
    for (const animal of s.animals) {
      const { speed, stops, beat } = ANIMAL_DATA[animal.kind];
      animal.age++;
      // Animals on the ground stand still while they look up.
      const moving = stops && looksGood(animal) ? 0 : 1;
      animal.x += animal.way * speed * moving * STEP_SECONDS;
      const wave = animal.kind === 'butterfly' ? 1.1 : stops ? 0 : 0.35;
      animal.y = animal.base + sin((animal.age / beat) * 1.7) * wave;
    }
    s.animals = s.animals.filter(({ x }) => x > -1.5 && x < SCENE.width + 1.5);
  }
}
