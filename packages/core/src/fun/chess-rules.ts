/**
 * The part of chess that puzzles need: moves of all pieces, check and mate. There is no castling
 * and nothing is captured in passing. A board has 64 signs from a1 to h8, large letters are white
 * and a dot is an empty square.
 */
export type Board = string;

export interface ChessMove {
  readonly from: number;
  readonly to: number;
}

const isWhite = (sign: string): boolean => sign >= 'A' && sign <= 'Z';
const isBlack = (sign: string): boolean => sign >= 'a' && sign <= 'z';

const STRAIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const ACROSS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
const JUMPS = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
] as const;
const WAYS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  R: STRAIGHT,
  B: ACROSS,
  Q: [...STRAIGHT, ...ACROSS],
  K: [...STRAIGHT, ...ACROSS],
  N: JUMPS,
};

/** Where a piece can go, without asking whether its king stays safe. */
function* reach(board: Board, from: number): Generator<number> {
  const sign = board[from] ?? '.';
  const white = isWhite(sign);
  const mine = white ? isWhite : isBlack;
  const [file, rank] = [from % 8, Math.floor(from / 8)];
  const at = (dx: number, dy: number): number | null => {
    const [x, y] = [file + dx, rank + dy];
    return x < 0 || x > 7 || y < 0 || y > 7 ? null : y * 8 + x;
  };
  const kind = sign.toUpperCase();
  if (kind === 'P') {
    const up = white ? 1 : -1;
    const ahead = at(0, up);
    if (ahead !== null && board[ahead] === '.') {
      yield ahead;
      const far = at(0, up * 2);
      if (rank === (white ? 1 : 6) && far !== null && board[far] === '.') yield far;
    }
    for (const side of [-1, 1]) {
      const to = at(side, up);
      const other = to === null ? '.' : (board[to] ?? '.');
      if (to !== null && other !== '.' && !mine(other)) yield to;
    }
    return;
  }
  const once = kind === 'K' || kind === 'N';
  for (const [dx, dy] of WAYS[kind] ?? []) {
    for (let far = 1; far <= (once ? 1 : 7); far++) {
      const to = at(dx * far, dy * far);
      if (to === null) break;
      const other = board[to] ?? '.';
      if (other !== '.' && mine(other)) break;
      yield to;
      if (other !== '.') break;
    }
  }
}

export function afterMove(board: Board, { from, to }: ChessMove): Board {
  const signs = [...board];
  signs[to] = board[from] ?? '.';
  signs[from] = '.';
  return signs.join('');
}

export function inCheck(board: Board, white: boolean): boolean {
  const king = board.indexOf(white ? 'K' : 'k');
  const theirs = white ? isBlack : isWhite;
  for (let from = 0; from < 64; from++) {
    if (!theirs(board[from] ?? '.')) continue;
    for (const to of reach(board, from)) if (to === king) return true;
  }
  return false;
}

/** Squares to which a piece may really go. */
export const movesFrom = (board: Board, from: number): number[] => {
  const white = isWhite(board[from] ?? '.');
  return [...reach(board, from)].filter((to) => !inCheck(afterMove(board, { from, to }), white));
};

export function movesOf(board: Board, white: boolean): ChessMove[] {
  const mine = white ? isWhite : isBlack;
  const moves: ChessMove[] = [];
  for (let from = 0; from < 64; from++) {
    if (!mine(board[from] ?? '.')) continue;
    for (const to of movesFrom(board, from)) moves.push({ from, to });
  }
  return moves;
}

export const isMate = (board: Board, white: boolean): boolean =>
  inCheck(board, white) && movesOf(board, white).length === 0;

/** All moves with which white wins at once. */
export const matesIn = (board: Board): ChessMove[] =>
  movesOf(board, true).filter((move) => isMate(afterMove(board, move), false));
