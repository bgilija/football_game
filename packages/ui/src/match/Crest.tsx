import { COLORS, SYMBOLS, type Look } from '@pk/content';
import { useEffect, useRef } from 'preact/hooks';

const WIDTH = 17;
const HEIGHT = 19;
const MIDDLE = 8;

/** Half the width of the shape in a row, or -1 outside of it. */
const OUTLINES: readonly ((row: number) => number)[] = [
  // Shield, pointed shield, circle, square with a point, hexagon, drop.
  (row) => (row < 11 ? 8 : 18 - row),
  (row) => (row < 7 ? 8 : Math.round(8 - (row - 6) * 0.65)),
  (row) => (row > 17 ? -1 : Math.round(Math.sqrt(Math.max(0, 74 - (row - 8.5) ** 2)))),
  (row) => (row < 14 ? 7 : 7 - (row - 13) * 1.4),
  (row) => (row < 5 ? 3 + row : row > 13 ? 3 + 18 - row : 8),
  (row) => (row < 3 ? 6 + row / 1.5 : row < 9 ? 8 : 18 - row - Math.max(0, row - 14) * 0.2),
];

/** Whether a point has the second colour. x runs from -8 to 8. */
const PARTS: readonly ((x: number, y: number) => boolean)[] = [
  () => false,
  (x) => x > 0,
  (_, y) => y > 8,
  (x) => Math.abs(x) % 4 > 1,
  (_, y) => y % 6 > 2,
  (x, y) => x + y > 9,
  (x, y) => x > 0 !== y > 8,
  (x, y) => Math.abs(x) + Math.abs(y - 8) > 9,
];

function draw(g: CanvasRenderingContext2D, look: Look): void {
  const color = (index: number): string => COLORS[index] ?? '#f4f1de';
  const half = (row: number): number =>
    row < 0 || row >= HEIGHT ? -1 : Math.floor(OUTLINES[look.shape]?.(row) ?? 8);
  g.clearRect(0, 0, WIDTH, HEIGHT);
  for (let row = 0; row < HEIGHT; row++) {
    const wide = Math.min(MIDDLE, half(row));
    for (let x = -wide; x <= wide; x++) {
      const at = Math.abs(x);
      const edge = at === wide || at > half(row - 1) || at > half(row + 1);
      const second = PARTS[look.division]?.(x, row) ?? false;
      g.fillStyle = edge ? '#f4f1de' : color(second ? look.second : look.first);
      g.fillRect(MIDDLE + x, row, 1, 1);
    }
  }
  // The symbol has a dark edge, so that it can be seen on both colours.
  const cells = (SYMBOLS[look.symbol]?.rows ?? []).flatMap((row, y) =>
    [...row].flatMap((cell, x) => (cell === '#' ? [[x + MIDDLE - 3, y + 5] as const] : [])),
  );
  g.fillStyle = '#14251c';
  for (const [x, y] of cells) g.fillRect(x - 1, y - 1, 3, 3);
  g.fillStyle = '#ffffff';
  for (const [x, y] of cells) g.fillRect(x, y, 1, 1);
}

interface Props {
  readonly look: Look;
  readonly size?: 'small' | 'large';
}

/** The badge of a club, put together from its shape, division, colours and symbol. */
export function Crest({ look, size }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { first, second, shape, division, symbol } = look;
  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (g) draw(g, look);
  }, [first, second, shape, division, symbol]);
  return (
    <canvas
      class={`crest ${size ?? ''}`}
      ref={canvas}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
    />
  );
}
