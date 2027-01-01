import type { Chess, FunEvent } from '@pk/core';
import { INK, type Brush } from '../art/brush.ts';
import { box, line, oval, show, sprite, type Screen, type Sprite } from './canvas.ts';
import type { FunView, Touch } from './view.ts';
import { Words } from './words.ts';

const PIECES = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
const LIGHT = 0xecd3a2;
const DARK = 0xa9713f;

/** One piece on 18 x 18 pixels, in the shapes that everybody knows from diagrams. */
function piece(b: Brush, kind: (typeof PIECES)[number], color: number, line2: number): void {
  const foot = (wide: number): void => {
    b.box(color, 9 - wide, 15, wide * 2, 3);
    b.box(line2, 9 - wide + 1, 14, wide * 2 - 2, 1);
  };
  switch (kind) {
    case 'p':
      b.shape(color, 7, 8, 11, 8, 13, 15, 5, 15);
      b.oval(color, 9, 6, 3.2, 3.2);
      b.box(line2, 6, 9, 6, 1);
      foot(5);
      return;
    case 'r':
      b.box(color, 5, 5, 8, 10);
      b.box(color, 4, 2, 10, 4);
      b.box(null, 6, 2, 2, 2);
      b.box(null, 10, 2, 2, 2);
      b.box(line2, 5, 6, 8, 1);
      foot(6);
      return;
    case 'n':
      b.shape(color, 5, 15, 6, 10, 8, 8, 4, 10, 2, 8, 6, 3, 9, 1, 13, 4, 14, 9, 13, 15);
      b.box(line2, 7, 4, 1, 1);
      b.line(line2, 12, 4, 12, 12, 1);
      foot(6);
      return;
    case 'b':
      b.shape(color, 7, 11, 11, 11, 13, 15, 5, 15);
      b.oval(color, 9, 7.5, 3.8, 4.6);
      b.oval(color, 9, 2, 1.4, 1.4);
      b.line(line2, 9, 5, 9, 9, 1);
      b.line(line2, 7, 7, 11, 7, 1);
      b.box(line2, 6, 11, 6, 1);
      foot(6);
      return;
    case 'q':
      b.shape(color, 2, 4, 6, 9, 6, 2, 9, 8, 12, 2, 12, 9, 16, 4, 14, 15, 4, 15);
      for (const x of [2, 6, 9, 12, 16]) b.oval(color, x, x === 9 ? 2.4 : x % 4 === 2 ? 2 : 3, 1.3);
      b.box(line2, 5, 12, 8, 1);
      foot(7);
      return;
    case 'k':
      b.box(color, 8, 0, 2, 6);
      b.box(color, 6, 1, 6, 2);
      b.oval(color, 5.4, 9, 4, 3.4);
      b.oval(color, 12.6, 9, 4, 3.4);
      b.shape(color, 3, 10, 15, 10, 13, 15, 5, 15);
      b.box(line2, 8, 7, 2, 6);
      b.box(line2, 5, 12, 8, 1);
      foot(7);
      return;
  }
}

/** A table in the park with a board on it. */
export class ChessView implements FunView<number | null> {
  readonly #game: Chess;
  readonly #pieces = new Map<string, Sprite>();
  readonly #words = new Words();
  #taps: number[] = [];
  #points = 0;

  constructor(game: Chess) {
    this.#game = game;
    for (const kind of PIECES) {
      const make = (color: number, other: number): Sprite =>
        sprite(18, 18, (b) => {
          piece(b, kind, color, other);
        });
      this.#pieces.set(kind, make(0x3b3540, 0x8b8494));
      this.#pieces.set(kind.toUpperCase(), make(0xfaf6e6, 0xa79c86));
    }
  }

  scaled(): void {}

  /** Size of a square, and the lower left corner of the board. */
  static board(width: number, height: number): { size: number; left: number; bottom: number } {
    const size = Math.floor(Math.min((width * 0.94) / 8, (height * 0.66) / 8));
    return { size, left: (width - size * 8) / 2, bottom: height * 0.53 + size * 4 };
  }

  touch({ kind, x, y, width, height }: Touch): void {
    if (kind !== 'down') return;
    const { size, left, bottom } = ChessView.board(width, height);
    const [file, rank] = [Math.floor((x - left) / size), Math.floor((bottom - y) / size)];
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return;
    this.#taps.push(rank * 8 + file);
  }

