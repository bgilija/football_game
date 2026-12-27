import { pixelScale, screenX, screenY } from '@pk/game';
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
