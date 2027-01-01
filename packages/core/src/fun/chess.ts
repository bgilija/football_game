import { STEPS_PER_SECOND } from '../clock.ts';
import { Rng } from '../rng.ts';
import { PUZZLES } from './chess-puzzles.ts';
import {
  afterMove,
  isMate,
  matesIn,
  movesFrom,
  type Board,
  type ChessMove,
} from './chess-rules.ts';
import type { FunGame, Tell } from './types.ts';

const LENGTH = 60 * STEPS_PER_SECOND;
/** Steps that an answer stays on the board. */
const SHOW_RIGHT = Math.round(0.7 * STEPS_PER_SECOND);
const SHOW_WRONG = Math.round(1.8 * STEPS_PER_SECOND);
/** Seconds that a wrong move takes from the clock. */
const PENALTY = 4 * STEPS_PER_SECOND;
/** Steps after which a solution is worth no more than its least. */
const SLOW = 12 * STEPS_PER_SECOND;

export interface ChessState {
  steps: number;
  phase: 'play' | 'right' | 'wrong' | 'over';
  since: number;
  /** Numbers of puzzles in the order of this game, easy ones first. */
  order: number[];
  at: number;
  /** Turned to the other side, so that one puzzle looks like two. */
  flipped: boolean;
  board: Board;
  chosen: number | null;
  /** The last move, or the right one after a mistake. */
  shown: ChessMove | null;
  solved: number;
  points: number;
  result: number | null;
}

/** White moves and mates at once. As many as he can find in a minute. */
export class Chess implements FunGame {
  readonly name = 'chess';
  readonly state: ChessState;
  readonly #rng: Rng;

  constructor(seed: number) {
    this.#rng = Rng.fromSeed(seed).fork('chess');
    const third = Math.ceil(PUZZLES.length / 3);
    const numbers = PUZZLES.map((_, i) => i);
    // Three easy ones, four of the middle, and then whatever is left.
    const [easy, middle, hard] = [0, 1, 2].map((part) =>
      this.#rng.shuffle(numbers.slice(part * third, (part + 1) * third)),
    );
    const order = [
      ...(easy ?? []).slice(0, 3),
      ...(middle ?? []).slice(0, 4),
      ...(hard ?? []),
      ...(middle ?? []).slice(4),
    ];
    this.state = {
      steps: 0,
      phase: 'play',
      since: 0,
      order,
      at: 0,
      flipped: false,
      board: '',
      chosen: null,
      shown: null,
      solved: 0,
      points: 0,
      result: null,
    };
    this.#lay();
  }

  get result(): number | null {
    return this.state.result;
  }

  get timeLeft(): number {
    return Math.max(0, 1 - this.state.steps / LENGTH);
  }

  /** Squares to which the chosen piece may go. */
  get choices(): number[] {
    const { board, chosen, phase } = this.state;
    return chosen === null || phase !== 'play' ? [] : movesFrom(board, chosen);
  }

  /** The move that wins. */
  get answer(): ChessMove | null {
    return this.state.phase === 'play' ? (matesIn(this.state.board)[0] ?? null) : null;
  }

  #lay(): void {
    const s = this.state;
    const puzzle = PUZZLES[s.order[s.at % s.order.length] ?? 0] ?? PUZZLES[0];
    s.flipped = this.#rng.chance(0.5);
    const rows = Array.from({ length: 8 }, (_, rank) => [...puzzle.slice(rank * 8, rank * 8 + 8)]);
    s.board = rows.map((row) => (s.flipped ? [...row].reverse() : row).join('')).join('');
    s.chosen = null;
    s.shown = null;
    s.phase = 'play';
    s.since = 0;
  }

  /** `square` is where he has touched the board, from 0 for a1 to 63 for h8. */
  step(square: number | null, tell: Tell = () => {}): void {
    const s = this.state;
    if (s.phase === 'over') return;
    s.steps++;
    s.since++;
    if (s.phase === 'play') {
      if (square !== null) this.#touch(square, tell);
    } else if (s.since >= (s.phase === 'right' ? SHOW_RIGHT : SHOW_WRONG)) {
      s.at++;
      this.#lay();
    }
    if (s.steps < LENGTH || s.phase === 'right') return;
    s.phase = 'over';
    s.result = s.points;
    tell({ type: 'over' });
  }

  #touch(square: number, tell: Tell): void {
    const s = this.state;
    const sign = s.board[square] ?? '.';
    if (sign >= 'A' && sign <= 'Z') {
      s.chosen = s.chosen === square ? null : square;
      tell({ type: 'click' });
      return;
    }
    if (s.chosen === null || !this.choices.includes(square)) {
      s.chosen = null;
      return;
    }
    const move = { from: s.chosen, to: square };
    const after = afterMove(s.board, move);
    s.chosen = null;
    if (isMate(after, false)) {
      const fast = Math.max(0, 1 - s.since / SLOW);
      s.points += 10 + Math.round(fast * 5);
      s.solved++;
      s.board = after;
      s.shown = move;
      s.phase = 'right';
      tell({ type: 'star' });
    } else {
      s.shown = matesIn(s.board)[0] ?? null;
      s.steps += PENALTY;
      s.phase = 'wrong';
      tell({ type: 'foul' });
    }
    s.since = 0;
  }
}