  input(): number | null {
    return this.#taps.shift() ?? null;
  }

  hear(event: FunEvent): void {
    if (event.type !== 'star') return;
    const { points } = this.#game.state;
    this.#words.say(`+${points - this.#points}`, 0.5, 0.2, INK.gold, 7);
    this.#points = points;
  }

  draw(screen: Screen, seconds: number): void {
    const { width, height } = screen;
    const { state, choices } = this.#game;
    this.#table(screen);
    const { size, left, bottom } = ChessView.board(width, height);
    const edge = 8;
    const top = bottom - size * 8;
    box(screen, INK.black, left - edge - 2, top - edge - 2, size * 8 + 20, size * 8 + 24);
    box(screen, 0x6b3f22, left - edge, top - edge, size * 8 + 16, size * 8 + 16);
    box(screen, 0x8a5630, left - edge, top - edge, size * 8 + 16, 2);
    const at = (square: number): readonly [number, number] => [
      left + (square % 8) * size,
      bottom - (Math.floor(square / 8) + 1) * size,
    ];
    const { shown, chosen, phase, board } = state;
    for (let square = 0; square < 64; square++) {
      const [x, y] = at(square);
      const light = ((square % 8) + Math.floor(square / 8)) % 2 === 1;
      box(screen, light ? LIGHT : DARK, x, y, size, size);
      if (square === chosen) box(screen, INK.gold, x, y, size, size, 0.75);
      if (shown && (square === shown.from || square === shown.to)) {
        box(screen, phase === 'right' ? INK.leaf : INK.cyan, x, y, size, size, 0.75);
      }
    }
    for (let square = 0; square < 64; square++) {
      const picture = this.#pieces.get(board[square] ?? '.');
      const [x, y] = at(square);
      if (picture) {
        oval(screen, INK.black, x + size / 2, y + size * 0.88, size * 0.34, size * 0.1, 0.3);
        show(screen, picture, x + size / 2, y + size * 0.95, (size * 0.9) / 20);
      }
      if (!choices.includes(square)) continue;
      if (picture) {
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          const [cx, cy] = [x + dx * (size - 9), y + dy * (size - 3)];
          box(screen, INK.red, cx, cy, 9, 3);
          box(screen, INK.red, x + dx * (size - 3), y + dy * (size - 9), 3, 9);
        }
      } else oval(screen, 0x2f7d4f, x + size / 2, y + size / 2, size * 0.16, size * 0.16, 0.85);
    }
    // A mistake shows the right way as an arrow.
    if (phase === 'wrong' && shown) {
      const [ax, ay] = at(shown.from);
      const [bx, by] = at(shown.to);
      const half = size / 2;
      line(screen, INK.black, ax + half, ay + half, bx + half, by + half, 6, 0.5);
      line(screen, INK.cyan, ax + half, ay + half, bx + half, by + half, 3);
      oval(screen, INK.cyan, bx + half, by + half, 6);
    }
    for (let i = 0; i < Math.min(12, state.solved); i++) {
      const pawn = this.#pieces.get('k');
      if (pawn) show(screen, pawn, left + 12 + i * 26, bottom + 50, 1.2);
    }
    this.#words.draw(screen, seconds);
  }

  #table(screen: Screen): void {
    const { width, height } = screen;
    box(screen, 0x5d9a54, 0, 0, width, height);
    for (let i = 0; i < 90; i++) {
      box(screen, 0x518c49, (i * 61) % width, (i * 97) % height, 5, 2);
    }
    for (let i = 0; i < 26; i++) {
      const color = [INK.orange, INK.yellow, INK.red][i % 3] ?? INK.red;
      oval(screen, color, (i * 83) % width, (i * 149) % height, 4, 2.4);
    }
    const [top, tall] = [height * 0.13, height * 0.78];
    box(screen, INK.black, 0, top, width, tall);
    box(screen, 0xc08a55, 0, top + 2, width, tall - 9);
    box(screen, 0x8a5a34, 0, top + tall - 9, width, 7);
    for (let i = 1; i < 7; i++) {
      box(screen, 0xa9743f, 0, top + (i * tall) / 7, width, 2);
    }
  }
}
