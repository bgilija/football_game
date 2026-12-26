export interface Surface {
  /** Slowing of a rolling ball, m/s². */
  readonly rolling: number;
  /** Share of vertical speed kept after a bounce. */
  readonly bounce: number;
  /** Friction coefficient while the ball slides. */
  readonly sliding: number;
}

export const SURFACES = {
  dry: { rolling: 1.1, bounce: 0.62, sliding: 0.45 },
  rain: { rolling: 0.85, bounce: 0.55, sliding: 0.3 },
  mud: { rolling: 2.2, bounce: 0.42, sliding: 0.6 },
  snow: { rolling: 1.9, bounce: 0.45, sliding: 0.4 },
} as const satisfies Record<string, Surface>;

export type SurfaceName = keyof typeof SURFACES;
