import { STEPS_PER_SECOND } from '../clock.ts';
import { Rng } from '../rng.ts';
import type { FunGame, Tell } from './types.ts';

/** Questions that exist. Their words are in `packages/ui/src/i18n/quiz.ts`, the right answer first. */
export const QUIZ_QUESTIONS = 72;
export const QUIZ_ROUNDS = 10;
const ANSWERS = 4;
const TIME = 9 * STEPS_PER_SECOND;
const SHOW = Math.round(1.5 * STEPS_PER_SECOND);
/** Nobody has read a question sooner than this. */
const READ = Math.round(1.5 * STEPS_PER_SECOND);

export interface QuizState {
  phase: 'ask' | 'show' | 'over';
  since: number;
  round: number;
  questions: number[];
  /** Which answer stands in which place. 0 is the right one. */
  places: number[];
  /** The place that he has chosen. */
  chosen: number | null;
  right: number;
  points: number;
  result: number | null;
}

/** Ten questions with four answers. The sooner he knows it, the more it is worth. */
export class Quiz implements FunGame {
  readonly name = 'quiz';
  readonly state: QuizState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('quiz');
    const all = Array.from({ length: QUIZ_QUESTIONS }, (_, i) => i);
    this.state = {
      phase: 'ask',
      since: 0,
      round: 0,
      questions: this.#rng.shuffle(all).slice(0, QUIZ_ROUNDS),
      places: [],
      chosen: null,
      right: 0,
      points: 0,
      result: null,
    };
    this.#mix();
  }

  get result(): number | null {
    return this.state.result;
  }

  /** Time for this question. */
  get timeLeft(): number {
    const { phase, since } = this.state;
    return phase === 'ask' ? Math.max(0, 1 - since / TIME) : 0;
  }

  get question(): number {
    return this.state.questions[this.state.round] ?? 0;
  }

  #mix(): void {
    this.state.places = this.#rng.shuffle(Array.from({ length: ANSWERS }, (_, i) => i));
  }

  step(answer: number | null, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.since++;
    if (s.phase === 'ask') {
      const late = s.since >= TIME;
      if (answer === null && !late) return;
      s.chosen = answer;
      const right = answer !== null && s.places[answer] === 0;
      if (right) {
        s.right++;
        const left = Math.min(1, (TIME - s.since) / (TIME - READ));
        s.points += 5 + Math.round(5 * left);
      }
      s.phase = 'show';
      s.since = 0;
      tell({ type: right ? 'star' : 'foul' });
      return;
    }
    if (s.since < SHOW) return;
    if (s.round + 1 >= QUIZ_ROUNDS) {
      s.phase = 'over';
      s.result = s.points;
      tell({ type: 'over' });
      return;
    }
    s.round++;
    s.chosen = null;
    s.phase = 'ask';
    s.since = 0;
    this.#mix();
  }
}
