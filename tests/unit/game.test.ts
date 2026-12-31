import { pixelScale, screenX, screenY } from '@pk/game';
import { drawIcon, PICTURE_NAMES } from '@pk/game/icons';
import { drawThing } from '@pk/game/things';
import { expect, it } from 'vitest';

it('uses whole physical pixels on every phone', () => {
  for (const [css, ratio] of [
    [360, 1],
    [360, 2],
    [360, 3],
    [390, 3],
    [393, 2.75],
    [430, 3],
    [200, 1],
  ] as const) {
    const { width, zoom, density } = pixelScale(css, 800, ratio);
    expect(Number.isInteger(Number((zoom * ratio).toFixed(9)))).toBe(true);
    expect(width * zoom).toBeGreaterThanOrEqual(css);
    if (css * ratio >= 270) expect(width / density).toBeGreaterThanOrEqual(270);
  }
});

it('puts the attacking goal up, the left side left and height up', () => {
  expect(screenY(10)).toBeLessThan(screenY(0));
  expect(screenX(5)).toBeLessThan(0);
  expect(screenY(0, 2)).toBeLessThan(screenY(0));
  expect(screenX(-3.66) - screenX(3.66)).toBeCloseTo(59, 0);
});

/** What a picture looks like, without a browser: its size and the colour of every pixel. */
function drawn(draw: (canvas: HTMLCanvasElement) => void): { size: number; pixels: string[] } {
  const pixels: string[] = [];
  let color = '';
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      set fillStyle(value: string) {
        color = value;
      },
      fillRect: (x: number, y: number) => pixels.push(`${x},${y} ${color}`),
    }),
  };
  draw(canvas as unknown as HTMLCanvasElement);
  return { size: canvas.width, pixels };
}

it('has a different coloured picture for every menu', () => {
  const pictures = PICTURE_NAMES.map((name) => drawn((canvas) => drawIcon(canvas, name)));
  for (const [index, { size, pixels }] of pictures.entries()) {
    const colors = new Set(pixels.map((pixel) => pixel.split(' ')[1]));
    expect(size).toBe(26);
    // Big enough to see, and more than one colour with its edge.
    expect(pixels.length, PICTURE_NAMES[index]).toBeGreaterThan(200);
    expect(colors.size, PICTURE_NAMES[index]).toBeGreaterThan(3);
  }
  expect(new Set(pictures.map(({ pixels }) => pixels.join())).size).toBe(PICTURE_NAMES.length);
});

it('paints things in their own colour', () => {
  const [red, blue] = [0xd1495b, 0x3d6fd6].map((color) =>
    drawn((canvas) => drawThing(canvas, 'boots', color)).pixels.join(),
  );
  expect(red).toContain('#d1495b');
  expect(blue).toContain('#3d6fd6');
  expect(blue).not.toContain('#d1495b');
});
