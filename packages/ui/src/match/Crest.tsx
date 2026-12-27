import { seedFromText } from '@pk/core';
import { useEffect, useRef } from 'preact/hooks';

const WIDTH = 15;
const HEIGHT = 17;
const SECOND = ['#f4f1de', '#f2c14e', '#14251c', '#8fc1a0'];

interface Props {
  readonly name: string;
  /** The kit colour in this match. */
  readonly own: boolean;
}

/** An invented badge, always the same for the same name. Real crests come with the world. */
export function Crest({ name, own }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    const seed = seedFromText(name);
    const first = own ? '#d1495b' : '#3d6fd6';
    const second = SECOND[seed % SECOND.length] ?? '#f4f1de';
    const pattern = (seed >>> 4) % 4;
    g.clearRect(0, 0, WIDTH, HEIGHT);
    // Half the width of the shield in every row.
    const half = (row: number): number => (row < 10 ? 7 : Math.max(0, 7 - (row - 9)));
    for (let row = 0; row < HEIGHT; row++) {
      const wide = half(row);
      for (let x = -wide; x <= wide; x++) {
        const edge = Math.abs(x) === wide || row === 0 || Math.abs(x) > half(row + 1);
        const other =
          pattern === 0
            ? x > 0
            : pattern === 1
              ? Math.abs(x) % 4 < 2
              : pattern === 2
                ? row > 5 && row < 10
                : Math.abs(x) < 2 || (row > 5 && row < 9);
        g.fillStyle = edge ? '#f4f1de' : other ? second : first;
        g.fillRect(7 + x, row, 1, 1);
      }
    }
  }, [name, own]);
  return <canvas class="crest" ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />;
}
