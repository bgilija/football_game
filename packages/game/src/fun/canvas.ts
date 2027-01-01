import { Brush, type Pen } from '../art/brush.ts';
import { css } from '../art/palette.ts';

/** What the games draw on: a canvas with whole pixels and the origin at the upper left. */
export interface Screen {
  readonly g: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
}

export function box(
  { g }: Screen,
  color: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
): void {
  g.globalAlpha = alpha;
  g.fillStyle = css(color);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  g.globalAlpha = 1;
}

/** An ellipse of whole rows of pixels, so that its edge is as clear as everything else. */
export function oval(
  screen: Screen,
  color: number,
  x: number,
  y: number,
  rx: number,
  ry = rx,
  alpha = 1,
): void {
  const { g } = screen;
  g.globalAlpha = alpha;
  g.fillStyle = css(color);
  for (let row = Math.ceil(y - ry); row <= y + ry; row++) {
    const part = 1 - ((row - y) / ry) ** 2;
    if (part <= 0) continue;
    const half = Math.sqrt(part) * rx;
    g.fillRect(Math.round(x - half), row, Math.max(1, Math.round(half * 2)), 1);
  }
  g.globalAlpha = 1;
}

/** A line of small boxes. */
export function line(
  screen: Screen,
  color: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  size = 1,
  alpha = 1,
): void {
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
  const { g } = screen;
  g.globalAlpha = alpha;
  g.fillStyle = css(color);
  for (let i = 0; i <= count; i++) {
    const x = ax + ((bx - ax) * i) / count;
    const y = ay + ((by - ay) * i) / count;
    g.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
  g.globalAlpha = 1;
}

const DIGITS: Readonly<Record<string, string>> = {
  0: '####.##.##.####',
  1: '.#.##..#..#.###',
  2: '###..#####..###',
  3: '###..####..####',
  4: '#.##.####..#..#',
  5: '####..###..####',
  6: '####..####.####',
  7: '###..#..#..#..#',
  8: '####.#####.####',
  9: '####.####..####',
  '+': '....#.###.#....',
  '!': '.#..#..#.....#.',
  x: '...#.#.#.#.#...',
};

/** Large figures of pixels with a dark edge, or without one. */
export function figures(
  screen: Screen,
  text: string,
  x: number,
  y: number,
  size: number,
  color: number,
  alpha = 1,
  edge: number | null = 0x14251c,
): void {
  const left = Math.round(x - ((text.length * 4 - 1) * size) / 2);
  const top = Math.round(y);
  for (const [paint, grow] of [
    [edge, size],
    [color, 0],
  ] as const) {
    if (paint === null) continue;
    [...text].forEach((sign, at) => {
      [...(DIGITS[sign] ?? '')].forEach((dot, i) => {
        if (dot !== '#') return;
        const dx = left + (at * 4 + (i % 3)) * size;
        const dy = top + Math.floor(i / 3) * size;
        box(screen, paint, dx - grow / 2, dy - grow / 2, size + grow, size + grow, alpha);
      });
    });
  }
}

export type Sprite = OffscreenCanvas;

/** Draws a picture once, to be shown many times and in any size. */
export function sprite(width: number, height: number, draw: (b: Brush) => void): Sprite {
  const canvas = new OffscreenCanvas(width + 2, height + 2);
  const g = canvas.getContext('2d');
  const brush = new Brush(width, height);
  draw(brush);
  if (g) brush.stamp(g as unknown as Pen, 0, 0);
  return canvas;
}

/** Shows a sprite with the middle of its feet at a place. */
export function show(
  { g }: Screen,
  picture: Sprite,
  x: number,
  feet: number,
  zoom: number,
  flip = false,
  alpha = 1,
): void {
  const w = Math.max(1, Math.round(picture.width * zoom));
  const h = Math.max(1, Math.round(picture.height * zoom));
  g.globalAlpha = alpha;
  g.imageSmoothingEnabled = false;
  if (flip) {
    g.save();
    g.translate(Math.round(x), 0);
    g.scale(-1, 1);
    g.drawImage(picture, -Math.round(w / 2), Math.round(feet) - h, w, h);
    g.restore();
  } else g.drawImage(picture, Math.round(x - w / 2), Math.round(feet) - h, w, h);
  g.globalAlpha = 1;
}
