export interface PixelScale {
  /** Size of the canvas in its own pixels. */
  readonly width: number;
  readonly height: number;
  /** CSS pixels per canvas pixel. */
  readonly zoom: number;
  /**
   * Canvas pixels per logical pixel. With two of them the pitch can also be shown at one
   * and a half times its size and still fall on whole pixels.
   */
  readonly density: 1 | 2;
}

/**
 * Every pixel covers a whole number of physical pixels. Larger screens show more of the
 * pitch instead of stretching it.
 */
export function pixelScale(cssWidth: number, cssHeight: number, pixelRatio: number): PixelScale {
  const logical = Math.max(1, Math.floor((cssWidth * pixelRatio) / 270));
  const density = logical % 2 === 0 ? 2 : 1;
  const scale = logical / density;
  return {
    width: Math.max(1, Math.ceil((cssWidth * pixelRatio) / scale)),
    height: Math.max(1, Math.ceil((cssHeight * pixelRatio) / scale)),
    zoom: scale / pixelRatio,
    density,
  };
}
