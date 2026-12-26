export interface PixelScale {
  /** Size of the game in logical pixels. */
  readonly width: number;
  readonly height: number;
  /** CSS pixels per logical pixel. */
  readonly zoom: number;
}

/**
 * Every logical pixel covers a whole number of physical pixels. Larger screens show
 * more of the pitch instead of stretching it.
 */
export function pixelScale(cssWidth: number, cssHeight: number, pixelRatio: number): PixelScale {
  const scale = Math.max(1, Math.floor((cssWidth * pixelRatio) / 270));
  return {
    width: Math.max(1, Math.ceil((cssWidth * pixelRatio) / scale)),
    height: Math.max(1, Math.ceil((cssHeight * pixelRatio) / scale)),
    zoom: scale / pixelRatio,
  };
}
