/**
 * Way of the big ball across the screen while it can be hit. t goes from 0 to 1, x and y are
 * shares of the picture. It comes in fast, hangs in the middle and drops out on the other side.
 */
export function meetPath(t: number, fromLeft: boolean): { x: number; y: number } {
  const hang = t + 0.105 * Math.sin(2 * Math.PI * t);
  const along = -0.18 + 1.36 * hang;
  const arch = 1 - (2 * hang - 1) ** 2;
  return { x: fromLeft ? along : 1 - along, y: 0.74 - 0.14 * arch };
}
