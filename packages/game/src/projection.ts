/**
 * World metres to logical pixels. The pitch is seen from above at a slight angle and
 * play goes up the screen, so +x is up, +y is left, and height moves a point up too.
 */
export const PIXELS_PER_METRE = 8;
/** Matches the figures, 24 pixels for a grown man, so the bar is above the keeper's head. */
export const HEIGHT_PIXELS_PER_METRE = 11.5;

export function screenX(y: number): number {
  return -y * PIXELS_PER_METRE;
}

export function screenY(x: number, z = 0): number {
  return -x * PIXELS_PER_METRE - z * HEIGHT_PIXELS_PER_METRE;
}
